import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createProject, listProjects } from "../../shared/api/projects";
import { useWorkspaceStore } from "../../shared/state/workspaceStore";
import { Badge, Button, Card, EmptyState, buttonClassName } from "../../shared/ui";
import { Link, useRouter } from "../auth";
import { parseAuthError } from "../auth/authErrors";
import { ShareProjectPanel } from "../sharing";

export function ProjectsPage() {
  const queryClient = useQueryClient();
  const { navigate } = useRouter();
  const setSourceText = useWorkspaceStore((state) => state.setSourceText);
  const setAnalysisStatus = useWorkspaceStore((state) => state.setAnalysisStatus);
  const selectRequirement = useWorkspaceStore((state) => state.selectRequirement);
  const currentSourceText = useWorkspaceStore((state) => state.sourceText);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [sourceText, setLocalSourceText] = useState(currentSourceText);
  const [cloudSyncConsent, setCloudSyncConsent] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [expandedShareId, setExpandedShareId] = useState<string | null>(null);

  const projectsQuery = useQuery({
    queryKey: ["projects"],
    queryFn: () => listProjects(1),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      createProject({
        name: name.trim(),
        description: description.trim() || undefined,
        sourceText: sourceText.trim() || undefined,
        cloudSyncConsent: true,
      }),
    onSuccess: (created) => {
      setName("");
      setDescription("");
      setLocalSourceText("");
      setCloudSyncConsent(false);
      setFormError(null);
      setSuccessMessage(`Saved project "${created.name}".`);
      void queryClient.invalidateQueries({ queryKey: ["projects"] });
    },
    onError: (error) => {
      setSuccessMessage(null);
      setFormError(
        parseAuthError(error, "Unable to create project.").formError ??
          "Unable to create project.",
      );
    },
  });

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);
    setSuccessMessage(null);

    if (!name.trim()) {
      setFormError("Enter a project name.");
      return;
    }
    if (!cloudSyncConsent) {
      setFormError(
        "Explicit consent is required before saving this project to the server.",
      );
      return;
    }

    createMutation.mutate();
  };

  const projects = projectsQuery.data?.results ?? [];

  return (
    <main className="br-page">
      <header className="br-page-header">
        <div className="br-page-header__copy">
          <p className="br-eyebrow">SYNCED PROJECTS</p>
          <h1>Your projects</h1>
          <p>
            Cloud saves are strictly opt-in. Each project stores immutable
            source revisions and supports revocable read-only share links.
          </p>
        </div>
        <Link to="/workspace" className={buttonClassName("secondary")}>
          Open Guest Analyzer
        </Link>
      </header>

      <div className="br-projects-layout">
        <section aria-label="Saved projects">
          {projectsQuery.isLoading ? (
            <Card>
              <p className="br-readiness-note">Loading your projects…</p>
            </Card>
          ) : projectsQuery.isError ? (
            <Card>
              <p className="inline-error" role="alert">
                {parseAuthError(
                  projectsQuery.error,
                  "Unable to load projects.",
                ).formError ?? "Unable to load projects."}
              </p>
            </Card>
          ) : projects.length === 0 ? (
            <EmptyState
              icon="□"
              title="No synced projects yet"
              description="Create your first project on the right to save a client brief with versioned source history and revocable sharing."
            />
          ) : (
            <div className="br-projects-list">
              {projects.map((project) => (
                <Card className="br-project-card" key={project.id}>
                  <div className="br-project-card__top">
                    <h2>{project.name}</h2>
                    <Badge tone="accent">v{project.version}</Badge>
                  </div>
                  {project.description && <p>{project.description}</p>}
                  <div className="br-project-card__meta">
                    <span>
                      Updated {new Date(project.updatedAt).toLocaleDateString()}
                    </span>
                    {project.source ? (
                      <span>Source rev {project.source.revision}</span>
                    ) : (
                      <span>No source saved</span>
                    )}
                  </div>
                  <div className="br-project-card__actions">
                    {project.source && (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          setSourceText(project.source!.sourceText);
                          setAnalysisStatus("idle");
                          selectRequirement(null);
                          navigate("/workspace");
                        }}
                      >
                        Load into Analyzer
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() =>
                        setExpandedShareId((prev) =>
                          prev === project.id ? null : project.id,
                        )
                      }
                    >
                      {expandedShareId === project.id ? "Hide sharing" : "Share"}
                    </Button>
                  </div>
                  {expandedShareId === project.id && (
                    <ShareProjectPanel projectId={project.id} />
                  )}
                </Card>
              ))}
              {projectsQuery.data &&
                projectsQuery.data.count > projects.length && (
                  <p className="br-readiness-note">
                    Showing {projects.length} of {projectsQuery.data.count}{" "}
                    projects.
                  </p>
                )}
            </div>
          )}
        </section>

        <Card>
          <form className="br-project-form" onSubmit={handleSubmit} noValidate>
            <p className="br-eyebrow">NEW PROJECT</p>
            <h2>Save a project</h2>

            {successMessage && (
              <div className="auth-alert auth-alert--success" role="status">
                <span>{successMessage}</span>
              </div>
            )}

            {formError && (
              <p className="inline-error" role="alert">
                {formError}
              </p>
            )}

            <div className="auth-field">
              <label className="auth-field__label" htmlFor="project-name">
                Project name
              </label>
              <input
                id="project-name"
                className="auth-input"
                type="text"
                maxLength={160}
                placeholder="Bakery website redesign"
                value={name}
                onChange={(event) => setName(event.target.value)}
                disabled={createMutation.isPending}
                required
              />
            </div>

            <div className="auth-field">
              <label className="auth-field__label" htmlFor="project-description">
                Description (optional)
              </label>
              <input
                id="project-description"
                className="auth-input"
                type="text"
                placeholder="Client scope summary"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                disabled={createMutation.isPending}
              />
            </div>

            <div className="auth-field">
              <label className="auth-field__label" htmlFor="project-source">
                Client brief (optional)
              </label>
              <textarea
                id="project-source"
                className="br-textarea"
                placeholder="Paste the initial client message to save as revision 1…"
                value={sourceText}
                onChange={(event) => setLocalSourceText(event.target.value)}
                disabled={createMutation.isPending}
              />
            </div>

            <label className="auth-checkbox" htmlFor="project-sync-consent">
              <input
                id="project-sync-consent"
                type="checkbox"
                checked={cloudSyncConsent}
                onChange={(event) => setCloudSyncConsent(event.target.checked)}
                disabled={createMutation.isPending}
              />
              <span>
                I consent to sync and store this project on the BriefReady
                server.
              </span>
            </label>

            <Button
              type="submit"
              variant="primary"
              disabled={createMutation.isPending}
            >
              {createMutation.isPending ? "Saving project…" : "Create project"}
            </Button>
          </form>
        </Card>
      </div>
    </main>
  );
}
