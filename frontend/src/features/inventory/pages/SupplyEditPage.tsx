import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, Box } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useInventoryStore } from '@/store/inventoryStore';
import { useRestaurantStore } from '@/store/restaurantStore';
import { SupplyForm } from '../components/SupplyForm';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import type { Supply } from '@/types/inventory';

export function SupplyEditPage() {
  const { id } = useParams<{ id: string }>();
  const { t } = useTranslation();
  const { currentRestaurant } = useRestaurantStore();
  const {
    supplies,
    suppliesLoading,
    setRestaurantId,
    fetchSupplies,
    clearError,
  } = useInventoryStore();

  const [supply, setSupply] = useState<Supply | null>(null);

  useEffect(() => {
    if (currentRestaurant?.id) {
      setRestaurantId(currentRestaurant.id);
      if (supplies.length === 0) {
        void fetchSupplies();
      }
    }
    clearError();
  }, [currentRestaurant?.id, setRestaurantId, fetchSupplies, supplies.length, clearError]);

  useEffect(() => {
    if (id && supplies.length > 0) {
      const found = supplies.find((s) => s.id === id);
      setSupply(found ?? null);
    }
  }, [id, supplies]);

  // Loading state
  if (suppliesLoading && !supply) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  // Not found
  if (!supply && supplies.length > 0) {
    return (
      <div className="py-16 text-center">
        <Box className="mx-auto h-12 w-12 text-gray-400" />
        <h2 className="mt-4 text-lg font-medium text-gray-900">{t('inventory.supplyNotFound')}</h2>
        <p className="mt-2 text-gray-500">{t('inventory.supplyNotFoundDesc')}</p>
        <Link
          to="/inventory/supplies"
          className="mt-4 inline-flex items-center gap-2 text-primary-600 hover:text-primary-700"
        >
          <ArrowLeft className="h-4 w-4" />
          {t('inventory.backToSupplies')}
        </Link>
      </div>
    );
  }

  if (!supply) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  return <SupplyForm mode="edit" supply={supply} />;
}

export default SupplyEditPage;
