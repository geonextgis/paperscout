# PaperScout — Intelligent Research Discovery Platform

Act as a senior full-stack software engineer, UI/UX designer, database architect and scientific information retrieval specialist. Design and develop a production-ready, modern, intelligent research discovery and literature management platform called **PaperScout**.

## 1. Existing project and development instructions

The previous version of PaperScout is available at:

- Local repository: `/beegfs/halder/GITHUB/PROJECT/paperscout_old`
- GitHub repository: https://github.com/geonextgis/paperscout

Before starting development, thoroughly inspect the existing repository, including its architecture, source code, API integrations, recommendation algorithms, data schemas, citation export utilities and configuration files.

Reuse reliable components and existing functionality wherever appropriate, but redesign the overall architecture and user experience to support a scalable, multi-user research platform.

Create the new project in:

`/beegfs/halder/GITHUB/PROJECT/paperscout-v2`

Do not overwrite or modify the original repository.

## 2. Product vision

Build a sophisticated research platform where researchers, PhD students, academics and scientists can:

- Discover newly published scientific articles relevant to their research interests.
- Follow specific research topics, journals and authors.
- Receive personalized research recommendations.
- Search across multiple scientific literature databases.
- Organize papers into collections and custom tags.
- Maintain personal reading lists and research libraries.
- Receive notifications about relevant new publications.
- Access their research library seamlessly across desktop, tablet and mobile devices.

The application should serve as a personal research workspace rather than simply a scientific literature search engine.

**Tagline:** Stay curious. Stay informed. Discover what matters.

## 3. Design philosophy and visual identity

Create an exceptionally polished, elegant, minimalist and premium-looking interface inspired by Linear, Notion, Arc Browser, Readwise Reader and modern editorial websites.

The design should feel like a sophisticated academic product developed by a professional technology company.

### Visual requirements

- Warm off-white or ivory backgrounds in light mode.
- Deep charcoal backgrounds in dark mode.
- Muted forest green as the primary accent colour.
- Refined editorial typography for headings.
- Clean, highly readable sans-serif typography for interface elements.
- Generous whitespace and consistent spacing.
- Subtle borders, restrained shadows and refined hover interactions.
- Minimal, consistent Lucide icons.
- Smooth but lightweight transitions.
- Beautiful loading skeletons and empty states.
- System-aware light and dark themes with manual override.

Avoid excessive gradients, oversized cards, unnecessary illustrations, excessive rounded corners, flashy animations and generic AI-generated dashboard aesthetics.

Prioritize information density, readability and visual hierarchy.

## 4. Public landing page

Create a premium, responsive landing page introducing PaperScout.

Include:

- Elegant logo and navigation.
- A strong editorial hero section.
- An authentic interactive or static preview of the research dashboard.
- Product features and benefits.
- Explanation of personalized research discovery.
- Research library and collection management previews.
- Supported scientific databases.
- Sign-in and get-started buttons.
- Privacy policy, terms and contact information.
- GitHub repository link.

Do not use fabricated testimonials, user counts or institutional partnerships.

## 5. Authentication and authorization

Implement a complete and secure authentication system.

Support:

- Email and password registration.
- Email verification.
- Google OAuth.
- GitHub OAuth.
- Passwordless magic-link authentication.
- Password reset and account recovery.
- Persistent secure sessions.
- Sign-out and session management.
- Account deletion and personal data export.

Implement proper server-side authorization and role-based access control.

User roles:

- **Researcher:** Manage personal research interests, papers, collections and preferences.
- **Administrator:** Manage application health, users, data sources and ingestion jobs through restricted administrative interfaces.

Every user's research library, notes, preferences, collections and reading history must remain private by default.

Enforce database-level access control using Row Level Security or an equivalent mechanism. Never rely solely on frontend route protection.

## 6. Personalized onboarding

After registration, guide users through an elegant, interactive onboarding process.

Allow users to configure:

- Academic disciplines.
- Research topics and keywords.
- Preferred scientific journals.
- Authors and research groups.
- Example research papers through DOI or title search.
- Excluded keywords and topics.
- Preferred publication types.
- Notification preferences and frequency.

Support multiple research profiles within one account.

