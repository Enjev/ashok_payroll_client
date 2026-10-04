/**
 * The one client-side password rule. Mirrors the server's PasswordValidator /
 * @StrongPassword (min 8, upper + lower + digit + special). Change both together.
 */
export const PASSWORD_MIN_LENGTH = 8;

export const PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).*$/;

export const PASSWORD_MESSAGE =
  "Password must be at least 8 characters and contain an uppercase letter, a lowercase letter, a digit and a special character";

export interface PasswordStrength {
  /** True when the password satisfies the whole policy. */
  valid: boolean;
  /** 0-5: how many of the five checks pass. */
  score: number;
  /** Human readable list of what is still missing. */
  missing: string[];
}

export const checkPasswordStrength = (password: string | undefined | null): PasswordStrength => {
  const value = password ?? "";
  const checks: Array<[boolean, string]> = [
    [value.length >= PASSWORD_MIN_LENGTH, `at least ${PASSWORD_MIN_LENGTH} characters`],
    [/[a-z]/.test(value), "a lowercase letter"],
    [/[A-Z]/.test(value), "an uppercase letter"],
    [/\d/.test(value), "a digit"],
    [/[^A-Za-z0-9]/.test(value), "a special character"],
  ];
  const missing = checks.filter(([ok]) => !ok).map(([, label]) => label);
  return { valid: missing.length === 0, score: checks.length - missing.length, missing };
};

/** Ant Design Form rules for a new-password field. */
export const passwordRules = [
  { min: PASSWORD_MIN_LENGTH, message: PASSWORD_MESSAGE },
  { pattern: PASSWORD_REGEX, message: PASSWORD_MESSAGE },
];
