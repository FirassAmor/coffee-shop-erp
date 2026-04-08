import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAdminStore } from '../store/adminStore';

export function AdminLoginPage() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const login = useAdminStore((s) => s.login);
  const isLoading = useAdminStore((s) => s.isLoading);
  const error = useAdminStore((s) => s.error);
  const isAuthenticated = useAdminStore((s) => s.isAuthenticated);
  const setError = useAdminStore((s) => s.setError);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Redirect if already authenticated
  useEffect(() => {
    if (isAuthenticated) {
      navigate('/admin/dashboard', { replace: true });
    }
  }, [isAuthenticated, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await login(email, password);
      navigate('/admin/dashboard', { replace: true });
    } catch {
      // error is set by the store
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-indigo-950 px-4">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <h1 className="text-2xl font-bold text-white">{t('admin.login.title')}</h1>
          <p className="text-indigo-300 text-sm mt-1">{t('admin.login.subtitle')}</p>
        </div>

        <div className="bg-white rounded-xl shadow-xl p-6">
          <h2 className="text-lg font-semibold text-gray-900">{t('admin.login.signIn')}</h2>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {error && <div className="rounded-lg bg-red-50 p-3 text-sm text-red-600">{error}</div>}

            <div>
              <label htmlFor="admin-email" className="block text-sm font-medium text-gray-700 mb-1">
                {t('admin.login.emailLabel')}
              </label>
              <input
                id="admin-email"
                type="email"
                required
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                }}
                placeholder={t('admin.login.emailPlaceholder')}
                autoComplete="email"
                className="block w-full px-3 py-2 border border-gray-300 rounded-lg shadow-sm placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="admin-password"
                className="block text-sm font-medium text-gray-700 mb-1"
              >
                {t('admin.login.passwordLabel')}
              </label>
              <input
                id="admin-password"
                type="password"
                required
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                }}
                placeholder={t('admin.login.passwordPlaceholder')}
                autoComplete="current-password"
                className="block w-full px-3 py-2 border border-gray-300 rounded-lg shadow-sm placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full px-4 py-2.5 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:opacity-50"
            >
              {isLoading ? t('admin.login.signingIn') : t('admin.login.signIn')}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

export default AdminLoginPage;
