import { evaluatePasswordStrength } from "../authValidation";
import { CheckIcon } from "./AuthIcons";

interface PasswordStrengthIndicatorProps {
  password: string;
  username?: string;
}

export function PasswordStrengthIndicator({
  password,
  username = "",
}: PasswordStrengthIndicatorProps) {
  const { score, label, rules } = evaluatePasswordStrength(password, username);
  const strengthClass =
    score === 0
      ? "empty"
      : score === 1
        ? "weak"
        : score === 2
          ? "fair"
          : score === 3
            ? "good"
            : "strong";

  return (
    <div
      className={`auth-strength auth-strength--${strengthClass}`}
      aria-live="polite"
    >
      <div className="auth-strength__top">
        <span className="auth-strength__title">Password strength</span>
        <span className="auth-strength__label">
          {score === 0 ? "12+ chars required" : label}
        </span>
      </div>
      <div className="auth-strength__bars" aria-hidden="true">
        {[1, 2, 3, 4].map((segment) => (
          <span
            key={segment}
            className={`auth-strength__bar ${
              segment <= score ? "auth-strength__bar--active" : ""
            }`.trim()}
          />
        ))}
      </div>
      <ul className="auth-strength__rules">
        {rules.map((rule) => (
          <li
            key={rule.id}
            className={`auth-strength__rule ${
              rule.passed ? "auth-strength__rule--passed" : ""
            }`.trim()}
          >
            <span className="auth-strength__dot" aria-hidden="true">
              {rule.passed ? <CheckIcon size={10} /> : null}
            </span>
            <span>{rule.label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
