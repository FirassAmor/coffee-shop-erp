import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuthStore } from '@/store/authStore';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { Button } from '@/components/ui/Button';
import { pageSubtitleClass, pageTitleClass } from '../../../components/ui/PageHeader';

export function VerifyEmailPage() {
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = searchParams.get('token');
  const { verifyEmail, isAuthenticated } = useAuthStore();

  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [errorMessage, setErrorMessage] = useState<string>('');

  useEffect(() => {
    if (!token) {
      setStatus('error');
      setErrorMessage('Invalid or missing verification token.');
      return;
    }

    const verify = async () => {
      try {
        await verifyEmail(token);
        setStatus('success');
        // Redirect after 3 seconds
        setTimeout(() => {
          navigate(isAuthenticated ? '/dashboard' : '/login');
        }, 3000);
      } catch (err) {
        setStatus('error');
        setErrorMessage(
          err instanceof Error
            ? err.message
            : 'Verification failed. The link may be expired or invalid.'
        );
      }
    };

    void verify();
  }, [token, verifyEmail, navigate, isAuthenticated]);

  if (status === 'loading') {
    return (
      <div className="text-center">
        <LoadingSpinner size="lg" />
        <p className="mt-4 text-gray-600">{t('auth.verifyEmail.verifying')}</p>
      </div>
    );
  }

  if (status === 'success') {
    return (
      <div className="text-center">
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-green-100">
          <svg
            className="h-8 w-8 text-green-600"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
        </div>
        <h2 className={pageTitleClass}>{t('auth.verifyEmail.successTitle')}</h2>
        <p className={pageSubtitleClass}>{t('auth.verifyEmail.successDesc')}</p>
        <p className="mt-1 text-sm text-gray-500">
          {isAuthenticated
            ? t('auth.verifyEmail.redirectingDashboard')
            : t('auth.verifyEmail.redirectingLogin')}
        </p>
        <div className="mt-6">
          <Link
            to={isAuthenticated ? '/dashboard' : '/login'}
            className="text-primary-600 hover:text-primary-700 font-medium"
          >
            {t('auth.verifyEmail.continueNow')}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="text-center">
      <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-red-100">
        <svg className="h-8 w-8 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M6 18L18 6M6 6l12 12"
          />
        </svg>
      </div>
      <h2 className="text-2xl font-bold text-gray-900">{t('auth.verifyEmail.failedTitle')}</h2>
      <p className="mt-2 text-gray-600">{errorMessage}</p>

      <div className="mt-6 space-y-3">
        {isAuthenticated ? (
          <Button
            onClick={() => {
              // Resend verification email
              // This would call the resend verification endpoint
            }}
          >
            {t('auth.verifyEmail.resendEmail')}
          </Button>
        ) : (
          <>
            <div>
              <Link to="/login" className="text-primary-600 hover:text-primary-700 font-medium">
                {t('auth.verifyEmail.signIn')}
              </Link>
              <span className="mx-2 text-gray-400">{t('auth.verifyEmail.or')}</span>
              <Link to="/register" className="text-primary-600 hover:text-primary-700 font-medium">
                {t('auth.verifyEmail.createAccount')}
              </Link>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default VerifyEmailPage;
