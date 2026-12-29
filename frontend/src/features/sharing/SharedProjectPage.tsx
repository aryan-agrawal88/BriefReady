import { useQuery } from "@tanstack/react-query";
import { getSharedProject } from "../../shared/api/sharing";
import { Badge, Card, EmptyState, buttonClassName } from "../../shared/ui";
import { Link } from "../auth";

interface SharedProjectPageProps {
  token: string;
}

export function SharedProjectPage({ token }: SharedProjectPageProps) {
  const query = useQuery({
    queryKey: ["shared-project", token],
    queryFn: () => getSharedProject(token),
    enabled: Boolean(token),
    retry: false,
  });

  if (!token) {
    return (
      <main className="br-page br-page--narrow">
        <EmptyState
          icon="!"
          headingLevel="h1"
          title="Invalid share link"
          description="This share URL is missing its access token."
          actions={
            <Link to="/" className={buttonClassName("primary")}>
              Back to BriefReady
            </Link>
          }
        />
      </main>
    );
  }

  if (query.isLoading) {
    return (
      <main className="br-page br-page--narrow" aria-busy="true">
        <Card>
          <p className="br-readiness-note">Loading shared project…</p>
        </Card>
      </main>
    );
  }

  if (query.isError || !query.data) {
    return (
      <main className="br-page br-page--narrow">
        <EmptyState
          icon="×"
          headingLevel="h1"
          title="Share link unavailable"
          description="This share link is invalid, has expired, or has been revoked by the project owner."
          actions={
            <Link to="/" className={buttonClassName("primary")}>
              Open BriefReady
            </Link>
          }
        />
      </main>
    );
  }

  const { project } = query.data;

  return (
    <main className="br-page br-page--narrow">
      <header className="br-page-header">
        <div className="br-page-header__copy">
          <p className="br-eyebrow">READ-ONLY SHARED PROJECT</p>
          <h1>{project.name}</h1>
          {project.description && <p>{project.description}</p>}
        </div>
        <Badge tone="cyan">Read-only snapshot</Badge>
      </header>

      {project.requirements.length === 0 ? (
        <EmptyState
          icon="◇"
          title="No requirements shared yet"
          description="The owner has not saved any requirements to this project."
        />
      ) : (
        <div className="br-shared-reqs">
          {project.requirements.map((req, index) => (
            <Card className="br-shared-req" key={`${req.category}-${index}`}>
              <div className="br-shared-req__top">
                <span className="br-shared-req__category">
                  {req.category.replaceAll("_", " ")}
                </span>
                <Badge tone={req.status}>{req.status}</Badge>
              </div>
              <h3>{req.statement}</h3>
              {req.explanation && <p>{req.explanation}</p>}
            </Card>
          ))}
        </div>
      )}
    </main>
  );
}
