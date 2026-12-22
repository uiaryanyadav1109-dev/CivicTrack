import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { FieldValue, Timestamp, type Firestore } from 'firebase-admin/firestore';
import type { AuthorityActorContext } from '../authorityOps';
import { isValidFirestoreDocId, sanitizePlainText } from '../validation';
import { mapAdminDocToIssue } from './slaEngineService';
import {
  buildCivicPdfDocument,
  buildSafeCsvBuffer,
  buildXlsxWorkbook,
  type PdfSectionBlock,
} from './reportExportEngine';
import {
  evaluateIssueSlaLifecycle,
  formatIstDateTime,
  formatSlaDuration,
} from '../../src/utils/slaLogic';
import type { CivicIssue } from '../../src/types/civic';

export class ReportApiError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = 'ReportApiError';
    this.statusCode = statusCode;
  }
}

export type ReportOutputFormat = 'pdf' | 'csv' | 'xlsx';

export interface ReportFilterInput {
  reportType?: string;
  dateFrom?: string;
  dateTo?: string;
  categoryId?: string;
  departmentId?: string;
  priority?: string;
  status?: string;
  slaStatus?: string;
  outputFormat?: ReportOutputFormat;
  fields?: string[];
}

export const ALL_REPORT_FIELDS = [
  'complaintNumber',
  'title',
  'categoryName',
  'priority',
  'status',
  'createdAtIst',
  'locationSummary',
  'assignedDepartmentName',
  'assignedOfficerName',
  'slaStatus',
  'slaDeadlineIst',
  'escalationLevel',
  'resolvedAtIst',
  'citizenName',
] as const;

export type ReportFieldKey = (typeof ALL_REPORT_FIELDS)[number];

export function getPermittedFieldsForActor(actor: AuthorityActorContext): ReportFieldKey[] {
  if (actor.role === 'citizen') {
    return [
      'complaintNumber',
      'title',
      'categoryName',
      'priority',
      'status',
      'createdAtIst',
      'locationSummary',
      'assignedDepartmentName',
      'slaStatus',
      'slaDeadlineIst',
      'escalationLevel',
      'resolvedAtIst',
    ];
  }
  return [...ALL_REPORT_FIELDS];
}

function toIso(val: unknown): string {
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'string') return val;
  if (val && typeof val === 'object' && 'seconds' in val) {
    return new Date(Number((val as { seconds: number }).seconds) * 1000).toISOString();
  }
  return new Date().toISOString();
}

export function assertCanAccessIssueForReport(
  actor: AuthorityActorContext,
  issue: CivicIssue
): void {
  if (actor.isActive === false) {
    throw new ReportApiError('Account is deactivated.', 403);
  }
  if (actor.role === 'admin') return;
  if (actor.role === 'citizen') {
    if (issue.citizenId !== actor.uid) {
      throw new ReportApiError('Access denied: you can only export your own complaints.', 403);
    }
    return;
  }
  if (actor.role === 'authority') {
    if (actor.organizationId && actor.organizationVerified === false) {
      throw new ReportApiError('Verified organization membership required.', 403);
    }
    if (
      issue.assignedOrganizationId &&
      actor.organizationId &&
      issue.assignedOrganizationId !== actor.organizationId
    ) {
      throw new ReportApiError('Cross-organization report access denied.', 403);
    }
    if (actor.authorityLevel === 'field_officer' || actor.authorityLevel === 'officer') {
      if (
        issue.assignedAuthorityId !== actor.uid &&
        (!actor.departmentId || issue.assignedDepartmentId !== actor.departmentId)
      ) {
        throw new ReportApiError('Access denied: complaint outside your field assignment.', 403);
      }
      return;
    }
    if (
      actor.departmentId &&
      issue.assignedDepartmentId &&
      issue.assignedDepartmentId !== actor.departmentId
    ) {
      throw new ReportApiError('Cross-department report access denied.', 403);
    }
    return;
  }
  throw new ReportApiError('Unauthorized role for report export.', 403);
}

function formatPermittedLocation(issue: CivicIssue, includeFullAddress: boolean): string {
  const parts = [issue.areaWard, issue.cityTown, issue.district, issue.stateUt, issue.pinCode]
    .filter(Boolean)
    .join(', ');
  if (includeFullAddress && issue.locationAddress) {
    return `${issue.locationAddress}${parts ? ` (${parts})` : ''}`;
  }
  return parts || issue.locationAddress || 'Location recorded';
}

