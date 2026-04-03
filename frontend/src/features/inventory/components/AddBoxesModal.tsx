import { useState } from 'react';
import { X, Package, Calculator } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useInventoryStore } from '@/store/inventoryStore';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import type { Supply, MovementReason } from '@/types/inventory';

// ============================================================================
// Types
// ============================================================================

interface AddBoxesModalProps {
  readonly supply: Supply;
  readonly onClose: () => void;
  readonly onSuccess: () => void;
}

interface FormData {
  boxes: number;
  reason: MovementReason;
  cost: number;
  notes: string;
}

// ============================================================================
// Constants
// ============================================================================

const REASON_OPTIONS: { value: MovementReason; tKey: string }[] = [
  { value: 'PURCHASE', tKey: 'inventory.reasonPurchase' },
  { value: 'DONATION', tKey: 'inventory.reasonDonation' },
  { value: 'CORRECTION', tKey: 'inventory.reasonCorrection' },
];

// ============================================================================
// Main Component
// ============================================================================

export function AddBoxesModal({ supply, onClose, onSuccess }: AddBoxesModalProps) {
  const { addBoxes } = useInventoryStore();
  const { t } = useTranslation();

  const [formData, setFormData] = useState<FormData>({
    boxes: 1,
    reason: 'PURCHASE',
    cost: supply.costPerUnit,
    notes: '',
  });
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Calculated values
  const newBoxes = supply.currentBoxes + formData.boxes;
  const newItems = supply.itemsPerUnit ? newBoxes * supply.itemsPerUnit : null;
  const totalCost = formData.cost * formData.boxes;

  // Handle input changes
  const handleChange = (field: keyof FormData, value: string | number) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    setError(null);
  };

  // Handle submit
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (formData.boxes <= 0) {
      setError(t('inventory.quantityMin1Error'));
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      await addBoxes(supply.id, {
        boxes: formData.boxes,
        reason: formData.reason,
        cost: formData.reason === 'PURCHASE' ? totalCost : undefined,
        notes: formData.notes || undefined,
      });
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('inventory.failedToAddBoxes'));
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
            <div className="rounded-lg bg-green-50 p-2">
              <Package className="h-5 w-5 text-green-600" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-gray-900">
                {t('inventory.addUnitsTitle', { unit: supply.unit })}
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
              ~{supply.currentBoxes * supply.itemsPerUnit} {t('inventory.itemsSuffix')}
            </div>
          )}
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Quantity */}
          <div>
            <label htmlFor="boxes" className="mb-1 block text-sm font-medium text-gray-700">
              {t('inventory.quantityLabel', { unit: supply.unit })}{' '}
              <span className="text-red-500">*</span>
            </label>
            <input
              id="boxes"
              type="number"
              min="1"
              value={formData.boxes}
              onChange={(e) => {
                handleChange('boxes', Number.parseInt(e.target.value, 10) || 0);
              }}
              className="w-full rounded-lg border border-gray-300 px-4 py-2 focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500"
            />
          </div>

          {/* Stock Preview */}
          <div className="rounded-lg border border-blue-200 bg-blue-50 p-4">
            <div className="flex items-start gap-2">
              <Calculator className="mt-0.5 h-5 w-5 text-blue-600" />
              <div className="flex-1">
                <div className="mb-2 text-sm font-medium text-blue-900">
                  {t('inventory.stockPreview')}
                </div>
                <div className="space-y-1 text-sm text-blue-800">
                  <div className="flex justify-between">
                    <span>{t('inventory.currentStockPreview')}</span>
                    <span>
                      {supply.currentBoxes} {supply.unit}s
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>{t('inventory.addingPreview')}</span>
                    <span className="text-green-600">
                      +{formData.boxes} {supply.unit}s
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-blue-200 pt-1 font-medium">
                    <span>{t('inventory.newStockPreview')}</span>
                    <span>
                      {newBoxes} {supply.unit}s
                    </span>
                  </div>
                  {newItems !== null && (
                    <div className="flex justify-between text-blue-600">
                      <span>{t('inventory.estimatedItems')}</span>
                      <span>
                        ~{newItems} {t('inventory.itemsSuffix')}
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

          {/* Cost (for purchases) */}
          {formData.reason === 'PURCHASE' && (
            <div>
              <label htmlFor="cost" className="mb-1 block text-sm font-medium text-gray-700">
                {t('inventory.costPerUnitDt', { unit: supply.unit })}
              </label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-medium text-gray-400">
                  DT
                </span>
                <input
                  id="cost"
                  type="number"
                  min="0"
                  step="0.01"
                  value={formData.cost}
                  onChange={(e) => {
                    handleChange('cost', Number.parseFloat(e.target.value) || 0);
                  }}
                  className="w-full rounded-lg border border-gray-300 py-2 pl-10 pr-4 focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500"
                />
              </div>
              {formData.boxes > 0 && formData.cost > 0 && (
                <p className="mt-1 text-sm text-gray-500">
                  {t('inventory.totalCostDisplay', { cost: totalCost.toFixed(2) })}
                </p>
              )}
            </div>
          )}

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
              placeholder="e.g., Supplier: Office Depot"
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
              disabled={isSubmitting || formData.boxes <= 0}
              className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-700 disabled:opacity-50"
            >
              {isSubmitting ? (
                <>
                  <LoadingSpinner size="sm" />
                  {t('inventory.adding')}
                </>
              ) : (
                <>
                  {t('inventory.addConfirmBtn', {
                    count: formData.boxes,
                    unit: formData.boxes !== 1 ? supply.unit + 's' : supply.unit,
                  })}
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default AddBoxesModal;
