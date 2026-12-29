import { useState, type FormEvent } from "react";
import { useAuth } from "../AuthContext";
import { parseAuthError } from "../authErrors";
import { validateIdentifier, validateLoginPassword } from "../authValidation";
import {
  AlertCircleIcon,
  ArrowRightIcon,
  InfoIcon,
  SpinnerIcon,
} from "../components/AuthIcons";
import { AuthFormField } from "../components/AuthFormField";
import { AuthLayout } from "../components/AuthLayout";
import { PasswordInput } from "../components/PasswordInput";
import { Link, sanitizeRedirectPath, useRouter } from "../router";

export function LoginPage() {
  const { login, sessionNotice, clearSessionNotice } = useAuth();
  const { search, navigate } = useRouter();
  const params = new URLSearchParams(search);
  const nextPath = sanitizeRedirectPath(params.get("next"));
  const prefilledUsername = params.get("username") ?? "";

  const [username, setUsername] = useState(prefilledUsername);
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{
    username?: string;
    password?: string;
  }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    clearSessionNotice();
    setFormError(null);

    const identifierError = validateIdentifier(username);
    const passwordError = validateLoginPassword(password);
    if (identifierError || passwordError) {
      setFieldErrors({
        username: identifierError,
        password: passwordError,
      });
      return;
    }

    setFieldErrors({});
    setIsSubmitting(true);

    try {
      await login({ username, password, rememberMe });
      setPassword("");
      navigate(nextPath, { replace: true });
    } catch (error) {
      const parsed = parseAuthError(error, "Invalid username/email or password.");
      setFieldErrors({
        username: parsed.fieldErrors.username,
        password: parsed.fieldErrors.password,
      });
      setFormError(parsed.formError ?? null);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthLayout
      eyebrow="KORTEXA / SIGN IN"
      title="Welcome back."
      subtitle="Pick up where your project left off."
      footer={
        <p className="auth-switch">
          New to BriefReady?{" "}
          <Link to="/register" className="auth-link auth-link--strong">
            Create an account
          </Link>
        </p>
      }
    >
      <form
        className="auth-form"
        onSubmit={handleSubmit}
        noValidate
        aria-busy={isSubmitting}
      >
        {sessionNotice && !formError && (
          <div className="auth-alert auth-alert--warning" role="status">
            <InfoIcon size={16} />
            <span>{sessionNotice}</span>
          </div>
        )}

        {formError && (
          <div className="auth-alert auth-alert--error" role="alert">
            <AlertCircleIcon size={16} />
            <span>{formError}</span>
          </div>
        )}

        <AuthFormField
          id="login-username"
          name="username"
          label="Username or email"
          type="text"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          placeholder="you@company.com or username"
          value={username}
          onChange={(event) => {
            setUsername(event.target.value);
            if (fieldErrors.username) {
              setFieldErrors((prev) => ({ ...prev, username: undefined }));
            }
          }}
          error={fieldErrors.username}
          disabled={isSubmitting}
          required
        />

        <PasswordInput
          id="login-password"
          name="password"
          label="Password"
          autoComplete="current-password"
          placeholder="Enter your password"
          value={password}
          onChange={(event) => {
            setPassword(event.target.value);
            if (fieldErrors.password) {
              setFieldErrors((prev) => ({ ...prev, password: undefined }));
            }
          }}
          error={fieldErrors.password}
          disabled={isSubmitting}
          required
          labelAction={
            <Link to="/forgot-password" className="auth-link auth-link--subtle">
              Forgot password?
            </Link>
          }
        />

        <label className="auth-checkbox" htmlFor="login-remember-me">
          <input
            id="login-remember-me"
            name="rememberMe"
            type="checkbox"
            checked={rememberMe}
            onChange={(event) => setRememberMe(event.target.checked)}
            disabled={isSubmitting}
          />
          <span>Keep me signed in on this device</span>
        </label>

        <button
          type="submit"
          className="auth-submit"
          disabled={isSubmitting}
        >
          {isSubmitting ? (
            <>
              <SpinnerIcon size={16} />
              <span>Signing in…</span>
            </>
          ) : (
            <>
              <span>Sign in</span>
              <ArrowRightIcon size={16} />
            </>
          )}
        </button>

        <div className="auth-divider" aria-hidden="true">
          <span>or</span>
        </div>

        <Link to="/workspace" className="auth-secondary-btn">
          Continue in guest mode
        </Link>
      </form>
    </AuthLayout>
  );
}