export async function generateIndividualIssuePdf(params: {
  db: Firestore;
  actor: AuthorityActorContext;
  issueId: string;
}): Promise<{ buffer: Buffer; filename: string; reportId: string }> {
  const { db, actor, issueId } = params;
  if (!isValidFirestoreDocId(issueId)) {
    throw new ReportApiError('Invalid issueId.', 400);
  }

  const issueRef = db.collection('issues').doc(issueId);
  const issueSnap = await issueRef.get();
  if (!issueSnap.exists) {
    throw new ReportApiError('Complaint not found.', 404);
  }
  const issue = mapAdminDocToIssue(issueSnap.id, issueSnap.data() as Record<string, unknown>);
  assertCanAccessIssueForReport(actor, issue);

  const [histSnap, escSnap] = await Promise.all([
    issueRef.collection('history').limit(100).get(),
    db.collection('escalations').where('issueId', '==', issueId).limit(30).get(),
  ]);

  const history = histSnap.docs
    .map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        newStatus: String(data.newStatus || ''),
        changedByName: String(data.changedByName || 'System'),
        changedByRole: String(data.changedByRole || 'system'),
        remarks: String(data.remarks || ''),
        createdAt: toIso(data.createdAt),
      };
    })
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

  const escalations = escSnap.docs
    .map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        level: Number(data.level || 1),
        reason: String(data.reason || ''),
        status: String(data.status || 'open'),
        createdAt: toIso(data.createdAt),
      };
    })
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

  const sla = evaluateIssueSlaLifecycle(issue);
  const reportId = `RPT-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
  const generatedAtIst = formatIstDateTime(new Date().toISOString());
  const includeFullAddress = actor.role !== 'citizen' || issue.citizenId === actor.uid;

  const sections: PdfSectionBlock[] = [
    {
      heading: '1. Complaint Overview',
      rows: [
        { label: 'Complaint Number', value: issue.complaintNumber },
        { label: 'Title', value: issue.title },
        { label: 'Category', value: `${issue.categoryName}${issue.subcategory ? ` (${issue.subcategory})` : ''}` },
        { label: 'Priority & Status', value: `${issue.priority} | ${issue.status}` },
        { label: 'Submitted (IST)', value: formatIstDateTime(issue.createdAt) },
        { label: 'Location', value: formatPermittedLocation(issue, includeFullAddress) },
        { label: 'Assigned Department', value: issue.assignedDepartmentName || 'Awaiting Routing' },
        ...(actor.role !== 'citizen' && issue.assignedOfficerName
          ? [{ label: 'Assigned Officer', value: issue.assignedOfficerName }]
          : []),
      ],
    },
    {
      heading: '2. Complaint Description',
      paragraphs: [issue.description],
    },
    {
      heading: '3. Service Level Agreement (SLA) & Escalations',
      rows: [
        { label: 'SLA Policy', value: `${issue.slaSnapshot?.policyName || 'Default'} (v${issue.slaSnapshot?.version || 1})` },
        { label: 'SLA Status', value: `${sla.breachStatus.toUpperCase()} (${sla.percentConsumed}% consumed)` },
        { label: 'Resolution Deadline', value: formatIstDateTime(sla.resolutionDeadlineAt) },
        {
          label: 'Time Remaining',
          value:
            sla.remainingMs >= 0
              ? formatSlaDuration(sla.remainingMs)
              : `${formatSlaDuration(sla.remainingMs)} overdue`,
        },
        ...(sla.isPaused && sla.pauseReason
          ? [{ label: 'SLA Pause Reason', value: sla.pauseReason }]
          : []),
      ],
      ...(escalations.length > 0
        ? {
            table: {
              headers: ['Level', 'Status', 'Timestamp (IST)', 'Reason'],
              rows: escalations.map((e) => [
                `L${e.level}`,
                e.status,
                formatIstDateTime(e.createdAt),
                e.reason,
              ]),
            },
          }
        : {}),
    },
    {
      heading: '4. Status Timeline',
      table: {
        headers: ['Status', 'Actor', 'Timestamp (IST)', 'Remarks'],
        rows:
          history.length > 0
            ? history.map((h) => [
                h.newStatus,
                `${h.changedByName} (${h.changedByRole})`,
                formatIstDateTime(h.createdAt),
                h.remarks,
              ])
            : [['Submitted', issue.citizenName, formatIstDateTime(issue.createdAt), 'Initial submission']],
      },
    },
    {
      heading: '5. Evidence & Resolution',
      rows: [
        { label: 'Evidence Attachments', value: `${issue.imageUrls?.length || 0} attached media item(s)` },
        ...(issue.imageUrls?.length
          ? issue.imageUrls.map((u, idx) => ({
              label: `Attachment ${idx + 1}`,
              value: u.startsWith('/api/uploads/') ? `Uploaded Evidence (${path.basename(u)})` : u,
            }))
          : []),
        {
          label: 'Resolution Summary',
          value: issue.resolutionDescription || 'Resolution pending',
        },
        ...(issue.resolvedAt
          ? [{ label: 'Resolved At (IST)', value: formatIstDateTime(issue.resolvedAt) }]
          : []),
        ...(typeof issue.resolutionRating === 'number'
          ? [
              {
                label: 'Citizen Feedback',
                value: `${issue.resolutionRating}/5 Stars${issue.resolutionFeedback ? ` — ${issue.resolutionFeedback}` : ''}`,
              },
            ]
          : []),
      ],
    },
  ];

  const buffer = buildCivicPdfDocument({
    reportId,
    title: `Complaint Report: ${issue.complaintNumber}`,
    subtitle: `Generated for ${actor.role.toUpperCase()}`,
    generatedAtIst,
    sections,
  });

  const safeNum = issue.complaintNumber.replace(/[^a-zA-Z0-9_-]/g, '');
  return {
    buffer,
    filename: `CivicTrack-${safeNum || issueId}.pdf`,
    reportId,
  };
}

export async function generateIssueHistoryPdf(params: {
  db: Firestore;
  actor: AuthorityActorContext;
  issueId: string;
}): Promise<{ buffer: Buffer; filename: string; reportId: string }> {
  const { db, actor, issueId } = params;
  if (!isValidFirestoreDocId(issueId)) {
    throw new ReportApiError('Invalid issueId.', 400);
  }

  const issueRef = db.collection('issues').doc(issueId);
  const issueSnap = await issueRef.get();
  if (!issueSnap.exists) {
    throw new ReportApiError('Complaint not found.', 404);
  }
  const issue = mapAdminDocToIssue(issueSnap.id, issueSnap.data() as Record<string, unknown>);
  assertCanAccessIssueForReport(actor, issue);

  const includeInternal = actor.role === 'admin' || actor.role === 'authority';

  const [histSnap, assignSnap, inspSnap, escSnap, appealSnap, notesSnap] = await Promise.all([
    issueRef.collection('history').limit(100).get(),
    db.collection('issue_assignments').where('issueId', '==', issueId).limit(30).get(),
    db.collection('inspections').where('issueId', '==', issueId).limit(30).get(),
    db.collection('escalations').where('issueId', '==', issueId).limit(30).get(),
    db.collection('appeals').where('issueId', '==', issueId).limit(20).get(),
    includeInternal
      ? db.collection('internal_notes').where('issueId', '==', issueId).limit(50).get()
      : Promise.resolve(null),
  ]);

  interface LifecycleEventRow {
    at: string;
    visibility: 'CITIZEN-VISIBLE' | 'AUTHORITY-INTERNAL';
    eventType: string;
    actor: string;
    details: string;
  }

  const events: LifecycleEventRow[] = [
    {
      at: issue.createdAt,
      visibility: 'CITIZEN-VISIBLE',
      eventType: 'Submission',
      actor: issue.citizenName,
      details: `Submitted ${issue.complaintNumber} (${issue.priority}) in ${issue.areaWard}`,
    },
  ];

  for (const d of histSnap.docs) {
    const data = d.data() as Record<string, unknown>;
    events.push({
      at: toIso(data.createdAt),
      visibility: 'CITIZEN-VISIBLE',
      eventType: `Status -> ${String(data.newStatus || '')}`,
      actor: `${String(data.changedByName || 'System')} (${String(data.changedByRole || '')})`,
      details: String(data.remarks || ''),
    });
  }

  for (const d of assignSnap.docs) {
    const data = d.data() as Record<string, unknown>;
    events.push({
      at: toIso(data.assignedAt),
      visibility: 'CITIZEN-VISIBLE',
      eventType: 'Department Assignment',
      actor: String(data.assignedByName || 'Authority'),
      details: `Assigned to ${String(data.departmentName || '')}${
        includeInternal && data.assignedOfficerName ? ` (Officer: ${String(data.assignedOfficerName)})` : ''
      }`,
    });
  }

  for (const d of inspSnap.docs) {
    const data = d.data() as Record<string, unknown>;
    events.push({
      at: toIso(data.completedAt || data.scheduledAt || data.createdAt),
      visibility: includeInternal ? 'AUTHORITY-INTERNAL' : 'CITIZEN-VISIBLE',
      eventType: `Field Inspection (${String(data.status || 'scheduled')})`,
      actor: includeInternal ? String(data.officerName || 'Officer') : 'Municipal Inspection Team',
      details: String(data.findings || data.recommendedNextAction || 'Site inspection logged'),
    });
  }

  for (const d of escSnap.docs) {
    const data = d.data() as Record<string, unknown>;
    events.push({
      at: toIso(data.createdAt),
      visibility: 'CITIZEN-VISIBLE',
      eventType: `SLA Escalation L${Number(data.level || 1)}`,
      actor: String(data.triggeredByName || 'SLA Engine'),
      details: String(data.reason || ''),
    });
  }

  for (const d of appealSnap.docs) {
    const data = d.data() as Record<string, unknown>;
    events.push({
      at: toIso(data.createdAt),
      visibility: 'CITIZEN-VISIBLE',
      eventType: `Citizen Appeal (${String(data.status || 'submitted')})`,
      actor: String(data.citizenName || 'Citizen'),
      details: String(data.reason || ''),
    });
  }

  if (includeInternal && notesSnap) {
    for (const d of notesSnap.docs) {
      const data = d.data() as Record<string, unknown>;
      events.push({
        at: toIso(data.createdAt),
        visibility: 'AUTHORITY-INTERNAL',
        eventType: `Internal Note (${String(data.noteType || 'general')})`,
        actor: String(data.authorName || 'Authority'),
        details: String(data.note || ''),
      });
    }
  }

  events.sort((a, b) => a.at.localeCompare(b.at));

  const reportId = `HST-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
  const buffer = buildCivicPdfDocument({
    reportId,
    title: `Complete Lifecycle History: ${issue.complaintNumber}`,
    subtitle: includeInternal ? 'Authority Complete Audit View' : 'Citizen-Safe Lifecycle View',
    generatedAtIst: formatIstDateTime(new Date().toISOString()),
    sections: [
      {
        heading: '1. Complaint Summary',
        rows: [
          { label: 'Complaint Number', value: issue.complaintNumber },
          { label: 'Title', value: issue.title },
          { label: 'Current Status', value: issue.status },
          { label: 'Visibility Scope', value: includeInternal ? 'Includes Authority Internal Notes' : 'Citizen-Visible Events Only' },
        ],
      },
      {
        heading: '2. Complete Chronological Lifecycle',
        table: {
          headers: ['Timestamp (IST)', 'Visibility', 'Event', 'Actor', 'Details'],
          rows: events.map((e) => [
            formatIstDateTime(e.at),
            e.visibility,
            e.eventType,
            e.actor,
            e.details,
          ]),
        },
      },
    ],
  });

  const safeNum = issue.complaintNumber.replace(/[^a-zA-Z0-9_-]/g, '');
  return {
    buffer,
    filename: `CivicTrack-History-${safeNum || issueId}.pdf`,
    reportId,
  };
}

