import { useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { X, Search, Package } from 'lucide-react';
import type { Ingredient } from '@/types/inventory';

interface IngredientSelectorProps {
  readonly isOpen: boolean;
  readonly onClose: () => void;
  readonly onSelect: (ingredient: Ingredient) => void;
  readonly ingredients: Ingredient[];
  readonly excludeIds: string[];
}

export function IngredientSelector({
  isOpen,
  onClose,
  onSelect,
  ingredients,
  excludeIds,
}: IngredientSelectorProps) {
  const [search, setSearch] = useState('');
  const { t } = useTranslation();

  const filtered = useMemo(() => {
    const available = ingredients.filter((ing) => ing.isActive && !excludeIds.includes(ing.id));
    if (!search) {
      return available;
    }
    const query = search.toLowerCase();
    return available.filter(
      (ing) => ing.name.toLowerCase().includes(query) || ing.category.toLowerCase().includes(query)
    );
  }, [ingredients, excludeIds, search]);

  const handleSelect = (ingredient: Ingredient) => {
    onSelect(ingredient);
    setSearch('');
    onClose();
  };

  if (!isOpen) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-md rounded-xl bg-white shadow-lg">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-gray-200 p-4">
          <h3 className="text-sm font-semibold text-gray-900">
            {t('inventory.selectIngredientTitle')}
          </h3>
          <button
            onClick={() => {
              onClose();
            }}
            className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Search */}
        <div className="border-b border-gray-200 p-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              placeholder={t('inventory.searchIngredientsInput')}
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
              }}
              autoFocus
              className="w-full rounded-lg border border-gray-300 py-2 pl-9 pr-4 text-sm focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500"
            />
          </div>
        </div>

        {/* List */}
        <div className="max-h-64 overflow-y-auto p-2">
          {filtered.length === 0 ? (
            <div className="py-8 text-center">
              <Package className="mx-auto h-8 w-8 text-gray-300" />
              <p className="mt-2 text-sm text-gray-500">
                {search ? t('inventory.noIngredientsMatch') : t('inventory.noIngredientsAvailable')}
              </p>
            </div>
          ) : (
            filtered.map((ingredient) => (
              <button
                key={ingredient.id}
                onClick={() => {
                  handleSelect(ingredient);
                }}
                className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left hover:bg-gray-50"
              >
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-900 truncate">{ingredient.name}</p>
                  <p className="text-xs text-gray-500">
                    {t('inventory.portionsAvailable', { count: ingredient.currentPortions })}
                  </p>
                </div>
                <span className="shrink-0 rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-600">
                  {ingredient.category}
                </span>
                <span
                  className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${
                    ingredient.stockStatus === 'IN_STOCK'
                      ? 'bg-green-50 text-green-600'
                      : ingredient.stockStatus === 'LOW_STOCK'
                        ? 'bg-yellow-50 text-yellow-600'
                        : 'bg-red-50 text-red-600'
                  }`}
                >
                  {ingredient.stockStatus === 'IN_STOCK'
                    ? t('inventory.stockInStock')
                    : ingredient.stockStatus === 'LOW_STOCK'
                      ? t('inventory.stockLow')
                      : t('inventory.stockOut')}
                </span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

export default IngredientSelector;