For example, a researcher may maintain separate profiles for:

- Crop modelling and agricultural systems.
- Remote sensing and Earth observation.
- Machine learning and artificial intelligence.
- Landscape ecology and biodiversity.
- Climate change impact assessment.

Each research profile should have its own personalized feed, topics, journals and ranking preferences.

All onboarding preferences must remain editable.

## 7. Personalized research dashboard

Design a clean, editorial-style research dashboard.

Include the following sections:

- **For You:** Personalized research recommendations.
- **Latest Research:** Recently published articles.
- **Highly Relevant:** Papers closely aligned with research interests.
- **Following:** Articles from followed journals and authors.
- **Trending Research:** Papers receiving notable attention, using transparent and available metrics.
- **Related to Your Library:** Publications similar to saved articles.
- **Continue Reading:** Recently accessed and unfinished papers.
- **Research Digest:** A concise daily or weekly summary of relevant publications.

Provide compact and comfortable reading layouts, with an optional grid view.

Allow users to switch between their research profiles without leaving the dashboard.

## 8. Scientific literature discovery engine

Integrate multiple scientific metadata sources through a unified, extensible API architecture.

Prioritize:

- Crossref
- OpenAlex
- Semantic Scholar
- arXiv
- PubMed and Europe PMC
- DataCite
- Unpaywall for legal open-access discovery
- Publisher RSS feeds where available

Design every source as an independent provider with standardized output.

Retrieve and normalize available metadata, including:

- Article title.
- Authors and affiliations.
- Journal or publication venue.
- Publication and online-first dates.
- DOI.
- Abstract.
- Keywords and research topics.
- Citation counts and references.
- Open-access status.
- Legal full-text and PDF links.
- Publication type.
- Retraction or correction status.
- Source database and metadata provenance.

Implement DOI normalization, cross-source deduplication and metadata reconciliation. Handle preprints and subsequently published journal versions appropriately.

Never fabricate missing metadata, abstracts or bibliographic information.

## 9. Automated publication tracking

Implement a backend ingestion system that automatically retrieves newly published research articles.

The platform must dynamically discover papers based on actual user preferences instead of relying exclusively on a fixed, globally configured list of topics and journals.

Requirements:

- Scheduled incremental publication discovery.
- Configurable synchronization frequency.
- Shared and deduplicated paper catalogue.
- Efficient query consolidation across users with overlapping research interests.
- API rate-limit management.
- Pagination, retry logic and exponential backoff.
- Background job processing.
- Incremental database updates.
- Metadata caching and enrichment.
- Source-specific error reporting.
- Last successful synchronization indicators.
- Manual refresh functionality.

Do not repeatedly fetch the same article separately for every user.

Keep the system functional when individual external APIs are unavailable.

## 10. Intelligent recommendation engine

Develop a hybrid research recommendation system that combines:

- Keyword and phrase matching.
- Full-text search.
- Semantic similarity using embeddings.
- Research-topic relevance.
- Preferred journals.
- Followed authors.
- Similarity to saved articles and example papers.
- Publication recency.
- User reading and bookmarking behaviour.
- Citation relationships where available.
- Explicit negative feedback.

Use an interpretable weighted ranking framework.

Display a relevance score and a clear explanation of why each paper was recommended.

For example:

"Recommended because this article matches your interest in crop modelling, was published in a journal you follow, and is semantically related to three papers in your library."

Allow users to adjust recommendation weights, dismiss irrelevant articles and provide feedback.

Avoid overemphasizing citation counts, particularly for newly published papers.

Implement keyword-based recommendation as a fallback when embedding services are unavailable. Make paid AI integrations optional rather than mandatory.

## 11. Research article interface

Design compact, elegant and highly informative paper cards.

Each article should display available information such as:

- Research article title.
- Authors.
- Journal name.
- Publication date.
- Relevance score.
- Open-access status.
- Publication type.
- Citation count.
- Short abstract preview.
- Matching research topics.

Include quick actions:

- Save article.
- Add to collection.
- Add tags.
- Mark as read or unread.
- Mark as not interested.
- Copy DOI.
- Copy citation.
- Open publisher website.
- Access legal full text.
- Export citation.
- Find related articles.

