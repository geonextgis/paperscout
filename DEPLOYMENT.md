# Deployment runbook

The checkout contains a Vite/React frontend, Supabase SQL migrations and a separate Node ingestion worker. Start with a staging deployment. The complete feature specification is still in progress; DEVELOPMENT_CHECKLIST.md is the acceptance record.

## Release gates

Before enabling real accounts, verify:

- Both database suites pass on a disposable PostgreSQL instance; repeat hosted isolation checks with two genuine Auth accounts.
- Email verification, password login/reset, magic links, Google/GitHub OAuth, refresh, sign-out, personal export and deletion pass against the staging domain.
- Library, collections, tags, notes and reading changes persist after reload and remain invisible to the other account.
- Direct navigation to /workspace, /login and Auth callbacks works, and static assets and preview JSON load correctly.
- Browser checks cover mobile, tablet, desktop, keyboard access and error states.
- A manual ingestion run succeeds with actual provider configuration; verify partial failures, deduplication and synchronization status.

The local SQL suites now pass on PostgreSQL 17.5. Hosted/browser/provider checks remain outstanding. A passing build alone does not satisfy these gates.

## Frontend on Vercel

1. Import the repository and select its root directory, containing package.json. Use Node 22.12 or newer within the 22 series (the Docker and CI configuration use Node 22).
2. The checked-in vercel.json selects Vite, builds with npm run build and serves dist. Its SPA rewrite supports direct application URLs; static assets must also be smoke-tested on staging.
3. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY for the intended environment before building. Use the project's public anonymous key. Never expose the service-role key through a VITE_ variable.
4. Redeploy after changing frontend environment variables; these values are embedded at build time.
5. Attach the production domain and configure Auth against that exact HTTPS origin after staging acceptance.

Without Supabase configuration the app remains a public preview; preview library changes are temporary. Vercel deployment and the checked-in routing configuration have not been exercised against a hosted deployment yet.

Reference: https://vercel.com/docs/frameworks/frontend/vite

## Supabase

Create a separate staging project first. Apply supabase/migrations/001_workspace.sql then 002_ingestion.sql using the SQL editor or your migration workflow. Do not apply supabase/tests/auth_stub.sql to Supabase: hosted Auth supplies those objects.

Set the Auth site URL to your frontend origin. Allow the full /auth/callback and /auth/recover URLs for staging and production as appropriate; avoid broad production wildcards. Enable Google/GitHub providers and configure each provider's Supabase callback URL. Configure SMTP and confirmation/recovery email delivery. Verify callback links in the browser that started the PKCE flow.

Reference: https://supabase.com/docs/guides/auth/redirect-urls

## Automated ingestion

The frontend host does not run ingestion. The separate .github/workflows/ingestion.yml workflow uses Node 24, runs every three hours, and is gated by repository variable INGESTION_ENABLED=true. SYNC_INTERVAL_HOURS defaults to 24 for each consolidated source query.

In Supabase Project Settings > API Keys, create a secret API key (sb_secret_...). Set GitHub repository Settings > Secrets and variables > Actions secrets SUPABASE_URL and SUPABASE_SECRET_KEY. The workflow and worker now require SUPABASE_SECRET_KEY and no longer read SUPABASE_SERVICE_ROLE_KEY. Replace the legacy worker secret in local environments too. Never use a publishable key for ingestion or expose this privileged secret through a VITE_ variable. The worker sends it only in the apikey header, not as a JWT bearer token. See [Supabase API keys](https://supabase.com/docs/guides/getting-started/api-keys).

Configure applicable CROSSREF_MAILTO, SEMANTIC_SCHOLAR_API_KEY, OPENALEX_API_KEY and UNPAYWALL_EMAIL secrets. Set optional SYNC_SOURCES and PUBLISHER_RSS_URLS repository variables. Consult .env.example and scripts/ingest.ts for supported settings. Do not print credentials in workflow logs. After a successful manual run, remove the obsolete GitHub Actions secret; retire the underlying legacy key only after checking other consumers, including the frontend's separately configured anonymous key.

Run the workflow manually before relying on scheduling. Verify ingestion_runs status and ingestion_checkpoints, fresh catalogue records, provider provenance and deduplication. Keep the workflow disabled until the staging project and credentials are ready.

## Repeatable database checks

Use a dedicated empty PostgreSQL cluster with PostgreSQL client tools installed. The bootstrap creates cluster-wide test roles and a synthetic auth schema; never point this command at a shared cluster or application database.

```bash
TEST_DATABASE_URL=postgresql://scout:testing@localhost:5432/scout npm run test:db
```

The command applies the stub, both migrations and both test suites, stopping at the first SQL error. On that same disposable database, rerun only the transaction-isolated test fixtures with:

```bash
TEST_DATABASE_URL=postgresql://scout:testing@localhost:5432/scout npm run test:db -- --migrated
```

Set PSQL_BIN when psql is not on PATH. The test URL is deliberately separate from application credentials. CI uses a fresh PostgreSQL 17 service. CI execution on GitHub remains to be verified.

## Docker alternative

Build from the repository root, supplying only public build arguments:

```bash
docker build \
  --build-arg VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co \
  --build-arg VITE_SUPABASE_ANON_KEY=YOUR_PUBLIC_ANON_KEY \
  -t paperscout .
docker run --rm -p 8080:80 paperscout
```

The image serves dist through Nginx with SPA fallback. Terminate HTTPS at your hosting proxy. The database and ingestion worker remain separate. The Docker image has not yet been built and smoke-tested in this session.

## Operations and outstanding work

Configure database backups, restore verification, frontend error monitoring, ingestion failure alerts, provider quota monitoring and secret rotation before launch. Set spending limits according to measured database storage, Auth/email volume and worker usage; no validated operating-cost estimate is available yet.

Imports, semantic embeddings/search, optional AI analysis, email digests, offline synchronization and full admin controls remain unfinished. Citation formatting needs conformance testing. The existing policy and terms pages require operator-specific contact, retention and service details before launch.
