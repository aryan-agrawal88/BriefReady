# Team Integration Contract

## Shared frontend values

`frontend/src/shared/contracts/index.ts` defines API-facing domain shapes.
Persisted IDs are UUID strings. Source offsets use zero-based UTF-16 code units
with an exclusive end so they map to JavaScript `slice` and `indexOf`.

- `Project` and `ProjectSource`: owner-controlled, explicitly synchronized
  project data and immutable source revisions.
- `Requirement`: status, weight, explanation, conflict grouping, and evidence.
  A confirmed requirement must have a non-empty evidence tuple.
- `Evidence`: exact quotation, source type/id/label, and optional source range.
- `VerificationResult`: four Citation Lock checks and final decision.
- `ClarificationQuestion` / `ClarificationAnswer`: question linkage and
  independently labeled answer evidence.
- `ReadinessState` and `PrototypeConfiguration`: Nayan and Aviral integration
  boundaries; their calculations/generation are not implemented by the core
  analyzer.

## Gemini and Citation Lock boundary

1. The deterministic browser analyzer is the default and does not send source
   text over the network. The optional Gemini path is selected only after the
   user explicitly opts in for the current editor message.
2. The client calls `POST /api/analysis/analyze/` only in that opt-in path.
   Django requires `externalProcessingConsent: true`, rate-limits the request,
   uses `GEMINI_API_KEY` from server environment configuration, and disables
   Gemini interaction storage for this extraction call.
3. Gemini returns structured candidate records (`category`, `statement`,
   `anchor`, `quotation`, `weight`). The backend does not persist the message
   or the extraction.
4. The browser resolves exact quotation offsets and Citation Lock verifies the
   source range, claim anchor, numbers, negation, and uncertainty. Any failure
   remains unconfirmed and carries an explanation.
5. Consent to provider processing does not grant consent to save/sync. Project
   create/update requests independently require `cloudSyncConsent: true`.

No client module may contain the Gemini key or send a request directly to
Google. Do not treat model output, model confidence, or generated offsets as
evidence. The model's input is untrusted client text. A missing Gemini key
does not disable local analysis.

## API routes

- `POST /api/analysis/analyze/`: optional, explicitly consented Gemini
  extraction; guest accessible and throttled. Local analysis does not use it.
- `/api/auth/{csrf,register,login,logout,me,profile}/`: session authentication,
  CSRF-protected writes, and rate-limited registration/login.
- `/api/projects/`: owner-scoped project CRUD and version history.
- `/api/requirements/`: owner-scoped requirements; confirmed records must have
  verifiable evidence.
- `/api/clarifications/`: owner-scoped questions and answer history.
- `/api/prototypes/`: owner-scoped, versioned prototype configurations.
- `/api/shares/` and `/api/shared/{token}/`: private share administration and
  read-only public access. Raw share tokens are returned only at creation;
  database records store a SHA-256 digest.

Persisted resources are owner-filtered in their viewsets. Frontend hiding is
not authorization. Guest source text remains in browser state unless a user
explicitly opts in to Gemini processing or separately requests a cloud save.

## Ownership boundaries

- Khyati: design system, landing page, application shell, and 3D readiness
  visualization.
- Nayan: adaptive clarification flow, weighted readiness scoring, and session
  management.
- Aviral: visual previews, prototype generation, and HTML export.
- Core BriefReady: Gemini candidate extraction, deterministic Citation Lock,
  evidence history, and source highlighting.

Populate the extensible category registry from the shared project plan when
available. The 22 feature-category names were not present in the repository
when this foundation was created and are intentionally not invented.
