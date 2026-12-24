import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { getAdminFirestore } from '../services/adminFirestore';

dotenv.config({ path: path.resolve(process.cwd(), '.env.local') });
dotenv.config();

const BACKUP_COLLECTIONS = [
  'users',
  'organizations',
  'departments',
  'jurisdiction_routing_rules',
  'issues',
  'issue_history',
  'issue_resolutions',
  'issue_verifications',
  'citizen_appeals',
  'sla_policies',
  'sla_policy_versions',
  'audit_logs',
] as const;

async function main() {
  const isExport = process.argv.includes('--export');
  const db = getAdminFirestore();
  if (!db) {
    console.error(
      'Firestore Admin SDK not configured. Set FIREBASE_SERVICE_ACCOUNT_JSON or GOOGLE_APPLICATION_CREDENTIALS.'
    );
    process.exit(1);
  }

  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const outDir = path.resolve(process.cwd(), 'backups', `firestore-${stamp}`);
  if (isExport) {
    fs.mkdirSync(outDir, { recursive: true });
  }

  const summary: Record<string, number> = {};
  for (const col of BACKUP_COLLECTIONS) {
    const snap = await db.collection(col).limit(5000).get();
    summary[col] = snap.size;
    if (isExport) {
      const records = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      fs.writeFileSync(path.join(outDir, `${col}.json`), JSON.stringify(records, null, 2));
    }
  }

  console.log(
    JSON.stringify(
      {
        mode: isExport ? 'export' : 'dry-run',
        outputDirectory: isExport ? outDir : null,
        collections: summary,
      },
      null,
      2
    )
  );
}

void main();
