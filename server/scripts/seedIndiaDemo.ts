import fs from 'fs';
import path from 'path';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getFirestore, Timestamp } from 'firebase-admin/firestore';
import {
  generateSyntheticIndiaComplaints,
  generateSyntheticIndiaUsers,
  INDIA_DEMO_DATASET_METADATA,
} from '../../src/utils/indiaDemoDataset';

function readProjectId(): string {
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as { projectId?: string };
      if (parsed.projectId) return parsed.projectId;
    }
  } catch {
    // Ignore
  }
  return process.env.FIREBASE_PROJECT_ID || '';
}

async function main() {
  if (process.env.NODE_ENV === 'production') {
    console.error('[Seed Guard] Refusing to run demo seed/cleanup in NODE_ENV=production.');
    process.exit(1);
  }

  const args = new Set(process.argv.slice(2));
  const isCleanup = args.has('--cleanup');
  const confirmCleanup = args.has('--confirm-demo-cleanup');
  const isSeed = args.has('--seed');
  const isDryRun = !isSeed && !isCleanup;

  const users = generateSyntheticIndiaUsers();
  const allSyntheticUsers = [
    ...users.citizens,
    ...users.authorityOfficers,
    ...users.fieldOfficers,
    ...users.departmentHeads,
  ];
  const complaints = generateSyntheticIndiaComplaints(180);

  console.log('=== CivicTrack India Synthetic Dataset Summary ===');
  console.log(JSON.stringify(INDIA_DEMO_DATASET_METADATA, null, 2));

  if (isDryRun) {
    console.log(
      `[Dry Run] Ready to seed ${allSyntheticUsers.length} synthetic users (@example.com) and ${complaints.length} synthetic complaints (isDemoSeed=true).`
    );
    console.log('Run with --seed (and GOOGLE_APPLICATION_CREDENTIALS configured) to write idempotently to Firestore.');
    return;
  }

  if (isCleanup && !confirmCleanup) {
    console.error(
      '[Seed Cleanup Guard] Pass --confirm-demo-cleanup alongside --cleanup to delete synthetic (isDemoSeed=true) records.'
    );
    process.exit(1);
  }

  if (!process.env.GOOGLE_APPLICATION_CREDENTIALS) {
    console.error(
      '[Seed Error] GOOGLE_APPLICATION_CREDENTIALS is required for live Firestore Admin writes. Use --dry-run to preview locally.'
    );
    process.exit(1);
  }

  const projectId = readProjectId();
  const app = getApps().length ? getApps()[0] : initializeApp(projectId ? { projectId } : undefined);
  const db = getFirestore(app);

  if (isCleanup) {
    let deletedUsers = 0;
    let deletedIssues = 0;

    const demoUsersSnap = await db.collection('users').where('isDemoSeed', '==', true).get();
    for (const docSnap of demoUsersSnap.docs) {
      await docSnap.ref.delete();
      deletedUsers++;
    }

    const demoIssuesSnap = await db.collection('issues').where('isDemoSeed', '==', true).get();
    for (const docSnap of demoIssuesSnap.docs) {
      await docSnap.ref.delete();
      deletedIssues++;
    }

    console.log(`[Cleanup Complete] Removed ${deletedUsers} synthetic users and ${deletedIssues} synthetic complaints.`);
    return;
  }

  let seededUsers = 0;
  let skippedRealUsers = 0;

  for (const user of allSyntheticUsers) {
    const ref = db.collection('users').doc(user.uid);
    const existing = await ref.get();
    if (existing.exists && existing.data()?.isDemoSeed !== true) {
      skippedRealUsers++;
      continue;
    }
    await ref.set(
      {
        uid: user.uid,
        fullName: user.fullName,
        role: user.role,
        authorityLevel: user.authorityLevel ?? null,
        departmentId: user.departmentId ?? null,
        organizationName: user.organizationName ?? null,
        isActive: true,
        isDemoSeed: true,
        createdAt: Timestamp.fromDate(new Date(user.createdAt)),
        updatedAt: Timestamp.fromDate(new Date(user.updatedAt)),
      },
      { merge: true }
    );
    seededUsers++;
  }

  let seededComplaints = 0;
  let skippedRealComplaints = 0;

  for (const issue of complaints) {
    const ref = db.collection('issues').doc(issue.id);
    const existing = await ref.get();
    if (existing.exists && existing.data()?.isDemoSeed !== true) {
      skippedRealComplaints++;
      continue;
    }
    await ref.set(
      {
        ...issue,
        createdAt: Timestamp.fromDate(new Date(issue.createdAt)),
        updatedAt: Timestamp.fromDate(new Date(issue.updatedAt)),
        resolvedAt: issue.resolvedAt ? Timestamp.fromDate(new Date(issue.resolvedAt)) : null,
      },
      { merge: true }
    );
    seededComplaints++;
  }

  console.log(
    `[Seed Complete] Users seeded: ${seededUsers} (skipped non-demo: ${skippedRealUsers}) | Complaints seeded: ${seededComplaints} (skipped non-demo: ${skippedRealComplaints}).`
  );
}

main().catch((err) => {
  console.error('[Seed Error]', err instanceof Error ? err.message : err);
  process.exit(1);
});
