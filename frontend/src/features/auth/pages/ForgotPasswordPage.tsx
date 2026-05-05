import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuthStore } from '@/store/authStore';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { pageSubtitleClass, pageTitleClass } from '../../../components/ui/PageHeader';

const forgotPasswordSchema = z.object({
  email: z.string().email('Please enter a valid email address'),
});

type ForgotPasswordFormData = z.infer<typeof forgotPasswordSchema>;

export function ForgotPasswordPage() {
  const { t } = useTranslation();
  const [isSubmitted, setIsSubmitted] = useState(false);
  const { requestPasswordReset, isLoading, error } = useAuthStore();

  const {
    register,
    handleSubmit,
    formState: { errors },
    getValues,
  } = useForm<ForgotPasswordFormData>({
    resolver: zodResolver(forgotPasswordSchema),
  });

  const onSubmit = async (data: ForgotPasswordFormData) => {
    try {
      await requestPasswordReset(data.email);
      setIsSubmitted(true);
    } catch {
      // Error is handled by the store
    }
  };

  if (isSubmitted) {
    return (
      <div className="text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-green-100">
          <svg
            className="h-6 w-6 text-green-600"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
            />
          </svg>
        </div>
        <h2 className="text-2xl font-bold text-gray-900">{t('auth.forgotPassword.checkEmail')}</h2>
        <p className="mt-2 text-gray-600">
          {t('auth.forgotPassword.emailSent', { email: getValues('email') })}
        </p>
        <p className="mt-4 text-sm text-gray-500">
          {t('auth.forgotPassword.didntReceive')}{' '}
          <button
            onClick={() => {
              setIsSubmitted(false);
            }}
            className="text-primary-600 hover:text-primary-700 font-medium"
          >
            {t('auth.forgotPassword.tryAgain')}
          </button>
        </p>
        <div className="mt-6">
          <Link to="/login" className="text-primary-600 hover:text-primary-700 font-medium">
            {t('auth.forgotPassword.backToSignIn')}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div>
      <h2 className={pageTitleClass}>{t('auth.forgotPassword.title')}</h2>
      <p className={pageSubtitleClass}>{t('auth.forgotPassword.subtitle')}</p>

      <form onSubmit={handleSubmit(onSubmit)} className="mt-8 space-y-6">
        {error && <div className="rounded-lg bg-red-50 p-4 text-sm text-red-600">{error}</div>}

        <Input
          label={t('auth.email')}
          type="email"
          placeholder={t('auth.emailPlaceholder')}
          autoComplete="email"
          error={errors.email?.message}
          {...register('email')}
        />

        <Button type="submit" className="w-full" isLoading={isLoading}>
          {t('auth.forgotPassword.sendInstructions')}
        </Button>

        <div className="text-center">
          <Link to="/login" className="text-sm text-gray-600 hover:text-gray-900">
            <span className="mr-1">←</span>
            {t('auth.forgotPassword.backToSignIn')}
          </Link>
        </div>
      </form>
    </div>
  );
}

export default ForgotPasswordPage;
