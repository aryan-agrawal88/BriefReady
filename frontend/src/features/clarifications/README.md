# Adaptive clarification

- `engine/questionRegistry.ts` is the extensible question catalog.
- `engine/adaptiveQuestions.ts` applies applicability, dependency, and duplicate rules.
- `engine/readiness.ts` calculates weighted readiness and deterministic 64-block allocation.
- `state/clarificationStore.ts` owns answers, history, requirement updates, and local persistence.
- `ClarificationStudio.tsx` is the focused live-call interface.
- `ParticleTextLoader.tsx` and `PaintRippleTransition.tsx` provide actual-state loading and resolution feedback.

Clarification answers are recorded as `clarification_answer` evidence. They do not replace
Citation Lock evidence or imply that the original client message was verified differently.

Sessions use the versioned `briefready.clarification-session` Local Storage key. Cloud
synchronization is intentionally not implemented by this module.