export async function queryScopedReportIssues(params: {
  db: Firestore;
  actor: AuthorityActorContext;
  filters: ReportFilterInput;
}): Promise<CivicIssue[]> {
  const { db, actor, filters } = params;
  const snap = await db.collection('issues').limit(600).get();
  let issues = snap.docs.map((d) =>
    mapAdminDocToIssue(d.id, d.data() as Record<string, unknown>)
  );

  // Strict role & jurisdiction isolation
  if (actor.role === 'citizen') {
    issues = issues.filter((i) => i.citizenId === actor.uid);
  } else if (actor.role === 'authority') {
    issues = issues.filter((i) => {
      if (actor.organizationId && i.assignedOrganizationId && i.assignedOrganizationId !== actor.organizationId) {
        return false;
      }
      if (actor.authorityLevel === 'field_officer' || actor.authorityLevel === 'officer') {
        return i.assignedAuthorityId === actor.uid || (actor.departmentId && i.assignedDepartmentId === actor.departmentId);
      }
      return !actor.departmentId || !i.assignedDepartmentId || i.assignedDepartmentId === actor.departmentId;
    });
  }

  return issues.filter((issue) => {
    if (filters.dateFrom && issue.createdAt.slice(0, 10) < filters.dateFrom) return false;
    if (filters.dateTo && issue.createdAt.slice(0, 10) > filters.dateTo) return false;
    if (filters.categoryId && filters.categoryId !== 'all' && issue.categoryId !== filters.categoryId) {
      return false;
    }
    if (
      actor.role === 'admin' &&
      filters.departmentId &&
      filters.departmentId !== 'all' &&
      issue.assignedDepartmentId !== filters.departmentId
    ) {
      return false;
    }
    if (filters.priority && filters.priority !== 'all' && issue.priority !== filters.priority) {
      return false;
    }
    if (filters.status && filters.status !== 'all' && issue.status !== filters.status) {
      return false;
    }
    if (filters.slaStatus && filters.slaStatus !== 'all') {
      const sla = evaluateIssueSlaLifecycle(issue);
      if (sla.breachStatus !== filters.slaStatus) return false;
    }
    return true;
  });
}

