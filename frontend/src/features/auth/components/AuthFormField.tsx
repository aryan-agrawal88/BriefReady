import type { InputHTMLAttributes, ReactNode } from "react";
import { AlertCircleIcon } from "./AuthIcons";

interface AuthFormFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "id"> {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  labelAction?: ReactNode;
}

export function AuthFormField({
  id,
  label,
  error,
  hint,
  labelAction,
  className = "",
  ...inputProps
}: AuthFormFieldProps) {
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  const describedBy =
    [error ? errorId : null, hint ? hintId : null].filter(Boolean).join(" ") ||
    undefined;

  return (
    <div className="auth-field">
      <div className="auth-field__header">
        <label className="auth-field__label" htmlFor={id}>
          {label}
        </label>
        {labelAction}
      </div>
      <input
        id={id}
        className={`auth-input ${error ? "auth-input--error" : ""} ${className}`.trim()}
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy}
        {...inputProps}
      />
      {hint && !error && (
        <p className="auth-field__hint" id={hintId}>
          {hint}
        </p>
      )}
      {error && (
        <p className="auth-field__error" id={errorId} role="alert">
          <AlertCircleIcon size={14} />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
}
