import crypto from 'crypto';
import { FieldValue, type Firestore } from 'firebase-admin/firestore';
import {
  DEFAULT_CATEGORIES,
  generateComplaintNumber,
} from '../../src/utils/civicLogic';
import { isValidCoordinatePair } from '../../src/utils/geoLogic';
import { isValidIndianPinCode } from '../../src/utils/indiaGeo';
import type {
  AiTriageAnalysis,
  CivicIssue,
  IssuePriority,
} from '../../src/types/civic';

type IndianMunicipalityType = NonNullable<CivicIssue['municipalityType']>;
type PhotoEvidenceOrigin = NonNullable<CivicIssue['locationSource']>;
import { evaluateIssueAbuseRisk } from './abuseGuard';
import { logEvent } from './logger';
import { resolveActiveSlaSnapshotForIssue } from './slaEngineService';
import { computeSlaDeadlineIso } from '../../src/utils/slaLogic';
import { isSafeMediaUrl, isValidFirestoreDocId, sanitizePlainText } from '../validation';

const VALID_PRIORITIES = new Set<IssuePriority>(['Low', 'Medium', 'High', 'Critical']);
const VALID_LOCATION_SOURCES = new Set<PhotoEvidenceOrigin>([
  'camera_gps',
  'exif_photo',
  'device_gps',
  'map_pin',
  'manual_address',
]);
const VALID_MUNICIPALITY_TYPES = new Set<IndianMunicipalityType>([
  'Municipal Corporation',
  'Municipal Council',
  'Nagar Panchayat',
  'Urban Local Body',
]);

export class IssueApiError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = 'IssueApiError';
    this.statusCode = statusCode;
  }
}

export interface SubmitIssueInput {
  title: unknown;
  description: unknown;
  categoryId: unknown;
  categoryName?: unknown;
  subcategory?: unknown;
  latitude: unknown;
  longitude: unknown;
  locationAddress: unknown;
  areaWard: unknown;
  country?: unknown;
  stateUt?: unknown;
  district?: unknown;
  cityTown?: unknown;
  municipalityType?: unknown;
  pinCode?: unknown;
  landmark?: unknown;
  houseNumber?: unknown;
  priority?: unknown;
  whenStarted?: unknown;
  isOngoing?: unknown;
  imageUrls?: unknown;
  photoEvidence?: unknown;
  locationSource?: unknown;
  idempotencyKey?: unknown;
  draftId?: unknown;
  aiExplainabilitySummary?: unknown;
  aiAnalysis?: unknown;
  aiAnalysisStatus?: unknown;
}

