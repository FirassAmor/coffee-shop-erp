import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, Bell, ArrowRight } from 'lucide-react';
import { clsx } from 'clsx';
import { useClaimStore } from '@/store/claimStore';

interface ClaimsWidgetProps {
  restaurantId: string;
}

export function ClaimsWidget({ restaurantId }: ClaimsWidgetProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const stats = useClaimStore((s) => s.stats);
  const fetchStats = useClaimStore((s) => s.fetchStats);

  useEffect(() => {
    void fetchStats(restaurantId);
  }, [restaurantId, fetchStats]);

  if (!stats) {
    return null;
  }

  const highPriority = (stats.byPriority['HIGH'] ?? 0) + (stats.byPriority['URGENT'] ?? 0);
  const hasPending = stats.pendingClaims > 0;

  return (
    <div
      className={clsx(
        'bg-white rounded-2xl border border-gray-100 border-t-4 shadow-soft p-5 cursor-pointer hover:shadow-md transition-all duration-200'
      )}
      style={{ borderTopColor: hasPending ? '#ef4444' : '#9ca3af' }}
      onClick={() => {
        navigate('/claims');
      }}
    >
      <div className="flex items-start justify-between mb-4">
        <p className="text-sm font-medium text-gray-500">
          {t('dashboard.claimsWidget.pendingClaims')}
        </p>
        <div
          className={clsx(
            'p-2.5 rounded-xl flex-shrink-0',
            hasPending ? 'bg-red-50' : 'bg-gray-50'
          )}
        >
          <Bell className={clsx('w-5 h-5', hasPending ? 'text-red-500' : 'text-gray-400')} />
        </div>
      </div>

      <div className="flex items-end justify-between">
        <div>
          <p
            className={clsx(
              'text-2xl font-bold leading-none',
              hasPending ? 'text-red-600' : 'text-gray-900'
            )}
          >
            {stats.pendingClaims}
          </p>
          <div className="mt-2 space-y-0.5">
            <p className="text-xs text-gray-400">
              {t('dashboard.claimsWidget.total', { count: stats.totalClaims })}
            </p>
            <p className="text-xs text-gray-400">
              {t('dashboard.claimsWidget.resolved', { count: stats.resolvedClaims })}
            </p>
          </div>
        </div>
        <ArrowRight className="w-4 h-4 text-gray-300" />
      </div>

      {highPriority > 0 && (
        <p className="mt-3 text-xs text-orange-600 bg-orange-50 rounded-lg px-2 py-1.5 flex items-center gap-1.5">
          <AlertCircle className="h-3.5 w-3.5 flex-shrink-0" />
          {t('dashboard.claimsWidget.highPriority', { count: highPriority })}
        </p>
      )}
    </div>
  );
}
