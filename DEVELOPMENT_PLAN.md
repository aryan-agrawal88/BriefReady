# BriefReady Development Plan

## Milestone 1 — Architecture and shared contracts

- Establish the frontend/backend/docs/testing monorepo boundaries.
- Define the TypeScript domain and verification contracts.
- Document evidence, privacy, API, state, and team ownership rules.
- **Exit criteria:** contracts represent evidence provenance and source ranges;
  architecture docs are reviewable; no existing work is overwritten.

## Milestone 2 — Local analyzer, Citation Lock, optional Gemini

- Run deterministic browser extraction by default, without network access or a
  Gemini API key.
- Offer Gemini as an optional server-side candidate extractor only after
  explicit, per-message external-processing consent.
- Keep the API key server-side; never send source text without consent.
- Verify every model candidate against the original source using quotation,
  numerical consistency, negation, and uncertainty checks.
- Preserve evidence history and distinguish client text from clarification
  answers.
- Add tests for positive/negative/conflicting/ambiguous/numeric/unsupported
  cases.
- **Exit criteria:** unsupported claims cannot be confirmed and exact spans
  resolve to their source text; local analysis works without credentials, while
  missing Gemini credentials/provider failures are surfaced explicitly.

## Milestone 3 — Analyzer workspace and motion

- Build a responsive split-screen editor/results workspace with source
  highlighting and requirement inspection.
- Add reduced-motion-aware Paper Burn and Citation Shatter components whose
  states are driven by actual analysis/verification results.
- **Exit criteria:** accessible explanations remain available without animation
  and original client text is preserved.

## Milestone 4 — Django persistence and REST API

- Implement accounts, projects, requirements, clarifications, prototypes, and
  sharing apps with UUID-backed records and ownership checks.
- Add validation, consistent API errors, pagination, OpenAPI, CSRF/CORS,
  sensitive-endpoint throttles, and production security settings.
- Preserve guest mode and require explicit cloud-sync consent.
- **Exit criteria:** authorization tests prove cross-user project access is
  denied; SQLite development tests pass.

## Milestone 5 — Team integration and delivery

- Integrate Khyati's shell/design/readiness visualization, Nayan's
  clarification/readiness/session modules, and Aviral's preview/prototype
  modules through the shared contracts.
- Add contract and end-to-end coverage, environment/deployment documentation,
  and final frontend/backend checks.
- **Exit criteria:** guest and opted-in account flows work end to end, with no
  evidence or permission regressions.

## Working conventions

- Treat all Gemini output as untrusted; Citation Lock is the only confirmation
  mechanism.
- Require explicit consent before transmitting a client message to Gemini.
- Keep evidence citations grounded in exact source text and stable offsets.
- Prefer feature modules with explicit contracts over cross-feature imports.
- Validate dependencies and their peer compatibility before adding or
  installing packages.
- Use environment variables for secrets and document required variables
  without committing secret values.
