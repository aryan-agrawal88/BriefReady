import { useWorkspaceStore } from "../../shared/state/workspaceStore";
import { Badge, Card, EmptyState, buttonClassName } from "../../shared/ui";
import { Link } from "../auth";

export function PreviewPlaceholderPage() {
  const readiness = useWorkspaceStore((state) => state.readiness);

  return (
    <main className="br-page">
      <header className="br-page-header">
        <div className="br-page-header__copy">
          <p className="br-eyebrow">05 / VISUAL PREVIEW &amp; PROTOTYPE LAB</p>
          <h1>Preview Studio</h1>
          <p>
            This workspace boundary is ready for the Visual Preview Studio,
            Prototype Lab, and standalone HTML export module. Prototype
            generation is intentionally not simulated here.
          </p>
        </div>
        <Badge tone="unclear">Module integration pending</Badge>
      </header>

      <div className="br-preview-grid">
        <Card className="br-preview-card">
          <p className="br-eyebrow">UPSTREAM READINESS</p>
          {readiness ? (
            <>
              <h2>{readiness.score}% ready for prototyping</h2>
              <p className="br-preview-card__copy">
                {readiness.confirmedCount} confirmed · {readiness.unclearCount}{" "}
                unclear · {readiness.missingCount} missing requirements are
                tracked in workspace state.
              </p>
            </>
          ) : (
            <>
              <h2>No active brief analyzed yet</h2>
              <p className="br-preview-card__copy">
                Analyze a message in the workspace and clarify open questions so
                verified requirements can flow into the prototype configuration.
              </p>
            </>
          )}
          <div className="br-preview-card__actions">
            <Link to="/workspace" className={buttonClassName("secondary")}>
              Open Analyzer
            </Link>
            <Link to="/readiness" className={buttonClassName("ghost")}>
              View Readiness Cube →
            </Link>
          </div>
        </Card>

        <Card className="br-preview-card">
          <p className="br-eyebrow">READY API BOUNDARY</p>
          <h2>Connected contracts</h2>
          <ul className="br-checklist">
            <li>
              <Badge tone="confirmed">Ready</Badge>
              <span>
                Backend <code>/api/prototypes/</code> versioned config CRUD
              </span>
            </li>
            <li>
              <Badge tone="confirmed">Ready</Badge>
              <span>
                Typed client <code>shared/api/prototypes.ts</code>
              </span>
            </li>
            <li>
              <Badge tone="missing">Pending</Badge>
              <span>Component registry &amp; requirement-to-UI mapping</span>
            </li>
            <li>
              <Badge tone="missing">Pending</Badge>
              <span>Visual Preview Studio &amp; standalone HTML export</span>
            </li>
          </ul>
        </Card>
      </div>

      <div className="br-preview-empty">
        <EmptyState
          icon="⬡"
          title="Prototype Lab awaiting feature module"
          description="Once Aviral's prototype module lands under frontend/src/features/prototypes/, it plugs directly into this route using shared PrototypeConfiguration contracts and shared/api/prototypes.ts."
          actions={
            <Link to="/projects" className={buttonClassName("primary")}>
              Manage &amp; share projects
            </Link>
          }
        />
      </div>
    </main>
  );
}
