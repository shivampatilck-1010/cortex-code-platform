export interface PasswordRuleResult {
  id: string;
  label: string;
  met: boolean;
}

export interface PasswordStrengthResult {
  score: 0 | 1 | 2 | 3 | 4;
  label: 'Empty' | 'Weak' | 'Fair' | 'Good' | 'Strong';
  isValid: boolean;
  rules: PasswordRuleResult[];
  firstError: string | null;
}

export function evaluatePasswordStrength(password: string): PasswordStrengthResult {
  const hasMinLength = password.length >= 10;
  const hasUpper = /[A-Z]/.test(password);
  const hasLower = /[a-z]/.test(password);
  const hasNumber = /\d/.test(password);
  const hasSymbol = /[^A-Za-z0-9]/.test(password);

  const rules: PasswordRuleResult[] = [
    { id: 'minLength', label: 'At least 10 characters', met: hasMinLength },
    { id: 'uppercase', label: 'One uppercase letter (A-Z)', met: hasUpper },
    { id: 'lowercase', label: 'One lowercase letter (a-z)', met: hasLower },
    { id: 'number', label: 'One number (0-9)', met: hasNumber },
    { id: 'symbol', label: 'One special character', met: hasSymbol },
  ];

  if (password.length === 0) {
    return {
      score: 0,
      label: 'Empty',
      isValid: false,
      rules,
      firstError: 'Password is required',
    };
  }

  const metCount = [hasMinLength, hasUpper, hasLower, hasNumber, hasSymbol].filter(Boolean).length;
  const score: 0 | 1 | 2 | 3 | 4 =
    metCount <= 2 ? 1 : metCount === 3 ? 2 : metCount === 4 ? 3 : 4;
  const labels: Array<PasswordStrengthResult['label']> = [
    'Empty',
    'Weak',
    'Fair',
    'Good',
    'Strong',
  ];

  let firstError: string | null = null;
  if (!hasMinLength) {
    firstError = 'Password must be at least 10 characters long';
  } else if (!hasUpper) {
    firstError = 'Password must include at least one uppercase letter';
  } else if (!hasLower) {
    firstError = 'Password must include at least one lowercase letter';
  } else if (!(hasNumber || hasSymbol)) {
    firstError = 'Password must include at least one number or special character';
  }

  const isValid = hasMinLength && hasUpper && hasLower && (hasNumber || hasSymbol);

  return {
    score,
    label: labels[score],
    isValid,
    rules,
    firstError,
  };
}