export async function submitCitizenIssue(params: {
  db: Firestore;
  uid: string;
  userName?: string | null;
  input: SubmitIssueInput;
}): Promise<{ id: string; complaintNumber: string; deduplicated: boolean }> {
  const { db, uid, userName, input } = params;

  const title = sanitizePlainText(input.title, 160);
  const description = sanitizePlainText(input.description, 4000);
  const categoryId = sanitizePlainText(input.categoryId, 128);
  const matchedCat = DEFAULT_CATEGORIES.find((c) => c.id === categoryId);
  const categoryName =
    sanitizePlainText(input.categoryName, 80) || matchedCat?.name || categoryId;
  const subcategory = sanitizePlainText(input.subcategory, 100);
  const latitude = Number(input.latitude);
  const longitude = Number(input.longitude);
  const locationAddress = sanitizePlainText(input.locationAddress, 300);
  const areaWard = sanitizePlainText(input.areaWard, 100);
  const country = sanitizePlainText(input.country, 40) || 'India';
  const stateUt = sanitizePlainText(input.stateUt, 80);
  const district = sanitizePlainText(input.district, 100);
  const cityTown = sanitizePlainText(input.cityTown, 100);
  const municipalityTypeRaw = sanitizePlainText(input.municipalityType, 60) as IndianMunicipalityType;
  const municipalityType = VALID_MUNICIPALITY_TYPES.has(municipalityTypeRaw)
    ? municipalityTypeRaw
    : undefined;
  const pinCode = sanitizePlainText(input.pinCode, 10);
  const landmark = sanitizePlainText(input.landmark, 160);
  const houseNumber = sanitizePlainText(input.houseNumber, 80);
  const priorityRaw = sanitizePlainText(input.priority, 20) as IssuePriority;
  const priority: IssuePriority = VALID_PRIORITIES.has(priorityRaw) ? priorityRaw : 'Medium';
  const whenStarted = sanitizePlainText(input.whenStarted, 40);
  const isOngoing = typeof input.isOngoing === 'boolean' ? input.isOngoing : undefined;
  const locationSourceRaw = sanitizePlainText(input.locationSource, 32) as PhotoEvidenceOrigin;
  const locationSource = VALID_LOCATION_SOURCES.has(locationSourceRaw)
    ? locationSourceRaw
    : undefined;

  const errors: string[] = [];
  if (title.length < 5) errors.push('Title must be at least 5 characters.');
  if (description.length < 10) errors.push('Description must be at least 10 characters.');
  if (!categoryId || !isValidFirestoreDocId(categoryId)) {
    errors.push('Valid categoryId is required.');
  }
  if (areaWard.length < 2) errors.push('Ward or area name is required.');
  if (locationAddress.length < 3) errors.push('Location address is required.');
  if (!isValidCoordinatePair(latitude, longitude)) {
    errors.push('Valid latitude and longitude coordinates are required.');
  }
  if (pinCode && !isValidIndianPinCode(pinCode)) {
    errors.push('PIN code must be a valid 6-digit Indian PIN code.');
  }

  const rawUrls = Array.isArray(input.imageUrls) ? input.imageUrls : [];
  if (rawUrls.length > 5 || rawUrls.some((u) => !isSafeMediaUrl(u))) {
    errors.push('One or more attached media URLs failed security validation.');
  }
  const safeUrls = rawUrls.map((u) => String(u).trim().slice(0, 512)).slice(0, 5);

  if (errors.length > 0) {
    throw new IssueApiError(errors[0], 400);
  }

  // Server-side abuse risk check (non-blocking signal)
  evaluateIssueAbuseRisk({ title, description, uid });

  // Derive trusted citizenName from user profile or verified token
  let citizenName = sanitizePlainText(userName, 120) || 'Citizen';
  try {
    const userSnap = await db.collection('users').doc(uid).get();
    const profileName = sanitizePlainText(userSnap.data()?.fullName, 120);
    if (profileName) citizenName = profileName;
  } catch {
    // Fall back to token name
  }

  // Idempotency check (scoped per authenticated uid)
  const rawKey = sanitizePlainText(input.idempotencyKey || input.draftId, 120);
  const idempotencyKey = rawKey
    ? `sub:${uid}:${rawKey.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64)}`
    : '';
  if (idempotencyKey) {
    const existingSnap = await db
      .collection('issues')
      .where('citizenId', '==', uid)
      .where('idempotencyKey', '==', idempotencyKey)
      .limit(1)
      .get();
    if (!existingSnap.empty) {
      const existingDoc = existingSnap.docs[0];
      return {
        id: existingDoc.id,
        complaintNumber: String(existingDoc.data().complaintNumber || ''),
        deduplicated: true,
      };
    }
  }

  const id = `issue-${crypto.randomUUID().slice(0, 12)}`;
  const complaintNumber = generateComplaintNumber(new Date());
  const createdIso = new Date().toISOString();
  const slaSnapshot = await resolveActiveSlaSnapshotForIssue(
    db,
    { categoryId, priority, stateUt: stateUt || undefined },
    createdIso
  );
  const slaAckDeadlineAt = computeSlaDeadlineIso(
    createdIso,
    slaSnapshot.acknowledgementDeadlineHours,
    slaSnapshot
  );
  const slaAssignDeadlineAt = computeSlaDeadlineIso(
    createdIso,
    slaSnapshot.assignmentDeadlineHours,
    slaSnapshot
  );
  const slaDeadlineAt = computeSlaDeadlineIso(
    createdIso,
    slaSnapshot.resolutionDeadlineHours,
    slaSnapshot
  );

  const safeEvidence = Array.isArray(input.photoEvidence)
    ? input.photoEvidence
        .filter(
          (e): e is Record<string, unknown> =>
            Boolean(e && typeof e === 'object' && isSafeMediaUrl((e as Record<string, unknown>).url))
        )
        .slice(0, 5)
        .map((e) => {
          const origin = sanitizePlainText(e.origin, 32) as PhotoEvidenceOrigin;
          return {
            url: String(e.url).trim().slice(0, 512),
            ...(sanitizePlainText(e.caption, 160)
              ? { caption: sanitizePlainText(e.caption, 160) }
              : {}),
            origin: VALID_LOCATION_SOURCES.has(origin) ? origin : 'manual_address',
            capturedAt: sanitizePlainText(e.capturedAt, 64) || new Date().toISOString(),
            ...(typeof e.exifLatitude === 'number' ? { exifLatitude: e.exifLatitude } : {}),
            ...(typeof e.exifLongitude === 'number' ? { exifLongitude: e.exifLongitude } : {}),
          };
        })
    : undefined;

  const aiAnalysis =
    input.aiAnalysis && typeof input.aiAnalysis === 'object'
      ? (input.aiAnalysis as AiTriageAnalysis)
      : null;

  const issuePayload: Record<string, unknown> = {
    id,
    complaintNumber,
    title,
    description,
    categoryId,
    categoryName,
    citizenId: uid,
    citizenName,
    latitude: Number(latitude.toFixed(6)),
    longitude: Number(longitude.toFixed(6)),
    locationAddress,
    areaWard,
    country,
    priority,
    status: 'Submitted',
    supportCount: 0,
    followerCount: 0,
    imageUrls: safeUrls,
    citizenVerified: false,
    aiAnalysisStatus: aiAnalysis
      ? 'completed'
      : sanitizePlainText(input.aiAnalysisStatus, 20) || 'pending',
    slaSnapshot,
    slaAckDeadlineAt,
    slaAssignDeadlineAt,
    slaDeadlineAt,
    slaTotalPausedMs: 0,
    isDemoSeed: false,
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  };

  if (idempotencyKey) issuePayload.idempotencyKey = idempotencyKey;
  if (safeEvidence && safeEvidence.length > 0) issuePayload.photoEvidence = safeEvidence;
  if (locationSource) issuePayload.locationSource = locationSource;
  if (subcategory) issuePayload.subcategory = subcategory;
  if (stateUt) issuePayload.stateUt = stateUt;
  if (district) issuePayload.district = district;
  if (cityTown) issuePayload.cityTown = cityTown;
  if (municipalityType) issuePayload.municipalityType = municipalityType;
  if (pinCode) issuePayload.pinCode = pinCode;
  if (landmark) issuePayload.landmark = landmark;
  if (houseNumber) issuePayload.houseNumber = houseNumber;
  if (whenStarted) issuePayload.whenStarted = whenStarted;
  if (typeof isOngoing === 'boolean') issuePayload.isOngoing = isOngoing;

  const explainSummary = sanitizePlainText(input.aiExplainabilitySummary, 1500);
  if (explainSummary) issuePayload.aiExplainabilitySummary = explainSummary;

  if (aiAnalysis) {
    issuePayload.aiRecommendedCategory = sanitizePlainText(
      aiAnalysis.suggestedCategoryName,
      80
    );
    const recPriority = sanitizePlainText(
      aiAnalysis.recommendedPriority,
      20
    ) as IssuePriority;
    if (VALID_PRIORITIES.has(recPriority)) {
      issuePayload.aiRecommendedPriority = recPriority;
    }
    issuePayload.aiConfidence = Number(
      Math.max(0, Math.min(1, Number(aiAnalysis.categoryConfidence ?? 0.75))).toFixed(2)
    );
    issuePayload.aiSummary = sanitizePlainText(aiAnalysis.summaryAnalysis, 1500);
  }

  // 1. Primary atomic commit: Issue + Initial History
  const issueRef = db.collection('issues').doc(id);
  const historyRef = issueRef.collection('history').doc(`hist-${id.slice(-8)}`);
  const primaryBatch = db.batch();
  primaryBatch.set(issueRef, issuePayload);
  primaryBatch.set(historyRef, {
    issueId: id,
    previousStatus: 'New',
    newStatus: 'Submitted',
    changedBy: uid,
    changedByName: citizenName,
    changedByRole: 'citizen',
    remarks: 'Complaint registered by citizen via CivicTrack India API.',
    createdAt: FieldValue.serverTimestamp(),
  });
  await primaryBatch.commit();

  // 2. Auxiliary batch: Notifications, Audit Log, AI records, and Draft cleanup (non-blocking)
  try {
    const auxBatch = db.batch();
    const notifRef = db.collection('notifications').doc(`notif-sub-${id.slice(-10)}`);
    auxBatch.set(notifRef, {
      userId: uid,
      title: `Complaint ${complaintNumber} registered`,
      message: `Your report "${title.slice(0, 100)}" has been logged for ${areaWard}${
        cityTown ? `, ${cityTown}` : ''
      }.`,
      notificationType: 'issue_submitted',
      category: 'issues',
      issueId: id,
      complaintNumber,
      destinationRoute: `/issues/${id}`,
      isRead: false,
      deliveryStatus: 'in_app',
      createdAt: FieldValue.serverTimestamp(),
    });

    const auditRef = db.collection('audit_logs').doc(`log-${id.slice(-10)}`);
    auxBatch.set(auditRef, {
      userId: uid,
      actorName: citizenName,
      action: 'CREATE_ISSUE',
      entityType: 'issue',
      entityId: id,
      details: `Submitted ${complaintNumber}: ${title.slice(0, 80)}`,
      createdAt: FieldValue.serverTimestamp(),
    });

    if (aiAnalysis) {
      const analysisId = `aia-${crypto.randomUUID().slice(0, 10)}`;
      auxBatch.set(db.collection('ai_analyses').doc(analysisId), {
        id: analysisId,
        issueId: id,
        citizenId: uid,
        analysisType: 'triage',
        modelName: sanitizePlainText(aiAnalysis.modelName, 80) || 'gemini-4-hydrogen',
        inputReference: complaintNumber,
        resultSummary: sanitizePlainText(aiAnalysis.summaryAnalysis, 2000),
        recommendedCategory: sanitizePlainText(aiAnalysis.suggestedCategoryName, 80),
        confidence: Number(
          Math.max(0, Math.min(1, Number(aiAnalysis.categoryConfidence ?? 0.75))).toFixed(2)
        ),
        reviewStatus: 'pending_review',
        createdAt: FieldValue.serverTimestamp(),
      });
    }

    const draftId = sanitizePlainText(input.draftId, 128);
    if (draftId && isValidFirestoreDocId(draftId)) {
      const draftRef = db.collection('issue_drafts').doc(`${uid}_${draftId}`);
      auxBatch.delete(draftRef);
    }

    await auxBatch.commit();
  } catch (auxError) {
    logEvent('warn', 'Auxiliary post-submission batch failed', {
      issueId: id,
      error: auxError instanceof Error ? auxError.message : String(auxError),
    });
  }

  return { id, complaintNumber, deduplicated: false };
}

