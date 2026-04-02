import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { AlertCircle } from 'lucide-react';
import { clsx } from 'clsx';
import { Card } from '@/components/ui/Card';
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

  if (!stats) {return null;}

  const highPriority = (stats.byPriority['HIGH'] ?? 0) + (stats.byPriority['URGENT'] ?? 0);

  return (
    <Card
      className={clsx(
        'p-4 cursor-pointer hover:shadow-md transition-shadow',
        stats.pendingClaims > 0 && 'ring-2 ring-red-300'
      )}
      onClick={() => { navigate('/claims'); }}
    >
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm text-gray-500">{t('dashboard.claimsWidget.pendingClaims')}</p>
          <p className={clsx(
            'text-2xl font-bold mt-1',
            stats.pendingClaims > 0 ? 'text-red-600' : 'text-gray-900'
          )}>
            {stats.pendingClaims}
          </p>
          {highPriority > 0 && (
            <p className="text-xs text-orange-600 mt-1 flex items-center gap-1">
              <AlertCircle className="h-3 w-3" />
              {t('dashboard.claimsWidget.highPriority', { count: highPriority })}
            </p>
          )}
        </div>
        <div className="text-right text-xs text-gray-400">
          <p>{t('dashboard.claimsWidget.total', { count: stats.totalClaims })}</p>
          <p>{t('dashboard.claimsWidget.resolved', { count: stats.resolvedClaims })}</p>
        </div>
      </div>
    </Card>
  );
}
