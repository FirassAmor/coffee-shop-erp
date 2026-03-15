import { useEffect, useState } from 'react';
import { useInventoryStore } from '@/store/inventoryStore';
import { useRestaurantStore } from '@/store/restaurantStore';
import { SupplyList } from '../components/SupplyList';
import { AddBoxesModal } from '../components/AddBoxesModal';
import { UseBoxModal } from '../components/UseBoxModal';
import type { Supply } from '@/types/inventory';

export function SupplyListPage() {
  const { currentRestaurant } = useRestaurantStore();
  const { setRestaurantId, fetchSupplies, supplies } = useInventoryStore();

  const [selectedSupplyForAdd, setSelectedSupplyForAdd] = useState<Supply | null>(null);
  const [selectedSupplyForUse, setSelectedSupplyForUse] = useState<Supply | null>(null);

  useEffect(() => {
    if (currentRestaurant?.id) {
      setRestaurantId(currentRestaurant.id);
      if (supplies.length === 0) {
        void fetchSupplies();
      }
    }
  }, [currentRestaurant?.id, setRestaurantId, fetchSupplies, supplies.length]);

  const handleAddBoxes = (supply: Supply) => {
    setSelectedSupplyForAdd(supply);
  };

  const handleUseBox = (supply: Supply) => {
    setSelectedSupplyForUse(supply);
  };

  const handleModalClose = () => {
    setSelectedSupplyForAdd(null);
    setSelectedSupplyForUse(null);
  };

  const handleSuccess = () => {
    handleModalClose();
    void fetchSupplies();
  };

  return (
    <>
      <SupplyList onAddBoxes={handleAddBoxes} onUseBox={handleUseBox} />

      {selectedSupplyForAdd && (
        <AddBoxesModal
          supply={selectedSupplyForAdd}
          onClose={handleModalClose}
          onSuccess={handleSuccess}
        />
      )}

      {selectedSupplyForUse && (
        <UseBoxModal
          supply={selectedSupplyForUse}
          onClose={handleModalClose}
          onSuccess={handleSuccess}
        />
      )}
    </>
  );
}

export default SupplyListPage;
