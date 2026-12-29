import { useState, type FormEvent } from "react";
import type { AuthenticatedUser } from "../../../shared/api/auth";
import { useAuth } from "../AuthContext";
import { parseAuthError } from "../authErrors";
import {
  PASSWORD_MAX_LENGTH,
  USERNAME_MAX_LENGTH,
  validateEmail,
  validateNewPassword,
  validatePasswordConfirmation,
  validateUsername,
} from "../authValidation";
import {
  AlertCircleIcon,
  ArrowRightIcon,
  CheckCircleIcon,
  SpinnerIcon,
} from "../components/AuthIcons";
import { AuthFormField } from "../components/AuthFormField";
import { AuthLayout } from "../components/AuthLayout";
import { PasswordInput } from "../components/PasswordInput";
import { PasswordStrengthIndicator } from "../components/PasswordStrengthIndicator";
import { Link } from "../router";

interface RegisterFieldErrors {
  username?: string;
  email?: string;
  password?: string;
  confirmPassword?: string;
}

export function RegisterPage() {
  const { register } = useAuth();
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<RegisterFieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [createdAccount, setCreatedAccount] =
    useState<AuthenticatedUser | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);

    const errors: RegisterFieldErrors = {
      username: validateUsername(username),
      email: validateEmail(email),
      password: validateNewPassword(password, username),
      confirmPassword: validatePasswordConfirmation(password, confirmPassword),
    };

    if (
      errors.username ||
      errors.email ||
      errors.password ||
      errors.confirmPassword
    ) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    setIsSubmitting(true);

    try {
      const account = await register({ username, email, password });
      setPassword("");
      setConfirmPassword("");
      setCreatedAccount(account);
    } catch (error) {
      const parsed = parseAuthError(
        error,
        "Unable to create your account. Please review the form and try again.",
      );
      setFieldErrors({
        username: parsed.fieldErrors.username,
        email: parsed.fieldErrors.email,
        password: parsed.fieldErrors.password,
      });
      setFormError(parsed.formError ?? null);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (createdAccount) {
    return (
      <AuthLayout
        eyebrow="KORTEXA / ACCOUNT CREATED"
        title="You’re all set."
        subtitle="Your BriefReady account has been created."
        footer={
          <p className="auth-switch">
            Want to start right away without signing in?{" "}
            <Link to="/workspace" className="auth-link auth-link--strong">
              Open workspace
            </Link>
          </p>
        }
      >
        <div className="auth-success-panel" role="status" aria-live="polite">
          <div className="auth-success-panel__icon">
            <CheckCircleIcon size={24} />
          </div>
          <h2>Account ready for {createdAccount.username}</h2>
          <p>
            Registered with <strong>{createdAccount.email}</strong>. Sign in
            with your username and password to start your authenticated session.
          </p>
          <Link
            to={`/login?username=${encodeURIComponent(createdAccount.username)}`}
            className="auth-submit"
          >
            <span>Continue to sign in</span>
            <ArrowRightIcon size={16} />
          </Link>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      eyebrow="KORTEXA / GET STARTED"
      title="Start with clarity."
      subtitle="Create your BriefReady account and keep your projects organised."
      footer={
        <p className="auth-switch">
          Already have an account?{" "}
          <Link to="/login" className="auth-link auth-link--strong">
            Sign in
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
        {formError && (
          <div className="auth-alert auth-alert--error" role="alert">
            <AlertCircleIcon size={16} />
            <span>{formError}</span>
          </div>
        )}

        <AuthFormField
          id="register-username"
          name="username"
          label="Username"
          type="text"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={USERNAME_MAX_LENGTH}
          placeholder="choose-a-username"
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

        <AuthFormField
          id="register-email"
          name="email"
          label="Email address"
          type="email"
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          placeholder="you@company.com"
          value={email}
          onChange={(event) => {
            setEmail(event.target.value);
            if (fieldErrors.email) {
              setFieldErrors((prev) => ({ ...prev, email: undefined }));
            }
          }}
          error={fieldErrors.email}
          disabled={isSubmitting}
          required
        />

        <div className="auth-field-stack">
          <PasswordInput
            id="register-password"
            name="password"
            label="Password"
            autoComplete="new-password"
            maxLength={PASSWORD_MAX_LENGTH}
            placeholder="Minimum 12 characters"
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
          />
          <PasswordStrengthIndicator password={password} username={username} />
        </div>

        <PasswordInput
          id="register-confirm-password"
          name="confirmPassword"
          label="Confirm password"
          autoComplete="new-password"
          maxLength={PASSWORD_MAX_LENGTH}
          placeholder="Re-enter your password"
          value={confirmPassword}
          onChange={(event) => {
            setConfirmPassword(event.target.value);
            if (fieldErrors.confirmPassword) {
              setFieldErrors((prev) => ({
                ...prev,
                confirmPassword: undefined,
              }));
            }
          }}
          error={fieldErrors.confirmPassword}
          disabled={isSubmitting}
          required
        />

        <button type="submit" className="auth-submit" disabled={isSubmitting}>
          {isSubmitting ? (
            <>
              <SpinnerIcon size={16} />
              <span>Creating account…</span>
            </>
          ) : (
            <>
              <span>Create account</span>
              <ArrowRightIcon size={16} />
            </>
          )}
        </button>
      </form>
    </AuthLayout>
  );
}
