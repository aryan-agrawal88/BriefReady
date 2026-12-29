import { useEffect, useMemo, useState } from "react";
import { createProject as createBackendProject } from "../../shared/api/projects";
import {
  getQuestionnaire,
  listQuestionnaires,
  publishQuestionnaire,
  regenerateQuestionnaire,
  revokeQuestionnaire,
  updateQuestionnaire,
} from "../../shared/api/questionnaires";
import { useWorkspaceStore } from "../../shared/state/workspaceStore";
import { Badge, Button, Card, EmptyState, buttonClassName } from "../../shared/ui";
import { Link, useAuth, useRouter } from "../auth";
import { parseAuthError } from "../auth/authErrors";
import { useDiscoveryStore } from "./discoveryStore";
import {
  analyzeDiscoveryResponses,
  createEmptyCustomQuestion,
  formatAnswerValue,
} from "./engine";
import type { DiscoveryAnswer, DiscoveryQuestion, DiscoveryStatus } from "./types";

const STATUS_META: Record<
  DiscoveryStatus,
  { label: string; tone: "neutral" | "accent" | "unclear" | "confirmed" }
> = {
  draft: { label: "Draft", tone: "neutral" },
  shared: { label: "Shared", tone: "accent" },
  partially_answered: { label: "Partially answered", tone: "unclear" },
  completed: { label: "Completed", tone: "confirmed" },
};

const EXPIRY_OPTIONS = [
  { label: "No expiry", value: "" },
  { label: "Expires in 7 days", value: "7" },
  { label: "Expires in 14 days", value: "14" },
  { label: "Expires in 30 days", value: "30" },
];

function computeExpiryIso(daysValue: string): string | null {
  const days = Number(daysValue);
  if (!days || !Number.isFinite(days)) return null;
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
}

