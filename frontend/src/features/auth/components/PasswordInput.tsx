import { useState, type InputHTMLAttributes, type ReactNode } from "react";
import { AlertCircleIcon, EyeIcon, EyeOffIcon } from "./AuthIcons";

interface PasswordInputProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "id" | "type"> {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  labelAction?: ReactNode;
}

export function PasswordInput({
  id,
  label,
  error,
  hint,
  labelAction,
  className = "",
  ...inputProps
}: PasswordInputProps) {
  const [visible, setVisible] = useState(false);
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
      <div className="auth-password-wrap">
        <input
          id={id}
          type={visible ? "text" : "password"}
          className={`auth-input auth-input--password ${error ? "auth-input--error" : ""} ${className}`.trim()}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy}
          {...inputProps}
        />
        <button
          type="button"
          className="auth-password-toggle"
          onClick={() => setVisible((current) => !current)}
          aria-label={visible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
          aria-pressed={visible}
          disabled={inputProps.disabled}
        >
          {visible ? <EyeOffIcon size={17} /> : <EyeIcon size={17} />}
        </button>
      </div>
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
