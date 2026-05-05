import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Select } from '@/components/ui/Select';
import { X, TrendingUp, Package, AlertTriangle } from 'lucide-react';
import { useInventoryStore } from '@/store/inventoryStore';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import type { Ingredient, MovementReason } from '@/types/inventory';

// ============================================================================
// Types & Constants
// ============================================================================

const ADD_REASONS: { value: MovementReason; tKey: string }[] = [
  { value: 'PURCHASE', tKey: 'inventory.reasonPurchase' },
  { value: 'DONATION', tKey: 'inventory.reasonDonation' },
  { value: 'CORRECTION', tKey: 'inventory.reasonCorrection' },
];

interface AddStockModalProps {
  readonly ingredient: Ingredient;
  readonly onClose: () => void;
  readonly onSuccess: () => void;
}

// ============================================================================
// Main Component
// ============================================================================

export function AddStockModal({ ingredient, onClose, onSuccess }: AddStockModalProps) {
  const { addStock, error, clearError } = useInventoryStore();
  const { t } = useTranslation();

  const [units, setUnits] = useState(1);
  const [portions, setPortions] = useState<number | ''>(0);
  const [reason, setReason] = useState<MovementReason>('PURCHASE');
  const [notes, setNotes] = useState('');
  const [cost, setCost] = useState<number | ''>(
    ingredient.costPerUnit > 0 ? ingredient.costPerUnit : ''
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [validationError, setValidationError] = useState('');

  const totalPortions =
    units * ingredient.portionsPerUnit + (typeof portions === 'number' ? portions : 0);
  const newTotal = ingredient.currentPortions + totalPortions;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearError();
    setValidationError('');

    if (totalPortions <= 0) {
      setValidationError(t('inventory.atLeast1Portion'));
      return;
    }

    setIsSubmitting(true);

    try {
      await addStock(ingredient.id, {
        units,
        portions: typeof portions === 'number' ? portions : 0,
        reason,
        notes: notes.trim() || undefined,
        cost: typeof cost === 'number' && cost > 0 ? cost : undefined,
      });
      onSuccess();
    } catch {
      // Error handled by store
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />

      {/* Modal */}
      <div className="relative w-full max-w-md rounded-xl bg-white p-6 shadow-xl max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="mb-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="rounded-full bg-green-100 p-2">
              <TrendingUp className="h-5 w-5 text-green-600" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-gray-900">
                {t('inventory.addStockTitle')}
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
          {/* Units */}
          <div>
            <label htmlFor="add-units" className="block text-sm font-medium text-gray-700">
              {t('inventory.unitsLabel', { unit: ingredient.purchaseUnit })}
            </label>
            <div className="mt-1 flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setUnits(Math.max(0, units - 1));
                }}
                className="rounded-lg border border-gray-300 px-3 py-2 text-gray-600 hover:bg-gray-50"
              >
                -
              </button>
              <input
                id="add-units"
                type="number"
                min="0"
                value={units}
                onChange={(e) => {
                  setUnits(Math.max(0, Number.parseInt(e.target.value, 10) || 0));
                }}
                className="flex-1 rounded-lg border border-gray-300 px-4 py-2 text-center focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500"
              />
              <button
                type="button"
                onClick={() => {
                  setUnits(units + 1);
                }}
                className="rounded-lg border border-gray-300 px-3 py-2 text-gray-600 hover:bg-gray-50"
              >
                +
              </button>
            </div>
            <p className="mt-1 text-xs text-gray-500">
              {t('inventory.unitEqualsPortions', {
                unit: ingredient.purchaseUnit,
                count: ingredient.portionsPerUnit,
              })}
            </p>
          </div>

          {/* Additional Portions */}
          <div>
            <label htmlFor="add-portions" className="block text-sm font-medium text-gray-700">
              {t('inventory.additionalPortions')}
            </label>
            <input
              id="add-portions"
              type="number"
              min="0"
              max={ingredient.portionsPerUnit - 1}
              value={portions}
              placeholder="0"
              onChange={(e) => {
                setPortions(
                  e.target.value === '' ? '' : Math.max(0, Number.parseInt(e.target.value, 10))
                );
              }}
              className="mt-1 w-full rounded-lg border border-gray-300 px-4 py-2 focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500"
            />
            <p className="mt-1 text-xs text-gray-500">{t('inventory.partialUnitHint')}</p>
          </div>

          {/* Preview */}
          <div className="rounded-lg bg-green-50 border border-green-200 p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-green-700">
                <Package className="h-4 w-4" />
                <span className="text-sm font-medium">{t('inventory.stockChangePreview')}</span>
              </div>
            </div>
            <div className="mt-2 grid grid-cols-3 gap-4 text-center">
              <div>
                <p className="text-xs text-gray-500">{t('inventory.colCurrent')}</p>
                <p className="text-lg font-bold text-gray-900">{ingredient.currentPortions}</p>
              </div>
              <div>
                <p className="text-xs text-gray-500">{t('inventory.colAdding')}</p>
                <p className="text-lg font-bold text-green-600">+{totalPortions}</p>
              </div>
              <div>
                <p className="text-xs text-gray-500">{t('inventory.colNewTotal')}</p>
                <p className="text-lg font-bold text-gray-900">{newTotal}</p>
              </div>
            </div>
          </div>

          {/* Reason */}
          <div>
            <label htmlFor="add-reason" className="block text-sm font-medium text-gray-700">
              {t('common.reasonLabel')}
            </label>
            <Select
              id="add-reason"
              value={reason}
              onChange={(e) => {
                setReason(e.target.value as MovementReason);
              }}
              className="mt-1"
            >
              {ADD_REASONS.map((r) => (
                <option key={r.value} value={r.value}>
                  {t(r.tKey)}
                </option>
              ))}
            </Select>
          </div>

          {/* Cost (for purchases) */}
          {reason === 'PURCHASE' && (
            <div>
              <label htmlFor="add-cost" className="block text-sm font-medium text-gray-700">
                {t('inventory.totalCostDt')}
              </label>
              <div className="relative mt-1">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500">DT</span>
                <input
                  id="add-cost"
                  type="number"
                  min="0"
                  step="0.01"
                  value={cost}
                  placeholder="0.00"
                  onChange={(e) => {
                    setCost(e.target.value === '' ? '' : Number.parseFloat(e.target.value) || 0);
                  }}
                  className="w-full rounded-lg border border-gray-300 py-2 pl-8 pr-4 focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500"
                />
              </div>
            </div>
          )}

          {/* Notes */}
          <div>
            <label htmlFor="add-notes" className="block text-sm font-medium text-gray-700">
              {t('common.noteOptional')}
            </label>
            <textarea
              id="add-notes"
              rows={2}
              value={notes}
              onChange={(e) => {
                setNotes(e.target.value);
              }}
              placeholder="e.g., Supplier order #12345"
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
              disabled={isSubmitting || totalPortions <= 0}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed sm:w-auto"
            >
              {isSubmitting ? (
                <>
                  <LoadingSpinner size="sm" />
                  {t('inventory.adding')}
                </>
              ) : (
                <>
                  <TrendingUp className="h-4 w-4" />
                  {t('inventory.addStockTitle')}
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default AddStockModal;
