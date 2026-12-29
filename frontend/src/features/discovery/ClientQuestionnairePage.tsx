import { useEffect, useMemo, useState } from "react";
import {
  getPublicQuestionnaire,
  submitPublicQuestionnaireAnswers,
} from "../../shared/api/questionnaires";
import {
  BrandMark,
  Button,
  Card,
  EmptyState,
  ThemeToggle,
  buttonClassName,
} from "../../shared/ui";
import { Link } from "../auth";
import { parseAuthError } from "../auth/authErrors";
import { useDiscoveryStore } from "./discoveryStore";
import { formatAnswerValue, isQuestionVisible } from "./engine";
import type { DiscoveryAnswer, DiscoveryQuestion } from "./types";

interface ClientQuestionnairePageProps {
  token: string;
}

interface ActiveQuestionnaire {
  source: "backend" | "local";
  localProjectId?: string;
  title: string;
  clientName?: string;
  questions: DiscoveryQuestion[];
  answers: Record<string, DiscoveryAnswer>;
  submittedAt?: string | null;
}

function pruneHiddenAnswers(
  questions: DiscoveryQuestion[],
  answers: Record<string, DiscoveryAnswer>,
): Record<string, DiscoveryAnswer> {
  const next: Record<string, DiscoveryAnswer> = {};
  for (const question of questions) {
    if (isQuestionVisible(question, answers) && answers[question.id]) {
      next[question.id] = answers[question.id];
    }
  }
  return next;
}

