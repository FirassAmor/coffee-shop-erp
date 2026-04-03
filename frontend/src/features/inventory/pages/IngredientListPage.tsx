import { useEffect, useState } from 'react';
import { useRestaurantStore } from '@/store/restaurantStore';
import { useInventoryStore } from '@/store/inventoryStore';
import { IngredientList } from '../components/IngredientList';
import { AddStockModal } from '../components/AddStockModal';
import { ReduceStockModal } from '../components/ReduceStockModal';
import type { Ingredient } from '@/types/inventory';

export function IngredientListPage() {
  const { currentRestaurant } = useRestaurantStore();
  const { setRestaurantId, fetchIngredients } = useInventoryStore();

  const [addStockIngredient, setAddStockIngredient] = useState<Ingredient | null>(null);
  const [reduceStockIngredient, setReduceStockIngredient] = useState<Ingredient | null>(null);

  // Set restaurant and fetch data
  useEffect(() => {
    if (currentRestaurant?.id) {
      setRestaurantId(currentRestaurant.id);
      void fetchIngredients();
    }
  }, [currentRestaurant?.id, setRestaurantId, fetchIngredients]);

  const handleStockUpdated = () => {
    if (currentRestaurant?.id) {
      void fetchIngredients();
    }
  };

  return (
    <>
      <IngredientList onAddStock={setAddStockIngredient} onReduceStock={setReduceStockIngredient} />

      {addStockIngredient && (
        <AddStockModal
          ingredient={addStockIngredient}
          onClose={() => {
            setAddStockIngredient(null);
          }}
          onSuccess={() => {
            setAddStockIngredient(null);
            handleStockUpdated();
          }}
        />
      )}

      {reduceStockIngredient && (
        <ReduceStockModal
          ingredient={reduceStockIngredient}
          onClose={() => {
            setReduceStockIngredient(null);
          }}
          onSuccess={() => {
            setReduceStockIngredient(null);
            handleStockUpdated();
          }}
        />
      )}
    </>
  );
}

export default IngredientListPage;
