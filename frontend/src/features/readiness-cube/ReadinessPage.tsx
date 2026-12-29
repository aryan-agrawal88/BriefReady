import { useWorkspaceStore } from "../../shared/state/workspaceStore";
import { Badge, Card, EmptyState, buttonClassName } from "../../shared/ui";
import { Link } from "../auth";
import { ReadinessCube } from "./ReadinessCube";
import { normalizeCubeCounts, TOTAL_BLOCKS } from "./blockLayout";

function statusTone(status: "not_ready" | "needs_clarification" | "ready") {
  if (status === "ready") return "confirmed" as const;
  if (status === "needs_clarification") return "unclear" as const;
  return "neutral" as const;
}

function statusLabel(status: "not_ready" | "needs_clarification" | "ready") {
  if (status === "ready") return "Ready to build";
  if (status === "needs_clarification") return "Needs clarification";
  return "Not ready";
}

export function ReadinessPage() {
  const readiness = useWorkspaceStore((state) => state.readiness);
  const counts = normalizeCubeCounts(readiness);

  return (
    <main className="br-page">
      <header className="br-page-header">
        <div className="br-page-header__copy">
          <p className="br-eyebrow">04 / READINESS VISUALIZATION</p>
          <h1>64-Block Readiness Cube</h1>
          <p>
            Every block maps directly to the weighted readiness calculation from
            the clarification engine. Nothing is inferred or recalculated here.
          </p>
        </div>
        <div className="br-readiness-header-actions">
          <Link to="/workspace" className={buttonClassName("secondary")}>
            Back to Analyzer
          </Link>
          <Link to="/preview" className={buttonClassName("primary")}>
            Open Preview Lab
          </Link>
        </div>
      </header>

      <div className="br-readiness-grid">
        <Card className="br-readiness-grid__cube">
          <ReadinessCube readiness={readiness} />
        </Card>

        <div className="br-readiness-grid__details">
          {readiness ? (
            <>
              <Card>
                <div className="br-readiness-score-row">
                  <div>
                    <p className="br-eyebrow">WEIGHTED READINESS</p>
                    <p className="br-readiness-score">{readiness.score}%</p>
                  </div>
                  <Badge tone={statusTone(readiness.status)}>
                    {statusLabel(readiness.status)}
                  </Badge>
                </div>

                <div className="br-readiness-bar" aria-hidden="true">
                  <span
                    className="br-readiness-bar__resolved"
                    style={{
                      width: `${(counts.resolved / TOTAL_BLOCKS) * 100}%`,
                    }}
                  />
                  <span
                    className="br-readiness-bar__unresolved"
                    style={{
                      width: `${(counts.unresolved / TOTAL_BLOCKS) * 100}%`,
                    }}
                  />
                </div>

                <div className="br-readiness-counts">
                  <div className="br-readiness-count">
                    <span>Confirmed</span>
                    <strong>{readiness.confirmedCount}</strong>
                  </div>
                  <div className="br-readiness-count">
                    <span>Unclear</span>
                    <strong>{readiness.unclearCount}</strong>
                  </div>
                  <div className="br-readiness-count">
                    <span>Missing</span>
                    <strong>{readiness.missingCount}</strong>
                  </div>
                </div>
              </Card>

              <Card>
                <p className="br-eyebrow">CUBE ALLOCATION</p>
                <p className="br-readiness-note">
                  {counts.resolved} resolved · {counts.unresolved} unresolved ·{" "}
                  {counts.neutral} neutral ({TOTAL_BLOCKS} total voxels).
                  Last calculated{" "}
                  {new Date(readiness.calculatedAt).toLocaleTimeString()}.
                </p>
              </Card>
            </>
          ) : (
            <EmptyState
              icon="◫"
              title="No readiness snapshot yet"
              description="Run an analysis in the Brief Analyzer workspace and resolve questions in Clarification Studio to populate the 64-block readiness cube."
              actions={
                <Link to="/workspace" className={buttonClassName("primary")}>
                  Analyze a client brief
                </Link>
              }
            />
          )}
        </div>
      </div>
    </main>
  );
}
