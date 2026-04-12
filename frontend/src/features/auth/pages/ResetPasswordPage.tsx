import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuthStore } from '@/store/authStore';
import { Button } from '@/components/ui/Button';
import { PasswordInput } from '@/components/auth/PasswordInput';
import { PasswordStrengthIndicator } from '@/components/auth/PasswordStrengthIndicator';
import { pageSubtitleClass, pageTitleClass } from '../../../components/ui/PageHeader';

const resetPasswordSchema = z
  .object({
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
      .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
      .regex(/[0-9]/, 'Password must contain at least one number')
      .regex(/[^A-Za-z0-9]/, 'Password must contain at least one special character'),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords don't match",
    path: ['confirmPassword'],
  });

type ResetPasswordFormData = z.infer<typeof resetPasswordSchema>;

export function ResetPasswordPage() {
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = searchParams.get('token');
  const [isSuccess, setIsSuccess] = useState(false);
  const [tokenError, setTokenError] = useState<string | null>(null);
  const { resetPassword, isLoading, error } = useAuthStore();

  const {
    register,
    handleSubmit,
    formState: { errors },
    watch,
  } = useForm<ResetPasswordFormData>({
    resolver: zodResolver(resetPasswordSchema),
  });

  const password = watch('password', '');

  useEffect(() => {
    if (!token) {
      setTokenError(t('auth.resetPassword.invalidToken'));
    }
  }, [token, t]);

  const onSubmit = async (data: ResetPasswordFormData) => {
    if (!token) {
      return;
    }

    try {
      await resetPassword(token, data.password);
      setIsSuccess(true);
      // Redirect to login after 3 seconds
      setTimeout(() => {
        navigate('/login');
      }, 3000);
    } catch {
      // Error is handled by the store
    }
  };

  if (tokenError) {
    return (
      <div className="text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-red-100">
          <svg
            className="h-6 w-6 text-red-600"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
            />
          </svg>
        </div>
        <h2 className="text-2xl font-bold text-gray-900">
          {t('auth.resetPassword.invalidLinkTitle')}
        </h2>
        <p className="mt-2 text-gray-600">{tokenError}</p>
        <div className="mt-6">
          <Link
            to="/forgot-password"
            className="text-primary-600 hover:text-primary-700 font-medium"
          >
            {t('auth.resetPassword.requestNew')}
          </Link>
        </div>
      </div>
    );
  }

  if (isSuccess) {
    return (
      <div className="text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-green-100">
          <svg
            className="h-6 w-6 text-green-600"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
        </div>
        <h2 className="text-2xl font-bold text-gray-900">{t('auth.resetPassword.successTitle')}</h2>
        <p className="mt-2 text-gray-600">{t('auth.resetPassword.redirecting')}</p>
        <div className="mt-6">
          <Link to="/login" className="text-primary-600 hover:text-primary-700 font-medium">
            {t('auth.resetPassword.continueSignIn')}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div>
      <h2 className={pageTitleClass}>{t('auth.resetPassword.title')}</h2>
      <p className={pageSubtitleClass}>{t('auth.resetPassword.subtitle')}</p>

      <form onSubmit={handleSubmit(onSubmit)} className="mt-8 space-y-6">
        {error && <div className="rounded-lg bg-red-50 p-4 text-sm text-red-600">{error}</div>}

        <div className="space-y-4">
          <PasswordInput
            label={t('auth.resetPassword.newPassword')}
            placeholder={t('auth.resetPassword.newPasswordPh')}
            autoComplete="new-password"
            error={errors.password?.message}
            {...register('password')}
          />

          <PasswordStrengthIndicator password={password} />

          <PasswordInput
            label={t('auth.resetPassword.confirmPassword')}
            placeholder={t('auth.resetPassword.confirmPasswordPh')}
            autoComplete="new-password"
            error={errors.confirmPassword?.message}
            {...register('confirmPassword')}
          />
        </div>

        <Button type="submit" className="w-full" isLoading={isLoading}>
          {t('auth.resetPassword.submit')}
        </Button>

        <div className="text-center">
          <Link to="/login" className="text-sm text-gray-600 hover:text-gray-900">
            <span className="mr-1">←</span>
            {t('auth.resetPassword.backToSignIn')}
          </Link>
        </div>
      </form>
    </div>
  );
}

export default ResetPasswordPage;
