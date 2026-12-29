import { useState } from "react";
import { useAuth } from "../AuthContext";
import { parseAuthError } from "../authErrors";
import {
  AlertCircleIcon,
  ArrowLeftIcon,
  ShieldCheckIcon,
  SpinnerIcon,
} from "../components/AuthIcons";
import { AuthLayout } from "../components/AuthLayout";
import { Link, useRouter } from "../router";

export function AccountPage() {
  const { user, logout } = useAuth();
  const { navigate } = useRouter();
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLogout = async () => {
    setError(null);
    setIsSigningOut(true);
    try {
      await logout();
      navigate("/", { replace: true });
    } catch (err) {
      setError(parseAuthError(err, "Unable to sign out right now.").formError ?? null);
    } finally {
      setIsSigningOut(false);
    }
  };

  return (
    <AuthLayout
      eyebrow="KORTEXA / SESSION"
      title={user ? `Signed in as ${user.username}` : "Account"}
      subtitle="Your active BriefReady session is protected with HTTP-only cookies and CSRF tokens."
      footer={
        <p className="auth-switch">
          <Link to="/" className="auth-link auth-link--inline">
            <ArrowLeftIcon size={14} />
            <span>Back to Brief Analyzer</span>
          </Link>
        </p>
      }
    >
      <div className="auth-form">
        {error && (
          <div className="auth-alert auth-alert--error" role="alert">
            <AlertCircleIcon size={16} />
            <span>{error}</span>
          </div>
        )}

        <div className="auth-account-card">
          <div className="auth-account-card__row">
            <span className="auth-account-card__label">Username</span>
            <span className="auth-account-card__value">{user?.username}</span>
          </div>
          <div className="auth-account-card__row">
            <span className="auth-account-card__label">Email</span>
            <span className="auth-account-card__value">{user?.email}</span>
          </div>
          <div className="auth-account-card__row">
            <span className="auth-account-card__label">Auth method</span>
            <span className="auth-account-card__value auth-account-card__badge">
              <ShieldCheckIcon size={13} />
              Session + CSRF
            </span>
          </div>
        </div>

        <button
          type="button"
          className="auth-secondary-btn"
          onClick={handleLogout}
          disabled={isSigningOut}
        >
          {isSigningOut ? (
            <>
              <SpinnerIcon size={16} />
              <span>Signing out…</span>
            </>
          ) : (
            <span>Sign out</span>
          )}
        </button>
      </div>
    </AuthLayout>
  );
}
