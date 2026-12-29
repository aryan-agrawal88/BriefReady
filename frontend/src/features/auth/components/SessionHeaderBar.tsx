import { useState } from "react";
import { BrandMark } from "../../../shared/ui/BrandMark";
import { ThemeToggle } from "../../../shared/ui/ThemeToggle";
import { useAuth } from "../AuthContext";
import { Link, useRouter } from "../router";

const NAV_ITEMS = [
  { to: "/", label: "Home" },
  { to: "/projects", label: "My Projects" },
  { to: "/discovery", label: "Project Workspace" },
];

export function SessionHeaderBar() {
  const { user, isAuthenticated, isLoading, logout } = useAuth();
  const { pathname, navigate } = useRouter();
  const [signingOut, setSigningOut] = useState(false);

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await logout();
      navigate("/");
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <nav className="br-session-bar" aria-label="Primary navigation">
      <div className="br-session-bar__inner">
        <Link to="/" className="br-session-bar__brand" aria-label="BriefReady home">
          <BrandMark />
        </Link>

        <div className="br-nav-strip" aria-label="Workspace stages">
          {NAV_ITEMS.map((item) => {
            const active =
              item.to === "/"
                ? pathname === "/"
                : item.to === "/discovery"
                  ? ["/discovery", "/start", "/workspace", "/readiness", "/preview"].includes(pathname)
                  : pathname === item.to;
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`br-nav-link ${active ? "br-nav-link--active" : ""}`.trim()}
                aria-current={active ? "page" : undefined}
              >
                {item.label}
              </Link>
            );
          })}
        </div>

        <div className="br-session-bar__actions">
          <ThemeToggle />
          {isLoading ? (
            <span className="br-session-bar__status" aria-live="polite">
              Checking session…
            </span>
          ) : isAuthenticated && user ? (
            <>
              <Link to="/account" className="br-session-bar__user">
                <span className="br-session-bar__avatar" aria-hidden="true">
                  {user.username.slice(0, 1).toUpperCase()}
                </span>
                <span className="br-session-bar__username">{user.username}</span>
              </Link>
              <button
                type="button"
                className="br-session-bar__btn br-session-bar__btn--ghost"
                onClick={handleSignOut}
                disabled={signingOut}
              >
                {signingOut ? "Signing out…" : "Sign out"}
              </button>
            </>
          ) : (
            <>
              <span className="br-session-bar__guest-pill">Guest mode</span>
              <Link
                to="/login"
                className="br-session-bar__btn br-session-bar__btn--ghost"
              >
                Sign in
              </Link>
              <Link
                to="/register"
                className="br-session-bar__btn br-session-bar__btn--primary"
              >
                Create account
              </Link>
            </>
          )}
        </div>
      </div>
    </nav>
  );
}
