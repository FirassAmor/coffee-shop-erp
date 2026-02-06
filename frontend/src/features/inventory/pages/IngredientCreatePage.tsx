import { useEffect } from 'react';
import { useRestaurantStore } from '@/store/restaurantStore';
import { useInventoryStore } from '@/store/inventoryStore';
import { IngredientForm } from '../components/IngredientForm';

export function IngredientCreatePage() {
  const { currentRestaurant } = useRestaurantStore();
  const { setRestaurantId } = useInventoryStore();

  useEffect(() => {
    if (currentRestaurant?.id) {
      setRestaurantId(currentRestaurant.id);
    }
  }, [currentRestaurant?.id, setRestaurantId]);

  return <IngredientForm mode="create" />;
}

export default IngredientCreatePage;
