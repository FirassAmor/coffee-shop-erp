import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Select } from '@/components/ui/Select';
import { X, TrendingDown, Package, AlertTriangle } from 'lucide-react';
import { useInventoryStore } from '@/store/inventoryStore';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import type { Ingredient, MovementReason } from '@/types/inventory';

// ============================================================================
// Types & Constants
// ============================================================================

const REDUCE_REASONS: { value: MovementReason; tKey: string; descKey: string }[] = [
  { value: 'WASTE', tKey: 'inventory.reasonWaste', descKey: 'inventory.reduceReasonWasteDesc' },
  {
    value: 'DAMAGED',
    tKey: 'inventory.reasonDamaged',
    descKey: 'inventory.reduceReasonDamagedDesc',
  },
  { value: 'THEFT', tKey: 'inventory.reasonTheft', descKey: 'inventory.reduceReasonTheftDesc' },
  {
    value: 'CORRECTION',
    tKey: 'inventory.reasonCorrection',
    descKey: 'inventory.reduceReasonCorrectionDesc',
  },
];

interface ReduceStockModalProps {
  readonly ingredient: Ingredient;
  readonly onClose: () => void;
  readonly onSuccess: () => void;
}

// ============================================================================
// Main Component
// ============================================================================

export function ReduceStockModal({ ingredient, onClose, onSuccess }: ReduceStockModalProps) {
  const { reduceStock, error, clearError } = useInventoryStore();
  const { t } = useTranslation();

  const [portions, setPortions] = useState(1);
  const [reason, setReason] = useState<MovementReason>('WASTE');
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [validationError, setValidationError] = useState('');

  const newTotal = Math.max(0, ingredient.currentPortions - portions);
  const willBeOutOfStock = newTotal === 0;
  const willBeLowStock = newTotal > 0 && newTotal < ingredient.minimumAlertPortions;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearError();
    setValidationError('');

    if (portions <= 0) {
      setValidationError(t('inventory.atLeast1PortionReduce'));
      return;
    }

    if (portions > ingredient.currentPortions) {
      setValidationError(t('inventory.cannotReduceMore'));
      return;
    }

    setIsSubmitting(true);

    try {
      await reduceStock(ingredient.id, {
        portions,
        reason,
        notes: notes.trim() || undefined,
      });
      onSuccess();
    } catch {
      // Error handled by store
    } finally {
      setIsSubmitting(false);
    }
  };

  // Quick reduce options
  const quickOptions = [
    { label: t('inventory.quick1Portion'), value: 1 },
    { label: t('inventory.quick5Portions'), value: 5 },
    { label: t('inventory.quick1Unit'), value: ingredient.portionsPerUnit },
    { label: t('inventory.quickAll'), value: ingredient.currentPortions },
  ].filter((opt) => opt.value <= ingredient.currentPortions);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />

      {/* Modal */}
      <div className="relative w-full max-w-md rounded-xl bg-white p-6 shadow-xl max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="mb-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="rounded-full bg-red-100 p-2">
              <TrendingDown className="h-5 w-5 text-red-600" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-gray-900">
                {t('inventory.reduceStockTitle')}
              </h2>
              <p className="text-sm text-gray-500">{ingredient.name}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Current Stock */}
        <div className="mb-4 rounded-lg bg-gray-50 p-3">
          <div className="flex items-center justify-between">
            <span className="text-sm text-gray-600">{t('inventory.currentStockLabel')}</span>
            <span className="font-semibold text-gray-900">
              {ingredient.currentPortions} {t('inventory.portions')}
            </span>
          </div>
        </div>

        {/* Error */}
        {/* eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing */}
        {(error || validationError) && (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4" />
              <span>{validationError || error}</span>
            </div>
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Quick Options */}
          <div role="group" aria-labelledby="quick-select-label">
            <span id="quick-select-label" className="block text-sm font-medium text-gray-700 mb-2">
              {t('inventory.quickSelect')}
            </span>
            <div className="flex flex-wrap gap-2">
              {quickOptions.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    setPortions(opt.value);
                  }}
                  className={`rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors ${
                    portions === opt.value
                      ? 'border-red-300 bg-red-50 text-red-700'
                      : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Portions */}
          <div>
            <label htmlFor="reduce-portions" className="block text-sm font-medium text-gray-700">
              {t('inventory.portionsToRemove')}
            </label>
            <div className="mt-1 flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setPortions(Math.max(1, portions - 1));
                }}
                className="rounded-lg border border-gray-300 px-3 py-2 text-gray-600 hover:bg-gray-50"
              >
                -
              </button>
              <input
                id="reduce-portions"
                type="number"
                min="1"
                max={ingredient.currentPortions}
                value={portions}
                onChange={(e) => {
                  const val = Number.parseInt(e.target.value, 10) || 0;
                  setPortions(Math.min(Math.max(1, val), ingredient.currentPortions));
                }}
                className="flex-1 rounded-lg border border-gray-300 px-4 py-2 text-center focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500"
              />
              <button
                type="button"
                onClick={() => {
                  setPortions(Math.min(ingredient.currentPortions, portions + 1));
                }}
                className="rounded-lg border border-gray-300 px-3 py-2 text-gray-600 hover:bg-gray-50"
              >
                +
              </button>
            </div>
          </div>

          {/* Preview */}
          <div
            className={`rounded-lg border p-4 ${
              willBeOutOfStock
                ? 'border-red-200 bg-red-50'
                : willBeLowStock
                  ? 'border-yellow-200 bg-yellow-50'
                  : 'border-gray-200 bg-gray-50'
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Package className="h-4 w-4 text-gray-600" />
                <span className="text-sm font-medium text-gray-700">
                  {t('inventory.stockChangePreview')}
                </span>
              </div>
            </div>
            <div className="mt-2 grid grid-cols-3 gap-4 text-center">
              <div>
                <p className="text-xs text-gray-500">{t('inventory.colCurrent')}</p>
                <p className="text-lg font-bold text-gray-900">{ingredient.currentPortions}</p>
              </div>
              <div>
                <p className="text-xs text-gray-500">{t('inventory.colRemoving')}</p>
                <p className="text-lg font-bold text-red-600">-{portions}</p>
              </div>
              <div>
                <p className="text-xs text-gray-500">{t('inventory.colNewTotal')}</p>
                <p
                  className={`text-lg font-bold ${willBeOutOfStock ? 'text-red-600' : willBeLowStock ? 'text-yellow-600' : 'text-gray-900'}`}
                >
                  {newTotal}
                </p>
              </div>
            </div>

            {/* Warnings */}
            {willBeOutOfStock && (
              <div className="mt-3 flex items-center gap-2 text-sm text-red-600">
                <AlertTriangle className="h-4 w-4" />
                <span>{t('inventory.willBeOutOfStock')}</span>
              </div>
            )}
            {willBeLowStock && (
              <div className="mt-3 flex items-center gap-2 text-sm text-yellow-600">
                <AlertTriangle className="h-4 w-4" />
                <span>{t('inventory.willBeLowStock')}</span>
              </div>
            )}
          </div>

          {/* Reason */}
          <div>
            <label htmlFor="reduce-reason" className="block text-sm font-medium text-gray-700">
              {t('common.reasonLabel')}
            </label>
            <Select
              id="reduce-reason"
              value={reason}
              onChange={(e) => {
                setReason(e.target.value as MovementReason);
              }}
              className="mt-1"
            >
              {REDUCE_REASONS.map((r) => (
                <option key={r.value} value={r.value}>
                  {t(r.tKey)} - {t(r.descKey)}
                </option>
              ))}
            </Select>
          </div>

          {/* Notes */}
          <div>
            <label htmlFor="reduce-notes" className="block text-sm font-medium text-gray-700">
              {t('common.noteOptional')}
            </label>
            <textarea
              id="reduce-notes"
              rows={2}
              value={notes}
              onChange={(e) => {
                setNotes(e.target.value);
              }}
              placeholder="e.g., Expired product from last shipment"
              className="mt-1 w-full rounded-lg border border-gray-300 px-4 py-2 focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500"
            />
          </div>

          {/* Actions */}
          <div className="flex flex-col-reverse gap-2 pt-4 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              className="w-full rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 sm:w-auto"
            >
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              disabled={isSubmitting || portions <= 0}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed sm:w-auto"
            >
              {isSubmitting ? (
                <>
                  <LoadingSpinner size="sm" />
                  {t('inventory.reducingDots')}
                </>
              ) : (
                <>
                  <TrendingDown className="h-4 w-4" />
                  {t('inventory.reduceStockTitle')}
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default ReduceStockModal;