// --- Private Cloud Drafts (stored strictly in `issue_drafts`, never `issues`) ---

function sanitizeDraftFields(input: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (input.title !== undefined) out.title = sanitizePlainText(input.title, 160);
  if (input.description !== undefined) out.description = sanitizePlainText(input.description, 4000);
  if (input.categoryId !== undefined) out.categoryId = sanitizePlainText(input.categoryId, 128);
  if (input.subcategory !== undefined) out.subcategory = sanitizePlainText(input.subcategory, 100);
  if (input.areaWard !== undefined) out.areaWard = sanitizePlainText(input.areaWard, 100);
  if (input.locationAddress !== undefined) {
    out.locationAddress = sanitizePlainText(input.locationAddress, 300);
  }
  if (input.stateUt !== undefined) out.stateUt = sanitizePlainText(input.stateUt, 80);
  if (input.district !== undefined) out.district = sanitizePlainText(input.district, 100);
  if (input.cityTown !== undefined) out.cityTown = sanitizePlainText(input.cityTown, 100);
  if (input.pinCode !== undefined) out.pinCode = sanitizePlainText(input.pinCode, 10);
  if (input.landmark !== undefined) out.landmark = sanitizePlainText(input.landmark, 160);
  if (input.houseNumber !== undefined) out.houseNumber = sanitizePlainText(input.houseNumber, 80);
  if (input.whenStarted !== undefined) out.whenStarted = sanitizePlainText(input.whenStarted, 40);
  if (typeof input.isOngoing === 'boolean') out.isOngoing = input.isOngoing;
  if (typeof input.latitude === 'number' && typeof input.longitude === 'number') {
    if (isValidCoordinatePair(input.latitude, input.longitude)) {
      out.latitude = Number(input.latitude.toFixed(6));
      out.longitude = Number(input.longitude.toFixed(6));
    }
  }
  if (Array.isArray(input.imageUrls)) {
    out.imageUrls = input.imageUrls
      .filter((u) => isSafeMediaUrl(u))
      .map((u) => String(u).trim().slice(0, 512))
      .slice(0, 5);
  }
  return out;
}

