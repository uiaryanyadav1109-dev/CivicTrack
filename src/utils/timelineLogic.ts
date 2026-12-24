import type { IssueStatusHistoryEntry, IssueStatus, UserRole } from '../types/civic';

export type TimelineEventCategory =
  | 'all'
  | 'status'
  | 'assignment'
  | 'inspection'
  | 'evidence'
  | 'resolution';

export type TimelineEventVisibility = 'public' | 'citizen_and_authority' | 'internal_authority';

export interface SmartTimelineEvent {
  id: string;
  issueId: string;
  previousStatus: string;
  newStatus: string;
  eventType: string;
  category: Exclude<TimelineEventCategory, 'all'>;
  description: string;
  actorId: string;
  actorName: string;
  actorRole: UserRole | 'system';
  createdAt: string;
  departmentId?: string;
  departmentName?: string;
  assignedOfficerId?: string;
  assignedOfficerName?: string;
  evidenceUrls?: string[];
  visibility: TimelineEventVisibility;
  metadata?: Record<string, string | number | boolean>;
}

export interface MilestoneStage {
  key: string;
  label: string;
  statuses: IssueStatus[];
}

export const COMPLAINT_MILESTONE_STAGES: MilestoneStage[] = [
  { key: 'submitted', label: 'Submitted', statuses: ['Submitted', 'Awaiting Authority Routing'] },
  { key: 'review', label: 'Reviewed', statuses: ['Under Review', 'Accepted'] },
  { key: 'assigned', label: 'Assigned', statuses: ['Assigned'] },
  { key: 'progress', label: 'In Progress', statuses: ['In Progress'] },
  {
    key: 'resolved',
    label: 'Resolved',
    statuses: ['Resolved', 'Awaiting Citizen Confirmation'],
  },
  { key: 'verified', label: 'Verified & Closed', statuses: ['Verified', 'Closed'] },
];

export const EXCEPTIONAL_STATUSES: IssueStatus[] = [
  'Rejected',
  'Awaiting Citizen Information',
  'Duplicate',
  'Unable to Resolve',
  'Reopened',
];

export function classifyHistoryCategory(
  entry: Pick<IssueStatusHistoryEntry, 'newStatus' | 'remarks'>
): Exclude<TimelineEventCategory, 'all'> {
  const lower = `${entry.newStatus} ${entry.remarks}`.toLowerCase();
  if (lower.includes('inspect') || lower.includes('check-in') || lower.includes('site visit')) {
    return 'inspection';
  }
  if (lower.includes('photo') || lower.includes('evidence') || lower.includes('upload')) {
    return 'evidence';
  }
  if (entry.newStatus === 'Assigned' || lower.includes('assigned') || lower.includes('routed')) {
    return 'assignment';
  }
  if (
    entry.newStatus === 'Resolved' ||
    entry.newStatus === 'Verified' ||
    entry.newStatus === 'Closed' ||
    entry.newStatus === 'Reopened' ||
    entry.newStatus === 'Awaiting Citizen Confirmation'
  ) {
    return 'resolution';
  }
  return 'status';
}

export function historyEntryToTimelineEvent(entry: IssueStatusHistoryEntry): SmartTimelineEvent {
  return {
    id: entry.id,
    issueId: entry.issueId,
    previousStatus: entry.previousStatus,
    newStatus: entry.newStatus,
    eventType: `status_${entry.newStatus.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`,
    category: classifyHistoryCategory(entry),
    description: entry.remarks,
    actorId: entry.changedBy,
    actorName: entry.changedByName,
    actorRole: entry.changedByRole,
    createdAt: entry.createdAt,
    visibility: 'public',
  };
}

export function filterTimelineEvents(
  events: SmartTimelineEvent[],
  category: TimelineEventCategory,
  includeInternal: boolean
): SmartTimelineEvent[] {
  return events.filter((ev) => {
    if (!includeInternal && ev.visibility === 'internal_authority') {
      return false;
    }
    if (category !== 'all' && ev.category !== category) {
      return false;
    }
    return true;
  });
}

export function computeLifecycleProgress(
  currentStatus: IssueStatus,
  events: SmartTimelineEvent[]
): {
  stages: Array<{ key: string; label: string; state: 'completed' | 'current' | 'upcoming' }>;
  isExceptional: boolean;
} {
  const isExceptional = EXCEPTIONAL_STATUSES.includes(currentStatus);
  const activeIdx = COMPLAINT_MILESTONE_STAGES.findIndex((s) =>
    s.statuses.includes(currentStatus)
  );
  const reachedSet = new Set(events.map((e) => e.newStatus));

  const stages = COMPLAINT_MILESTONE_STAGES.map((stage, idx) => {
    if (activeIdx >= 0) {
      if (idx < activeIdx) return { key: stage.key, label: stage.label, state: 'completed' as const };
      if (idx === activeIdx) return { key: stage.key, label: stage.label, state: 'current' as const };
      return { key: stage.key, label: stage.label, state: 'upcoming' as const };
    }
    const reached = stage.statuses.some((s) => reachedSet.has(s));
    return {
      key: stage.key,
      label: stage.label,
      state: reached ? ('completed' as const) : ('upcoming' as const),
    };
  });

  return { stages, isExceptional };
}
