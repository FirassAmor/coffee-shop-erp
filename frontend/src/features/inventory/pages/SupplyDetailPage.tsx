import { useEffect } from 'react';
import { useInventoryStore } from '@/store/inventoryStore';
import { useRestaurantStore } from '@/store/restaurantStore';
import { SupplyDetail } from '../components/SupplyDetail';

export function SupplyDetailPage() {
  const { currentRestaurant } = useRestaurantStore();
  const { setRestaurantId, fetchSupplies, supplies, clearError } = useInventoryStore();

  useEffect(() => {
    if (currentRestaurant?.id) {
      setRestaurantId(currentRestaurant.id);
      if (supplies.length === 0) {
        void fetchSupplies();
      }
    }
    clearError();
  }, [currentRestaurant?.id, setRestaurantId, fetchSupplies, supplies.length, clearError]);

  return <SupplyDetail />;
}

export default SupplyDetailPage;
