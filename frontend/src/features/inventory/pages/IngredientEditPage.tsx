import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, Package } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useRestaurantStore } from '@/store/restaurantStore';
import { useInventoryStore } from '@/store/inventoryStore';
import { IngredientForm } from '../components/IngredientForm';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import type { Ingredient } from '@/types/inventory';

export function IngredientEditPage() {
  const { id } = useParams<{ id: string }>();
  const { t } = useTranslation();
  const { currentRestaurant } = useRestaurantStore();
  const { ingredients, ingredientsLoading, setRestaurantId, fetchIngredients } =
    useInventoryStore();

  const [ingredient, setIngredient] = useState<Ingredient | null>(null);

  // Set restaurant and fetch data
  useEffect(() => {
    if (currentRestaurant?.id) {
      setRestaurantId(currentRestaurant.id);
      if (ingredients.length === 0) {
        void fetchIngredients();
      }
    }
  }, [currentRestaurant?.id, setRestaurantId, fetchIngredients, ingredients.length]);

  // Find ingredient
  useEffect(() => {
    if (id && ingredients.length > 0) {
      const found = ingredients.find((i) => i.id === id);
      setIngredient(found ?? null);
    }
  }, [id, ingredients]);

  if (ingredientsLoading && !ingredient) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  if (!ingredient) {
    return (
      <div className="py-16 text-center">
        <Package className="mx-auto h-12 w-12 text-gray-400" />
        <h2 className="mt-4 text-lg font-medium text-gray-900">
          {t('inventory.ingredientNotFound')}
        </h2>
        <p className="mt-2 text-gray-500">{t('inventory.ingredientNotFoundDesc')}</p>
        <Link
          to="/inventory/ingredients"
          className="mt-4 inline-flex items-center gap-2 text-primary-600 hover:text-primary-700"
        >
          <ArrowLeft className="h-4 w-4" />
          {t('inventory.backToIngredients')}
        </Link>
      </div>
    );
  }

  return <IngredientForm mode="edit" ingredient={ingredient} />;
}

export default IngredientEditPage;
