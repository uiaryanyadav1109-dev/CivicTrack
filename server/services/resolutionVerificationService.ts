import crypto from 'crypto';
import type { Firestore } from 'firebase-admin/firestore';
import type { AuthorityLevel, IssueStatus, UserRole } from '../../src/types/civic';
import { canTransitionStatus } from '../../src/utils/civicLogic';
import { isSafeMediaUrl, sanitizePlainText } from '../validation';
import { dispatchCivicNotification } from './notificationService';
import { canActorViewIssueTimeline, type TimelineActor } from './timelineService';

export class ResolutionServiceError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
  }
}

export async function submitFieldResolution(params: {
  db: Firestore;
  issueId: string;
  actor: TimelineActor;
  workSummary: string;
  workPerformed: string;
  actionTaken?: string;
  materialsUsed?: string;
  remainingWork?: string;
  afterImageUrls: string[];
  beforeImageUrl?: string;
  idempotencyKey?: string;
}): Promise<{
  resolutionId: string;
  newStatus: IssueStatus;
  deduplicated: boolean;
}> {
  if (params.actor.role !== 'authority' && params.actor.role !== 'admin') {
    throw new ResolutionServiceError('Only authorized officers or administrators can submit resolutions.', 403);
  }

  const workSummary = sanitizePlainText(params.workSummary, 1000);
  const workPerformed = sanitizePlainText(params.workPerformed, 2000);
  const actionTaken = sanitizePlainText(params.actionTaken, 500);
  const materialsUsed = sanitizePlainText(params.materialsUsed, 500);
  const remainingWork = sanitizePlainText(params.remainingWork, 500);

  if (workSummary.length < 10) {
    throw new ResolutionServiceError('Resolution summary must be at least 10 characters.', 400);
  }
  if (workPerformed.length < 10) {
    throw new ResolutionServiceError('Work performed description must be at least 10 characters.', 400);
  }

  const cleanAfterUrls = Array.isArray(params.afterImageUrls)
    ? params.afterImageUrls.filter((u): u is string => isSafeMediaUrl(u)).slice(0, 5)
    : [];
  if (cleanAfterUrls.length === 0) {
    throw new ResolutionServiceError('At least one valid after-repair photograph is required.', 400);
  }

  const cleanBeforeUrl =
    params.beforeImageUrl && isSafeMediaUrl(params.beforeImageUrl)
      ? params.beforeImageUrl
      : undefined;

  const idempHash = params.idempotencyKey
    ? crypto.createHash('sha256').update(`${params.issueId}:${params.idempotencyKey}`).digest('hex').slice(0, 24)
    : null;
  const resolutionId = idempHash ? `res-${idempHash}` : `res-${crypto.randomUUID()}`;
  const targetStatus: IssueStatus = 'Awaiting Citizen Confirmation';

  const txResult = await params.db.runTransaction(async (tx) => {
    const issueRef = params.db.collection('issues').doc(params.issueId);
    const issueSnap = await tx.get(issueRef);
    if (!issueSnap.exists) {
      throw new ResolutionServiceError('Complaint record not found.', 404);
    }

    const issue = issueSnap.data() as Record<string, unknown>;
    if (!canActorViewIssueTimeline(issue, params.actor)) {
      throw new ResolutionServiceError('You are not authorized for this complaint jurisdiction.', 403);
    }

    const resRef = params.db.collection('issue_resolutions').doc(resolutionId);
    if (idempHash) {
      const existing = await tx.get(resRef);
      if (existing.exists) {
        return {
          resolutionId,
          newStatus: targetStatus,
          deduplicated: true,
          citizenId: String(issue.citizenId ?? ''),
          complaintNumber: String(issue.complaintNumber ?? params.issueId),
        };
      }
    }

    const currentStatus = issue.status as IssueStatus;
    const transitionCheck = canTransitionStatus({
      role: params.actor.role,
      authorityLevel: params.actor.authorityLevel as AuthorityLevel | undefined,
      currentStatus,
      nextStatus: targetStatus,
      isIssueOwner: false,
      remarks: workSummary,
    });
    if (!transitionCheck.allowed) {
      throw new ResolutionServiceError(transitionCheck.reason || 'Invalid transition to verification.', 400);
    }

    const now = new Date();
    const originalImages = Array.isArray(issue.imageUrls)
      ? issue.imageUrls.filter((u): u is string => typeof u === 'string')
      : [];
    const preservedBefore =
      cleanBeforeUrl ||
      (typeof issue.beforeImageUrl === 'string' && issue.beforeImageUrl) ||
      originalImages[0] ||
      null;

    tx.set(resRef, {
      id: resolutionId,
      issueId: params.issueId,
      submittedByUid: params.actor.uid,
      submittedByName: params.actor.name,
      submittedByRole: params.actor.role,
      workSummary,
      workPerformed,
      actionTaken: actionTaken || null,
      materialsUsed: materialsUsed || null,
      remainingWork: remainingWork || null,
      beforeImageUrl: preservedBefore,
      afterImageUrls: cleanAfterUrls,
      reviewStatus: 'awaiting_citizen_verification',
      createdAt: now,
    });

    tx.update(issueRef, {
      status: targetStatus,
      beforeImageUrl: preservedBefore,
      afterImageUrl: cleanAfterUrls[0],
      afterImageUrls: cleanAfterUrls,
      resolutionDescription: `${workSummary}\n${workPerformed}`.trim(),
      resolvedBy: params.actor.uid,
      resolvedAt: now,
      latestResolutionId: resolutionId,
      updatedAt: now,
    });

    const histRef = params.db.collection('issue_history').doc(`hist-${resolutionId}`);
    tx.set(histRef, {
      issueId: params.issueId,
      previousStatus: currentStatus,
      newStatus: targetStatus,
      eventType: 'resolution_submitted',
      category: 'resolution',
      changedBy: params.actor.uid,
      changedByName: params.actor.name,
      changedByRole: params.actor.role,
      remarks: workSummary,
      evidenceUrls: cleanAfterUrls,
      visibility: 'public',
      createdAt: now,
    });

    const auditRef = params.db.collection('audit_logs').doc();
    tx.set(auditRef, {
      actorUid: params.actor.uid,
      actorRole: params.actor.role,
      action: 'resolution_submitted',
      targetType: 'issue',
      targetId: params.issueId,
      resolutionId,
      createdAt: now,
    });

    return {
      resolutionId,
      newStatus: targetStatus,
      deduplicated: false,
      citizenId: String(issue.citizenId ?? ''),
      complaintNumber: String(issue.complaintNumber ?? params.issueId),
    };
  });

  if (!txResult.deduplicated && txResult.citizenId) {
    await dispatchCivicNotification({
      db: params.db,
      idempotencyKey: `res-submit:${txResult.resolutionId}`,
      actorUid: params.actor.uid,
      recipientUids: [txResult.citizenId],
      title: `Verification requested: ${txResult.complaintNumber}`,
      message: workSummary,
      notificationType: 'verification',
      category: 'updates',
      issueId: params.issueId,
      complaintNumber: txResult.complaintNumber,
      destinationRoute: `/issues/${params.issueId}`,
    }).catch(() => {});
  }

  return {
    resolutionId: txResult.resolutionId,
    newStatus: txResult.newStatus,
    deduplicated: txResult.deduplicated,
  };
}

