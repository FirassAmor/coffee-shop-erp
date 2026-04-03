import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { X, Package, AlertTriangle, Calculator } from 'lucide-react';
import { useInventoryStore } from '@/store/inventoryStore';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import type { Supply, MovementReason } from '@/types/inventory';

// ============================================================================
// Types
// ============================================================================

interface UseBoxModalProps {
  readonly supply: Supply;
  readonly onClose: () => void;
  readonly onSuccess: () => void;
}

interface FormData {
  boxes: number;
  reason: MovementReason;
  notes: string;
}

// ============================================================================
// Constants
// ============================================================================

const REASON_OPTIONS: { value: MovementReason; tKey: string }[] = [
  { value: 'WASTE', tKey: 'inventory.useBoxReasonWaste' },
  { value: 'DAMAGED', tKey: 'inventory.useBoxReasonDamaged' },
  { value: 'THEFT', tKey: 'inventory.useBoxReasonTheft' },
  { value: 'CORRECTION', tKey: 'inventory.useBoxReasonCorrection' },
];

// ============================================================================
// Main Component
// ============================================================================

export function UseBoxModal({ supply, onClose, onSuccess }: UseBoxModalProps) {
  const store = useInventoryStore();
  const { t } = useTranslation();

  const [formData, setFormData] = useState<FormData>({
    boxes: 1,
    reason: 'WASTE',
    notes: '',
  });
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Calculated values
  const newBoxes = supply.currentBoxes - formData.boxes;
  const newItems = supply.itemsPerUnit ? newBoxes * supply.itemsPerUnit : null;

  // Validation
  const isInvalidQuantity = formData.boxes > supply.currentBoxes;
  const willBeOutOfStock = newBoxes === 0;
  const willBeLowStock = newBoxes > 0 && newBoxes < supply.minimumAlertBoxes;

  // Handle input changes
  const handleChange = (field: keyof FormData, value: string | number) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    setError(null);
  };

  // Quick select buttons
  const handleQuickSelect = (boxes: number) => {
    setFormData((prev) => ({ ...prev, boxes: Math.min(boxes, supply.currentBoxes) }));
    setError(null);
  };

  // Handle submit
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (formData.boxes <= 0) {
      setError(t('inventory.quantityMin1Error'));
      return;
    }

    if (isInvalidQuantity) {
      setError(t('inventory.cannotUseMoreThan', { count: supply.currentBoxes, unit: supply.unit }));
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      // Use all boxes in one call
      await store.useBox(supply.id, {
        boxes: formData.boxes,
        reason: formData.reason,
        notes: formData.notes || undefined,
      });
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to use boxes');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="relative w-full max-w-md rounded-xl bg-white p-6 shadow-lg">
        {/* Header */}
        <div className="mb-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-red-50 p-2">
              <Package className="h-5 w-5 text-red-600" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-gray-900">
                {t('inventory.useUnitsTitle', { unit: supply.unit })}
              </h2>
              <p className="text-sm text-gray-500">{supply.name}</p>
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
        <div className="mb-6 rounded-lg bg-gray-50 p-4">
          <div className="text-sm text-gray-500">{t('inventory.currentStockLabel')}</div>
          <div className="text-2xl font-bold text-gray-900">
            {supply.currentBoxes}
            <span className="ml-1 text-sm font-normal text-gray-500">{supply.unit}s</span>
          </div>
          {supply.itemsPerUnit && (
            <div className="text-sm text-gray-500">
              {t('inventory.itemsCount', { count: supply.currentBoxes * supply.itemsPerUnit })}
            </div>
          )}
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Quantity */}
          <div>
            <label htmlFor="boxes" className="mb-1 block text-sm font-medium text-gray-700">
              {t('inventory.quantityToUseLabel', { unit: supply.unit })}{' '}
              <span className="text-red-500">*</span>
            </label>
            <input
              id="boxes"
              type="number"
              min="1"
              max={supply.currentBoxes}
              value={formData.boxes}
              onChange={(e) => {
                handleChange('boxes', Number.parseInt(e.target.value, 10) || 0);
              }}
              className={`w-full rounded-lg border px-4 py-2 focus:outline-none focus:ring-1 ${
                isInvalidQuantity
                  ? 'border-red-300 focus:border-red-500 focus:ring-red-500'
                  : 'border-gray-300 focus:border-primary-500 focus:ring-primary-500'
              }`}
            />
            {isInvalidQuantity && (
              <p className="mt-1 text-xs text-red-600">
                {t('inventory.cannotExceedStock', {
                  count: supply.currentBoxes,
                  unit: supply.unit,
                })}
              </p>
            )}
          </div>

          {/* Quick Select */}
          <fieldset className="border-0 p-0 m-0">
            <legend className="mb-2 block text-sm font-medium text-gray-700">
              {t('inventory.quickSelect')}
            </legend>
            <div className="flex flex-wrap gap-2">
              {[1, 2, 5, 10].map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => {
                    handleQuickSelect(num);
                  }}
                  disabled={num > supply.currentBoxes}
                  className={`rounded-lg px-3 py-1 text-sm font-medium ${
                    formData.boxes === num
                      ? 'bg-primary-600 text-white'
                      : 'border border-gray-300 text-gray-700 hover:bg-gray-50'
                  } disabled:opacity-50 disabled:cursor-not-allowed`}
                >
                  {num}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  handleQuickSelect(supply.currentBoxes);
                }}
                className={`rounded-lg px-3 py-1 text-sm font-medium ${
                  formData.boxes === supply.currentBoxes
                    ? 'bg-red-600 text-white'
                    : 'border border-red-300 text-red-600 hover:bg-red-50'
                }`}
              >
                All ({supply.currentBoxes})
              </button>
            </div>
          </fieldset>

          {/* Stock Preview */}
          <div
            className={`rounded-lg border p-4 ${
              willBeOutOfStock
                ? 'border-red-200 bg-red-50'
                : willBeLowStock
                  ? 'border-yellow-200 bg-yellow-50'
                  : 'border-blue-200 bg-blue-50'
            }`}
          >
            <div className="flex items-start gap-2">
              {willBeOutOfStock || willBeLowStock ? (
                <AlertTriangle
                  className={`mt-0.5 h-5 w-5 ${
                    willBeOutOfStock ? 'text-red-600' : 'text-yellow-600'
                  }`}
                />
              ) : (
                <Calculator className="mt-0.5 h-5 w-5 text-blue-600" />
              )}
              <div className="flex-1">
                <div
                  className={`mb-2 text-sm font-medium ${
                    willBeOutOfStock
                      ? 'text-red-900'
                      : willBeLowStock
                        ? 'text-yellow-900'
                        : 'text-blue-900'
                  }`}
                >
                  {willBeOutOfStock
                    ? t('inventory.stockWillBeEmpty')
                    : willBeLowStock
                      ? t('inventory.stockWillBeBelowMin')
                      : t('inventory.stockPreviewTitle')}
                </div>
                <div
                  className={`space-y-1 text-sm ${
                    willBeOutOfStock
                      ? 'text-red-800'
                      : willBeLowStock
                        ? 'text-yellow-800'
                        : 'text-blue-800'
                  }`}
                >
                  <div className="flex justify-between">
                    <span>{t('inventory.currentStockColonLabel')}</span>
                    <span>
                      {supply.currentBoxes} {supply.unit}s
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>{t('inventory.usingLabel')}</span>
                    <span className="text-red-600">
                      -{formData.boxes} {supply.unit}s
                    </span>
                  </div>
                  <div
                    className={`flex justify-between border-t pt-1 font-medium ${
                      willBeOutOfStock
                        ? 'border-red-200'
                        : willBeLowStock
                          ? 'border-yellow-200'
                          : 'border-blue-200'
                    }`}
                  >
                    <span>{t('inventory.newStockLabel')}</span>
                    <span>
                      {Math.max(0, newBoxes)} {supply.unit}s
                    </span>
                  </div>
                  {newItems !== null && (
                    <div className="flex justify-between opacity-75">
                      <span>{t('inventory.estimatedItemsLabel')}</span>
                      <span>
                        ~{Math.max(0, newItems)} {t('inventory.itemsSuffix')}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Reason */}
          <div>
            <label htmlFor="reason" className="mb-1 block text-sm font-medium text-gray-700">
              {t('common.reasonLabel')} <span className="text-red-500">*</span>
            </label>
            <select
              id="reason"
              value={formData.reason}
              onChange={(e) => {
                handleChange('reason', e.target.value as MovementReason);
              }}
              className="w-full rounded-lg border border-gray-300 px-4 py-2 focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500"
            >
              {REASON_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {t(option.tKey)}
                </option>
              ))}
            </select>
          </div>

          {/* Notes */}
          <div>
            <label htmlFor="notes" className="mb-1 block text-sm font-medium text-gray-700">
              {t('common.noteOptional')}
            </label>
            <textarea
              id="notes"
              value={formData.notes}
              onChange={(e) => {
                handleChange('notes', e.target.value);
              }}
              placeholder="e.g., Found damaged during inventory check"
              rows={2}
              className="w-full rounded-lg border border-gray-300 px-4 py-2 focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500"
            />
          </div>

          {/* Error */}
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              {error}
            </div>
          )}

          {/* Actions */}
          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              disabled={isSubmitting || formData.boxes <= 0 || isInvalidQuantity}
              className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
            >
              {isSubmitting ? (
                <>
                  <LoadingSpinner size="sm" />
                  {t('inventory.processingDots')}
                </>
              ) : (
                <>{t('inventory.useConfirmBtn', { count: formData.boxes, unit: supply.unit })}</>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default UseBoxModal;
