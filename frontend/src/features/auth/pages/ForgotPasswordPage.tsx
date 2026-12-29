import { useState, type FormEvent } from "react";
import { requestPasswordReset } from "../../../shared/api/auth";
import { parseAuthError } from "../authErrors";
import { validateEmail } from "../authValidation";
import {
  AlertCircleIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  CheckCircleIcon,
  SpinnerIcon,
} from "../components/AuthIcons";
import { AuthFormField } from "../components/AuthFormField";
import { AuthLayout } from "../components/AuthLayout";
import { Link } from "../router";

export function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);

    const validationError = validateEmail(email);
    if (validationError) {
      setEmailError(validationError);
      return;
    }

    setEmailError(undefined);
    setIsSubmitting(true);

    try {
      const response = await requestPasswordReset({
        email: email.trim(),
      });
      setSuccessMessage(response.detail);
    } catch (error) {
      const parsed = parseAuthError(
        error,
        "Unable to process your password reset request right now.",
      );
      setEmailError(parsed.fieldErrors.email);
      setFormError(parsed.formError ?? null);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (successMessage) {
    return (
      <AuthLayout
        eyebrow="KORTEXA / CHECK EMAIL"
        title="Check your inbox."
        subtitle="Password recovery instructions are on the way if that email is registered."
        footer={
          <p className="auth-switch">
            <Link to="/login" className="auth-link auth-link--inline">
              <ArrowLeftIcon size={14} />
              <span>Back to sign in</span>
            </Link>
          </p>
        }
      >
        <div className="auth-success-panel" role="status" aria-live="polite">
          <div className="auth-success-panel__icon">
            <CheckCircleIcon size={24} />
          </div>
          <h2>Request received</h2>
          <p>{successMessage}</p>
          <p className="auth-footnote">
            Didn’t see an email? Check your spam folder, or try again after a
            few minutes. Reset links expire after 1 hour.
          </p>
          <button
            type="button"
            className="auth-secondary-btn"
            onClick={() => {
              setSuccessMessage(null);
              setFormError(null);
            }}
          >
            Try another email address
          </button>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      eyebrow="KORTEXA / RECOVERY"
      title="Forgot your password?"
      subtitle="Enter your registered email address to get help accessing your account."
      footer={
        <p className="auth-switch">
          <Link to="/login" className="auth-link auth-link--inline">
            <ArrowLeftIcon size={14} />
            <span>Back to sign in</span>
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
          id="forgot-email"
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
            if (emailError) setEmailError(undefined);
            if (formError) setFormError(null);
          }}
          error={emailError}
          disabled={isSubmitting}
          required
        />

        <button type="submit" className="auth-submit" disabled={isSubmitting}>
          {isSubmitting ? (
            <>
              <SpinnerIcon size={16} />
              <span>Sending reset link…</span>
            </>
          ) : (
            <>
              <span>Send reset link</span>
              <ArrowRightIcon size={16} />
            </>
          )}
        </button>

        <p className="auth-footnote">
          For your security, we display the same confirmation message whether or
          not an account exists for that address.
        </p>
      </form>
    </AuthLayout>
  );
}
