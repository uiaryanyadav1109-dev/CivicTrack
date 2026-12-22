import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import os from 'os';
import path from 'path';
import {
  buildCivicPdfDocument,
  buildSafeCsvBuffer,
  buildXlsxWorkbook,
  escapeSpreadsheetCell,
} from './services/reportExportEngine';
import {
  createReportExportJob,
  generateIndividualIssuePdf,
  generateIssueHistoryPdf,
  previewReportBuilder,
  ReportApiError,
  resolveExportDownloadFile,
  revokeExportDownload,
} from './services/reportService';

function createMockReportFirestore(initialDocs?: Record<string, Record<string, unknown>>) {
  const store = new Map<string, Record<string, unknown>>(
    Object.entries(initialDocs || {}).map(([k, v]) => [k, { ...v }])
  );
  let autoId = 1;

  const makeDocRef = (docPath: string) => ({
    id: docPath.split('/').pop() || '',
    path: docPath,
    async get() {
      const data = store.get(docPath);
      return {
        id: docPath.split('/').pop() || '',
        exists: Boolean(data),
        data: () => (data ? { ...data } : undefined),
      };
    },
    async delete() {
      store.delete(docPath);
    },
    collection(sub: string) {
      return makeCollection(`${docPath}/${sub}`);
    },
  });

  const makeCollection = (colPath: string) => {
    const filters: Array<{ field: string; value: unknown }> = [];
    const buildQuery = () => ({
      where(field: string, _op: string, value: unknown) {
        filters.push({ field, value });
        return buildQuery();
      },
      limit() {
        return buildQuery();
      },
      async get() {
        const docs: Array<{
          id: string;
          ref: ReturnType<typeof makeDocRef>;
          data: () => Record<string, unknown>;
        }> = [];
        for (const [key, val] of store.entries()) {
          if (!key.startsWith(`${colPath}/`)) continue;
          const rest = key.slice(colPath.length + 1);
          if (rest.includes('/')) continue;
          if (filters.every((f) => val[f.field] === f.value)) {
            docs.push({ id: rest, ref: makeDocRef(key), data: () => ({ ...val }) });
          }
        }
        return { empty: docs.length === 0, docs };
      },
    });

    return {
      doc(docId?: string) {
        const id = docId || `auto-${autoId++}`;
        return makeDocRef(`${colPath}/${id}`);
      },
      ...buildQuery(),
    };
  };

  const db = {
    collection: (name: string) => makeCollection(name),
    batch() {
      const ops: Array<() => void> = [];
      return {
        set(ref: ReturnType<typeof makeDocRef>, data: Record<string, unknown>) {
          ops.push(() => store.set(ref.path, { ...data }));
        },
        async commit() {
          for (const op of ops) op();
        },
      };
    },
  };

  return { db: db as unknown as import('firebase-admin/firestore').Firestore, store };
}

test('buildCivicPdfDocument generates valid multi-page PDF 1.4 with Hindi/Bengali sanitization', () => {
  const longText = 'Pothole near Bandel station. '.repeat(140);
  const buf = buildCivicPdfDocument({
    reportId: 'RPT-TEST1234',
    title: 'Test Complaint Report (हिन्दी / বাংলা)',
    subtitle: 'CivicTrack India',
    generatedAtIst: '22 Dec 2026, 06:30 PM IST',
    sections: [
      {
        heading: 'Long Description Pagination Test',
        paragraphs: [longText],
      },
      {
        heading: 'Timeline Table',
        table: {
          headers: ['Status', 'Actor', 'Remarks'],
          rows: Array.from({ length: 30 }).map((_, i) => [
            'In Progress',
            `Officer ${i + 1}`,
            'Inspection logged on site.',
          ]),
        },
      },
    ],
  });

  const text = buf.toString('latin1');
  assert.ok(text.startsWith('%PDF-1.4'));
  assert.ok(text.includes('%%EOF'));
  assert.ok(text.includes('Page 1 of '));
  assert.ok(text.includes('Page 2 of '));
});

test('buildSafeCsvBuffer and buildXlsxWorkbook prevent spreadsheet formula injection', () => {
  assert.equal(escapeSpreadsheetCell('=CMD("calc")'), "'=CMD(\"calc\")");
  assert.equal(escapeSpreadsheetCell('+1+1'), "'+1+1");
  assert.equal(escapeSpreadsheetCell('@SUM(A1:A2)'), "'@SUM(A1:A2)");

  const csv = buildSafeCsvBuffer(['Title', 'Remarks'], [['=HYPERLINK("bad")', 'Normal text']]);
  assert.ok(csv.toString('utf8').includes("'=HYPERLINK"));

  const xlsx = buildXlsxWorkbook([
    { name: 'Complaints', headers: ['Complaint', 'Formula'], rows: [['CT-2026-001', '=1+1']] },
  ]);
  // ZIP magic bytes PK\x03\x04
  assert.equal(xlsx[0], 0x50);
  assert.equal(xlsx[1], 0x4b);
  assert.equal(xlsx[2], 0x03);
  assert.equal(xlsx[3], 0x04);
});