function projectIssueRow(
  issue: CivicIssue,
  fields: ReportFieldKey[],
  actor: AuthorityActorContext
): Record<string, string | number> {
  const sla = evaluateIssueSlaLifecycle(issue);
  const fullMap: Record<ReportFieldKey, string | number> = {
    complaintNumber: issue.complaintNumber,
    title: issue.title,
    categoryName: issue.categoryName,
    priority: issue.priority,
    status: issue.status,
    createdAtIst: formatIstDateTime(issue.createdAt),
    locationSummary: formatPermittedLocation(issue, actor.role !== 'citizen'),
    assignedDepartmentName: issue.assignedDepartmentName || 'Awaiting Routing',
    assignedOfficerName: actor.role !== 'citizen' ? issue.assignedOfficerName || 'Unassigned' : 'Redacted',
    slaStatus: sla.breachStatus,
    slaDeadlineIst: formatIstDateTime(sla.resolutionDeadlineAt),
    escalationLevel: sla.escalationLevel,
    resolvedAtIst: issue.resolvedAt ? formatIstDateTime(issue.resolvedAt) : 'Pending',
    citizenName: actor.role !== 'citizen' ? issue.citizenName : 'Self',
  };

  const out: Record<string, string | number> = {};
  for (const f of fields) {
    out[f] = fullMap[f];
  }
  return out;
}

