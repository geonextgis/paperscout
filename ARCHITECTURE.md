# PaperScout architecture and implementation plan

The former React/Vite SPA stores its profile and library in localStorage. Its scheduled Node pipeline reads global interests from config/pipeline.config.json, commits a rolling JSON catalogue and serves it in full to every reader. Source adapters isolate provider failures and normalise to one Paper type. Deduplication preserves distinct publisher DOIs. Its weighted ranking combines topics, journals, examples, authors, citations and recency. The export modules already handle BibTeX key collisions, missing metadata and special characters. Preserve those tested boundaries and use the October 2026 legacy catalogue as attributed, dated preview data.

Build a responsive Vite/React application with two data paths. A public editorial preview uses a bounded bundled sample. Authenticated readers use Supabase Auth and PostgREST over HTTPS, with PostgreSQL row-level policies enforced for every private resource. Keep service-role credentials exclusively in the ingestion worker. Public catalogue records carry provider provenance. Rank and paginate on the server before returning results. Use the existing Paper type at the UI boundary. Separate personal annotations and memberships from shared bibliographic records. A static host serves the frontend while PostgreSQL and the scheduled worker persist independently.

Implement in checklist order. First establish the shared types, schema, auth and design system. Connect source normalization, scheduling, indexed discovery and research profiles. Add article reading, library management, citations, digests and optional enrichment. Verify slice by slice with fixtures, production builds, access-policy tests and viewport checks. Require hosted credentialed acceptance before declaring external services operational.

## Current implementation decisions

Use Vite/React to reuse the existing TypeScript modules and cached dependency set. This departs from the recommended Next.js stack. Supabase PostgreSQL remains the authorization boundary. No private records enter the public catalogue preview. Client session tokens currently persist in origin-scoped localStorage, with PKCE and refresh coordination. A server session layer with HttpOnly cookies remains a security enhancement to evaluate before production acceptance.

The application resides directly in the Git repository root at /beegfs/halder/GITHUB/PROJECT/paperscout: package.json, src/, public/, supabase/, scripts/ and .github/ are siblings. Run npm commands and Docker builds from that root; GitHub workflows use root-relative paths. The original paperscout_old repository remains separate. This checkout differs from the originally requested paperscout-v2 destination; do not silently relocate it.

## Authorization acceptance

The original workspace SQL suite and expanded isolation suite pass on ordinary PostgreSQL 17.5. Tests use synthetic identities through a disposable Auth stub; this validates SQL policies and RPC boundaries, not hosted token verification or SMTP/OAuth. CI runs both suites with fail-fast psql against a fresh PostgreSQL 17 service. See DEPLOYMENT.md for the staged release gate and deployment setup.