Clicking an article should open a sophisticated paper detail view or reading panel with the full available abstract, bibliographic information, personal notes, related research and recommendation explanation.

Clearly distinguish estimated journal metrics from official JCR or SJR metrics.

## 12. Personal research library

Build a complete personal literature management system.

Users should be able to save any article discovered through PaperScout or manually import articles using a DOI, URL, BibTeX or RIS file.

### Collections

Allow users to:

- Create unlimited collections.
- Create nested collections and subcollections.
- Customize collection names, icons and colours.
- Rename, reorder, archive and delete collections.
- Assign an article to multiple collections without duplicating it.
- Search and filter within collections.
- Export individual collections.

### Tags

Implement flexible, user-defined tags, such as:

- Methodology
- Literature review
- Important
- PhD thesis
- Crop modelling
- Read later
- Research gap

Support multiple tags per article, tag autocomplete, tag colours, bulk tagging and filtering by multiple tags.

### Reading management

Provide reading statuses:

- To read
- Reading
- Completed
- Archived

Allow users to mark favourite papers, assign reading priorities, write private research notes and maintain reading history.

Deleting a collection must not automatically delete the papers saved within it.

### Bulk operations

Allow researchers to select multiple papers and:

- Move or add them to collections.
- Assign or remove tags.
- Update reading status.
- Export citations.
- Remove them from their library.

## 13. Advanced search

Implement a fast and powerful research search engine.

Support search by:

- Article title.
- Keywords.
- Author.
- Journal.
- DOI.
- Abstract.
- Research topic.
- Institution, where available.

Provide Boolean operators, exact-phrase searching and semantic search.

Include filters for publication dates, journals, research disciplines, document types, open-access availability, citation counts, relevance and saved status.

Allow users to save search queries and optionally receive notifications when new matching publications become available.

Use full-text indexing, vector similarity search, server-side pagination and debounced search inputs.

## 14. Journals and authors

Create dedicated discovery pages for journals and researchers.

Users should be able to:

- Search journals by name or ISSN.
- Follow and unfollow journals.
- Browse recently published articles from a specific journal.
- Follow authors using persistent identifiers such as ORCID when available.
- Browse an author's publication history.
- Create notifications for new publications from followed journals and authors.

Display journal metrics only when reliable sources are available, with clear attribution and metric definitions.

## 15. AI-assisted research tools

Add an optional AI-powered research assistant through a modular provider interface.

Potential features:

- Abstract-based paper summaries.
- Research objectives and key findings extraction.
- Methodology identification.
- Comparison of selected research articles.
- Research gap exploration.
- Natural-language literature search.
- Literature synthesis across a selected collection.
- Questions about legally accessible or user-provided full-text documents.

Every generated synthesis should identify its supporting articles and provide traceable references.

Clearly distinguish abstract-based analysis from full-text analysis.

Never invent citations, results or article contents.

Support configurable local or external LLM providers, and do not make AI functionality a requirement for using the core platform.

## 16. Notifications and research digests

Implement an in-app notification centre and optional email notifications.

Support:

- Newly published papers matching research topics.
- New publications from followed journals.
- New publications from followed authors.
- Newly discovered highly relevant articles.
- Daily and weekly personalized research digests.

Users must be able to control notification frequency, relevance thresholds and individual notification categories.

Implement notification deduplication and unsubscribe options.

Prepare the architecture for optional browser push notifications.

## 17. Citation and reference management

Preserve and improve the citation export functionality of the original PaperScout project.

Support:

- BibTeX
- RIS
- CSV
- CSL-JSON
- EndNote-compatible formats

Provide formatted citations in APA, Harvard, Vancouver, Chicago and IEEE styles.

Support bulk citation exports and collection-level exports.

Ensure compatibility with Zotero, Mendeley, EndNote, LaTeX and Overleaf.

Consider optional Zotero integration through its official API.

## 18. Desktop application layout

Create a refined three-panel desktop workspace:

**Left sidebar**

- Overview
- For You
- Explore
- Latest Research
- Following
- My Library
- Reading List
- Collections
- Tags
- Notifications
- Settings

**Central workspace**

- Research feed.
- Search results.
- Collection contents.
- Filters and sorting.
- Article selection and bulk actions.

