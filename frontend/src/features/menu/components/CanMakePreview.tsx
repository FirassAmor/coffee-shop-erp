import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Package } from 'lucide-react';
import { recipeService } from '@/services/recipeService';
import type { CanMakeResult } from '@/types/menu';

interface CanMakePreviewProps {
  readonly menuItemId: string;
  readonly refreshKey?: number;
}

export function CanMakePreview({ menuItemId, refreshKey }: CanMakePreviewProps) {
  const { t } = useTranslation();
  const [data, setData] = useState<CanMakeResult | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function fetch() {
      setLoading(true);
      try {
        const result = await recipeService.getCanMake(menuItemId);
        if (!cancelled) {
          setData(result);
        }
      } catch {
        // Silently fail - preview is informational
        if (!cancelled) {
          setData(null);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void fetch();
    return () => {
      cancelled = true;
    };
  }, [menuItemId, refreshKey]);

  if (loading) {
    return (
      <div className="rounded-lg border border-gray-200 bg-gray-50 p-3 text-center">
        <p className="text-xs text-gray-500">{t('inventory.calculatingAvailability')}</p>
      </div>
    );
  }

  if (!data) {
    return null;
  }

  const colorClass = data.isUnlimited
    ? 'border-blue-200 bg-blue-50'
    : data.canMake === 0
      ? 'border-red-200 bg-red-50'
      : data.canMake < 10
        ? 'border-yellow-200 bg-yellow-50'
        : 'border-blue-200 bg-blue-50';

  const numberClass = data.isUnlimited
    ? 'text-blue-600'
    : data.canMake === 0
      ? 'text-red-600'
      : data.canMake < 10
        ? 'text-yellow-600'
        : 'text-blue-600';

  return (
    <div className={`rounded-lg border p-3 ${colorClass}`}>
      <div className="flex items-center gap-2">
        <Package className={`h-4 w-4 ${numberClass}`} />
        <div className="flex-1">
          <p className="text-sm font-medium text-gray-900">
            Can Make:{' '}
            <span className={`text-lg font-bold ${numberClass}`}>
              {data.isUnlimited ? 'Unlimited' : data.canMake}
            </span>
            {!data.isUnlimited && ' servings'}
          </p>
          {data.limitingFactor && !data.isUnlimited && (
            <p className="text-xs text-gray-500">
              Limited by {data.limitingFactor.ingredientName} ({data.limitingFactor.available}{' '}
              available)
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

export default CanMakePreview;
