import { lazy, Suspense } from "react";
import { useWorkspaceStore } from "../../shared/state/workspaceStore";
import { Badge, Card, EmptyState, buttonClassName } from "../../shared/ui";
import { Link } from "../auth";
import { useClarificationStore } from "../clarifications/state/clarificationStore";

const PrototypeLab = lazy(async () => {
  const module = await import("../prototype-lab/PrototypeLab");
  return { default: module.PrototypeLab };
});

export function PreviewStudioPage() {
  const sourceText = useWorkspaceStore((state) => state.sourceText);
  const selectedRequirementId = useWorkspaceStore(
    (state) => state.selectedRequirementId,
  );
  const selectRequirement = useWorkspaceStore(
    (state) => state.selectRequirement,
  );
  const readiness = useWorkspaceStore((state) => state.readiness);
  const requirements = useClarificationStore((state) => state.requirements);
  const confirmedCount = requirements.filter(
    (requirement) => requirement.status === "confirmed",
  ).length;

  return (
    <main className="br-page">
      <header className="br-page-header">
        <div className="br-page-header__copy">
          <p className="br-eyebrow">05 / PREVIEW STUDIO</p>
          <h1>Prototype Lab</h1>
          <p>
            Generate an isolated, responsive HTML preview strictly from
            confirmed requirements in your current workspace. Guest previews run
            locally in your browser — nothing is saved to the cloud without an
            authenticated project.
          </p>
        </div>
        <div className="br-readiness-header-actions">
          {readiness && (
            <Badge tone={readiness.status === "ready" ? "confirmed" : "cyan"}>
              {readiness.score}% ready · {confirmedCount} confirmed
            </Badge>
          )}
          <Link to="/readiness" className={buttonClassName("secondary")}>
            Readiness Cube
          </Link>
          <Link to="/workspace" className={buttonClassName("ghost")}>
            Back to Workspace
          </Link>
        </div>
      </header>

      {requirements.length === 0 ? (
        <EmptyState
          icon="⬡"
          title="No analyzed requirements in this session yet"
          description="Analyze a client brief in the Workspace first so Citation Lock can verify confirmed requirements before generating a prototype preview."
          actions={
            <>
              <Link to="/workspace" className={buttonClassName("primary")}>
                Analyze a client brief
              </Link>
              <Link to="/projects" className={buttonClassName("secondary")}>
                Load a saved project
              </Link>
            </>
          }
        />
      ) : (
        <Suspense
          fallback={
            <Card>
              <p className="br-readiness-note" role="status">
                Preparing the prototype studio…
              </p>
            </Card>
          }
        >
          <PrototypeLab
            requirements={requirements}
            sourceText={sourceText}
            selectedRequirementId={selectedRequirementId}
            onSelectRequirement={selectRequirement}
          />
        </Suspense>
      )}
    </main>
  );
}