**Optional right panel**

- Article abstract and metadata.
- Recommendation explanation.
- Personal notes.
- Related publications.
- Collection and tag management.

The right panel should be collapsible to maximize reading space.

Include a global command palette accessible using Ctrl/Cmd + K.

## 19. Mobile-first responsive design

Treat the mobile experience as a first-class product rather than a reduced desktop interface.

Implement:

- Responsive layouts for smartphones, tablets and desktops.
- Mobile bottom navigation.
- Collapsible menus.
- Touch-friendly article actions.
- Full-screen article reading views.
- Filter and collection-selection bottom sheets.
- Compact but readable paper cards.
- Accessible touch targets.
- No horizontal overflow.
- Efficient mobile data usage.
- Optimized loading performance on slower networks.
- Safe-area support for modern mobile devices.

Make the platform installable as a Progressive Web App (PWA) on iOS, Android and desktop.

Where appropriate, support offline access to previously cached article metadata, saved papers and personal notes, with secure synchronization after reconnecting.

Ensure private cached data is cleared or isolated appropriately when users sign out or switch accounts.

## 20. Recommended technology stack

Use a modern, maintainable and cost-efficient technology stack.

### Frontend

- Next.js with App Router
- React
- TypeScript
- Tailwind CSS
- shadcn/ui
- Lucide icons
- TanStack Query where appropriate

### Backend and database

- Next.js server-side APIs or an independent backend where justified
- Supabase
- PostgreSQL
- pgvector for semantic similarity search
- PostgreSQL full-text search
- Supabase Authentication
- Row Level Security

### Background processing

- Scheduled ingestion workers
- Supabase Cron or an equivalent job scheduler
- Python or TypeScript-based ingestion services
- Optional Redis-based caching and queues when scaling requires them

### Deployment

- Vercel for the web application
- Supabase for authentication and database management
- GitHub Actions for continuous integration and testing
- Docker-based alternative for self-hosted deployment

Prefer open-source technologies and minimize recurring operational costs. Verify current dependency compatibility, API requirements and hosting limitations before implementation.

## 21. Database architecture

Design a normalized PostgreSQL database containing appropriate entities for:

- Users and user profiles
- Research profiles
- Research topics
- Papers
- Authors
- Journals
- Paper-author relationships
- Paper sources and metadata provenance
- Paper embeddings
- Followed journals and authors
- Saved papers
- Collections
- Collection-paper relationships
- Tags
- Paper-tag relationships
- Reading history
- Research notes
- Saved searches
- Notifications
- User preferences
- Recommendation feedback
- Ingestion jobs

Maintain one canonical shared record per scientific article while storing personalized information in user-specific relational tables.

Implement proper indexes, foreign keys, uniqueness constraints, database migrations and access policies.

## 22. Security and privacy

Follow production-grade security practices.

Implement:

- Secure authentication and session management.
- Server-side authorization checks.
- Database-level user isolation.
- API rate limiting.
- Input validation and sanitization.
- Protection against XSS, CSRF and SQL injection.
- Secure handling of API credentials.
- Restricted administrative routes.
- Audit logging for sensitive administrative operations.
- Account data export and deletion.
- GDPR-conscious privacy and data retention practices.

Never expose database service credentials, private API keys or personal research data in client-side code.

Treat external scientific metadata and uploaded documents as untrusted input, especially when using LLM-powered features.

## 23. Performance and accessibility

Optimize the application for large scientific literature catalogues and multiple concurrent users.

Implement:

- Cursor-based pagination.
- Lazy loading.
- Virtualized lists where appropriate.
- Indexed database queries.
- Cached API responses.
- Optimized assets and bundle sizes.
- Efficient background processing.
- Accessible semantic HTML.
- Keyboard navigation.
- Screen-reader compatibility.
- WCAG 2.2 AA accessibility targets.

Avoid unnecessary API requests, excessive client-side computation and loading entire paper catalogues into browser memory.

## 24. Development workflow

Follow this implementation sequence:

1. Thoroughly audit the existing PaperScout repository.
2. Identify reusable components and architectural limitations.
3. Create a detailed implementation plan and architecture document.
4. Initialize the new project in a separate directory.
5. Establish the visual design system and application layout.
6. Implement authentication, authorization and database schemas.
7. Implement scientific metadata ingestion and search.
8. Build personalized recommendation functionality.
9. Develop the research library, collections, tags and reading management.
10. Implement notifications and research digests.
11. Optimize mobile responsiveness and PWA functionality.
12. Add optional AI-assisted features.
13. Perform comprehensive security, performance and accessibility testing.
14. Prepare deployment configurations and documentation.

Implement and verify functionality incrementally rather than generating a superficial frontend prototype.

Use genuine scientific metadata for development and demonstrations. Clearly label any synthetic test data.

## 24.1 Mandatory development checklist and continuous progress tracking

Before implementing any feature, create a persistent `DEVELOPMENT_CHECKLIST.md` file in the root directory of the new PaperScout repository.

This file must serve as the single source of truth for tracking project development and implementation progress across multiple coding sessions.

### Checklist creation

- Analyze all requirements specified in this prompt.
- Break down every requirement into granular, actionable tasks and subtasks.
- Organize tasks into logical development phases.
- Assign unique task identifiers, priorities, dependencies and measurable acceptance criteria.
- Distinguish mandatory features from optional enhancements.
- Maintain an overall project completion percentage.

### Continuous progress tracking

- Before starting a task, mark its status as **In progress**.
- Immediately after completing and verifying a task, update its corresponding checkbox from `[ ]` to `[x]`.
- Update the actual `DEVELOPMENT_CHECKLIST.md` file after every completed task, rather than only reporting progress in the conversation.
- Mark a task as completed only after its implementation has been verified and relevant tests have passed.
- Record relevant implementation files, verification results and outstanding limitations.
- If a task is blocked, document the reason and the required next action.
- Add newly discovered requirements, dependencies, bugs and improvements to the checklist.
- Reopen previously completed tasks if regressions are discovered.
- Never mark incomplete, placeholder or untested functionality as completed.

### Session continuity

At the beginning of every new development session:

1. Read `DEVELOPMENT_CHECKLIST.md`.
2. Inspect the current state of the codebase.
3. Identify completed, pending and blocked tasks.
4. Resume from the next appropriate unfinished task.
5. Avoid unnecessarily repeating completed work.

At the end of every development session, update the checklist with the completed tasks, remaining work, known issues, verification results and recommended next steps.

### Persistent coding agent instructions

Create or update an `AGENTS.md` file in the project root containing permanent instructions for future coding agents to:

- Read the development checklist before making changes.
- Follow the established project architecture.
- Update the checklist immediately after completing any task.
- Run relevant tests before marking tasks as completed.
- Maintain consistency with existing implementations.
- Document architectural decisions and known limitations.

The development checklist must remain synchronized with the actual codebase throughout the entire project lifecycle. It is a mandatory development artifact, not a one-time planning exercise.

Do not consider the project complete until all mandatory tasks have been implemented, tested, verified and documented.

## 25. Testing and deliverables

Provide:

- Complete working source code.
- Production-ready application architecture.
- Responsive desktop and mobile interfaces.
- Database migrations and security policies.
- Working authentication and authorization.
- Scientific database integrations.
- Automated publication ingestion.
- Personalized recommendation engine.
- Research library, collections and tagging system.
- Unit, integration and end-to-end tests.
- Cross-user authorization and data isolation tests.
- Environment variable template.
- Docker configuration.
- GitHub Actions workflows.
- Comprehensive README.
- Architecture documentation.
- Local development and deployment instructions.
- Estimated operational costs and known limitations.

Run builds, linting, type checking and automated tests before considering a feature complete. Test the interface at representative mobile, tablet and desktop screen sizes.

Do not claim an external integration is operational until it has been tested. Where credentials are unavailable, implement the integration, document its setup requirements and clearly identify unverified functionality.

## Final objective

Build PaperScout into an elegant, fast, secure and genuinely useful research discovery platform that researchers would want to open every morning.

The finished product should look and behave like a premium academic SaaS application, while remaining open-source, affordable to operate and straightforward to maintain.

Prioritize simplicity, scientific reliability, personalized discovery and exceptional user experience over unnecessary feature complexity.