export function DiscoveryBuilderPage() {
  const { navigate } = useRouter();
  const { isAuthenticated } = useAuth();
  const projects = useDiscoveryStore((state) => state.projects);
  const activeProjectId = useDiscoveryStore((state) => state.activeProjectId);
  const selectProject = useDiscoveryStore((state) => state.selectProject);
  const updateQuestions = useDiscoveryStore((state) => state.updateQuestions);
  const markShared = useDiscoveryStore((state) => state.markShared);
  const attachBackendPublication = useDiscoveryStore(
    (state) => state.attachBackendPublication,
  );
  const syncFromBackend = useDiscoveryStore((state) => state.syncFromBackend);
  const mergeBackendQuestionnaires = useDiscoveryStore(
    (state) => state.mergeBackendQuestionnaires,
  );
  const deleteProject = useDiscoveryStore((state) => state.deleteProject);
  const setSourceText = useWorkspaceStore((state) => state.setSourceText);
  const setAnalysisStatus = useWorkspaceStore((state) => state.setAnalysisStatus);
  const selectRequirement = useWorkspaceStore((state) => state.selectRequirement);

  const [tab, setTab] = useState<"builder" | "responses">("builder");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [syncConsent, setSyncConsent] = useState(false);
  const [expiryDays, setExpiryDays] = useState("14");
  const [busy, setBusy] = useState(false);
  const [loadingRemote, setLoadingRemote] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Load published questionnaires from Django when authenticated (cross-device support).
  useEffect(() => {
    if (!isAuthenticated) return;
    let cancelled = false;
    setLoadingRemote(true);
    listQuestionnaires(1)
      .then((page) => {
        if (cancelled) return;
        mergeBackendQuestionnaires(page.results);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(
          parseAuthError(err, "Unable to load saved questionnaires from server.")
            .formError ?? "Unable to load saved questionnaires from server.",
        );
      })
      .finally(() => {
        if (!cancelled) setLoadingRemote(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, mergeBackendQuestionnaires]);

  const project = useMemo(
    () =>
      projects.find((item) => item.id === activeProjectId) ?? projects[0] ?? null,
    [activeProjectId, projects],
  );

  const analysis = useMemo(() => {
    if (!project) return null;
    return analyzeDiscoveryResponses(
      project.initialIdea,
      project.questions,
      project.answers,
    );
  }, [project]);

  if (!project || !analysis) {
    return (
      <main className="br-page br-page--narrow">
        {loadingRemote ? (
          <Card>
            <p className="br-readiness-note" role="status">
              Loading your questionnaires…
            </p>
          </Card>
        ) : (
          <EmptyState
            icon="✦"
            headingLevel="h1"
            title="No discovery questionnaire yet"
            description="Start a project by describing your client's idea in plain language. BriefReady will generate a tailored questionnaire you can review, publish, and share."
            actions={
              <Link to="/start" className={buttonClassName("primary", "lg")}>
                Start a project
              </Link>
            }
          />
        )}
      </main>
    );
  }

  const hasBackendRecord = Boolean(project.backendQuestionnaireId);
  const isExpired = Boolean(
    project.expiresAt && new Date(project.expiresAt).getTime() <= Date.now(),
  );
  const isPublishedActive = Boolean(
    hasBackendRecord && !project.revokedAt && !isExpired,
  );
  const statusInfo = project.revokedAt
    ? { label: "Revoked", tone: "neutral" as const }
    : isExpired
      ? { label: "Expired", tone: "neutral" as const }
      : STATUS_META[project.status];
  const clientUrl = isPublishedActive
    ? project.publicShareUrl ?? ""
    : `${window.location.origin}/respond/${project.shareToken}`;
  const answeredCount = project.questions.filter((q) =>
    Boolean(formatAnswerValue(project.answers[q.id])),
  ).length;

  const persistQuestions = async (nextQuestions: DiscoveryQuestion[]) => {
    if (!project.backendQuestionnaireId) {
      updateQuestions(project.id, nextQuestions);
      return;
    }

    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const updated = await updateQuestionnaire(project.backendQuestionnaireId, {
        questions: nextQuestions,
        expectedUpdatedAt: project.updatedAt,
      });
      syncFromBackend(project.id, {
        questions: updated.questions as DiscoveryQuestion[],
        answers: updated.answers as Record<string, DiscoveryAnswer>,
        status: updated.status,
        expiresAt: updated.expiresAt,
        revokedAt: updated.revokedAt,
        submittedAt: updated.submittedAt,
        updatedAt: updated.updatedAt,
      });
      setNotice("Saved question changes to the server.");
    } catch (err) {
      setError(
        parseAuthError(
          err,
          "Could not save question edits to the server. Changes were not applied.",
        ).formError ?? "Could not save question edits to the server.",
      );
    } finally {
      setBusy(false);
    }
  };

  const handleShareCopy = async () => {
    if (!clientUrl) {
      setError(
        "The raw share URL is no longer cached in this browser. Click Regenerate link to create a fresh shareable link.",
      );
      return;
    }
    if (!hasBackendRecord) {
      markShared(project.id);
    }
    setError(null);
    try {
      await navigator.clipboard.writeText(clientUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
      setError(
        "Clipboard access failed. Copy the link manually from the Open client view tab.",
      );
    }
  };

  const handlePublish = async () => {
    setError(null);
    setNotice(null);

    if (!syncConsent) {
      setError(
        "Confirm consent below before publishing this questionnaire to the server.",
      );
      return;
    }

    setBusy(true);
    try {
      let syncedProjectId = project.syncedProjectId;
      if (!syncedProjectId) {
        const createdProject = await createBackendProject({
          name: project.name,
          description: project.summary.purpose,
          sourceText: project.initialIdea,
          cloudSyncConsent: true,
        });
        syncedProjectId = createdProject.id;
      }

      const expiresAt = computeExpiryIso(expiryDays);
      const published = await publishQuestionnaire({
        projectId: syncedProjectId,
        title: project.name,
        clientName: project.clientName ?? "",
        initialIdea: project.initialIdea,
        summary: project.summary as unknown as Record<string, unknown>,
        questions: project.questions,
        expiresAt,
      });

      const appUrl = `${window.location.origin}/respond/${published.token}`;
      attachBackendPublication(project.id, {
        backendQuestionnaireId: published.questionnaire.id,
        syncedProjectId,
        publicShareUrl: appUrl,
        status: published.questionnaire.status,
        expiresAt: published.questionnaire.expiresAt,
        updatedAt: published.questionnaire.updatedAt,
      });
      setSyncConsent(false);
      setNotice(
        "Published! This link now works across any device or browser — copy and send it to your client.",
      );
    } catch (err) {
      setError(
        parseAuthError(
          err,
          "Could not publish the questionnaire. Ensure you are signed in and try again.",
        ).formError ?? "Could not publish the questionnaire.",
      );
    } finally {
      setBusy(false);
    }
  };

  const handleRegenerate = async () => {
    if (!project.backendQuestionnaireId) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const expiresAt = computeExpiryIso(expiryDays);
      const regenerated = await regenerateQuestionnaire(
        project.backendQuestionnaireId,
        { expiresAt },
      );
      const appUrl = `${window.location.origin}/respond/${regenerated.token}`;
      attachBackendPublication(project.id, {
        backendQuestionnaireId: regenerated.questionnaire.id,
        syncedProjectId: regenerated.questionnaire.projectId,
        publicShareUrl: appUrl,
        status: regenerated.questionnaire.status,
        expiresAt: regenerated.questionnaire.expiresAt,
        updatedAt: regenerated.questionnaire.updatedAt,
      });
      setCopied(false);
      setNotice(
        "New client link generated. The previous link has been invalidated.",
      );
    } catch (err) {
      setError(
        parseAuthError(err, "Unable to regenerate client link.").formError ??
          "Unable to regenerate client link.",
      );
    } finally {
      setBusy(false);
    }
  };

  const handleSyncResponses = async () => {
    if (!project.backendQuestionnaireId) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const latest = await getQuestionnaire(project.backendQuestionnaireId);
      syncFromBackend(project.id, {
        questions: latest.questions as DiscoveryQuestion[],
        answers: latest.answers as Record<string, DiscoveryAnswer>,
        status: latest.status,
        expiresAt: latest.expiresAt,
        revokedAt: latest.revokedAt,
        submittedAt: latest.submittedAt,
        updatedAt: latest.updatedAt,
      });
      setNotice("Synced latest client responses from the server.");
    } catch (err) {
      setError(
        parseAuthError(err, "Unable to sync responses.").formError ??
          "Unable to sync responses.",
      );
    } finally {
      setBusy(false);
    }
  };

  const handleRevoke = async () => {
    if (!project.backendQuestionnaireId) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const revoked = await revokeQuestionnaire(project.backendQuestionnaireId);
      syncFromBackend(project.id, {
        questions: revoked.questions as DiscoveryQuestion[],
        answers: revoked.answers as Record<string, DiscoveryAnswer>,
        status: revoked.status,
        expiresAt: revoked.expiresAt,
        revokedAt: revoked.revokedAt,
        submittedAt: revoked.submittedAt,
        updatedAt: revoked.updatedAt,
      });
      setNotice("Client link revoked. It can no longer be opened or submitted.");
    } catch (err) {
      setError(
        parseAuthError(err, "Unable to revoke the link.").formError ??
          "Unable to revoke the link.",
      );
    } finally {
      setBusy(false);
    }
  };

  const handleQuestionChange = (
    questionId: string,
    patch: Partial<DiscoveryQuestion>,
  ) => {
    const next = project.questions.map((question) =>
      question.id === questionId ? { ...question, ...patch } : question,
    );
    void persistQuestions(next);
  };

  const handleRemoveQuestion = (questionId: string) => {
    void persistQuestions(
      project.questions.filter((question) => question.id !== questionId),
    );
  };

  const handleMoveQuestion = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= project.questions.length) return;
    const copy = [...project.questions];
    const [moved] = copy.splice(index, 1);
    copy.splice(target, 0, moved);
    void persistQuestions(copy);
  };

  const handleAddQuestion = () => {
    const created = createEmptyCustomQuestion();
    const withPrompt: DiscoveryQuestion = {
      ...created,
      prompt: created.prompt || "New custom question",
    };
    setEditingId(withPrompt.id);
    void persistQuestions([...project.questions, withPrompt]);
  };

  const handleSendToAnalyzer = () => {
    setSourceText(analysis.synthesizedBrief);
    setAnalysisStatus("idle");
    selectRequirement(null);
    navigate("/workspace");
  };

  return (
    <main className="br-page">
      <header className="br-page-header">
        <div className="br-page-header__copy">
          <div className="disc-title-row">
            <p className="br-eyebrow">PROJECT WORKSPACE</p>
            <Badge tone={statusInfo.tone}>{statusInfo.label}</Badge>
            {project.isSample ? (
              <Badge tone="unclear">Sample data</Badge>
            ) : (
              <Badge tone={isPublishedActive ? "confirmed" : "neutral"}>
                {isPublishedActive ? "Live backend link" : "Local draft"}
              </Badge>
            )}
          </div>
          <h1>{project.name}</h1>
          <p>{project.initialIdea}</p>
        </div>

        <div className="br-readiness-header-actions">
          {projects.length > 1 && (
            <select
              className="disc-select"
              aria-label="Switch discovery project"
              value={project.id}
              onChange={(event) => selectProject(event.target.value)}
            >
              {projects.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          )}
          {!hasBackendRecord && (
            <Button
              variant="danger"
              size="sm"
              onClick={() => deleteProject(project.id)}
            >
              Delete draft
            </Button>
          )}
          <Link to="/start" className={buttonClassName("secondary")}>
            New project
          </Link>
          <Button variant="primary" onClick={handleSendToAnalyzer}>
            Open in Analyzer &amp; Preview →
          </Button>
        </div>
      </header>

      {/* Workflow Stepper */}
      <ol className="disc-stepper" aria-label="Project discovery progress">
        <li className="is-done">1. Idea captured</li>
        <li className="is-done">2. Discovery drafted</li>
        <li className={isPublishedActive ? "is-done" : "is-active"}>
          3. {isPublishedActive ? "Published link" : "Ready to publish"}
        </li>
        <li className={answeredCount > 0 ? "is-done" : ""}>
          4. Responses ({answeredCount}/{project.questions.length})
        </li>
        <li>5. Analyze &amp; prototype</li>
      </ol>

      {notice && (
        <div className="auth-alert auth-alert--success disc-banner" role="status">
          <span>{notice}</span>
        </div>
      )}
      {error && (
        <div className="auth-alert auth-alert--error disc-banner" role="alert">
          <span>{error}</span>
        </div>
      )}

      {/* Contextual Recommended Next Action */}
      <Card className="disc-next-banner" aria-label="Recommended next step">
        <div>
          <p className="br-eyebrow">RECOMMENDED NEXT STEP</p>
          <p className="disc-next-banner__text">
            {project.status === "completed"
              ? "All required discovery questions are answered. Run Brief Analyzer & Citation Lock to verify requirements, resolve gaps, and generate a concept preview."
              : project.status === "partially_answered"
                ? "Your client has started responding. Review their answers or sync updates before moving to requirement analysis."
                : isPublishedActive
                  ? "Your live client link is ready. Share it with your client, then click Sync responses once they reply."
                  : "Review or edit your generated questions below, then publish a live client link (or test the client view directly)."}
          </p>
        </div>
        {project.status === "completed" ? (
          <Button variant="primary" onClick={handleSendToAnalyzer}>
            Verify &amp; Analyze Requirements →
          </Button>
        ) : project.status === "partially_answered" ? (
          <Button variant="primary" onClick={() => setTab("responses")}>
            Review client responses →
          </Button>
        ) : (
          <Link
            to={
              isPublishedActive && clientUrl
                ? clientUrl.replace(window.location.origin, "")
                : `/respond/${project.shareToken}`
            }
            className={buttonClassName("primary")}
            onClick={() => {
              if (!hasBackendRecord) markShared(project.id);
            }}
          >
            Preview client questionnaire →
          </Link>
        )}
      </Card>

      {/* Stage 2 Summary Card */}
      <section
        className="disc-summary-grid"
        aria-label="Initial discovery summary"
      >
        <Card>
          <p className="br-eyebrow">DETECTED PRODUCT</p>
          <h2 className="disc-summary-title">{project.summary.productType}</h2>
          <p className="disc-summary-copy">{project.summary.purpose}</p>
        </Card>
        <Card>
          <p className="br-eyebrow">TARGET AUDIENCE</p>
          <p className="disc-summary-copy disc-summary-copy--lead">
            {project.summary.targetAudience}
          </p>
          {project.clientName && (
            <p className="br-readiness-note">Client: {project.clientName}</p>
          )}
        </Card>
        <Card>
          <p className="br-eyebrow">KNOWN FROM INITIAL IDEA</p>
          {project.summary.knownRequirements.length === 0 ? (
            <p className="disc-summary-copy">
              No explicit features or constraints detected yet.
            </p>
          ) : (
            <ul className="disc-chip-list">
              {project.summary.knownRequirements.map((item) => (
                <li key={item}>
                  <Badge tone="confirmed">{item}</Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </section>

      {/* Share / Publish Card */}
      <Card className="disc-share-card">
        <div className="disc-share-card__info">
          <p className="br-eyebrow">
            STAGE 3 ·{" "}
            {hasBackendRecord
              ? "CROSS-DEVICE CLIENT LINK"
              : "PUBLISH & SHARE WITH CLIENT"}
          </p>
          <h2>
            {isPublishedActive
              ? `Live link for ${project.clientName || "your client"}`
              : hasBackendRecord
                ? "Link inactive — regenerate to share again"
                : `Share this questionnaire with ${project.clientName || "your client"}`}
          </h2>
          {hasBackendRecord ? (
            <>
              <p className="br-readiness-note">
                Stored with a SHA-256 token digest. Updated{" "}
                {new Date(project.updatedAt).toLocaleString()}
                {project.submittedAt
                  ? ` · Submitted ${new Date(project.submittedAt).toLocaleString()}`
                  : ""}
                {project.expiresAt
                  ? ` · Expires ${new Date(project.expiresAt).toLocaleDateString()}`
                  : " · No expiry"}
              </p>
              {isPublishedActive && !clientUrl && (
                <p className="br-readiness-note">
                  Raw link is not cached on this device (only its hash is stored
                  on the server). Click <strong>Regenerate link</strong> to
                  issue a new shareable URL.
                </p>
              )}
            </>
          ) : isAuthenticated ? (
            <>
              <p className="br-readiness-note">
                Publish to generate a secure cross-device link backed by Django.
              </p>
              <label className="auth-checkbox disc-consent">
                <input
                  type="checkbox"
                  checked={syncConsent}
                  onChange={(event) => setSyncConsent(event.target.checked)}
                />
                <span>
                  I consent to save this project and questionnaire on the
                  BriefReady server so my client can respond remotely.
                </span>
              </label>
            </>
          ) : (
            <p className="br-readiness-note">
              You are in guest mode (this preview link only works in this
              browser).{" "}
              <Link to="/login" className="auth-link">
                Sign in
              </Link>{" "}
              to publish a live cross-device client link.
            </p>
          )}
        </div>

        <div className="disc-share-card__actions">
          {(hasBackendRecord || isAuthenticated) && (
            <select
              className="disc-select"
              aria-label="Link expiration"
              value={expiryDays}
              onChange={(event) => setExpiryDays(event.target.value)}
            >
              {EXPIRY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          )}

          {hasBackendRecord ? (
            <>
              {isPublishedActive && (
                <Button variant="secondary" onClick={() => void handleShareCopy()}>
                  {copied ? "Link copied!" : "Copy live link"}
                </Button>
              )}
              <Button
                variant="secondary"
                disabled={busy}
                onClick={() => void handleSyncResponses()}
              >
                {busy ? "Syncing…" : "Sync responses"}
              </Button>
              <Button
                variant="secondary"
                disabled={busy}
                onClick={() => void handleRegenerate()}
              >
                Regenerate link
              </Button>
              {isPublishedActive && (
                <Button
                  variant="danger"
                  disabled={busy}
                  onClick={() => void handleRevoke()}
                >
                  Revoke
                </Button>
              )}
              {isPublishedActive && clientUrl && (
                <a
                  href={clientUrl}
                  className={buttonClassName("primary")}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Open client view →
                </a>
              )}
            </>
          ) : (
            <>
              {isAuthenticated && (
                <Button
                  variant="primary"
                  disabled={busy}
                  onClick={() => void handlePublish()}
                >
                  {busy ? "Publishing…" : "Publish live link"}
                </Button>
              )}
              <Button variant="secondary" onClick={() => void handleShareCopy()}>
                {copied ? "Link copied!" : "Copy local preview"}
              </Button>
              <Link
                to={`/respond/${project.shareToken}`}
                className={buttonClassName(isAuthenticated ? "ghost" : "primary")}
                onClick={() => markShared(project.id)}
              >
                Preview client view →
              </Link>
            </>
          )}
        </div>
      </Card>

      {/* Tabs: Builder / Responses */}
      <div className="disc-tabs" role="tablist" aria-label="Discovery views">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "builder"}
          className={`disc-tab ${tab === "builder" ? "is-active" : ""}`.trim()}
          onClick={() => setTab("builder")}
        >
          Questionnaire Builder ({project.questions.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "responses"}
          className={`disc-tab ${tab === "responses" ? "is-active" : ""}`.trim()}
          onClick={() => setTab("responses")}
        >
          Client Responses &amp; Analysis ({answeredCount})
        </button>
      </div>

      {tab === "builder" ? (
        <section className="disc-questions-list" aria-label="Editable questions">
          {project.questions.map((question, index) => {
            const isEditing = editingId === question.id;
            const currentAnswer = formatAnswerValue(project.answers[question.id]);

            return (
              <Card className="disc-q-card" key={question.id}>
                <div className="disc-q-card__top">
                  <div className="disc-q-card__meta">
                    <span className="br-step-card__index">
                      Q{(index + 1).toString().padStart(2, "0")}
                    </span>
                    <Badge tone="neutral">{question.section}</Badge>
                    <Badge tone={question.required ? "accent" : "neutral"}>
                      {question.required ? "Required" : "Optional"}
                    </Badge>
                    {question.condition && (
                      <Badge tone="cyan">Conditional</Badge>
                    )}
                  </div>
                  <div className="disc-q-card__controls">
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={`Move question ${index + 1} up`}
                      disabled={index === 0 || busy}
                      onClick={() => handleMoveQuestion(index, -1)}
                    >
                      ↑
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={`Move question ${index + 1} down`}
                      disabled={index === project.questions.length - 1 || busy}
                      onClick={() => handleMoveQuestion(index, 1)}
                    >
                      ↓
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={busy}
                      onClick={() =>
                        setEditingId(isEditing ? null : question.id)
                      }
                    >
                      {isEditing ? "Done" : "Edit"}
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      disabled={busy}
                      onClick={() => handleRemoveQuestion(question.id)}
                    >
                      Remove
                    </Button>
                  </div>
                </div>

                {isEditing ? (
                  <div className="disc-q-edit">
                    <div className="auth-field">
                      <label
                        className="auth-field__label"
                        htmlFor={`prompt-${question.id}`}
                      >
                        Question prompt
                      </label>
                      <input
                        id={`prompt-${question.id}`}
                        className="auth-input"
                        type="text"
                        defaultValue={question.prompt}
                        onBlur={(event) => {
                          if (event.target.value !== question.prompt) {
                            handleQuestionChange(question.id, {
                              prompt: event.target.value,
                            });
                          }
                        }}
                      />
                    </div>
                    <div className="auth-field">
                      <label
                        className="auth-field__label"
                        htmlFor={`helper-${question.id}`}
                      >
                        Helpful explanation
                      </label>
                      <input
                        id={`helper-${question.id}`}
                        className="auth-input"
                        type="text"
                        defaultValue={question.helperText}
                        onBlur={(event) => {
                          if (event.target.value !== question.helperText) {
                            handleQuestionChange(question.id, {
                              helperText: event.target.value,
                            });
                          }
                        }}
                      />
                    </div>
                    <label className="auth-checkbox">
                      <input
                        type="checkbox"
                        checked={question.required}
                        disabled={busy}
                        onChange={(event) =>
                          handleQuestionChange(question.id, {
                            required: event.target.checked,
                          })
                        }
                      />
                      <span>Required for client submission</span>
                    </label>
                  </div>
                ) : (
                  <>
                    <h3 className="disc-q-card__prompt">
                      {question.prompt || "Untitled question"}
                    </h3>
                    <p className="disc-q-card__helper">{question.helperText}</p>
                    {question.options && (
                      <div className="disc-option-pills">
                        {question.options.map((opt) => (
                          <span className="disc-option-pill" key={opt}>
                            {opt}
                          </span>
                        ))}
                      </div>
                    )}
                    {currentAnswer && (
                      <p className="disc-q-card__answer">
                        <strong>Client answered:</strong> {currentAnswer}
                      </p>
                    )}
                  </>
                )}
              </Card>
            );
          })}

          <div className="disc-add-row">
            <Button
              variant="secondary"
              disabled={busy}
              onClick={handleAddQuestion}
            >
              + Add custom question
            </Button>
          </div>
        </section>
      ) : (
        <section
          className="disc-analysis-grid"
          aria-label="Client response analysis"
        >
          <Card>
            <p className="br-eyebrow">CONFIRMED FROM CLIENT ANSWERS</p>
            {analysis.confirmed.length === 0 ? (
              <p className="br-readiness-note">
                No client answers recorded yet. Share the link or open the
                client view to answer the questionnaire.
              </p>
            ) : (
              <ul className="disc-trace-list">
                {analysis.confirmed.map((item) => (
                  <li key={item.questionId}>
                    <strong>{item.statement}</strong>
                    <span>Source: Client answer to “{item.prompt}”</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <div className="disc-analysis-side">
            <Card>
              <p className="br-eyebrow">STILL MISSING / UNANSWERED</p>
              {analysis.unansweredRequired.length === 0 ? (
                <p className="br-readiness-note">
                  All required questions have been answered.
                </p>
              ) : (
                <ul className="disc-plain-list">
                  {analysis.unansweredRequired.map((q) => (
                    <li key={q.id}>{q.prompt}</li>
                  ))}
                </ul>
              )}
            </Card>

            {analysis.conflicts.length > 0 && (
              <Card className="disc-conflict-card">
                <p className="br-eyebrow">CONFLICTS DETECTED</p>
                {analysis.conflicts.map((conflict) => (
                  <div key={conflict.title}>
                    <h3>{conflict.title}</h3>
                    <p>{conflict.detail}</p>
                  </div>
                ))}
              </Card>
            )}

            <Card>
              <p className="br-eyebrow">ASSUMPTIONS FLAGGED</p>
              {analysis.assumptions.length === 0 ? (
                <p className="br-readiness-note">
                  No open assumptions flagged right now.
                </p>
              ) : (
                <ul className="disc-plain-list">
                  {analysis.assumptions.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              )}
            </Card>

            <Card>
              <p className="br-eyebrow">NEXT STEP</p>
              <p className="br-readiness-note">
                Send the structured brief to Brief Analyzer to run Citation Lock,
                Clarification Studio, the 64-block Readiness Cube, and Concept
                Preview Lab.
              </p>
              <div className="disc-next-action">
                <Button variant="primary" onClick={handleSendToAnalyzer}>
                  Continue to Brief Analyzer →
                </Button>
              </div>
            </Card>
          </div>
        </section>
      )}
    </main>
  );
}
