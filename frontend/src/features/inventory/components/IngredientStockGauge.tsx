import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';

// ============================================================================
// Types
// ============================================================================

interface IngredientStockGaugeProps {
  /** Current stock level in portions */
  readonly currentPortions: number;
  /** Alert threshold in portions */
  readonly minimumAlertPortions: number;
  /** Portions per purchase unit (for calculating display scale) */
  readonly portionsPerUnit?: number;
  /** Maximum capacity for gauge scale (defaults to 2x minimum or 5 units) */
  readonly maxCapacity?: number;
  /** Size variant */
  readonly size?: 'sm' | 'md' | 'lg';
  /** Show label */
  readonly showLabel?: boolean;
  /** Additional CSS class */
  readonly className?: string;
}

// ============================================================================
// Component
// ============================================================================

export function IngredientStockGauge({
  currentPortions,
  minimumAlertPortions,
  portionsPerUnit = 100,
  maxCapacity,
  size = 'md',
  showLabel = true,
  className,
}: IngredientStockGaugeProps) {
  const { t } = useTranslation();
  // Calculate a reasonable max for the gauge
  const maxDisplay = maxCapacity ?? Math.max(minimumAlertPortions * 2, portionsPerUnit * 5);
  const percentage = Math.min((currentPortions / maxDisplay) * 100, 100);
  const thresholdPercent = (minimumAlertPortions / maxDisplay) * 100;

  // Determine bar color based on stock level
  let barColor = 'bg-green-500';

  if (currentPortions === 0) {
    barColor = 'bg-red-500';
  } else if (currentPortions < minimumAlertPortions) {
    barColor = 'bg-yellow-500';
  }

  // Size variants
  const sizeClasses = {
    sm: {
      bar: 'h-2',
      text: 'text-xs',
      marker: 'w-0.5',
    },
    md: {
      bar: 'h-4',
      text: 'text-xs',
      marker: 'w-0.5',
    },
    lg: {
      bar: 'h-6',
      text: 'text-sm',
      marker: 'w-1',
    },
  };

  const sizes = sizeClasses[size];

  return (
    <div className={clsx('space-y-2', className)} data-testid="stock-gauge">
      {/* Header */}
      {showLabel && (
        <div className="flex items-center justify-between">
          <span className={clsx('text-gray-600 font-medium', sizes.text)}>
            {t('inventory.stockLevel')}
          </span>
          <span className={clsx('font-semibold', sizes.text)}>
            {Math.round(percentage)}%
          </span>
        </div>
      )}

      {/* Progress bar */}
      <div
        className={clsx(
          'relative w-full overflow-hidden rounded-full bg-gray-200',
          sizes.bar
        )}
        role="progressbar"
        aria-valuenow={currentPortions}
        aria-valuemin={0}
        aria-valuemax={maxDisplay}
        aria-label={`Stock level: ${currentPortions} portions (${Math.round(percentage)}%)`}
      >
        {/* Fill */}
        <div
          className={clsx(
            'h-full transition-all duration-300 ease-out',
            barColor
          )}
          style={{ width: `${percentage}%` }}
          data-testid="stock-gauge-fill"
        />

        {/* Threshold marker */}
        {minimumAlertPortions > 0 && (
          <div
            className={clsx(
              'absolute top-0 h-full bg-gray-600',
              sizes.marker
            )}
            style={{ left: `${thresholdPercent}%` }}
            data-testid="stock-gauge-threshold"
            aria-hidden="true"
          />
        )}
      </div>

      {/* Legend */}
      <div className={clsx('flex items-center justify-between text-gray-500', sizes.text)}>
        <span>0</span>
        <span className="flex items-center gap-1">
          <span
            className="inline-block h-2 w-2 rounded-full bg-gray-600"
            aria-hidden="true"
          />
          {t('inventory.alertAt', { count: minimumAlertPortions })}
        </span>
        <span>{maxDisplay}+</span>
      </div>
    </div>
  );
}

// ============================================================================
// Compact variant for list views
// ============================================================================

interface CompactStockGaugeProps {
  readonly currentPortions: number;
  readonly minimumAlertPortions: number;
  readonly maxCapacity?: number;
  readonly className?: string;
}

export function CompactStockGauge({
  currentPortions,
  minimumAlertPortions,
  maxCapacity,
  className,
}: CompactStockGaugeProps) {
  const max = maxCapacity ?? minimumAlertPortions * 3;
  const percentage = Math.min((currentPortions / max) * 100, 100);

  let barColor = 'bg-green-500';
  if (currentPortions === 0) {
    barColor = 'bg-red-500';
  } else if (currentPortions < minimumAlertPortions) {
    barColor = 'bg-yellow-500';
  }

  return (
    <div
      className={clsx('h-1.5 w-16 overflow-hidden rounded-full bg-gray-200', className)}
      role="progressbar"
      aria-valuenow={currentPortions}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-label={`Stock: ${Math.round(percentage)}%`}
    >
      <div
        className={clsx('h-full transition-all duration-200', barColor)}
        style={{ width: `${percentage}%` }}
      />
    </div>
  );
}

export default IngredientStockGauge;
