# PaperScout

Research discovery workspace under active development. See DEVELOPMENT_CHECKLIST.md for acceptance status and REQUIREMENTS.md for the full brief.

## Local development

The application files belong directly in the repository root, including package.json, src/, public/, supabase/ and .github/. Run the following commands from that root; no nested paperscout or paperscout-v2 directory is required.

Use Node 20 or newer. Run npm ci, copy .env.example to .env.local, then npm run dev. The unconfigured public preview uses 120 genuine records from the legacy 7 October 2026 catalogue. Profile and library changes in this preview last only for the current visit.

Run npm run build for the production bundle, npm test for provider/export tests and npm run typecheck for TypeScript checks.

## Connected deployment

Create a Supabase project and apply supabase/migrations in numerical order using the SQL editor or migration tooling. Set VITE_SUPABASE_URL and the public anonymous API key before building. Configure email confirmation, SMTP delivery, Google and GitHub providers, the site URL and redirect allowlist in Auth. Redirect destinations are /auth/callback and /auth/recover. Test each provider and email flow against your deployed domain.

Deploy dist to an HTTPS static host with SPA fallback to index.html. The browser sends the signed-in access token to PostgREST. Private data policies reside in PostgreSQL. Read ARCHITECTURE.md before changing access boundaries.

Run npm run ingest with server-only SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY. The scheduled workflow in .github/workflows/ingestion.yml reads these secrets. Configure provider contact emails and keys. Shared query consolidation, ingestion leases, retries and checkpoints avoid per-user duplicate fetches.

## Database verification

On a disposable PostgreSQL instance, apply supabase/tests/auth_stub.sql, both migrations, then supabase/tests/workspace.sql with psql -v ON_ERROR_STOP=1. The test creates synthetic users and checks policy boundaries and RPC behavior inside a rolled-back transaction. Never apply the stub to a hosted Supabase project.

## Deployment and operating limits

The current implementation uses React/Vite and Supabase. It requires a static host, database and scheduled Node worker. Costs depend on database storage, Auth/email volume, worker runs and provider quotas. Measure these before estimating a monthly budget.

The production bundle and 26 unit tests pass. Hosted Auth, network provider calls, browser viewport checks and PostgreSQL policy tests remain unverified in this sandbox. Socket creation is denied. A standalone PostgreSQL attempt failed an isolation assertion and cannot establish the behavior of a normal server. Treat policy acceptance as pending.

Import, semantic embeddings, optional AI analysis, delivery of email digests, PWA offline synchronization, full admin management, saved-search editing and full citation-style conformance still require implementation or acceptance work. The currently exposed /import page reports development status. Core accounts require service configuration. The project is incomplete.

The terrain image renders Matplotlib's Jacksboro fault elevation sample with 20 m contours. Legacy source and citation utilities retain the original MIT licence.
