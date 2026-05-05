import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Home, RefreshCw, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/Button';

export default function ServerErrorPage() {
  const { t } = useTranslation();
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
      <div className="text-center max-w-md">
        <div className="flex justify-center mb-4">
          <div className="rounded-full bg-red-100 p-3">
            <AlertCircle className="h-8 w-8 text-red-500" />
          </div>
        </div>
        <p className="text-6xl font-bold text-red-400">500</p>
        <h1 className="mt-4 text-3xl font-bold text-gray-900">{t('common.serverError')}</h1>
        <p className="mt-2 text-gray-500">{t('common.serverErrorDesc')}</p>
        <div className="mt-8 flex items-center justify-center gap-4">
          <Button
            variant="outline"
            onClick={() => {
              window.location.reload();
            }}
            leftIcon={<RefreshCw className="h-4 w-4" />}
          >
            {t('common.retry')}
          </Button>
          <Link to="/">
            <Button leftIcon={<Home className="h-4 w-4" />}>{t('common.home')}</Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
