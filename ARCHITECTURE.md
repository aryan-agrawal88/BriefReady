# BriefReady Architecture

## Product and invariants

BriefReady turns client communications into traceable project requirements.
The deterministic browser analyzer is the default and works without network
access or a Gemini API key. Gemini is an optional extraction enhancement used
only after the user explicitly opts in for the current message. Citation Lock
remains deterministic and authoritative: model output is untrusted until
checked against the exact source text.

The following invariants apply across the application:

1. A requirement is confirmed only when Citation Lock verifies its evidence;
   Gemini output alone is never confirmation.
2. Client-message offsets refer to the exact, unmodified source string and use
   zero-based, half-open ranges (`start` inclusive, `end` exclusive).
3. Clarification evidence is attributed to its answer and never presented as
   client-message evidence.
4. Contradictions, negation, uncertainty, numerical mismatches, and unsupported
   suggestions cannot produce a confirmed requirement.
5. Saving a project, syncing it, and sharing it are separate user-authorized
   actions.

## Repository layout

```text
frontend/
  src/
    app/                 Application composition and routes
    features/            Brief analyzer, clarifications, previews
    shared/
      api/               Typed transport and endpoint modules
      contracts/         Frontend domain/API contracts
      state/             Feature-scoped Zustand stores
      ui/                Reusable accessible UI primitives
backend/
  config/                Django settings, root URLs, ASGI/WSGI
  apps/
    accounts/
    projects/
    requirements/
    clarifications/
    prototypes/
    sharing/
  tests/
docs/                    Team integration and operational documentation
```

The browser owns the source editor, local analyzer, consent state, Citation
Lock, and unsaved guest session. Django brokers consented Gemini requests and
owns accounts and explicitly synchronized records. PostgreSQL is the
production database; SQLite is for local development and tests. The backend
must enforce ownership at the queryset/object-permission boundary, not only in
the UI.

## Module contracts

The initial TypeScript domain contracts live in
`frontend/src/shared/contracts/index.ts`. They are the frontend source of truth
for API-shaped values. Backend serializers must mirror these JSON shapes; API
schema generation and contract tests will guard that boundary as endpoints are
implemented.

### Brief analysis

`features/brief-analyzer` owns source editing, local deterministic extraction,
explicit Gemini processing consent, Citation Lock verification, highlighting,
and requirement inspection. Local analysis is the default. Only the opt-in
path asks the backend for Gemini candidate claims and exact quotations; the
browser resolves quotation offsets and Citation Lock assigns the decision and
evidence trace. Gemini cannot bypass verification.

The Gemini key exists only in backend environment configuration. A request
without affirmative `external_processing_consent` is rejected. Consent is
specific to each submitted message and does not imply project synchronization
or storage. Gemini requests are stateless and set `store=false`. The UI clearly
states that the message will be sent to Google for analysis.

### Client state

Stores are feature-scoped under `shared/state` or the owning feature. They hold
UI/session state and unsynced guest data, not a second server cache. TanStack
Query owns remote request caching; mutations update the query cache only after
server success. Zod schemas validate network input at runtime before data
enters typed application code.

### API services

`shared/api` exposes typed endpoint functions and one shared transport
configuration. Feature modules call those functions rather than invoking
`fetch` directly. Authentication, CSRF, error normalization, and opt-in sync
belong at this boundary. API failures remain explicit; they must not be
converted into successful empty results.

### Team ownership boundaries

- Khyati owns the design system, landing page, app shell, and 3D readiness
  visualization. Shared layout and visual primitives are integrated through
  `shared/ui`; this foundation does not prescribe their implementation.
- Nayan owns adaptive clarification flow, weighted readiness scoring, and
  session management. The shared `Clarification*` and `ReadinessState` types
  are the integration boundary.
- Aviral owns visual preview, prototype generation, and HTML export. The
  shared `PrototypeConfiguration` type is the integration boundary.
- The core analyzer owns evidence-based extraction and verification. It
  produces data for the other modules and does not infer a readiness score or
  generate a prototype.

The master prompt explicitly names 12 broad requirement categories: project
type, deliverables, pages, features, design preferences, budget, deadline,
content responsibility, payment requirements, authentication requirements,
integrations, and acceptance criteria. The same prompt references 22 feature
categories from a project plan but does not enumerate them, and no separate
project plan is present in the worktree. The registry implements only the
named broad categories; do not infer 22 categories from individual rules.

The prototype lab consumes only `confirmed` requirements. Its registry maps
supported requirement categories and evidence to controlled HTML templates;
unmatched and unresolved requirements are omitted. Previews run in sandboxed
iframes, and generated standalone HTML contains only the selected template,
its sample-labeled content, and local demonstration interactions. Prototype
configuration persistence and sharing require a real saved project and an
authenticated user; guest preview and export remain local.

## Security and privacy

- Never put credentials or server secrets in frontend configuration.
- Cloud sync is off until the user explicitly opts in.
- Private project queries must be scoped to the authenticated owner.
- Sharing uses explicit, revocable grants/tokens and least privilege.
- Apply CSRF protection to cookie-authenticated writes, configure exact CORS
  origins, and rate-limit registration/login and share-token operations.
- Keep original source text immutable for evidence verification; edits create a
  new source revision rather than silently changing the meaning of citations.

## Quality gates

Each feature adds focused tests at its boundary: deterministic analyzer and
Citation Lock unit tests, React interaction/accessibility tests, Django model,
permission, and API tests, and Playwright coverage for critical integrated
flows. Run the smallest relevant test set during development and the complete
suite before integration.