test('Individual & History PDFs enforce cross-user denial and strip internal notes for citizens', async () => {
  const { db } = createMockReportFirestore({
    'issues/issue-1': {
      id: 'issue-1',
      complaintNumber: 'CT-2026-100001',
      title: 'Broken culvert cover',
      description: 'Open culvert near market lane.',
      categoryId: 'drainage-waterlogging',
      categoryName: 'Drainage',
      citizenId: 'cit-owner',
      citizenName: 'Aryan Yadav',
      latitude: 22.92,
      longitude: 88.37,
      locationAddress: 'Market Lane, Bandel',
      areaWard: 'Ward 3',
      priority: 'High',
      status: 'In Progress',
      assignedDepartmentId: 'dept-water',
      assignedDepartmentName: 'Water & Drainage',
      supportCount: 2,
      imageUrls: ['/api/uploads/11111111-1111-4111-8111-111111111111.webp'],
      citizenVerified: false,
      isDemoSeed: false,
      createdAt: '2026-12-20T10:00:00.000Z',
      updatedAt: '2026-12-20T12:00:00.000Z',
    },
    'internal_notes/note-1': {
      issueId: 'issue-1',
      authorName: 'Dept Head',
      noteType: 'internal',
      note: 'SECRET_INTERNAL_CONTRACTOR_MEMO',
      createdAt: '2026-12-20T11:00:00.000Z',
    },
  });

  // Cross-user citizen denial
  await assert.rejects(
    () =>
      generateIndividualIssuePdf({
        db,
        actor: { uid: 'cit-other', role: 'citizen', isActive: true },
        issueId: 'issue-1',
      }),
    ReportApiError
  );

  // Owner citizen gets PDF without internal notes
  const citizenHist = await generateIssueHistoryPdf({
    db,
    actor: { uid: 'cit-owner', role: 'citizen', isActive: true },
    issueId: 'issue-1',
  });
  assert.ok(citizenHist.buffer.toString('latin1').startsWith('%PDF-1.4'));
  assert.equal(citizenHist.buffer.toString('latin1').includes('SECRET_INTERNAL_CONTRACTOR_MEMO'), false);

  // Authority gets complete history including internal notes
  const authHist = await generateIssueHistoryPdf({
    db,
    actor: {
      uid: 'auth-1',
      role: 'authority',
      departmentId: 'dept-water',
      organizationVerified: true,
      isActive: true,
    },
    issueId: 'issue-1',
  });
  assert.ok(authHist.buffer.toString('latin1').includes('SECRET_INTERNAL_CONTRACTOR_MEMO'));
});

test('Report Builder export creates real downloadable file, enforces ownership, and supports revocation', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ct-reports-'));
  const { db } = createMockReportFirestore({
    'issues/issue-a': {
      id: 'issue-a',
      complaintNumber: 'CT-2026-200001',
      title: 'Dark lane streetlight',
      description: 'Three poles dark.',
      categoryId: 'streetlights',
      categoryName: 'Streetlights',
      citizenId: 'cit-a',
      citizenName: 'Citizen A',
      latitude: 22.9,
      longitude: 88.3,
      locationAddress: 'Lane 1',
      areaWard: 'Ward 1',
      priority: 'Medium',
      status: 'Submitted',
      supportCount: 0,
      imageUrls: [],
      citizenVerified: false,
      isDemoSeed: false,
      createdAt: '2026-12-20T10:00:00.000Z',
      updatedAt: '2026-12-20T10:00:00.000Z',
    },
  });

  const preview = await previewReportBuilder({
    db,
    actor: { uid: 'cit-a', role: 'citizen', isActive: true },
    filters: { outputFormat: 'xlsx' },
  });
  assert.equal(preview.estimatedCount, 1);

  const job = await createReportExportJob({
    db,
    actor: { uid: 'cit-a', role: 'citizen', isActive: true },
    actorName: 'Citizen A',
    filters: { reportType: 'my_complaints', outputFormat: 'xlsx' },
    uploadsDir: tmpDir,
  });
  assert.equal(job.recordCount, 1);

  const resolved = await resolveExportDownloadFile({
    db,
    actor: { uid: 'cit-a', role: 'citizen', isActive: true },
    jobId: job.jobId,
    uploadsDir: tmpDir,
  });
  assert.ok(fs.existsSync(resolved.filePath));

  // Cross-user download denied
  await assert.rejects(
    () =>
      resolveExportDownloadFile({
        db,
        actor: { uid: 'cit-b', role: 'citizen', isActive: true },
        jobId: job.jobId,
        uploadsDir: tmpDir,
      }),
    ReportApiError
  );

  // Revoke removes file and job
  await revokeExportDownload({
    db,
    actor: { uid: 'cit-a', role: 'citizen', isActive: true },
    jobId: job.jobId,
    uploadsDir: tmpDir,
  });
  assert.equal(fs.existsSync(resolved.filePath), false);
});
