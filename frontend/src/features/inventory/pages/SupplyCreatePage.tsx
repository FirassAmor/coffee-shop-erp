import { useEffect } from 'react';
import { useInventoryStore } from '@/store/inventoryStore';
import { useRestaurantStore } from '@/store/restaurantStore';
import { SupplyForm } from '../components/SupplyForm';

export function SupplyCreatePage() {
  const { currentRestaurant } = useRestaurantStore();
  const { setRestaurantId, clearError } = useInventoryStore();

  useEffect(() => {
    if (currentRestaurant?.id) {
      setRestaurantId(currentRestaurant.id);
    }
    clearError();
  }, [currentRestaurant?.id, setRestaurantId, clearError]);

  return <SupplyForm mode="create" />;
}

export default SupplyCreatePage;
