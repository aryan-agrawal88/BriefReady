import { useEffect, useMemo, useState } from "react";
import type { Requirement } from "../../shared/contracts";
import { findQuestionByInstanceId } from "./engine/adaptiveQuestions";
import type { AdaptiveQuestion, AnswerRecord } from "./engine/types";
import { useClarificationStore } from "./state/clarificationStore";
import { PaintRippleTransition } from "./PaintRippleTransition";

interface ClarificationStudioProps {
  projectId: string;
  requirements: Requirement[];
}

const inputId = "clarification-answer";

export function ClarificationStudio({
  projectId,
  requirements,
}: ClarificationStudioProps) {
  const initialize = useClarificationStore((state) => state.initialize);
  const submitAnswer = useClarificationStore((state) => state.submitAnswer);
  const skip = useClarificationStore((state) => state.skip);
  const revisit = useClarificationStore((state) => state.revisit);
  const stateRequirements = useClarificationStore(
    (state) => state.requirements,
  );
  const answers = useClarificationStore((state) => state.answers);
  const history = useClarificationStore((state) => state.history);
  const currentQuestionId = useClarificationStore(
    (state) => state.currentQuestionId,
  );
  const readiness = useClarificationStore((state) => state.readiness);
  const [answer, setAnswer] = useState("");
  const [validationError, setValidationError] = useState("");
  const [ripple, setRipple] = useState(false);

  useEffect(() => {
    initialize(projectId, requirements);
  }, [initialize, projectId, requirements]);

  const currentQuestion = useMemo(
    () =>
      currentQuestionId
        ? findQuestionByInstanceId(
            stateRequirements,
            answers,
            currentQuestionId,
          )
        : undefined,
    [answers, currentQuestionId, stateRequirements],
  );
  const answerForQuestion = (question: AdaptiveQuestion | undefined) =>
    answers.find((item) => item.questionId === question?.instanceId);
  const currentAnswer = answerForQuestion(currentQuestion);
  const resolvedCount = answers.filter(
    (item) => item.resolutionStatus === "resolved",
  ).length;
  const total = resolvedCount + readiness.unresolvedQuestionCount;

  useEffect(() => {
    setAnswer(currentAnswer?.answer ?? "");
    setValidationError("");
  }, [currentQuestionId, currentAnswer?.answer]);

  const submit = (
    resolutionStatus: AnswerRecord["resolutionStatus"] = "resolved",
  ) => {
    if (!currentQuestion) return;
    if (resolutionStatus === "resolved") {
      const trimmed = answer.trim();
      if (!trimmed) {
        setValidationError("Enter an answer or choose Not decided yet.");
        return;
      }
      if (currentQuestion.validate) {
        const error = currentQuestion.validate(trimmed);
        if (error) {
          setValidationError(error);
          return;
        }
      }
    }
    submitAnswer(currentQuestion, answer.trim(), resolutionStatus);
    setValidationError("");
    setRipple(resolutionStatus === "resolved");
    window.setTimeout(() => setRipple(false), 600);
  };

  const previousQuestion = history
    .map((id) =>
      findQuestionByInstanceId(stateRequirements, answers, id),
    )
    .filter((question): question is AdaptiveQuestion => Boolean(question))
    .at(-1);

  if (!requirements.length) {
    return (
      <section className="clarification-studio panel">
        <p className="eyebrow">03 / CLARIFICATION</p>
        <h2>Clarity starts with a source</h2>
        <p>Analyze a client message to create an adaptive question flow.</p>
      </section>
    );
  }

  return (
    <section className="clarification-studio panel" aria-labelledby="clarification-title">
      <div className="clarification-studio__topline">
        <div>
          <p className="eyebrow">03 / CLARIFICATION STUDIO</p>
          <h2 id="clarification-title">One decision at a time</h2>
        </div>
        <div className="readiness-meter" aria-label="Readiness score">
          <strong>{readiness.score === null ? "—" : `${readiness.score}%`}</strong>
          <span>ready</span>
        </div>
      </div>

      <div
        className="question-progress"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={Math.max(total, 1)}
        aria-valuenow={resolvedCount}
      >
        <span style={{ width: `${total ? (resolvedCount / total) * 100 : 0}%` }} />
      </div>

      {currentQuestion ? (
        <article className="question-focus">
          <PaintRippleTransition active={ripple} />
          <p className="question-focus__category">
            {currentQuestion.category.replaceAll("_", " ")}
          </p>
          <h3>{currentQuestion.prompt(
            stateRequirements.find(
              (requirement) =>
                requirement.id === currentQuestion.requirementId,
            )!,
          )}</h3>
          <p className="question-focus__reason">
            <span>Why we are asking</span>
            {currentQuestion.reason(
              stateRequirements.find(
                (requirement) =>
                  requirement.id === currentQuestion.requirementId,
              )!,
            )}
          </p>
          {currentQuestion.answerType === "single_choice" && (
            <div className="answer-options">
              {currentQuestion.options?.map((option) => (
                <button
                  type="button"
                  className={answer === option ? "answer-option is-selected" : "answer-option"}
                  key={option}
                  onClick={() => setAnswer(option)}
                >
                  {option}
                </button>
              ))}
            </div>
          )}
          {["text", "number", "date"].includes(currentQuestion.answerType) && (
            <label className="answer-field" htmlFor={inputId}>
              <span>Answer</span>
              <input
                id={inputId}
                type={
                  currentQuestion.answerType === "number"
                    ? "number"
                    : currentQuestion.answerType === "date"
                      ? "date"
                      : "text"
                }
                value={answer}
                onChange={(event) => setAnswer(event.target.value)}
              />
            </label>
          )}
          {validationError && (
            <p className="inline-error" role="alert">{validationError}</p>
          )}
          <div className="question-actions">
            <button
              type="button"
              className="button button--quiet"
              onClick={() => submit("undecided")}
            >
              Not decided yet
            </button>
            <button
              type="button"
              className="button button--quiet"
              onClick={() => skip(currentQuestion)}
            >
              Skip
            </button>
            <button
              type="button"
              className="button button--primary"
              onClick={() => submit()}
            >
              Resolve
            </button>
          </div>
          {previousQuestion && (
            <button
              type="button"
              className="revisit-button"
              onClick={() => revisit(previousQuestion.instanceId)}
            >
              ← Revisit previous answer
            </button>
          )}
        </article>
      ) : (
        <div className="clarification-complete">
          <span aria-hidden="true">✓</span>
          <h3>All applicable details are resolved</h3>
          <p>Readiness now reflects the accepted clarification evidence.</p>
        </div>
      )}

      <aside className="evidence-history" aria-label="Evidence history">
        <h3>Evidence history</h3>
        {answers.length === 0 && <p>No clarification answers yet.</p>}
        {answers.map((item) => (
          <div key={item.id} className="evidence-history__item">
            <span>{item.resolutionStatus}</span>
            <p>{item.answer || "No answer recorded"}</p>
            <time>{new Date(item.answeredAt).toLocaleString()}</time>
          </div>
        ))}
      </aside>
    </section>
  );
}
