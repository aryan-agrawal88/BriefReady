import { useState, type FormEvent } from "react";
import { confirmPasswordReset } from "../../../shared/api/auth";
import { parseAuthError } from "../authErrors";
import {
  PASSWORD_MAX_LENGTH,
  validateNewPassword,
  validatePasswordConfirmation,
} from "../authValidation";
import {
  AlertCircleIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  CheckCircleIcon,
  SpinnerIcon,
} from "../components/AuthIcons";
import { AuthLayout } from "../components/AuthLayout";
import { PasswordInput } from "../components/PasswordInput";
import { PasswordStrengthIndicator } from "../components/PasswordStrengthIndicator";
import { Link, useRouter } from "../router";

interface ResetFieldErrors {
  password?: string;
  confirmPassword?: string;
}

export function ResetPasswordPage() {
  const { search } = useRouter();
  const params = new URLSearchParams(search);
  const uid = params.get("uid")?.trim() ?? "";
  const token = params.get("token")?.trim() ?? "";
  const hasTokenParams = Boolean(uid && token);

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<ResetFieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);

    if (!hasTokenParams) {
      setFormError(
        "This password reset link is incomplete or missing its security token. Request a new link to continue.",
      );
      return;
    }

    const errors: ResetFieldErrors = {
      password: validateNewPassword(password),
      confirmPassword: validatePasswordConfirmation(password, confirmPassword),
    };

    if (errors.password || errors.confirmPassword) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    setIsSubmitting(true);

    try {
      const response = await confirmPasswordReset({
        uid,
        token,
        new_password: password,
      });
      setPassword("");
      setConfirmPassword("");
      setSuccessMessage(response.detail);
    } catch (error) {
      const parsed = parseAuthError(
        error,
        "This password reset link is invalid or has expired.",
      );
      setFieldErrors({
        password: parsed.fieldErrors.new_password ?? parsed.fieldErrors.password,
      });
      setFormError(parsed.formError ?? null);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (successMessage) {
    return (
      <AuthLayout
        eyebrow="KORTEXA / PASSWORD UPDATED"
        title="Password updated."
        subtitle="You can now sign in with your new credentials."
        footer={
          <p className="auth-switch">
            Want to continue as a guest?{" "}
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
          <h2>All set</h2>
          <p>{successMessage}</p>
          <Link to="/login" className="auth-submit">
            <span>Sign in</span>
            <ArrowRightIcon size={16} />
          </Link>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      eyebrow="KORTEXA / RESET PASSWORD"
      title="Reset your password"
      subtitle="Choose a strong new password for your BriefReady account."
      footer={
        <p className="auth-switch">
          <Link to="/login" className="auth-link auth-link--inline">
            <ArrowLeftIcon size={14} />
            <span>Back to sign in</span>
          </Link>
        </p>
      }
    >
      {!hasTokenParams ? (
        <div className="auth-form">
          <div className="auth-alert auth-alert--error" role="alert">
            <AlertCircleIcon size={16} />
            <span>
              This password reset link is missing a valid reset token. Please
              request a new password reset email.
            </span>
          </div>
          <Link to="/forgot-password" className="auth-submit">
            <span>Request a new reset link</span>
            <ArrowRightIcon size={16} />
          </Link>
        </div>
      ) : (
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

          <div className="auth-field-stack">
            <PasswordInput
              id="reset-password"
              name="newPassword"
              label="New password"
              autoComplete="new-password"
              maxLength={PASSWORD_MAX_LENGTH}
              placeholder="Minimum 12 characters"
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
                if (fieldErrors.password) {
                  setFieldErrors((prev) => ({ ...prev, password: undefined }));
                }
                if (formError) setFormError(null);
              }}
              error={fieldErrors.password}
              disabled={isSubmitting}
              required
            />
            <PasswordStrengthIndicator password={password} />
          </div>

          <PasswordInput
            id="reset-confirm-password"
            name="confirmPassword"
            label="Confirm new password"
            autoComplete="new-password"
            maxLength={PASSWORD_MAX_LENGTH}
            placeholder="Re-enter your new password"
            value={confirmPassword}
            onChange={(event) => {
              setConfirmPassword(event.target.value);
              if (fieldErrors.confirmPassword) {
                setFieldErrors((prev) => ({
                  ...prev,
                  confirmPassword: undefined,
                }));
              }
              if (formError) setFormError(null);
            }}
            error={fieldErrors.confirmPassword}
            disabled={isSubmitting}
            required
          />

          <button type="submit" className="auth-submit" disabled={isSubmitting}>
            {isSubmitting ? (
              <>
                <SpinnerIcon size={16} />
                <span>Updating password…</span>
              </>
            ) : (
              <>
                <span>Update password</span>
                <ArrowRightIcon size={16} />
              </>
            )}
          </button>
        </form>
      )}
    </AuthLayout>
  );
}
