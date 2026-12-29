import { lazy, Suspense } from "react";
import {
  AccountPage,
  AuthProvider,
  ForgotPasswordPage,
  Link,
  LoginPage,
  ProtectedRoute,
  RegisterPage,
  ResetPasswordPage,
  RouterProvider,
  SessionHeaderBar,
  useRouter,
} from "../features/auth";
import { LandingPage } from "../features/landing";
import { Card, EmptyState, buttonClassName } from "../shared/ui";

const BriefAnalyzerWorkspace = lazy(async () => {
  const m = await import("../features/brief-analyzer/BriefAnalyzerWorkspace");
  return { default: m.BriefAnalyzerWorkspace };
});
const DiscoveryBuilderPage = lazy(async () => {
  const m = await import("../features/discovery/DiscoveryBuilderPage");
  return { default: m.DiscoveryBuilderPage };
});
const StartProjectPage = lazy(async () => {
  const m = await import("../features/discovery/StartProjectPage");
  return { default: m.StartProjectPage };
});
const ClientQuestionnairePage = lazy(async () => {
  const m = await import("../features/discovery/ClientQuestionnairePage");
  return { default: m.ClientQuestionnairePage };
});
const ProjectsPage = lazy(async () => {
  const m = await import("../features/projects/ProjectsPage");
  return { default: m.ProjectsPage };
});
const ReadinessPage = lazy(async () => {
  const m = await import("../features/readiness-cube/ReadinessPage");
  return { default: m.ReadinessPage };
});
const SharedProjectPage = lazy(async () => {
  const m = await import("../features/sharing/SharedProjectPage");
  return { default: m.SharedProjectPage };
});
const PreviewStudioPage = lazy(async () => {
  const m = await import("../features/workspace/PreviewStudioPage");
  return { default: m.PreviewStudioPage };
});

function RouteLoading() {
  return (
    <main className="br-page br-page--narrow" aria-busy="true">
      <Card>
        <p className="br-readiness-note">Loading…</p>
      </Card>
    </main>
  );
}

function NotFoundPage({ path }: { path: string }) {
  return (
    <main className="br-page br-page--narrow">
      <EmptyState
        icon="404"
        headingLevel="h1"
        title="Page not found"
        description={`We couldn't find "${path}". Return to the BriefReady overview or open your project workspace.`}
        actions={
          <>
            <Link to="/" className={buttonClassName("secondary")}>
              Back to Home
            </Link>
            <Link to="/discovery" className={buttonClassName("primary")}>
              Open Workspace
            </Link>
          </>
        }
      />
    </main>
  );
}

function AppRoutes() {
  const { pathname } = useRouter();
  const normalizedPath =
    pathname.length > 1 ? pathname.replace(/\/+$/, "") || "/" : "/";

  if (normalizedPath.startsWith("/respond/")) {
    const rawToken = normalizedPath.slice("/respond/".length);
    let token = "";
    try {
      token = decodeURIComponent(rawToken);
    } catch {
      token = "";
    }
    return (
      <Suspense fallback={<RouteLoading />}>
        <ClientQuestionnairePage token={token} />
      </Suspense>
    );
  }

  if (normalizedPath.startsWith("/shared/")) {
    const rawToken = normalizedPath.slice("/shared/".length);
    let token = "";
    try {
      token = decodeURIComponent(rawToken);
    } catch {
      token = "";
    }
    return (
      <>
        <SessionHeaderBar />
        <Suspense fallback={<RouteLoading />}>
          <SharedProjectPage token={token} />
        </Suspense>
      </>
    );
  }

  switch (normalizedPath) {
    case "/login":
      return <LoginPage />;
    case "/register":
      return <RegisterPage />;
    case "/forgot-password":
      return <ForgotPasswordPage />;
    case "/reset-password":
      return <ResetPasswordPage />;
    case "/account":
      return (
        <ProtectedRoute>
          <AccountPage />
        </ProtectedRoute>
      );
    case "/start":
      return (
        <>
          <SessionHeaderBar />
          <Suspense fallback={<RouteLoading />}>
            <StartProjectPage />
          </Suspense>
        </>
      );
    case "/discovery":
      return (
        <>
          <SessionHeaderBar />
          <Suspense fallback={<RouteLoading />}>
            <DiscoveryBuilderPage />
          </Suspense>
        </>
      );
    case "/workspace":
      return (
        <>
          <SessionHeaderBar />
          <Suspense fallback={<RouteLoading />}>
            <BriefAnalyzerWorkspace />
          </Suspense>
        </>
      );
    case "/readiness":
      return (
        <>
          <SessionHeaderBar />
          <Suspense fallback={<RouteLoading />}>
            <ReadinessPage />
          </Suspense>
        </>
      );
    case "/projects":
      return (
        <>
          <SessionHeaderBar />
          <ProtectedRoute>
            <Suspense fallback={<RouteLoading />}>
              <ProjectsPage />
            </Suspense>
          </ProtectedRoute>
        </>
      );
    case "/preview":
      return (
        <>
          <SessionHeaderBar />
          <Suspense fallback={<RouteLoading />}>
            <PreviewStudioPage />
          </Suspense>
        </>
      );
    case "/":
      return (
        <>
          <SessionHeaderBar />
          <LandingPage />
        </>
      );
    default:
      return (
        <>
          <SessionHeaderBar />
          <NotFoundPage path={pathname} />
        </>
      );
  }
}

export default function App() {
  return (
    <RouterProvider>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </RouterProvider>
  );
}