export async function createPrivateDraft(params: {
  db: Firestore;
  uid: string;
  input: Record<string, unknown>;
}): Promise<Record<string, unknown>> {
  const { db, uid, input } = params;
  const rawDraftId = sanitizePlainText(input.draftId, 64);
  const draftId =
    rawDraftId && isValidFirestoreDocId(rawDraftId)
      ? rawDraftId
      : `draft-${crypto.randomUUID()}`;
  const docId = `${uid}_${draftId}`;
  const fields = sanitizeDraftFields(input);
  const payload = {
    id: draftId,
    docId,
    citizenId: uid,
    isDraft: true,
    ...fields,
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  };
  await db.collection('issue_drafts').doc(docId).set(payload, { merge: true });
  return { id: draftId, citizenId: uid, isDraft: true, ...fields };
}

export async function listPrivateDrafts(params: {
  db: Firestore;
  uid: string;
}): Promise<Record<string, unknown>[]> {
  const snap = await params.db
    .collection('issue_drafts')
    .where('citizenId', '==', params.uid)
    .limit(20)
    .get();
  return snap.docs.map((d) => d.data());
}

export async function updatePrivateDraft(params: {
  db: Firestore;
  uid: string;
  draftId: string;
  input: Record<string, unknown>;
}): Promise<Record<string, unknown>> {
  const { db, uid, draftId, input } = params;
  if (!isValidFirestoreDocId(draftId)) {
    throw new IssueApiError('Invalid draft identifier.', 400);
  }
  const docId = `${uid}_${draftId}`;
  const ref = db.collection('issue_drafts').doc(docId);
  const snap = await ref.get();
  if (!snap.exists) {
    throw new IssueApiError('Draft not found.', 404);
  }
  if (snap.data()?.citizenId !== uid) {
    throw new IssueApiError('Forbidden: you do not own this draft.', 403);
  }
  const fields = sanitizeDraftFields(input);
  await ref.update({
    ...fields,
    updatedAt: FieldValue.serverTimestamp(),
  });
  return { id: draftId, citizenId: uid, isDraft: true, ...fields };
}

export async function deletePrivateDraft(params: {
  db: Firestore;
  uid: string;
  draftId: string;
}): Promise<void> {
  const { db, uid, draftId } = params;
  if (!isValidFirestoreDocId(draftId)) {
    throw new IssueApiError('Invalid draft identifier.', 400);
  }
  const docId = `${uid}_${draftId}`;
  const ref = db.collection('issue_drafts').doc(docId);
  const snap = await ref.get();
  if (!snap.exists) {
    throw new IssueApiError('Draft not found.', 404);
  }
  if (snap.data()?.citizenId !== uid) {
    throw new IssueApiError('Forbidden: you do not own this draft.', 403);
  }
  await ref.delete();
}