export async function previewReportBuilder(params: {
  db: Firestore;
  actor: AuthorityActorContext;
  filters: ReportFilterInput;
}) {
  const permitted = getPermittedFieldsForActor(params.actor);
  const requested = Array.isArray(params.filters.fields) ? params.filters.fields : [];
  const activeFields = permitted.filter((f) => requested.length === 0 || requested.includes(f));
  const finalFields = activeFields.length > 0 ? activeFields : permitted.slice(0, 8);

  const issues = await queryScopedReportIssues(params);
  const sampleRows = issues.slice(0, 15).map((i) => projectIssueRow(i, finalFields, params.actor));
  return {
    estimatedCount: issues.length,
    permittedFields: permitted,
    selectedFields: finalFields,
    sampleRows,
  };
}

function getReportsStorageDir(uploadsDir?: string): string {
  const base = uploadsDir || path.resolve(process.cwd(), 'uploads');
  const dir = path.resolve(base, 'reports');
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

export async function cleanupExpiredReportExports(
  db: Firestore,
  uploadsDir?: string
): Promise<void> {
  try {
    const nowIso = new Date().toISOString();
    const snap = await db.collection('report_exports').limit(100).get();
    const dir = getReportsStorageDir(uploadsDir);
    for (const d of snap.docs) {
      const data = d.data() as Record<string, unknown>;
      const exp = String(data.expiresAt || '');
      if (exp && exp < nowIso) {
        const storedFile = sanitizePlainText(data.storedFile, 160);
        if (storedFile) {
          const p = path.resolve(dir, path.basename(storedFile));
          if (p.startsWith(dir) && fs.existsSync(p)) {
            fs.unlinkSync(p);
          }
        }
        await d.ref.delete();
      }
    }
  } catch {
    // Non-blocking cleanup
  }
}

export async function createReportExportJob(params: {
  db: Firestore;
  actor: AuthorityActorContext;
  actorName: string;
  filters: ReportFilterInput;
  uploadsDir?: string;
}) {
  const { db, actor, actorName, filters, uploadsDir } = params;
  await cleanupExpiredReportExports(db, uploadsDir);

  const format: ReportOutputFormat =
    filters.outputFormat === 'csv' || filters.outputFormat === 'xlsx'
      ? filters.outputFormat
      : 'pdf';
  const permitted = getPermittedFieldsForActor(actor);
  const requested = Array.isArray(filters.fields) ? filters.fields : [];
  const activeFields = permitted.filter((f) => requested.length === 0 || requested.includes(f));
  const finalFields = activeFields.length > 0 ? activeFields : permitted.slice(0, 8);

  const issues = await queryScopedReportIssues({ db, actor, filters });
  const rowsObj = issues.map((i) => projectIssueRow(i, finalFields, actor));
  const headers = [...finalFields];
  const matrix = rowsObj.map((r) => headers.map((h) => r[h] ?? ''));

  const jobId = `exp-${crypto.randomUUID().slice(0, 12)}`;
  const reportType = sanitizePlainText(filters.reportType, 60) || 'civic_complaints_report';
  const safeBase = `CivicTrack-${reportType.replace(/[^a-zA-Z0-9_-]/g, '-')}-${jobId.slice(-6)}`;
  const filename = `${safeBase}.${format}`;
  const storedFile = `${jobId}.${format}`;

  let fileBuf: Buffer;
  let mimeType: string;
  if (format === 'csv') {
    fileBuf = buildSafeCsvBuffer(headers, matrix);
    mimeType = 'text/csv; charset=utf-8';
  } else if (format === 'xlsx') {
    fileBuf = buildXlsxWorkbook([
      {
        name: 'Complaints',
        headers,
        rows: matrix,
      },
      {
        name: 'Metadata',
        headers: ['Property', 'Value'],
        rows: [
          ['Report Type', reportType],
          ['Generated By Role', actor.role],
          ['Generated At (IST)', formatIstDateTime(new Date().toISOString())],
          ['Record Count', issues.length],
        ],
      },
    ]);
    mimeType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  } else {
    fileBuf = buildCivicPdfDocument({
      reportId: jobId.toUpperCase(),
      title: `CivicTrack Report: ${reportType.replace(/_/g, ' ')}`,
      subtitle: `Role: ${actor.role.toUpperCase()} | Records: ${issues.length}`,
      generatedAtIst: formatIstDateTime(new Date().toISOString()),
      sections: [
        {
          heading: 'Report Summary & Applied Filters',
          rows: [
            { label: 'Report Type', value: reportType },
            { label: 'Record Count', value: String(issues.length) },
            { label: 'Date Range', value: `${filters.dateFrom || 'Any'} to ${filters.dateTo || 'Present'}` },
            { label: 'Priority / Status', value: `${filters.priority || 'All'} / ${filters.status || 'All'}` },
          ],
        },
        {
          heading: 'Complaint Records',
          table: {
            headers: headers.slice(0, 6),
            rows: matrix.slice(0, 200).map((r) => r.slice(0, 6).map(String)),
          },
        },
      ],
    });
    mimeType = 'application/pdf';
  }

  const dir = getReportsStorageDir(uploadsDir);
  const targetPath = path.resolve(dir, storedFile);
  fs.writeFileSync(targetPath, fileBuf);

  const nowIso = new Date().toISOString();
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

  const batch = db.batch();
  batch.set(db.collection('report_exports').doc(jobId), {
    id: jobId,
    ownerUid: actor.uid,
    ownerRole: actor.role,
    reportType,
    format,
    filename,
    storedFile,
    mimeType,
    recordCount: issues.length,
    status: 'completed',
    expiresAt,
    createdAt: nowIso,
  });

  batch.set(db.collection('audit_logs').doc(), {
    userId: actor.uid,
    actorName: sanitizePlainText(actorName, 120) || 'User',
    action: 'generate_report_export',
    entityType: 'report_export',
    entityId: jobId,
    details: `${reportType} (${format.toUpperCase()}, ${issues.length} records)`,
    createdAt: FieldValue.serverTimestamp(),
  });
  await batch.commit();

  return {
    jobId,
    status: 'completed' as const,
    format,
    filename,
    recordCount: issues.length,
    expiresAt,
    downloadUrl: `/api/reports/downloads/${jobId}`,
    createdAt: nowIso,
  };
}

export async function listUserReportExports(db: Firestore, uid: string) {
  const snap = await db
    .collection('report_exports')
    .where('ownerUid', '==', uid)
    .limit(30)
    .get();
  return snap.docs
    .map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        jobId: d.id,
        reportType: String(data.reportType || ''),
        format: String(data.format || 'pdf'),
        filename: String(data.filename || ''),
        recordCount: Number(data.recordCount ?? 0),
        status: String(data.status || 'completed'),
        expiresAt: String(data.expiresAt || ''),
        createdAt: String(data.createdAt || ''),
        downloadUrl: `/api/reports/downloads/${d.id}`,
      };
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function resolveExportDownloadFile(params: {
  db: Firestore;
  actor: AuthorityActorContext;
  jobId: string;
  uploadsDir?: string;
}): Promise<{ filePath: string; filename: string; mimeType: string }> {
  const { db, actor, jobId, uploadsDir } = params;
  if (!isValidFirestoreDocId(jobId)) {
    throw new ReportApiError('Invalid export job ID.', 400);
  }
  const snap = await db.collection('report_exports').doc(jobId).get();
  if (!snap.exists) {
    throw new ReportApiError('Export job not found or expired.', 404);
  }
  const data = snap.data() as Record<string, unknown>;
  if (data.ownerUid !== actor.uid && actor.role !== 'admin') {
    throw new ReportApiError('Access denied: you cannot download another user’s export.', 403);
  }
  const expiresAt = String(data.expiresAt || '');
  if (expiresAt && expiresAt < new Date().toISOString()) {
    throw new ReportApiError('Export download link has expired. Please regenerate.', 410);
  }
  const dir = getReportsStorageDir(uploadsDir);
  const storedFile = path.basename(String(data.storedFile || ''));
  const filePath = path.resolve(dir, storedFile);
  if (!filePath.startsWith(dir) || !fs.existsSync(filePath)) {
    throw new ReportApiError('Export file is no longer available on disk.', 404);
  }
  return {
    filePath,
    filename: String(data.filename || storedFile),
    mimeType: String(data.mimeType || 'application/octet-stream'),
  };
}

export async function revokeExportDownload(params: {
  db: Firestore;
  actor: AuthorityActorContext;
  jobId: string;
  uploadsDir?: string;
}): Promise<void> {
  const { db, actor, jobId, uploadsDir } = params;
  if (!isValidFirestoreDocId(jobId)) {
    throw new ReportApiError('Invalid export job ID.', 400);
  }
  const ref = db.collection('report_exports').doc(jobId);
  const snap = await ref.get();
  if (!snap.exists) {
    throw new ReportApiError('Export job not found.', 404);
  }
  const data = snap.data() as Record<string, unknown>;
  if (data.ownerUid !== actor.uid && actor.role !== 'admin') {
    throw new ReportApiError('Access denied.', 403);
  }
  const dir = getReportsStorageDir(uploadsDir);
  const storedFile = path.basename(String(data.storedFile || ''));
  const filePath = path.resolve(dir, storedFile);
  if (filePath.startsWith(dir) && fs.existsSync(filePath)) {
    fs.unlinkSync(filePath);
  }
  await ref.delete();
}
