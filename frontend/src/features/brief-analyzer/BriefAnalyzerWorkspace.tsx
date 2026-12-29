import { lazy, Suspense, useCallback, useMemo, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import type { Requirement, RequirementStatus } from "../../shared/contracts";
import { useWorkspaceStore } from "../../shared/state/workspaceStore";
import { geminiFallbackMessage } from "./analyzeWithOptionalGemini";
import { analyzeProgressively } from "./analyzeProgressively";
import type { BriefAnalysis } from "./engine/types";
import { ClarificationStudio } from "../clarifications/ClarificationStudio";
import { ParticleTextLoader } from "../clarifications/ParticleTextLoader";
import { useClarificationStore } from "../clarifications/state/clarificationStore";

const PrototypeLab = lazy(async () => {
  const module = await import("../prototype-lab/PrototypeLab");
  return { default: module.PrototypeLab };
});
const PaperBurnTransition = lazy(async () => {
  const module = await import("./PaperBurnTransition");
  return { default: module.PaperBurnTransition };
});
const CitationShatter = lazy(async () => {
  const module = await import("./CitationShatter");
  return { default: module.CitationShatter };
});

const samples = [
  {
    label: "Small business website",
    text: "I need a website for my bakery with a home page, menu, and photo gallery. Please keep the design minimal and make sure it works on mobile. I will provide the photos and copy. Budget is $1,200 and I need it by June 15.",
  },
  {
    label: "Contradictory feature request",
    text: "Please build a landing page with a photo gallery. I need login for members, but I do not need login. Maybe add booking later. No payment processing.",
  },
];

function formatCategory(category: string): string {
  return category.replaceAll("_", " ");
}

function selectedRange(requirement: Requirement | undefined) {
  return requirement?.evidence.find((evidence) => evidence.range)?.range;
}

interface SourcePreviewProps {
  text: string;
  range?: { start: number; end: number };
}

function SourcePreview({ text, range }: SourcePreviewProps) {
  if (!range) {
    return (
      <div className="source-preview">
        <p className="source-preview__empty">
          Hover or focus a requirement with evidence to locate its source.
        </p>
      </div>
    );
  }
  if (
    range.start < 0 ||
    range.end > text.length ||
    range.end <= range.start
  ) {
    return (
      <div className="source-preview">
        <p className="source-preview__empty">Source range is unavailable.</p>
      </div>
    );
  }

  return (
    <div className="source-preview">
      <pre className="source-preview__text">
        {text.slice(0, range.start)}
        <mark>{text.slice(range.start, range.end)}</mark>
        {text.slice(range.end)}
      </pre>
    </div>
  );
}

export function BriefAnalyzerWorkspace() {
  const reducedMotion = useReducedMotion() ?? false;
  const sourceText = useWorkspaceStore((state) => state.sourceText);
  const clarificationProjectId = sourceText.slice(0, 64) || "guest-project";
  const clarificationStateProjectId = useClarificationStore(
    (state) => state.projectId,
  );
  const clarifiedRequirements = useClarificationStore(
    (state) => state.requirements,
  );
  const setSourceText = useWorkspaceStore((state) => state.setSourceText);
  const analysisStatus = useWorkspaceStore((state) => state.analysisStatus);
  const setAnalysisStatus = useWorkspaceStore(
    (state) => state.setAnalysisStatus,
  );
  const selectedRequirementId = useWorkspaceStore(
    (state) => state.selectedRequirementId,
  );
  const selectRequirement = useWorkspaceStore(
    (state) => state.selectRequirement,
  );
  const [analysis, setAnalysis] = useState<BriefAnalysis | null>(null);
  const [isBurning, setIsBurning] = useState(false);
  const [isGeminiChecking, setIsGeminiChecking] = useState(false);
  const [externalProcessingConsent, setExternalProcessingConsent] =
    useState(false);
  const [clipboardError, setClipboardError] = useState("");
  const [analysisError, setAnalysisError] = useState("");
  const analysisRunId = useRef(0);

  const verificationById = useMemo(
    () =>
      new Map(
        (analysis?.verifications ?? []).map((verification) => [
          verification.requirementId,
          verification,
        ]),
      ),
    [analysis],
  );
  const clarificationByRequirementId = useMemo(
    () =>
      new Map(
        (analysis?.clarificationQuestions ?? []).map((question) => [
          question.requirementId,
          question,
        ]),
      ),
    [analysis],
  );
  const selectedRequirement = analysis?.requirements.find(
    (requirement) => requirement.id === selectedRequirementId,
  );

  const setSource = useCallback(
    (value: string) => {
      setSourceText(value);
      setAnalysisStatus("idle");
      setAnalysis(null);
      setAnalysisError("");
      setIsBurning(false);
      setIsGeminiChecking(false);
      analysisRunId.current += 1;
      setExternalProcessingConsent(false);
      selectRequirement(null);
    },
    [selectRequirement, setAnalysisStatus, setSourceText],
  );

  const pasteFromClipboard = async () => {
    setClipboardError("");
    try {
      setSource(await navigator.clipboard.readText());
    } catch (error) {
      setClipboardError(
        error instanceof Error
          ? `Clipboard access failed: ${error.message}`
          : "Clipboard access failed. Paste the message into the editor instead.",
      );
    }
  };

  const runAnalysis = async () => {
    if (!sourceText.trim()) return;
    const runId = ++analysisRunId.current;
    const sourceSnapshot = sourceText;
    const clarificationProjectIdSnapshot = clarificationProjectId;
    setAnalysisError("");
    setIsGeminiChecking(false);
    setAnalysisStatus("analyzing");
    setIsBurning(true);
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

    try {
      const outcome = await analyzeProgressively(
        sourceSnapshot,
        externalProcessingConsent,
      );
      const isCurrentRun = () =>
        analysisRunId.current === runId &&
        useWorkspaceStore.getState().sourceText === sourceSnapshot;
      if (!isCurrentRun()) return;

      setAnalysis(outcome.initial.analysis);
      setAnalysisError(outcome.initial.fallbackMessage ?? "");
      setIsGeminiChecking(Boolean(outcome.later));
      setAnalysisStatus("complete");

      if (outcome.later) {
        void outcome.later
          .then((laterOutcome) => {
            if (!isCurrentRun()) return;
            setIsGeminiChecking(false);
            if (laterOutcome.fallbackMessage) {
              setAnalysisError(laterOutcome.fallbackMessage);
              return;
            }

            const clarificationState = useClarificationStore.getState();
            const hasAnsweredClarification =
              clarificationState.projectId ===
                clarificationProjectIdSnapshot &&
              clarificationState.answers.some(
                (answer) => answer.resolutionStatus !== "skipped",
              );
            if (hasAnsweredClarification) return;

            setAnalysis(laterOutcome.analysis);
            setAnalysisError("");
          })
          .catch((error: unknown) => {
            if (!isCurrentRun()) return;
            setIsGeminiChecking(false);
            setAnalysisError(geminiFallbackMessage(error));
          });
      }
    } catch (error) {
      if (
        analysisRunId.current !== runId ||
        useWorkspaceStore.getState().sourceText !== sourceSnapshot
      ) {
        return;
      }
      setAnalysisStatus("error");
      setIsBurning(false);
      setIsGeminiChecking(false);
      setAnalysisError(
        error instanceof Error
          ? `Analysis failed: ${error.message}`
          : "Analysis failed unexpectedly.",
      );
    }
  };

  const onBurnComplete = useCallback(() => setIsBurning(false), []);
  const groupedRequirements = (status: RequirementStatus) =>
    (analysis?.requirements ?? []).filter(
      (requirement) => requirement.status === status,
    );

  return (
    <main className="analyzer">
      <header className="analyzer__header">
        <div>
          <p className="eyebrow">KORTEXA / REQUIREMENT WORKSPACE</p>
          <h1>BriefReady</h1>
          <p className="analyzer__subtitle">
            Turn the conversation into requirements you can prove.
          </p>
        </div>
        <span className="privacy-badge">Local-first · Gemini optional</span>
      </header>

      <div className="analyzer__split">
        <section className="panel source-panel" aria-labelledby="source-title">
          <div className="panel__heading">
            <div>
              <p className="eyebrow">01 / SOURCE</p>
              <h2 id="source-title">Client message</h2>
            </div>
            <button
              className="button button--quiet"
              onClick={pasteFromClipboard}
              disabled={analysisStatus === "analyzing" || isBurning}
              type="button"
            >
              Paste
            </button>
          </div>
          <label className="visually-hidden" htmlFor="client-message">
            Original client message
          </label>
          <textarea
            id="client-message"
            className="source-editor"
            value={sourceText}
            onChange={(event) => setSource(event.target.value)}
            disabled={analysisStatus === "analyzing" || isBurning}
            placeholder="Paste an email, chat, or project brief..."
            spellCheck
          />
          <div className="source-panel__meta">
            <span>{sourceText.length.toLocaleString()} characters</span>
            <span>The original text is kept unchanged.</span>
          </div>
          <div className="sample-list" aria-label="Sample messages">
            <span className="sample-list__label">Try a sample</span>
            {samples.map((sample) => (
              <button
                className="sample-chip"
                key={sample.label}
                onClick={() => setSource(sample.text)}
                disabled={analysisStatus === "analyzing" || isBurning}
                type="button"
              >
                {sample.label}
              </button>
            ))}
          </div>
          <label className="external-consent">
            <input
              type="checkbox"
              checked={externalProcessingConsent}
              onChange={(event) =>
                setExternalProcessingConsent(event.target.checked)
              }
              disabled={analysisStatus === "analyzing" || isBurning}
            />
            <span>
              Use optional Gemini analysis. This sends the current message to
              Google; Citation Lock will independently verify its suggestions.
            </span>
          </label>
          {clipboardError && (
            <p className="inline-error" role="alert">
              {clipboardError}
            </p>
          )}
          {analysisError && (
            <p className="inline-error" role="alert">
              {analysisError}
            </p>
          )}
          <button
            className="button button--primary analyze-button"
            disabled={
              !sourceText.trim() ||
              analysisStatus === "analyzing" ||
              isBurning
            }
            onClick={runAnalysis}
            type="button"
          >
            {analysisStatus === "analyzing"
              ? "Analyzing evidence..."
              : isBurning
                ? "Revealing verified results..."
                : externalProcessingConsent
                  ? "Analyze with Gemini"
                  : "Analyze locally"}
          </button>
        </section>

        <section
          className="panel results-panel"
          aria-labelledby="results-title"
          aria-busy={analysisStatus === "analyzing"}
        >
          <div className="panel__heading">
            <div>
              <p className="eyebrow">02 / REQUIREMENTS</p>
              <h2 id="results-title">Evidence review</h2>
            </div>
            {analysis && (
              <span className="results-count">
                {analysis.requirements.length} tracked
              </span>
            )}
          </div>
          {isGeminiChecking && (
            <p className="gemini-pending-note" role="status">
              Showing local results. Gemini is still checking...
            </p>
          )}
          <div className="results-content">
            {!analysis && (
              <div className="empty-state">
                <span className="empty-state__symbol" aria-hidden="true">
                  ◇
                </span>
                <h3>Clarity starts with a source.</h3>
                <p>
                  Analyze a message to separate confirmed evidence, uncertainty,
                  and missing details.
                </p>
              </div>
            )}
            {analysis && (
              <>
                <SourcePreview
                  text={sourceText}
                  range={selectedRange(selectedRequirement)}
                />
                {(
                  [
                    ["confirmed", "Confirmed", "✓"],
                    ["unclear", "Unclear", "?"],
                    ["missing", "Missing", "—"],
                  ] as const
                ).map(([status, title, mark]) => (
                  <section
                    className={`requirement-group requirement-group--${status}`}
                    key={status}
                    aria-labelledby={`group-${status}`}
                  >
                    <div className="requirement-group__heading">
                      <h3 id={`group-${status}`}>
                        <span aria-hidden="true">{mark}</span>
                        {title}
                      </h3>
                      <span>
                        {groupedRequirements(status).length.toString().padStart(2, "0")}
                      </span>
                    </div>
                    {groupedRequirements(status).map((requirement) => {
                      const verification = verificationById.get(requirement.id);
                      const decision =
                        verification?.decision ??
                        (requirement.status === "confirmed"
                          ? "accepted"
                          : undefined);
                      return (
                        <Suspense
                          key={requirement.id}
                          fallback={
                            <article
                              className={`requirement-card requirement-card--${status}`}
                            >
                              <h4>{requirement.statement}</h4>
                              <p className="requirement-card__explanation">
                                {requirement.explanation}
                              </p>
                            </article>
                          }
                        >
                          <CitationShatter decision={decision}>
                            <motion.article
                              className={`requirement-card requirement-card--${status}`}
                              tabIndex={0}
                              onMouseEnter={() =>
                                selectRequirement(requirement.id)
                              }
                              onFocus={() => selectRequirement(requirement.id)}
                              onClick={() => selectRequirement(requirement.id)}
                              whileHover={
                                reducedMotion ? undefined : { y: -1 }
                              }
                              aria-label={`${title}: ${requirement.statement}`}
                            >
                              <div className="requirement-card__topline">
                                <span className="requirement-card__category">
                                  {formatCategory(requirement.category)}
                                </span>
                                <span className="requirement-card__weight">
                                  weight {requirement.weight.toFixed(1)}
                                </span>
                              </div>
                              <h4>{requirement.statement}</h4>
                              {requirement.evidence.map((evidence) => (
                                <blockquote
                                  className="evidence-quote"
                                  key={evidence.id}
                                >
                                  <span>“{evidence.quotation}”</span>
                                  <cite>{evidence.sourceLabel}</cite>
                                </blockquote>
                              ))}
                              <p className="requirement-card__explanation">
                                {verification?.explanation ??
                                  requirement.explanation}
                              </p>
                              {requirement.conflictGroupId && (
                                <p className="conflict-label">
                                  Conflicts with another statement in this message.
                                </p>
                              )}
                              {clarificationByRequirementId.get(
                                requirement.id,
                              ) && (
                                <div className="clarification-suggestion">
                                  <span>Clarification suggested</span>
                                  <p>
                                    {
                                      clarificationByRequirementId.get(
                                        requirement.id,
                                      )?.prompt
                                    }
                                  </p>
                                </div>
                              )}
                            </motion.article>
                          </CitationShatter>
                        </Suspense>
                      );
                    })}
                  </section>
                ))}
              </>
            )}
          </div>
          {isBurning && (
            <Suspense fallback={null}>
              <PaperBurnTransition
                active={isBurning}
                complete={analysisStatus === "complete"}
                sourceText={sourceText}
                onComplete={onBurnComplete}
              />
            </Suspense>
          )}
        </section>
      </div>
      {analysis && (
        <ClarificationStudio
          projectId={clarificationProjectId}
          requirements={analysis.requirements}
        />
      )}
      {analysis && (
        <Suspense fallback={<p role="status">Preparing the prototype studio...</p>}>
          <PrototypeLab
            requirements={
              clarificationStateProjectId === clarificationProjectId &&
              clarifiedRequirements.length
                ? clarifiedRequirements
                : analysis.requirements
            }
            sourceText={sourceText}
            selectedRequirementId={selectedRequirementId}
            onSelectRequirement={selectRequirement}
          />
        </Suspense>
      )}
      <ParticleTextLoader
        active={analysisStatus === "analyzing"}
        status="Analyzing requirements"
      />
    </main>
  );
}
