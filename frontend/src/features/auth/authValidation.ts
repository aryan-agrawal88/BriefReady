/**
 * Client-side validation mirroring Django's backend contract in
 * backend/apps/accounts/serializers.py and backend/config/settings.py:
 * - Username: required, max 150 chars
 * - Email: required, valid email format
 * - Password: min 12 chars, max 128 chars, not entirely numeric,
 *   not too similar to username, not in common password list.
 *
 * NOTE: Client checks provide immediate feedback; Django remains the
 * authoritative validator on submission.
 */

export const USERNAME_MAX_LENGTH = 150;
export const IDENTIFIER_MAX_LENGTH = 254;
export const PASSWORD_MIN_LENGTH = 12;
export const PASSWORD_MAX_LENGTH = 128;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const COMMON_WEAK_PASSWORDS = new Set([
  "password1234",
  "password12345",
  "password123456",
  "123456789012",
  "qwertyuiopas",
  "letmein12345",
  "welcome12345",
  "admin1234567",
  "changeme1234",
  "briefready123",
  "iloveyou1234",
]);

export interface PasswordRuleResult {
  id: string;
  label: string;
  passed: boolean;
}

export interface PasswordStrength {
  score: 0 | 1 | 2 | 3 | 4;
  label: "Empty" | "Weak" | "Fair" | "Good" | "Strong";
  rules: PasswordRuleResult[];
}

export function validateUsername(value: string): string | undefined {
  const trimmed = value.trim();
  if (!trimmed) return "Enter a username.";
  if (trimmed.length > USERNAME_MAX_LENGTH) {
    return `Username must be ${USERNAME_MAX_LENGTH} characters or fewer.`;
  }
  return undefined;
}

export function validateIdentifier(value: string): string | undefined {
  const trimmed = value.trim();
  if (!trimmed) return "Enter your username or email address.";
  if (trimmed.length > IDENTIFIER_MAX_LENGTH) {
    return `Username or email must be ${IDENTIFIER_MAX_LENGTH} characters or fewer.`;
  }
  return undefined;
}

export function validateEmail(value: string): string | undefined {
  const trimmed = value.trim();
  if (!trimmed) return "Enter your email address.";
  if (!EMAIL_PATTERN.test(trimmed)) {
    return "Enter a valid email address (for example, name@company.com).";
  }
  return undefined;
}

function isSimilarToIdentity(password: string, identity: string): boolean {
  const normalizedPass = password.toLowerCase();
  const normalizedId = identity.trim().toLowerCase();
  if (!normalizedId || normalizedId.length < 3 || !normalizedPass) return false;
  if (normalizedPass.includes(normalizedId)) return true;
  if (normalizedId.includes(normalizedPass) && normalizedPass.length >= 4) {
    return true;
  }
  return false;
}

export function evaluatePasswordStrength(
  password: string,
  username = "",
): PasswordStrength {
  const meetsMinLength = password.length >= PASSWORD_MIN_LENGTH;
  const withinMaxLength = password.length <= PASSWORD_MAX_LENGTH;
  const notAllNumeric =
    password.length > 0 && !/^\d+$/.test(password);
  const notCommon =
    password.length > 0 && !COMMON_WEAK_PASSWORDS.has(password.toLowerCase());
  const notSimilar =
    password.length > 0 && !isSimilarToIdentity(password, username);

  const hasLower = /[a-z]/.test(password);
  const hasUpper = /[A-Z]/.test(password);
  const hasDigit = /\d/.test(password);
  const hasSymbol = /[^a-zA-Z0-9]/.test(password);
  const charClasses = [hasLower, hasUpper, hasDigit, hasSymbol].filter(
    Boolean,
  ).length;

  const rules: PasswordRuleResult[] = [
    {
      id: "length",
      label: `At least ${PASSWORD_MIN_LENGTH} characters`,
      passed: meetsMinLength && withinMaxLength,
    },
    {
      id: "numeric",
      label: "Not entirely numeric",
      passed: notAllNumeric,
    },
    {
      id: "similarity",
      label: "Not based on your username",
      passed: password.length > 0 ? notSimilar : false,
    },
    {
      id: "variety",
      label: "Mix of letters, numbers, or symbols",
      passed: charClasses >= 3,
    },
  ];

  if (!password) {
    return { score: 0, label: "Empty", rules };
  }

  let points = 0;
  if (meetsMinLength) points += 2;
  else if (password.length >= 8) points += 1;
  if (charClasses >= 3) points += 1;
  if (password.length >= 16 && charClasses >= 3) points += 1;
  if (!notAllNumeric || !notCommon || !notSimilar) {
    points = Math.min(points, 1);
  }
  if (!withinMaxLength) points = 1;

  const score = Math.max(1, Math.min(4, points)) as 1 | 2 | 3 | 4;
  const labelMap: Record<1 | 2 | 3 | 4, PasswordStrength["label"]> = {
    1: "Weak",
    2: "Fair",
    3: "Good",
    4: "Strong",
  };

  return { score, label: labelMap[score], rules };
}

export function validateNewPassword(
  password: string,
  username = "",
): string | undefined {
  if (!password) return "Enter a password.";
  if (password.length < PASSWORD_MIN_LENGTH) {
    return `Password must be at least ${PASSWORD_MIN_LENGTH} characters long.`;
  }
  if (password.length > PASSWORD_MAX_LENGTH) {
    return `Password must be ${PASSWORD_MAX_LENGTH} characters or fewer.`;
  }
  if (/^\d+$/.test(password)) {
    return "Password cannot be entirely numeric.";
  }
  if (COMMON_WEAK_PASSWORDS.has(password.toLowerCase())) {
    return "This password is too common. Choose something more distinctive.";
  }
  if (username && isSimilarToIdentity(password, username)) {
    return "Password is too similar to your username.";
  }
  return undefined;
}

export function validatePasswordConfirmation(
  password: string,
  confirmPassword: string,
): string | undefined {
  if (!confirmPassword) return "Confirm your password.";
  if (password !== confirmPassword) return "Passwords do not match.";
  return undefined;
}

export function validateLoginPassword(password: string): string | undefined {
  if (!password) return "Enter your password.";
  return undefined;
}
