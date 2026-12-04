import {spawnSync} from 'node:child_process';

// Deliberately separate from application credentials: this must be disposable.
if (!process.env.TEST_DATABASE_URL) {
  console.error('Set TEST_DATABASE_URL to a disposable PostgreSQL database. Never use your hosted application database.');
  process.exit(1);
}
const args = process.argv.slice(2);
if (args.some(arg => arg !== '--migrated')) {
  console.error('Usage: npm run test:db -- [--migrated]');
  process.exit(1);
}
const files = [
  ...(!args.includes('--migrated') ? [
    'supabase/tests/auth_stub.sql',
    'supabase/migrations/001_workspace.sql',
    'supabase/migrations/002_ingestion.sql',
  ] : []),
  'supabase/tests/workspace.sql',
  'supabase/tests/isolation.sql',
];
const result = spawnSync(process.env.PSQL_BIN || 'psql', [
  '-X', '--dbname', process.env.TEST_DATABASE_URL, '-v', 'ON_ERROR_STOP=1', ...files.flatMap(file => ['-f', file]),
], {stdio: 'inherit', env: process.env});
if (result.error) console.error('Unable to run psql. Install PostgreSQL client tools or set PSQL_BIN.');
process.exit(result.status ?? 1);
