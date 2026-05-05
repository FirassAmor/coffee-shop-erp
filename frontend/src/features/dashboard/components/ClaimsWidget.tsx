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
        'group relative overflow-hidden h-full min-h-[160px] bg-white rounded-2xl border border-gray-100 shadow-sm p-5 cursor-pointer hover:shadow-lg transition-all duration-300 flex flex-col justify-between'
      )}
      onClick={() => {
        navigate('/claims');
      }}
    >
      {/* background glow */}
      <div
        className={clsx(
          'pointer-events-none absolute -right-6 -top-6 h-28 w-28 rounded-full blur-2xl opacity-[0.1] transition-opacity duration-300 group-hover:opacity-[0.2]',
          hasPending ? 'bg-red-500' : 'bg-gray-400'
        )}
      />

      <div className="relative flex items-start justify-between mb-3">
        <p className="text-xs font-semibold uppercase tracking-wide text-gray-400">
          {t('dashboard.claimsWidget.pendingClaims')}
        </p>
        <div
          className={clsx(
            'p-2 rounded-xl',
            hasPending
              ? 'bg-gradient-to-br from-red-400 to-rose-600 shadow-sm'
              : 'bg-gradient-to-br from-gray-300 to-gray-400'
          )}
        >
          <Bell className="w-4 h-4 text-white" />
        </div>
      </div>

      <div className="relative flex-1">
        <p
          className={clsx(
            'text-3xl font-extrabold leading-none tracking-tight',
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

      <div className="relative mt-3 flex items-center justify-between">
        {highPriority > 0 ? (
          <p className="text-xs text-orange-600 bg-orange-50 rounded-lg px-2 py-1.5 flex items-center gap-1.5">
            <AlertCircle className="h-3.5 w-3.5 flex-shrink-0" />
            {t('dashboard.claimsWidget.highPriority', { count: highPriority })}
          </p>
        ) : (
          <span />
        )}
        <ArrowRight className="w-4 h-4 text-gray-300 group-hover:text-gray-500 group-hover:translate-x-0.5 transition-all" />
      </div>
    </div>
  );
}