export function ClientQuestionnairePage({ token }: ClientQuestionnairePageProps) {
  const localProject = useDiscoveryStore((state) =>
    state.getProjectByShareToken(token),
  );
  const saveLocalAnswers = useDiscoveryStore((state) => state.saveAnswers);

  const [loading, setLoading] = useState(true);
  const [active, setActive] = useState<ActiveQuestionnaire | null>(null);
  const [draftAnswers, setDraftAnswers] = useState<
    Record<string, DiscoveryAnswer>
  >({});
  const [stepIndex, setStepIndex] = useState(0);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setStepIndex(0);
    setValidationError(null);
    setStatusNotice(null);
    setSubmitted(false);

    async function load() {
      if (!token) {
        if (!cancelled) {
          setActive(null);
          setLoading(false);
        }
        return;
      }

      // First try the real backend endpoint (works across all devices/browsers).
      try {
        const remote = await getPublicQuestionnaire(token);
        if (cancelled) return;
        const normalized: ActiveQuestionnaire = {
          source: "backend",
          title: remote.title,
          clientName: remote.clientName || undefined,
          questions: remote.questions as DiscoveryQuestion[],
          answers: remote.answers as Record<string, DiscoveryAnswer>,
          submittedAt: remote.submittedAt,
        };
        setActive(normalized);
        setDraftAnswers(normalized.answers);
        setSubmitted(Boolean(remote.submittedAt || remote.status === "completed"));
        setLoading(false);
        return;
      } catch {
        // Fall back only to a matching same-browser local draft (if present).
      }

      if (cancelled) return;
      if (localProject) {
        setActive({
          source: "local",
          localProjectId: localProject.id,
          title: localProject.name,
          clientName: localProject.clientName,
          questions: localProject.questions,
          answers: localProject.answers,
        });
        setDraftAnswers(localProject.answers);
      } else {
        setActive(null);
      }
      setLoading(false);
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [token, localProject?.id]);

  const visibleQuestions = useMemo(() => {
    if (!active) return [];
    return active.questions.filter((q) => isQuestionVisible(q, draftAnswers));
  }, [active, draftAnswers]);

  if (loading) {
    return (
      <div className="client-shell">
        <header className="client-topbar">
          <BrandMark />
          <ThemeToggle />
        </header>
        <main className="client-main" aria-busy="true">
          <Card className="client-card">
            <p className="br-readiness-note">Loading your questionnaire…</p>
          </Card>
        </main>
      </div>
    );
  }

  if (!active) {
    return (
      <div className="client-shell">
        <header className="client-topbar">
          <BrandMark />
          <ThemeToggle />
        </header>
        <main className="client-main">
          <EmptyState
            icon="?"
            headingLevel="h1"
            title="Questionnaire link unavailable"
            description="This questionnaire link is invalid, has expired, or has been revoked. Please ask your development team for a fresh link."
            actions={
              <Link to="/" className={buttonClassName("primary")}>
                Back to BriefReady
              </Link>
            }
          />
        </main>
      </div>
    );
  }

  const safeStep = Math.min(
    stepIndex,
    Math.max(0, visibleQuestions.length - 1),
  );
  const current = visibleQuestions[safeStep];
  const progressPercent = visibleQuestions.length
    ? Math.round(
        ((safeStep + (submitted ? 1 : 0)) / visibleQuestions.length) * 100,
      )
    : 100;
  const currentAnswer = current ? draftAnswers[current.id] : undefined;

  const commitAnswers = (rawNext: Record<string, DiscoveryAnswer>) => {
    const cleaned = pruneHiddenAnswers(active.questions, rawNext);
    setDraftAnswers(cleaned);
    setStatusNotice(null);
    setValidationError(null);
    if (active.source === "local" && active.localProjectId) {
      saveLocalAnswers(active.localProjectId, cleaned);
    }
  };

  const setSingleOption = (option: string) => {
    if (!current) return;
    commitAnswers({
      ...draftAnswers,
      [current.id]: {
        questionId: current.id,
        selectedOptions: [option],
        textValue: draftAnswers[current.id]?.textValue,
        answeredAt: new Date().toISOString(),
      },
    });
  };

  const toggleMultiOption = (option: string) => {
    if (!current) return;
    const existing = draftAnswers[current.id]?.selectedOptions ?? [];
    const updated = existing.includes(option)
      ? existing.filter((item) => item !== option)
      : [...existing, option];
    commitAnswers({
      ...draftAnswers,
      [current.id]: {
        questionId: current.id,
        selectedOptions: updated,
        textValue: draftAnswers[current.id]?.textValue,
        answeredAt: new Date().toISOString(),
      },
    });
  };

  const setTextAnswer = (value: string) => {
    if (!current) return;
    commitAnswers({
      ...draftAnswers,
      [current.id]: {
        questionId: current.id,
        selectedOptions: draftAnswers[current.id]?.selectedOptions,
        textValue: value,
        answeredAt: new Date().toISOString(),
      },
    });
  };

  const persistRemote = async (mode: "save" | "submit") => {
    if (active.source !== "backend") {
      if (active.localProjectId) {
        saveLocalAnswers(active.localProjectId, draftAnswers);
      }
      if (mode === "save") {
        setStatusNotice("Progress saved in this browser.");
      } else {
        setSubmitted(true);
      }
      return;
    }

    setSaving(true);
    setValidationError(null);
    setStatusNotice(null);
    try {
      const updated = await submitPublicQuestionnaireAnswers(token, {
        answers: draftAnswers,
        mode,
      });
      setDraftAnswers(updated.answers as Record<string, DiscoveryAnswer>);
      if (mode === "save") {
        setStatusNotice(
          "Progress saved securely. You can close this page and return later using the same link.",
        );
      } else {
        setSubmitted(true);
      }
    } catch (error) {
      setValidationError(
        parseAuthError(
          error,
          "Could not save your answers right now. Please try again.",
        ).formError ?? "Could not save your answers right now.",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleNext = async () => {
    if (!current) return;
    if (current.required && !formatAnswerValue(draftAnswers[current.id])) {
      setValidationError("Please answer this question to continue.");
      return;
    }
    setValidationError(null);
    if (safeStep >= visibleQuestions.length - 1) {
      await persistRemote("submit");
    } else {
      setStepIndex(safeStep + 1);
    }
  };

  if (submitted) {
    return (
      <div className="client-shell">
        <header className="client-topbar">
          <BrandMark />
          <ThemeToggle />
        </header>
        <main className="client-main">
          <Card className="client-done-card" role="status">
            <div className="auth-success-panel__icon" aria-hidden="true">
              ✓
            </div>
            <h1>Thank you{active.clientName ? `, ${active.clientName}` : ""}!</h1>
            <p>
              Your answers for <strong>{active.title}</strong> have been{" "}
              {active.source === "backend"
                ? "submitted securely to your development team."
                : "saved locally in this browser."}{" "}
              They can now review your preferences and prepare an initial
              visual concept preview.
            </p>
            {active.submittedAt && (
              <p className="br-readiness-note">
                Submitted {new Date(active.submittedAt).toLocaleString()}
              </p>
            )}
            <div className="client-done-actions">
              <Button variant="secondary" onClick={() => setSubmitted(false)}>
                Update answers
              </Button>
              {active.source === "local" && (
                <Link to="/discovery" className={buttonClassName("primary")}>
                  Back to team view
                </Link>
              )}
            </div>
          </Card>
        </main>
      </div>
    );
  }

  return (
    <div className="client-shell">
      <header className="client-topbar">
        <div className="client-topbar__brand">
          <BrandMark />
          <span className="client-topbar__project">{active.title}</span>
        </div>
        <div className="client-topbar__right">
          {active.source === "local" && (
            <span className="br-badge br-badge--neutral">Local preview</span>
          )}
          <ThemeToggle />
        </div>
      </header>

      <div
        className="client-progress"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={progressPercent}
        aria-label="Questionnaire progress"
      >
        <span style={{ width: `${progressPercent}%` }} />
      </div>

      <main className="client-main">
        {current && (
          <Card className="client-card">
            <div className="client-card__meta">
              <span>{current.section}</span>
              <span>
                Question {safeStep + 1} of {visibleQuestions.length}
              </span>
            </div>

            <h1 className="client-card__prompt">{current.prompt}</h1>
            <p className="client-card__helper">{current.helperText}</p>
            {current.example && (
              <p className="client-card__example">{current.example}</p>
            )}

            {current.type === "single_choice" && current.options && (
              <div
                className="client-options"
                role="radiogroup"
                aria-label={current.prompt}
              >
                {current.options.map((option) => {
                  const selected =
                    currentAnswer?.selectedOptions?.includes(option) ?? false;
                  return (
                    <button
                      key={option}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      className={`client-option ${selected ? "is-selected" : ""}`.trim()}
                      onClick={() => setSingleOption(option)}
                    >
                      <span className="client-option__dot" aria-hidden="true" />
                      <span>{option}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {current.type === "multiple_choice" && current.options && (
              <div
                className="client-options"
                role="group"
                aria-label={current.prompt}
              >
                {current.options.map((option) => {
                  const selected =
                    currentAnswer?.selectedOptions?.includes(option) ?? false;
                  return (
                    <button
                      key={option}
                      type="button"
                      aria-pressed={selected}
                      className={`client-option ${selected ? "is-selected" : ""}`.trim()}
                      onClick={() => toggleMultiOption(option)}
                    >
                      <span className="client-option__check" aria-hidden="true">
                        {selected ? "✓" : ""}
                      </span>
                      <span>{option}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {current.type === "text" && (
              <textarea
                className="br-textarea client-textarea"
                placeholder="Type your answer in plain words…"
                aria-label={current.prompt}
                value={currentAnswer?.textValue ?? ""}
                onChange={(event) => setTextAnswer(event.target.value)}
              />
            )}

            {current.type !== "text" && (
              <input
                className="auth-input client-extra-note"
                type="text"
                placeholder="Optional note or extra detail…"
                aria-label="Optional extra detail"
                value={currentAnswer?.textValue ?? ""}
                onChange={(event) => setTextAnswer(event.target.value)}
              />
            )}

            {statusNotice && (
              <div className="auth-alert auth-alert--success" role="status">
                <span>{statusNotice}</span>
              </div>
            )}

            {validationError && (
              <p className="inline-error" role="alert">
                {validationError}
              </p>
            )}

            <div className="client-actions">
              <div className="client-actions__left">
                <Button
                  variant="ghost"
                  disabled={safeStep === 0 || saving}
                  onClick={() => {
                    setValidationError(null);
                    setStepIndex(Math.max(0, safeStep - 1));
                  }}
                >
                  ← Back
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={saving}
                  onClick={() => void persistRemote("save")}
                >
                  {saving ? "Saving…" : "Save progress"}
                </Button>
              </div>
              <Button
                variant="primary"
                size="lg"
                disabled={saving}
                onClick={() => void handleNext()}
              >
                {saving
                  ? "Submitting…"
                  : safeStep >= visibleQuestions.length - 1
                    ? "Submit answers ✓"
                    : "Continue →"}
              </Button>
            </div>
          </Card>
        )}
      </main>
    </div>
  );
}
