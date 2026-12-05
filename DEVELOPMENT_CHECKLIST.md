# Development checklist

Overall mandatory milestones verified: 1/22 (5%). Tasks marked in progress have pending acceptance checks. Per-item requirements and detailed UI controls are enumerated in the referenced REQUIREMENTS.md sections.

| ID | Priority | Depends | Status | Acceptance criteria |
|---|---|---|---|---|
| A01 | P0 | — | [x] | Audit legacy, document reuse, establish plan and persistent agent instructions (§1,24). See ARCHITECTURE.md and AGENTS.md. |
| A02 | P0 | A01 | [ ] In progress | Responsive public landing, dashboard preview, privacy, terms, contact, navigation, system/manual themes (§3–4). |
| A03 | P0 | A01 | [ ] In progress | Migrations support shared provenance, authors, journals, embeddings, private relational library, memberships, profiles, preferences and jobs (§21). |
| A04 | P0 | A03 | [ ] In progress | Password, verification, recovery, OAuth providers, magic link and sign-out work with configured Auth (§5). |
| A05 | P0 | A03 | [ ] In progress | Two-user tests prove isolation, administrator authorization and authenticated export/deletion (§5,22). |
| A06 | P1 | A04 | [ ] In progress | Multiple editable research profiles capture all onboarding criteria and drive independent feeds (§6). |
| A07 | P1 | A01 | [ ] In progress | Normalized source adapters preserve provenance, DOI, dates, authors, abstract, OA, references, corrections and identifiers when available (§8). |
| A08 | P1 | A07 | [ ] In progress | Scheduled incremental ingestion consolidates user queries, handles pagination, retries, rate limits, job status, refresh and partial failures (§9). |
| A09 | P1 | A03,A07 | [ ] In progress | Weighted recommendations explain signals, expose negative feedback and support keyword fallback plus embedding similarity (§10). |
| A10 | P1 | A09 | [ ] In progress | All eight dashboard views, selectable layouts, switchable profiles and reader actions function (§7,11,18). |
| A11 | P1 | A03 | [ ] In progress | Save, favourite, prioritize, annotate, update reading status/history and bulk manage a private library (§12). |
| A12 | P1 | A11 | [ ] In progress | Nested, ordered, editable collections and coloured tags support many-to-many membership, filtering and safe deletion (§12). |
| A13 | P1 | A07,A11 | [ ] In progress | DOI, URL, BibTeX and RIS imports add real records and handle duplicate imports (§12). |
| A14 | P1 | A07,A09 | [ ] In progress | Indexed boolean, phrase, semantic and filtered searches paginate, debounce and persist searches and alerts (§13). |
| A15 | P1 | A06,A07 | [ ] In progress | Journal/author lookup, identifier-based following and publication history (§14). |
| A16 | P1 | A08,A09 | [ ] In progress | Deduplicated daily/weekly alerts and personalized digests honour categories, threshold and unsubscribe (§16). |
| A17 | P1 | A07 | [ ] In progress | Five citation interchange formats, five formatted styles, bulk and collection exports (§17). |
| A18 | P1 | A10 | [ ] In progress | Mobile navigation, keyboard palette, accessible controls, desktop detail panel and no overflow at three viewports (§18–19,23). |
| A19 | P1 | A18 | [ ] In progress | Installable PWA, offline public metadata and isolated or cleared private cache (§19). |
| A20 | P0 | A05,A08 | [ ] In progress | Restricted admin health, user and ingestion management with audit trail; validate request boundaries (§22). |
| A21 | P0 | A02–A20 | [ ] In progress | Unit, integration, policy, e2e, responsive, build, type, lint, security and performance checks (§25). |
| A22 | P1 | A21 | [ ] In progress | README, deployment instructions, environment, Docker, CI, costs and known limitations (§20,25). |
| O01 | Optional | A07 | [ ] | Configurable local/external abstract assistant identifies supporting papers (§15). |
| O02 | Optional | A16 | [ ] | Email and browser push integration delivers opt-in alerts (§16). |
| O03 | Optional | A17 | [ ] | Zotero account integration (§17). |

## Repository layout correction

- [x] R01 — Verified 2026-12-04: application files are directly in the Git root /beegfs/halder/GITHUB/PROJECT/paperscout. Verified with git rev-parse --show-toplevel and root source/workflow inspection. No relocation was required in this session; earlier blocked-path notes were stale.

## Latest verification and handoff

The application entry point and interrupted Workspace rendering were completed. npm run build and npm test pass, including TypeScript and 26 export/provider/ingestion tests. No additional full milestone meets its acceptance criteria yet.

Ordinary PostgreSQL 17.5 now passes both database suites, including cross-user isolation; the previous standalone-mode failure did not reproduce. Hosted Auth/provider credentials, browser viewport acceptance, imports, vectors, optional assistant, offline synchronization and full admin controls remain unfinished or unverified. Next complete hosted Auth acceptance and browser end-to-end/mobile checks. CI is configured but has not run on GitHub in this session. Development uses Vite/React instead of recommended Next.js.

## Production readiness work — 2026-12-04

- [x] SEC01 — Verified (P0; A05/A21): reproduce database isolation acceptance on a normal disposable PostgreSQL server; fix failures and expand cross-user mutation, export and role tests. Verified: original workspace suite and new supabase/tests/isolation.sql pass on ordinary PostgreSQL 17.5, with fail-fast psql. Covers all ten private tables, blocked cross-account mutations/memberships, exports, anonymous denials, worker permissions, admin boundaries and account deletion. Hosted Supabase acceptance remains pending.
- [x] DEP01 — Verified (P1; A22): Git root matches the application root; stale paths corrected in ARCHITECTURE.md and this checklist. Added vercel.json and DEPLOYMENT.md, updated README.md, and wired both SQL suites into CI through scripts/test-database.mjs. Verification: production build/typecheck and 26 unit tests pass; repeatable SQL command passes on PostgreSQL 17.5; command refuses to run without TEST_DATABASE_URL. Hosted Vercel, Docker and GitHub Actions execution remain unverified.

Session handoff: completed SEC01 and DEP01; no additional full A01–A22 milestone is claimed complete. Database acceptance now has local evidence; hosted Auth/data isolation, live ingestion, browser accessibility/responsiveness and missing features remain open. Next: configure a staging Supabase project and verify each authentication flow, then add authenticated browser tests. Local optional work can proceed without credentials. PostgreSQL test fixtures roll back, and the disposable server is stopped after verification.

## Ingestion key migration — 2026-12-05

- [x] ING01 — Verified locally (P1; A08/A22; depends on DEP01): .github/workflows/ingestion.yml and scripts/ingest.ts now use SUPABASE_SECRET_KEY; send sb_secret_ keys only in the apikey header and reject missing/incorrect key types without exposing credentials. Updated .env.example, README.md and DEPLOYMENT.md with GitHub secret migration instructions. Verification: 28 unit tests pass, including mocked worker reads/RPC headers, request bodies and configuration failures; npm run build passes TypeScript and production bundling; git diff --check passes. No lint script exists. No database authorization policies changed. Hosted ingestion remains unverified until the operator configures the new GitHub secret and completes a credentialed manual workflow run. Overall mandatory milestone completion remains 1/22 (5%).
