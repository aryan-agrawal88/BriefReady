import { useEffect, type ReactNode } from "react";
import { useAuth } from "../AuthContext";
import { useRouter } from "../router";
import { SpinnerIcon } from "./AuthIcons";

interface ProtectedRouteProps {
  children: ReactNode;
  redirectTo?: string;
}

export function ProtectedRoute({
  children,
  redirectTo = "/login",
}: ProtectedRouteProps) {
  const { isAuthenticated, isLoading } = useAuth();
  const { pathname, search, navigate } = useRouter();

  useEffect(() => {
    if (!isLoading && !isAuthenticated && pathname !== redirectTo) {
      const returnPath = encodeURIComponent(`${pathname}${search}`);
      navigate(`${redirectTo}?next=${returnPath}`, { replace: true });
    }
  }, [isAuthenticated, isLoading, navigate, pathname, redirectTo, search]);

  if (isLoading) {
    return (
      <main className="auth-gate" aria-busy="true" aria-live="polite">
        <div className="auth-gate__card">
          <SpinnerIcon size={20} />
          <p>Checking your session…</p>
        </div>
      </main>
    );
  }

  if (!isAuthenticated) {
    return null;
  }

  return <>{children}</>;
}
