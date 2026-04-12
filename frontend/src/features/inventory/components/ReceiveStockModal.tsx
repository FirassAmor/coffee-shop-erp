import { useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Select } from '@/components/ui/Select';
import { X, TrendingUp, Package, AlertTriangle, Search } from 'lucide-react';
import { useInventoryStore } from '@/store/inventoryStore';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import toast from 'react-hot-toast';
import type { MovementReason } from '@/types/inventory';

const ADD_REASONS: { value: MovementReason; tKey: string }[] = [
  { value: 'PURCHASE', tKey: 'inventory.reasonPurchase' },
  { value: 'DONATION', tKey: 'inventory.reasonDonation' },
  { value: 'CORRECTION', tKey: 'inventory.reasonCorrection' },
];

interface ReceiveStockModalProps {
  readonly onClose: () => void;
}

type ItemType = 'ingredient' | 'supply';

export function ReceiveStockModal({ onClose }: ReceiveStockModalProps) {
  const { ingredients, supplies, addStock, addBoxes, fetchIngredients, fetchSupplies } =
    useInventoryStore();
  const { t } = useTranslation();

  const statusKeyMap: Record<string, string> = {
    IN_STOCK: 'inventory.statusInStock',
    LOW_STOCK: 'inventory.statusLowStock',
    OUT_OF_STOCK: 'inventory.statusOutOfStock',
  };

  const [step, setStep] = useState<1 | 2>(1);
  const [itemType, setItemType] = useState<ItemType>('ingredient');
  const [selectedId, setSelectedId] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  // Ingredient fields
  const [units, setUnits] = useState(1);
  const [portions, setPortions] = useState<number | ''>(0);

  // Supply fields
  const [boxes, setBoxes] = useState(1);

  // Common fields
  const [reason, setReason] = useState<MovementReason>('PURCHASE');
  const [cost, setCost] = useState<number | ''>('');
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  const filteredIngredients = useMemo(() => {
    const q = searchQuery.toLowerCase();
    return ingredients.filter((i) => i.isActive && i.name.toLowerCase().includes(q));
  }, [ingredients, searchQuery]);

  const filteredSupplies = useMemo(() => {
    const q = searchQuery.toLowerCase();
    return supplies.filter((s) => s.isActive && s.name.toLowerCase().includes(q));
  }, [supplies, searchQuery]);

  const selectedIngredient = ingredients.find((i) => i.id === selectedId);
  const selectedSupply = supplies.find((s) => s.id === selectedId);

  const totalPortions = selectedIngredient
    ? units * selectedIngredient.portionsPerUnit + (typeof portions === 'number' ? portions : 0)
    : 0;

  const handleNext = () => {
    if (!selectedId) {
      setError('Please select an item');
      return;
    }
    setError('');
    if (selectedIngredient) {
      setCost(selectedIngredient.costPerUnit > 0 ? selectedIngredient.costPerUnit : '');
    } else if (selectedSupply) {
      setCost(selectedSupply.costPerUnit > 0 ? selectedSupply.costPerUnit : '');
    }
    setStep(2);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (itemType === 'ingredient') {
      if (totalPortions <= 0) {
        setError(t('inventory.atLeast1Portion'));
        return;
      }
    } else {
      if (boxes <= 0) {
        setError(t('inventory.atLeast1Box'));
        return;
      }
    }

    setIsSubmitting(true);
    try {
      if (itemType === 'ingredient') {
        await addStock(selectedId, {
          units,
          portions: typeof portions === 'number' ? portions : 0,
          reason,
          notes: notes.trim() || undefined,
          cost: typeof cost === 'number' && cost > 0 ? cost : undefined,
        });
      } else {
        await addBoxes(selectedId, {
          boxes,
          reason,
          notes: notes.trim() || undefined,
          cost: typeof cost === 'number' && cost > 0 ? cost : undefined,
        });
      }
      toast.success(t('inventory.stockReceived'));
      void fetchIngredients();
      void fetchSupplies();
      onClose();
    } catch {
      setError(t('inventory.failedToReceiveStock'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />

      <div className="relative w-full max-w-lg rounded-xl bg-white p-6 shadow-xl max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="mb-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="rounded-full bg-green-100 p-2">
              <TrendingUp className="h-5 w-5 text-green-600" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-gray-900">
                {t('inventory.receiveStockTitle')}
              </h2>
              <p className="text-sm text-gray-500">
                {step === 1
                  ? t('inventory.selectItemToRestock')
                  : t('inventory.enterQuantityDetails')}
              </p>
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
        {error && (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4" />
              <span>{error}</span>
            </div>
          </div>
        )}

        {step === 1 ? (
          <div className="space-y-4">
            {/* Item Type Toggle */}
            <div className="flex rounded-lg border border-gray-200 p-1">
              <button
                type="button"
                onClick={() => {
                  setItemType('ingredient');
                  setSelectedId('');
                  setSearchQuery('');
                }}
                className={`flex-1 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                  itemType === 'ingredient'
                    ? 'bg-primary-100 text-primary-700'
                    : 'text-gray-600 hover:bg-gray-50'
                }`}
              >
                {t('inventory.ingredientsTab')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setItemType('supply');
                  setSelectedId('');
                  setSearchQuery('');
                }}
                className={`flex-1 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                  itemType === 'supply'
                    ? 'bg-primary-100 text-primary-700'
                    : 'text-gray-600 hover:bg-gray-50'
                }`}
              >
                {t('inventory.suppliesTab')}
              </button>
            </div>

            {/* Search */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                placeholder={
                  itemType === 'ingredient'
                    ? t('inventory.searchIngredients')
                    : t('inventory.searchSupplies')
                }
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                }}
                className="w-full rounded-lg border border-gray-300 py-2 pl-10 pr-4 focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500"
              />
            </div>

            {/* Item List */}
            <div className="max-h-64 overflow-y-auto space-y-1 rounded-lg border border-gray-200 p-2">
              {itemType === 'ingredient' ? (
                filteredIngredients.length > 0 ? (
                  filteredIngredients.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setSelectedId(item.id);
                      }}
                      className={`w-full flex items-center justify-between rounded-lg px-3 py-2.5 text-left transition-colors ${
                        selectedId === item.id
                          ? 'bg-primary-50 border border-primary-200'
                          : 'hover:bg-gray-50'
                      }`}
                    >
                      <div>
                        <p className="text-sm font-medium text-gray-900">{item.name}</p>
                        <p className="text-xs text-gray-500">
                          {item.category} · {item.currentPortions} {t('inventory.portions')}
                        </p>
                      </div>
                      <span
                        className={`text-xs px-2 py-0.5 rounded-full ${
                          item.stockStatus === 'OUT_OF_STOCK'
                            ? 'bg-red-100 text-red-700'
                            : item.stockStatus === 'LOW_STOCK'
                              ? 'bg-yellow-100 text-yellow-700'
                              : 'bg-green-100 text-green-700'
                        }`}
                      >
                        {t(statusKeyMap[item.stockStatus] ?? 'inventory.statusInStock')}
                      </span>
                    </button>
                  ))
                ) : (
                  <p className="py-4 text-center text-sm text-gray-500">
                    {t('inventory.noIngredientsFoundSearch')}
                  </p>
                )
              ) : filteredSupplies.length > 0 ? (
                filteredSupplies.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(item.id);
                    }}
                    className={`w-full flex items-center justify-between rounded-lg px-3 py-2.5 text-left transition-colors ${
                      selectedId === item.id
                        ? 'bg-primary-50 border border-primary-200'
                        : 'hover:bg-gray-50'
                    }`}
                  >
                    <div>
                      <p className="text-sm font-medium text-gray-900">{item.name}</p>
                      <p className="text-xs text-gray-500">
                        {item.category} · {item.currentBoxes} {item.unit}
                      </p>
                    </div>
                    <span
                      className={`text-xs px-2 py-0.5 rounded-full ${
                        item.stockStatus === 'OUT_OF_STOCK'
                          ? 'bg-red-100 text-red-700'
                          : item.stockStatus === 'LOW_STOCK'
                            ? 'bg-yellow-100 text-yellow-700'
                            : 'bg-green-100 text-green-700'
                      }`}
                    >
                      {t(statusKeyMap[item.stockStatus] ?? 'inventory.statusInStock')}
                    </span>
                  </button>
                ))
              ) : (
                <p className="py-4 text-center text-sm text-gray-500">
                  {t('inventory.noSuppliesFoundSearch')}
                </p>
              )}
            </div>

            {/* Next Button */}
            <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={onClose}
                className="w-full rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 sm:w-auto"
              >
                {t('common.cancel')}
              </button>
              <button
                type="button"
                onClick={handleNext}
                disabled={!selectedId}
                className="w-full rounded-lg bg-primary-600 px-4 py-2 text-sm font-medium text-white hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed sm:w-auto"
              >
                {t('common.next')}
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Selected Item */}
            <div className="rounded-lg bg-gray-50 border border-gray-200 p-3">
              <p className="text-sm text-gray-500">{t('inventory.selectedItemLabel')}</p>
              <p className="font-medium text-gray-900">
                {selectedIngredient?.name ?? selectedSupply?.name}
              </p>
            </div>

            {itemType === 'ingredient' && selectedIngredient ? (
              <>
                {/* Units */}
                <div>
                  <label
                    htmlFor="receive-units"
                    className="block text-sm font-medium text-gray-700"
                  >
                    {t('inventory.unitsLabel', { unit: selectedIngredient.purchaseUnit })}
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
                      id="receive-units"
                      type="number"
                      min="0"
                      value={units}
                      onChange={(e) => {
                        setUnits(Math.max(0, parseInt(e.target.value, 10) || 0));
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
                      unit: selectedIngredient.purchaseUnit,
                      count: selectedIngredient.portionsPerUnit,
                    })}
                  </p>
                </div>

                {/* Additional Portions */}
                <div>
                  <label
                    htmlFor="receive-portions"
                    className="block text-sm font-medium text-gray-700"
                  >
                    {t('inventory.additionalPortions')}
                  </label>
                  <input
                    id="receive-portions"
                    type="number"
                    min="0"
                    value={portions}
                    placeholder="0"
                    onChange={(e) => {
                      setPortions(
                        e.target.value === '' ? '' : Math.max(0, parseInt(e.target.value, 10))
                      );
                    }}
                    className="mt-1 w-full rounded-lg border border-gray-300 px-4 py-2 focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500"
                  />
                </div>

                {/* Preview */}
                <div className="rounded-lg bg-green-50 border border-green-200 p-4">
                  <div className="flex items-center gap-2 text-green-700">
                    <Package className="h-4 w-4" />
                    <span className="text-sm font-medium">{t('inventory.stockChangePreview')}</span>
                  </div>
                  <div className="mt-2 grid grid-cols-3 gap-4 text-center">
                    <div>
                      <p className="text-xs text-gray-500">{t('inventory.colCurrent')}</p>
                      <p className="text-lg font-bold text-gray-900">
                        {selectedIngredient.currentPortions}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-gray-500">{t('inventory.colAdding')}</p>
                      <p className="text-lg font-bold text-green-600">+{totalPortions}</p>
                    </div>
                    <div>
                      <p className="text-xs text-gray-500">{t('inventory.colNewTotal')}</p>
                      <p className="text-lg font-bold text-gray-900">
                        {selectedIngredient.currentPortions + totalPortions}
                      </p>
                    </div>
                  </div>
                </div>
              </>
            ) : selectedSupply ? (
              <>
                {/* Boxes */}
                <div>
                  <label
                    htmlFor="receive-boxes"
                    className="block text-sm font-medium text-gray-700"
                  >
                    {t('inventory.boxesLabel', { unit: selectedSupply.unit })}
                  </label>
                  <div className="mt-1 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setBoxes(Math.max(1, boxes - 1));
                      }}
                      className="rounded-lg border border-gray-300 px-3 py-2 text-gray-600 hover:bg-gray-50"
                    >
                      -
                    </button>
                    <input
                      id="receive-boxes"
                      type="number"
                      min="1"
                      value={boxes}
                      onChange={(e) => {
                        setBoxes(Math.max(1, parseInt(e.target.value, 10) || 1));
                      }}
                      className="flex-1 rounded-lg border border-gray-300 px-4 py-2 text-center focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setBoxes(boxes + 1);
                      }}
                      className="rounded-lg border border-gray-300 px-3 py-2 text-gray-600 hover:bg-gray-50"
                    >
                      +
                    </button>
                  </div>
                </div>

                {/* Preview */}
                <div className="rounded-lg bg-green-50 border border-green-200 p-4">
                  <div className="flex items-center gap-2 text-green-700">
                    <Package className="h-4 w-4" />
                    <span className="text-sm font-medium">{t('inventory.stockChangePreview')}</span>
                  </div>
                  <div className="mt-2 grid grid-cols-3 gap-4 text-center">
                    <div>
                      <p className="text-xs text-gray-500">{t('inventory.colCurrent')}</p>
                      <p className="text-lg font-bold text-gray-900">
                        {selectedSupply.currentBoxes}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-gray-500">{t('inventory.colAdding')}</p>
                      <p className="text-lg font-bold text-green-600">+{boxes}</p>
                    </div>
                    <div>
                      <p className="text-xs text-gray-500">{t('inventory.colNewTotal')}</p>
                      <p className="text-lg font-bold text-gray-900">
                        {selectedSupply.currentBoxes + boxes}
                      </p>
                    </div>
                  </div>
                </div>
              </>
            ) : null}

            {/* Reason */}
            <div>
              <label htmlFor="receive-reason" className="block text-sm font-medium text-gray-700">
                {t('common.reasonLabel')}
              </label>
              <Select
                id="receive-reason"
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

            {/* Cost */}
            {reason === 'PURCHASE' && (
              <div>
                <label htmlFor="receive-cost" className="block text-sm font-medium text-gray-700">
                  {t('inventory.totalCostDt')}
                </label>
                <div className="relative mt-1">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500">DT</span>
                  <input
                    id="receive-cost"
                    type="number"
                    min="0"
                    step="0.01"
                    value={cost}
                    placeholder="0.00"
                    onChange={(e) => {
                      setCost(e.target.value === '' ? '' : parseFloat(e.target.value) || 0);
                    }}
                    className="w-full rounded-lg border border-gray-300 py-2 pl-10 pr-4 focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500"
                  />
                </div>
              </div>
            )}

            {/* Notes */}
            <div>
              <label htmlFor="receive-notes" className="block text-sm font-medium text-gray-700">
                {t('common.noteOptional')}
              </label>
              <textarea
                id="receive-notes"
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
            <div className="flex flex-col gap-2 pt-4">
              <div className="flex flex-col-reverse gap-2 sm:flex-row">
                <button
                  type="button"
                  onClick={() => {
                    setStep(1);
                  }}
                  className="w-full rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 sm:w-auto"
                >
                  {t('common.back')}
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 sm:w-auto"
                >
                  {t('common.cancel')}
                </button>
              </div>
              <button
                type="submit"
                disabled={isSubmitting}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isSubmitting ? (
                  <>
                    <LoadingSpinner size="sm" />
                    {t('inventory.receivingDots')}
                  </>
                ) : (
                  <>
                    <TrendingUp className="h-4 w-4" />
                    {t('inventory.receiveStockBtn')}
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
