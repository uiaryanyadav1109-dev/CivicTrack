import crypto from 'crypto';
import type { Firestore } from 'firebase-admin/firestore';
import type { AuthorityLevel, IssueStatus, UserRole } from '../../src/types/civic';
import { canTransitionStatus } from '../../src/utils/civicLogic';
import {
  classifyHistoryCategory,
  filterTimelineEvents,
  type SmartTimelineEvent,
  type TimelineEventCategory,
  type TimelineEventVisibility,
} from '../../src/utils/timelineLogic';
import { sanitizePlainText } from '../validation';
import { dispatchCivicNotification } from './notificationService';

export interface TimelineActor {
  uid: string;
  name: string;
  role: UserRole;
  departmentId?: string;
  authorityLevel?: string;
}

export class TimelineServiceError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
  }
}

function toIsoTimestamp(val: unknown): string {
  if (!val) return new Date(0).toISOString();
  if (typeof val === 'string') return val;
  if (typeof (val as { toDate?: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  return new Date(0).toISOString();
}

export function canActorViewIssueTimeline(
  issue: Record<string, unknown>,
  actor: TimelineActor
): boolean {
  if (actor.role === 'admin') return true;
  if (actor.role === 'authority') {
    const deptId = typeof issue.assignedDepartmentId === 'string' ? issue.assignedDepartmentId : '';
    const assignedUid = typeof issue.assignedAuthorityId === 'string' ? issue.assignedAuthorityId : '';
    if (!deptId || (actor.departmentId && deptId === actor.departmentId)) return true;
    if (assignedUid && assignedUid === actor.uid) return true;
    return false;
  }
  // Citizen: own complaints or public issue records (internal notes stripped separately)
  return true;
}

export async function getAuthorizedComplaintTimeline(params: {
  db: Firestore;
  issueId: string;
  actor: TimelineActor;
  category?: TimelineEventCategory;
  limit?: number;
  offset?: number;
}): Promise<{
  issueId: string;
  currentStatus: IssueStatus;
  events: SmartTimelineEvent[];
  totalCount: number;
  hasMore: boolean;
}> {
  const issueSnap = await params.db.collection('issues').doc(params.issueId).get();
  if (!issueSnap.exists) {
    throw new TimelineServiceError('Complaint record not found.', 404);
  }
  const issue = issueSnap.data() as Record<string, unknown>;
  if (!canActorViewIssueTimeline(issue, params.actor)) {
    throw new TimelineServiceError('You are not authorized to access this complaint timeline.', 403);
  }

  const includeInternal = params.actor.role === 'authority' || params.actor.role === 'admin';
  const [historySnap, inspectionsSnap, escalationsSnap] = await Promise.all([
    params.db.collection('issue_history').where('issueId', '==', params.issueId).limit(200).get(),
    params.db.collection('inspections').where('issueId', '==', params.issueId).limit(100).get(),
    params.db.collection('escalations').where('issueId', '==', params.issueId).limit(50).get(),
  ]);

  const merged: SmartTimelineEvent[] = [];

  for (const doc of historySnap.docs) {
    const d = doc.data() as Record<string, unknown>;
    const visibility: TimelineEventVisibility =
      d.visibility === 'internal_authority'
        ? 'internal_authority'
        : d.visibility === 'citizen_and_authority'
        ? 'citizen_and_authority'
        : 'public';
    const newStatus = String(d.newStatus ?? 'Submitted');
    const remarks = String(d.remarks ?? '');
    merged.push({
      id: doc.id,
      issueId: params.issueId,
      previousStatus: String(d.previousStatus ?? 'New'),
      newStatus,
      eventType:
        typeof d.eventType === 'string'
          ? d.eventType
          : `status_${newStatus.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`,
      category:
        typeof d.category === 'string' &&
        ['status', 'assignment', 'inspection', 'evidence', 'resolution'].includes(d.category)
          ? (d.category as SmartTimelineEvent['category'])
          : classifyHistoryCategory({ newStatus: newStatus as IssueStatus, remarks }),
      description: remarks,
      actorId: String(d.changedBy ?? 'system'),
      actorName: String(d.changedByName ?? 'System'),
      actorRole: (d.changedByRole as UserRole) || 'citizen',
      createdAt: toIsoTimestamp(d.createdAt),
      departmentId: typeof d.departmentId === 'string' ? d.departmentId : undefined,
      departmentName: typeof d.departmentName === 'string' ? d.departmentName : undefined,
      assignedOfficerId: typeof d.assignedOfficerId === 'string' ? d.assignedOfficerId : undefined,
      assignedOfficerName:
        typeof d.assignedOfficerName === 'string' ? d.assignedOfficerName : undefined,
      evidenceUrls: Array.isArray(d.evidenceUrls)
        ? d.evidenceUrls.filter((u): u is string => typeof u === 'string')
        : undefined,
      visibility,
    });
  }

  for (const doc of inspectionsSnap.docs) {
    const d = doc.data() as Record<string, unknown>;
    merged.push({
      id: `insp-${doc.id}`,
      issueId: params.issueId,
      previousStatus: String(d.previousStatus ?? 'In Progress'),
      newStatus: String(d.status ?? 'In Progress'),
      eventType: 'field_inspection_logged',
      category: 'inspection',
      description: String(d.notes ?? d.summary ?? 'Field inspection recorded.'),
      actorId: String(d.officerUid ?? d.inspectorId ?? 'authority'),
      actorName: String(d.officerName ?? 'Field Officer'),
      actorRole: 'authority',
      createdAt: toIsoTimestamp(d.createdAt),
      evidenceUrls: Array.isArray(d.imageUrls)
        ? d.imageUrls.filter((u): u is string => typeof u === 'string')
        : undefined,
      visibility: d.internalOnly ? 'internal_authority' : 'citizen_and_authority',
    });
  }

  for (const doc of escalationsSnap.docs) {
    const d = doc.data() as Record<string, unknown>;
    merged.push({
      id: `esc-${doc.id}`,
      issueId: params.issueId,
      previousStatus: String(d.previousStatus ?? 'In Progress'),
      newStatus: String(d.newStatus ?? 'Escalated'),
      eventType: 'sla_escalation_triggered',
      category: 'status',
      description: String(d.reason ?? `SLA Level ${d.level ?? 1} escalation triggered.`),
      actorId: String(d.triggeredByUid ?? 'sla-scheduler'),
      actorName: String(d.triggeredByName ?? 'SLA Engine'),
      actorRole: 'system',
      createdAt: toIsoTimestamp(d.createdAt),
      departmentId: typeof d.departmentId === 'string' ? d.departmentId : undefined,
      visibility: 'citizen_and_authority',
    });
  }

  merged.sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));

  const filtered = filterTimelineEvents(merged, params.category ?? 'all', includeInternal);
  const limit = Math.min(100, Math.max(1, params.limit ?? 50));
  const offset = Math.max(0, params.offset ?? 0);
  const page = filtered.slice(offset, offset + limit);

  return {
    issueId: params.issueId,
    currentStatus: (issue.status as IssueStatus) ?? 'Submitted',
    events: page,
    totalCount: filtered.length,
    hasMore: offset + page.length < filtered.length,
  };
}

export async function recordTimelineTransitionEvent(params: {
  db: Firestore;
  issueId: string;
  actor: TimelineActor;
  nextStatus: IssueStatus;
  remarks: string;
  visibility?: TimelineEventVisibility;
  idempotencyKey?: string;
}): Promise<{ eventId: string; deduplicated: boolean; newStatus: IssueStatus }> {
  const cleanRemarks = sanitizePlainText(params.remarks, 1000);
  if (cleanRemarks.length < 3) {
    throw new TimelineServiceError('Provide descriptive remarks (at least 3 characters).', 400);
  }

  const visibility: TimelineEventVisibility =
    params.visibility === 'internal_authority' &&
    (params.actor.role === 'authority' || params.actor.role === 'admin')
      ? 'internal_authority'
      : 'public';

  const idempKey = params.idempotencyKey
    ? crypto.createHash('sha256').update(`${params.issueId}:${params.idempotencyKey}`).digest('hex').slice(0, 24)
    : null;
  const eventDocId = idempKey ? `hist-${idempKey}` : `hist-${crypto.randomUUID()}`;

  const result = await params.db.runTransaction(async (tx) => {
    const issueRef = params.db.collection('issues').doc(params.issueId);
    const issueSnap = await tx.get(issueRef);
    if (!issueSnap.exists) {
      throw new TimelineServiceError('Complaint record not found.', 404);
    }

    const issue = issueSnap.data() as Record<string, unknown>;
    if (!canActorViewIssueTimeline(issue, params.actor)) {
      throw new TimelineServiceError('Not authorized to update this complaint.', 403);
    }

    const histRef = params.db.collection('issue_history').doc(eventDocId);
    if (idempKey) {
      const existingHist = await tx.get(histRef);
      if (existingHist.exists) {
        return { eventId: eventDocId, deduplicated: true, newStatus: params.nextStatus, citizenId: String(issue.citizenId ?? '') };
      }
    }

    const currentStatus = issue.status as IssueStatus;
    const isOwner = String(issue.citizenId ?? '') === params.actor.uid;
    const transitionCheck = canTransitionStatus({
      role: params.actor.role,
      authorityLevel: params.actor.authorityLevel as AuthorityLevel | undefined,
      currentStatus,
      nextStatus: params.nextStatus,
      isIssueOwner: isOwner,
      remarks: cleanRemarks,
    });
    if (!transitionCheck.allowed) {
      throw new TimelineServiceError(transitionCheck.reason || 'Invalid status transition.', 400);
    }

    const now = new Date();
    tx.update(issueRef, {
      status: params.nextStatus,
      updatedAt: now,
    });

    tx.set(histRef, {
      issueId: params.issueId,
      previousStatus: currentStatus,
      newStatus: params.nextStatus,
      changedBy: params.actor.uid,
      changedByName: params.actor.name,
      changedByRole: params.actor.role,
      remarks: cleanRemarks,
      visibility,
      createdAt: now,
    });

    const auditRef = params.db.collection('audit_logs').doc();
    tx.set(auditRef, {
      actorUid: params.actor.uid,
      actorRole: params.actor.role,
      action: 'timeline_status_transition',
      targetType: 'issue',
      targetId: params.issueId,
      previousStatus: currentStatus,
      newStatus: params.nextStatus,
      createdAt: now,
    });

    return {
      eventId: eventDocId,
      deduplicated: false,
      newStatus: params.nextStatus,
      citizenId: String(issue.citizenId ?? ''),
      complaintNumber: String(issue.complaintNumber ?? params.issueId),
    };
  });

  if (!result.deduplicated && result.citizenId && result.citizenId !== params.actor.uid) {
    await dispatchCivicNotification({
      db: params.db,
      idempotencyKey: `timeline:${result.eventId}`,
      actorUid: params.actor.uid,
      recipientUids: [result.citizenId],
      title: `Status updated: ${result.newStatus}`,
      message: cleanRemarks,
      notificationType: 'status_update',
      category: 'updates',
      issueId: params.issueId,
      complaintNumber: result.complaintNumber,
      destinationRoute: `/issues/${params.issueId}`,
    }).catch(() => {});
  }

  return {
    eventId: result.eventId,
    deduplicated: result.deduplicated,
    newStatus: result.newStatus,
  };
}
