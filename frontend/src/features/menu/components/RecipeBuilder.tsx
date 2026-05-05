import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus, Trash2, FlaskConical } from 'lucide-react';
import { IngredientSelector } from './IngredientSelector';
import type { Ingredient } from '@/types/inventory';

export interface RecipeRow {
  ingredientId: string;
  ingredientName: string;
  portionsRequired: number;
  isOptional: boolean;
  currentStock: number;
}

interface RecipeBuilderProps {
  readonly ingredients: RecipeRow[];
  readonly onChange: (ingredients: RecipeRow[]) => void;
  readonly availableIngredients: Ingredient[];
}

export function RecipeBuilder({ ingredients, onChange, availableIngredients }: RecipeBuilderProps) {
  const [showSelector, setShowSelector] = useState(false);
  const { t } = useTranslation();

  const handleAddIngredient = (ingredient: Ingredient) => {
    const newRow: RecipeRow = {
      ingredientId: ingredient.id,
      ingredientName: ingredient.name,
      portionsRequired: 1,
      isOptional: false,
      currentStock: ingredient.currentPortions,
    };
    onChange([...ingredients, newRow]);
  };

  const handleRemove = (ingredientId: string) => {
    onChange(ingredients.filter((i) => i.ingredientId !== ingredientId));
  };

  const handlePortionsChange = (ingredientId: string, value: number) => {
    onChange(
      ingredients.map((i) =>
        i.ingredientId === ingredientId ? { ...i, portionsRequired: Math.max(1, value) } : i
      )
    );
  };

  const handleOptionalToggle = (ingredientId: string) => {
    onChange(
      ingredients.map((i) =>
        i.ingredientId === ingredientId ? { ...i, isOptional: !i.isOptional } : i
      )
    );
  };

  const excludeIds = ingredients.map((i) => i.ingredientId);

  return (
    <div className="space-y-3">
      {ingredients.length === 0 ? (
        <div className="rounded-lg border border-dashed border-gray-300 py-6 text-center">
          <FlaskConical className="mx-auto h-8 w-8 text-gray-300" />
          <p className="mt-2 text-sm text-gray-500">{t('inventory.recipeNoIngredients')}</p>
          <p className="text-xs text-gray-400">{t('inventory.recipeAddHint')}</p>
        </div>
      ) : (
        <div className="space-y-2">
          {ingredients.map((row) => (
            <div
              key={row.ingredientId}
              className="flex items-center gap-2 rounded-lg border border-gray-200 bg-gray-50 px-3 py-2"
            >
              {/* Name */}
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-gray-900 truncate">{row.ingredientName}</p>
                <p className="text-xs text-gray-500">
                  {t('inventory.portionsInStock', { count: row.currentStock })}
                </p>
              </div>

              {/* Portions */}
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  min="1"
                  value={row.portionsRequired}
                  onChange={(e) => {
                    handlePortionsChange(
                      row.ingredientId,
                      Number.parseInt(e.target.value, 10) || 1
                    );
                  }}
                  className="w-16 rounded border border-gray-300 px-2 py-1 text-center text-sm focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500"
                />
                <span className="text-xs text-gray-500">{t('inventory.portionsUnit')}</span>
              </div>

              {/* Optional */}
              <label className="flex items-center gap-1 text-xs text-gray-600">
                <input
                  type="checkbox"
                  checked={row.isOptional}
                  onChange={() => {
                    handleOptionalToggle(row.ingredientId);
                  }}
                  className="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                />
                {t('inventory.optionalLabel')}
              </label>

              {/* Remove */}
              <button
                type="button"
                onClick={() => {
                  handleRemove(row.ingredientId);
                }}
                className="rounded p-1 text-gray-400 hover:bg-red-50 hover:text-red-500"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Add button */}
      <button
        type="button"
        onClick={() => {
          setShowSelector(true);
        }}
        className="flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-gray-300 py-2 text-sm text-gray-600 hover:border-primary-400 hover:text-primary-600"
      >
        <Plus className="h-4 w-4" />
        {t('inventory.addIngredientBtn')}
      </button>

      {/* Selector modal */}
      <IngredientSelector
        isOpen={showSelector}
        onClose={() => {
          setShowSelector(false);
        }}
        onSelect={handleAddIngredient}
        ingredients={availableIngredients}
        excludeIds={excludeIds}
      />
    </div>
  );
}

export default RecipeBuilder;