export async function verifyOrDisputeResolution(params: {
  db: Firestore;
  issueId: string;
  actor: TimelineActor;
  decision: 'confirm' | 'dispute';
  reason?: string;
  rating?: number;
  feedback?: string;
  counterEvidenceUrls?: string[];
  idempotencyKey?: string;
}): Promise<{
  verificationId: string;
  newStatus: IssueStatus;
  deduplicated: boolean;
}> {
  const cleanReason = sanitizePlainText(params.reason, 1000);
  const cleanFeedback = sanitizePlainText(params.feedback, 1000);

  if (params.decision === 'dispute' && cleanReason.length < 10) {
    throw new ResolutionServiceError('Please provide a dispute reason of at least 10 characters.', 400);
  }

  const cleanRating =
    typeof params.rating === 'number' && params.rating >= 1 && params.rating <= 5
      ? Math.round(params.rating)
      : undefined;

  const cleanCounterUrls = Array.isArray(params.counterEvidenceUrls)
    ? params.counterEvidenceUrls.filter((u): u is string => isSafeMediaUrl(u)).slice(0, 5)
    : [];

  const targetStatus: IssueStatus = params.decision === 'confirm' ? 'Closed' : 'Reopened';
  const idempHash = params.idempotencyKey
    ? crypto.createHash('sha256').update(`${params.issueId}:${params.idempotencyKey}`).digest('hex').slice(0, 24)
    : null;
  const verificationId = idempHash ? `ver-${idempHash}` : `ver-${crypto.randomUUID()}`;

  const txResult = await params.db.runTransaction(async (tx) => {
    const issueRef = params.db.collection('issues').doc(params.issueId);
    const issueSnap = await tx.get(issueRef);
    if (!issueSnap.exists) {
      throw new ResolutionServiceError('Complaint record not found.', 404);
    }

    const issue = issueSnap.data() as Record<string, unknown>;
    const isOwner = String(issue.citizenId ?? '') === params.actor.uid;
    if (!isOwner && params.actor.role !== 'admin') {
      throw new ResolutionServiceError('Only the reporting citizen can verify or dispute this resolution.', 403);
    }

    const verRef = params.db.collection('issue_verifications').doc(verificationId);
    if (idempHash) {
      const existing = await tx.get(verRef);
      if (existing.exists) {
        return {
          verificationId,
          newStatus: targetStatus,
          deduplicated: true,
          assignedAuthorityId:
            typeof issue.assignedAuthorityId === 'string' ? issue.assignedAuthorityId : '',
          complaintNumber: String(issue.complaintNumber ?? params.issueId),
        };
      }
    }

    const currentStatus = issue.status as IssueStatus;
    const transitionCheck = canTransitionStatus({
      role: params.actor.role,
      authorityLevel: params.actor.authorityLevel as AuthorityLevel | undefined,
      currentStatus,
      nextStatus: targetStatus,
      isIssueOwner: isOwner,
      remarks: cleanReason || cleanFeedback || 'Citizen resolution decision',
    });
    if (!transitionCheck.allowed) {
      throw new ResolutionServiceError(transitionCheck.reason || 'Complaint is not awaiting citizen verification.', 400);
    }

    const now = new Date();
    const prevReopen = typeof issue.reopenCount === 'number' ? issue.reopenCount : 0;

    tx.set(verRef, {
      id: verificationId,
      issueId: params.issueId,
      resolutionId: typeof issue.latestResolutionId === 'string' ? issue.latestResolutionId : null,
      citizenId: params.actor.uid,
      citizenName: params.actor.name,
      decision: params.decision,
      reason: cleanReason || null,
      rating: cleanRating ?? null,
      feedback: cleanFeedback || null,
      counterEvidenceUrls: cleanCounterUrls,
      createdAt: now,
    });

    if (params.decision === 'confirm') {
      tx.update(issueRef, {
        status: 'Closed',
        citizenVerified: true,
        verificationDate: now,
        ...(cleanRating !== undefined ? { resolutionRating: cleanRating } : {}),
        ...(cleanFeedback ? { resolutionFeedback: cleanFeedback } : {}),
        updatedAt: now,
      });
    } else {
      tx.update(issueRef, {
        status: 'Reopened',
        citizenVerified: false,
        reopenCount: prevReopen + 1,
        updatedAt: now,
      });
      const appealRef = params.db.collection('citizen_appeals').doc(`apl-${verificationId}`);
      tx.set(appealRef, {
        id: `apl-${verificationId}`,
        issueId: params.issueId,
        complaintNumber: String(issue.complaintNumber ?? params.issueId),
        citizenId: params.actor.uid,
        citizenName: params.actor.name,
        departmentId: typeof issue.assignedDepartmentId === 'string' ? issue.assignedDepartmentId : null,
        reason: cleanReason,
        evidenceUrls: cleanCounterUrls,
        status: 'submitted',
        createdAt: now,
        updatedAt: now,
      });
    }

    const histRef = params.db.collection('issue_history').doc(`hist-${verificationId}`);
    tx.set(histRef, {
      issueId: params.issueId,
      previousStatus: currentStatus,
      newStatus: targetStatus,
      eventType: params.decision === 'confirm' ? 'resolution_verified' : 'resolution_disputed',
      category: 'resolution',
      changedBy: params.actor.uid,
      changedByName: params.actor.name,
      changedByRole: params.actor.role as UserRole,
      remarks:
        params.decision === 'confirm'
          ? cleanFeedback || `Citizen confirmed resolution${cleanRating ? ` (${cleanRating}/5 stars)` : ''}.`
          : `Citizen disputed resolution: ${cleanReason}`,
      evidenceUrls: cleanCounterUrls,
      visibility: 'public',
      createdAt: now,
    });

    const auditRef = params.db.collection('audit_logs').doc();
    tx.set(auditRef, {
      actorUid: params.actor.uid,
      actorRole: params.actor.role,
      action: params.decision === 'confirm' ? 'citizen_verified_resolution' : 'citizen_disputed_resolution',
      targetType: 'issue',
      targetId: params.issueId,
      verificationId,
      createdAt: now,
    });

    return {
      verificationId,
      newStatus: targetStatus,
      deduplicated: false,
      assignedAuthorityId:
        typeof issue.assignedAuthorityId === 'string' ? issue.assignedAuthorityId : '',
      complaintNumber: String(issue.complaintNumber ?? params.issueId),
    };
  });

  if (!txResult.deduplicated && txResult.assignedAuthorityId) {
    await dispatchCivicNotification({
      db: params.db,
      idempotencyKey: `ver-${txResult.verificationId}`,
      actorUid: params.actor.uid,
      recipientUids: [txResult.assignedAuthorityId],
      title:
        params.decision === 'confirm'
          ? `Resolution confirmed: ${txResult.complaintNumber}`
          : `Resolution disputed & reopened: ${txResult.complaintNumber}`,
      message:
        params.decision === 'confirm'
          ? cleanFeedback || 'Citizen confirmed completion.'
          : cleanReason,
      notificationType: params.decision === 'confirm' ? 'verification' : 'status_update',
      category: 'updates',
      issueId: params.issueId,
      complaintNumber: txResult.complaintNumber,
      destinationRoute: `/issues/${params.issueId}`,
    }).catch(() => {});
  }

  return {
    verificationId: txResult.verificationId,
    newStatus: txResult.newStatus,
    deduplicated: txResult.deduplicated,
  };
}

export async function getIssueResolutionDetails(params: {
  db: Firestore;
  issueId: string;
  actor: TimelineActor;
}): Promise<{
  resolutions: Array<Record<string, unknown>>;
  verifications: Array<Record<string, unknown>>;
}> {
  const issueSnap = await params.db.collection('issues').doc(params.issueId).get();
  if (!issueSnap.exists) {
    throw new ResolutionServiceError('Complaint record not found.', 404);
  }
  const issue = issueSnap.data() as Record<string, unknown>;
  if (!canActorViewIssueTimeline(issue, params.actor)) {
    throw new ResolutionServiceError('Not authorized to view resolution records.', 403);
  }

  const [resSnap, verSnap] = await Promise.all([
    params.db.collection('issue_resolutions').where('issueId', '==', params.issueId).limit(20).get(),
    params.db.collection('issue_verifications').where('issueId', '==', params.issueId).limit(20).get(),
  ]);

  return {
    resolutions: resSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Record<string, unknown>) })),
    verifications: verSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Record<string, unknown>) })),
  };
}
