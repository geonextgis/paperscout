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

- [ ] R01 — Blocked (P1; depends on A01): flatten the nested project into the outer repository root. Root-relative paths are implemented in .github/workflows/ci.yml and ingestion.yml, README.md and ARCHITECTURE.md. Verified: all 26 unit tests and npm run build (including TypeScript) pass; workflows have no nested working-directory or paperscout-v2 references. GitHub Actions has not run. Physical relocation is blocked: the outer `/beegfs/halder/GITHUB/PROJECT/paperscout` directory is outside this session's writable roots. A root-level source archive is prepared at /tmp/paperscout-root.tar.gz, excluding dependencies, generated output, credentials and environment-managed directories. Next: open the outer folder as the writable workspace and relocate files, preserving outer Git metadata and existing agent instructions. Do not mark the relocation complete until verified in that workspace.

## Latest verification and handoff

The application entry point and interrupted Workspace rendering were completed. npm run build and npm test pass, including TypeScript and 26 export/provider/ingestion tests. No additional full milestone meets its acceptance criteria yet.

Browser and ordinary PostgreSQL server checks are blocked by sandbox socket restrictions. The standalone PostgreSQL test failed an isolation assertion, so access policy acceptance remains pending. Auth/provider credentialed integration, import, vectors, optional assistant, offline synchronization and full admin controls remain unfinished. See README.md for setup and specific limitations. Next verify PostgreSQL policies in an ordinary disposable server, implement import, then complete authenticated e2e and mobile viewport acceptance. All unchecked milestones remain open.

CI includes a fresh PostgreSQL 17 service for policy acceptance. Both workflows now operate from the repository root. CI has not executed in this session. Development uses Vite/React instead of recommended Next.js. The files are currently in the inner paperscout folder; relocation to the outer root remains blocked as described in R01.
