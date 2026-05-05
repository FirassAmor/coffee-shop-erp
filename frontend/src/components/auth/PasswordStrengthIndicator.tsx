import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import clsx from 'clsx';

interface PasswordStrengthIndicatorProps {
  password: string;
  showRequirements?: boolean;
}

interface PasswordRequirement {
  label: string;
  regex: RegExp;
  met: boolean;
}

type StrengthLevel = 'weak' | 'medium' | 'strong' | 'very_strong';

interface StrengthResult {
  level: StrengthLevel;
  score: number;
  label: string;
  color: string;
  bgColor: string;
}

export function PasswordStrengthIndicator({
  password,
  showRequirements = true,
}: PasswordStrengthIndicatorProps) {
  const { t } = useTranslation();

  const requirements: PasswordRequirement[] = useMemo(() => {
    return [
      {
        label: t('auth.passwordStrength.req8chars'),
        regex: /.{8,}/,
        met: /.{8,}/.test(password),
      },
      {
        label: t('auth.passwordStrength.reqUppercase'),
        regex: /[A-Z]/,
        met: /[A-Z]/.test(password),
      },
      {
        label: t('auth.passwordStrength.reqLowercase'),
        regex: /[a-z]/,
        met: /[a-z]/.test(password),
      },
      {
        label: t('auth.passwordStrength.reqNumber'),
        regex: /[0-9]/,
        met: /[0-9]/.test(password),
      },
      {
        label: t('auth.passwordStrength.reqSpecial'),
        regex: /[^A-Za-z0-9]/,
        met: /[^A-Za-z0-9]/.test(password),
      },
    ];
  }, [password, t]);

  const strength: StrengthResult = useMemo(() => {
    if (!password) {
      return {
        level: 'weak',
        score: 0,
        label: '',
        color: 'text-gray-400',
        bgColor: 'bg-gray-200',
      };
    }

    const metCount = requirements.filter((r) => r.met).length;
    const length = password.length;

    // Calculate score
    let score = 0;

    // Length scoring
    if (length >= 16) {
      score += 3;
    } else if (length >= 12) {
      score += 2;
    } else if (length >= 8) {
      score += 1;
    }

    // Requirements scoring
    score += metCount;

    // Extra points for variety
    if (length >= 12 && metCount === 5) {
      score += 1;
    }
    if (length >= 16 && metCount === 5) {
      score += 1;
    }

    // Common password check (simplified)
    const commonPasswords = ['password', 'password1', 'password123', '123456789', 'qwerty123'];
    if (commonPasswords.includes(password.toLowerCase())) {
      return {
        level: 'weak',
        score: 1,
        label: t('auth.passwordStrength.tooCommon'),
        color: 'text-red-600',
        bgColor: 'bg-red-500',
      };
    }

    if (score >= 9) {
      return {
        level: 'very_strong',
        score: 4,
        label: t('auth.passwordStrength.veryStrong'),
        color: 'text-green-600',
        bgColor: 'bg-green-500',
      };
    } else if (score >= 7) {
      return {
        level: 'strong',
        score: 3,
        label: t('auth.passwordStrength.strong'),
        color: 'text-green-500',
        bgColor: 'bg-green-400',
      };
    } else if (score >= 5) {
      return {
        level: 'medium',
        score: 2,
        label: t('auth.passwordStrength.medium'),
        color: 'text-yellow-600',
        bgColor: 'bg-yellow-500',
      };
    } else {
      return {
        level: 'weak',
        score: 1,
        label: t('auth.passwordStrength.weak'),
        color: 'text-red-600',
        bgColor: 'bg-red-500',
      };
    }
  }, [password, requirements, t]);

  const allRequirementsMet = requirements.every((r) => r.met);

  return (
    <div className="space-y-3">
      {/* Strength bar */}
      {password && (
        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-sm text-gray-600">{t('auth.passwordStrength.label')}</span>
            <span className={clsx('text-sm font-medium', strength.color)}>{strength.label}</span>
          </div>
          <div className="h-2 w-full rounded-full bg-gray-200">
            <div
              className={clsx('h-full rounded-full transition-all duration-300', strength.bgColor)}
              style={{ width: `${(strength.score / 4) * 100}%` }}
            />
          </div>
        </div>
      )}

      {/* Requirements list */}
      {showRequirements && password && !allRequirementsMet && (
        <ul className="space-y-1">
          {requirements.map((req, index) => (
            <li
              key={index}
              className={clsx(
                'flex items-center gap-2 text-sm transition-colors',
                req.met ? 'text-green-600' : 'text-gray-500'
              )}
            >
              {req.met ? (
                <svg className="h-4 w-4 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                  <path
                    fillRule="evenodd"
                    d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                    clipRule="evenodd"
                  />
                </svg>
              ) : (
                <svg className="h-4 w-4 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                  <path
                    fillRule="evenodd"
                    d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"
                    clipRule="evenodd"
                  />
                </svg>
              )}
              <span>{req.label}</span>
            </li>
          ))}
        </ul>
      )}

      {/* All requirements met message */}
      {showRequirements && password && allRequirementsMet && (
        <div className="flex items-center gap-2 text-sm text-green-600">
          <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 20 20">
            <path
              fillRule="evenodd"
              d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
              clipRule="evenodd"
            />
          </svg>
          <span>{t('common.allRequirementsMet')}</span>
        </div>
      )}
    </div>
  );
}

export default PasswordStrengthIndicator;
