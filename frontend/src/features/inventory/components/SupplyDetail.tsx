import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams, Link } from 'react-router-dom';
import {
  ArrowLeft,
  Edit,
  Trash2,
  TrendingUp,
  TrendingDown,
  Box,
  AlertTriangle,
  Clock,
  DollarSign,
  Package,
} from 'lucide-react';
import { useInventoryStore } from '@/store/inventoryStore';
import { useRestaurantStore } from '@/store/restaurantStore';
import { StockStatusBadge } from './StockStatusBadge';
import { AddBoxesModal } from './AddBoxesModal';
import { UseBoxModal } from './UseBoxModal';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import type { Supply, StockMovement } from '@/types/inventory';

// ============================================================================
// Sub-Components
// ============================================================================

interface StockGaugeProps {
  readonly current: number;
  readonly minimum: number;
  readonly unit: string;
}

function StockGauge({ current, minimum, unit }: StockGaugeProps) {
  const { t } = useTranslation();
  const maxDisplay = Math.max(minimum * 3, 10);
  const percentage = Math.min((current / maxDisplay) * 100, 100);
  const thresholdPercent = (minimum / maxDisplay) * 100;

  let barColor = 'bg-green-500';
  if (current === 0) {
    barColor = 'bg-red-500';
  } else if (current < minimum) {
    barColor = 'bg-yellow-500';
  }

  return (
    <div className="space-y-2">
      <div className="relative h-4 w-full overflow-hidden rounded-full bg-gray-200">
        <div
          className={`h-full transition-all duration-300 ${barColor}`}
          style={{ width: `${percentage}%` }}
        />
        <div
          className="absolute top-0 h-full w-0.5 bg-gray-600"
          style={{ left: `${thresholdPercent}%` }}
        />
      </div>
      <div className="flex items-center justify-between text-xs text-gray-500">
        <span>0 {unit}s</span>
        <span className="flex items-center gap-1">
          <div className="h-2 w-2 rounded-full bg-gray-600" />
          {t('inventory.alertAt', { count: minimum })}
        </span>
        <span>
          {maxDisplay}+ {unit}s
        </span>
      </div>
    </div>
  );
}

interface StatsCardProps {
  readonly title: string;
  readonly value: string | number;
  readonly subtitle?: string;
  readonly icon: React.ReactNode;
  readonly color: 'blue' | 'green' | 'yellow' | 'purple';
}

function StatsCard({ title, value, subtitle, icon, color }: StatsCardProps) {
  const colorClasses = {
    blue: 'bg-blue-50 text-blue-600',
    green: 'bg-green-50 text-green-600',
    yellow: 'bg-yellow-50 text-yellow-600',
    purple: 'bg-purple-50 text-purple-600',
  };

  return (
    <div className="rounded-lg border border-gray-200 bg-white p-4">
      <div className="flex items-center gap-3">
        <div className={`rounded-lg p-2 ${colorClasses[color]}`}>{icon}</div>
        <div>
          <p className="text-sm text-gray-500">{title}</p>
          <p className="text-xl font-bold text-gray-900">{value}</p>
          {subtitle && <p className="text-xs text-gray-400">{subtitle}</p>}
        </div>
      </div>
    </div>
  );
}

interface MovementHistoryProps {
  readonly movements: StockMovement[];
  readonly loading: boolean;
  readonly unit: string;
}

function MovementHistory({ movements, loading, unit }: MovementHistoryProps) {
  const { t } = useTranslation();
  const reasonKeyMap: Record<string, string> = {
    PURCHASE: 'inventory.reasonPurchase',
    WASTE: 'inventory.reasonWaste',
    DAMAGED: 'inventory.reasonDamaged',
    THEFT: 'inventory.reasonTheft',
    CORRECTION: 'inventory.reasonCorrection',
    DONATION: 'inventory.reasonDonation',
    AUTO_DEDUCT: 'inventory.reasonAutoDeduct',
    RESTORE: 'inventory.reasonRestore',
  };
  if (loading) {
    return (
      <div className="flex justify-center py-8">
        <LoadingSpinner />
      </div>
    );
  }

  if (movements.length === 0) {
    return (
      <div className="py-8 text-center text-gray-500">
        <Clock className="mx-auto h-8 w-8 text-gray-400" />
        <p className="mt-2">{t('inventory.noMovementsYet')}</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {movements.map((movement) => {
        const isAdd = movement.movementType === 'ADD' || movement.movementType === 'RESTORE';
        const quantity = movement.quantityBoxes ?? 0;

        return (
          <div
            key={movement.id}
            className="flex items-center justify-between rounded-lg border border-gray-100 p-3"
          >
            <div className="flex items-center gap-3">
              <div
                className={`rounded-full p-2 ${
                  isAdd ? 'bg-green-50 text-green-600' : 'bg-red-50 text-red-600'
                }`}
              >
                {isAdd ? <TrendingUp className="h-4 w-4" /> : <TrendingDown className="h-4 w-4" />}
              </div>
              <div>
                <p className="font-medium text-gray-900">
                  {t(reasonKeyMap[movement.reason] ?? 'inventory.reasonCorrection')}
                </p>
                <p className="text-xs text-gray-500">
                  {new Date(movement.createdAt).toLocaleDateString()} at{' '}
                  {new Date(movement.createdAt).toLocaleTimeString()}
                </p>
              </div>
            </div>
            <div className={`font-semibold ${isAdd ? 'text-green-600' : 'text-red-600'}`}>
              {isAdd ? '+' : '-'}
              {quantity} {unit}s
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ============================================================================
// Main Component
// ============================================================================

export function SupplyDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { currentRestaurant } = useRestaurantStore();
  const {
    supplies,
    suppliesLoading,
    movements,
    movementsLoading,
    error,
    setRestaurantId,
    fetchSupplies,
    fetchMovements,
    deleteSupply,
    setSelectedSupply,
  } = useInventoryStore();

  const [showAddBoxesModal, setShowAddBoxesModal] = useState(false);
  const [showUseBoxModal, setShowUseBoxModal] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [supply, setSupply] = useState<Supply | null>(null);

  // Set restaurant and fetch data
  useEffect(() => {
    if (currentRestaurant?.id) {
      setRestaurantId(currentRestaurant.id);
      if (supplies.length === 0) {
        void fetchSupplies();
      }
    }
  }, [currentRestaurant?.id, setRestaurantId, fetchSupplies, supplies.length]);

  // Find the supply
  useEffect(() => {
    if (id && supplies.length > 0) {
      const found = supplies.find((s) => s.id === id);
      setSupply(found ?? null);
      if (found) {
        setSelectedSupply(found);
        void fetchMovements({ itemType: 'SUPPLY', itemId: id, limit: 10 });
      }
    }
  }, [id, supplies, setSelectedSupply, fetchMovements]);

  // Handlers
  const handleDelete = async () => {
    if (!supply) {
      return;
    }
    await deleteSupply(supply.id);
    setShowDeleteConfirm(false);
    navigate('/inventory/supplies');
  };

  const handleStockUpdated = () => {
    if (currentRestaurant?.id) {
      void fetchSupplies();
      if (id) {
        void fetchMovements({ itemType: 'SUPPLY', itemId: id, limit: 10 });
      }
    }
  };

  // Loading state
  if (suppliesLoading && !supply) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  // Not found
  if (!supply) {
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

  // Filter movements for this supply
  const supplyMovements = movements.filter(
    (m) => m.itemType === 'SUPPLY' && m.itemId === supply.id
  );

  const totalItems = supply.itemsPerUnit ? supply.currentBoxes * supply.itemsPerUnit : null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <button
            onClick={() => {
              navigate('/inventory/supplies');
            }}
            className="rounded-lg p-2 text-gray-600 hover:bg-gray-100"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">{supply.name}</h1>
            <div className="mt-1 flex items-center gap-2">
              <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-700">
                {supply.category}
              </span>
              <StockStatusBadge status={supply.stockStatus} size="sm" />
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Link
            to={`/inventory/supplies/${supply.id}/edit`}
            className="flex items-center gap-2 rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
          >
            <Edit className="h-4 w-4" />
            {t('common.edit')}
          </Link>
          <button
            onClick={() => {
              setShowDeleteConfirm(true);
            }}
            className="flex items-center gap-2 rounded-lg border border-red-300 px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50"
          >
            <Trash2 className="h-4 w-4" />
            {t('common.delete')}
          </button>
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-700">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5" />
            <span>{error}</span>
          </div>
        </div>
      )}

      {/* Stats Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatsCard
          title={t('inventory.currentStockLabel')}
          value={`${supply.currentBoxes} ${supply.unit}s`}
          subtitle={totalItems ? t('inventory.itemsCount', { count: totalItems }) : undefined}
          icon={<Box className="h-5 w-5" />}
          color="purple"
        />
        <StatsCard
          title={t('inventory.itemsPerUnitStat')}
          value={supply.itemsPerUnit ?? t('common.na')}
          subtitle={
            supply.itemsPerUnit
              ? t('inventory.itemsPerUnitLabel', { unit: supply.unit })
              : t('inventory.notTracked')
          }
          icon={<Package className="h-5 w-5" />}
          color="blue"
        />
        <StatsCard
          title={t('inventory.alertThresholdStat')}
          value={supply.minimumAlertBoxes}
          subtitle={t('inventory.unitMinimum', { unit: supply.unit })}
          icon={<AlertTriangle className="h-5 w-5" />}
          color="yellow"
        />
        <StatsCard
          title={t('inventory.costPerUnitStat')}
          value={`${supply.costPerUnit.toFixed(3)} DT`}
          subtitle={t('inventory.perUnit', { unit: supply.unit })}
          icon={<DollarSign className="h-5 w-5" />}
          color="green"
        />
      </div>

      {/* Stock Level */}
      <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-gray-900">{t('inventory.stockLevel')}</h2>
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                setShowAddBoxesModal(true);
              }}
              className="flex items-center gap-2 rounded-lg bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-700"
            >
              <TrendingUp className="h-4 w-4" />
              {t('inventory.addUnitsTitle', { unit: supply.unit })}
            </button>
            <button
              onClick={() => {
                setShowUseBoxModal(true);
              }}
              disabled={supply.currentBoxes === 0}
              className="flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <TrendingDown className="h-4 w-4" />
              {t('inventory.useUnitBtn', { unit: supply.unit })}
            </button>
          </div>
        </div>

        <StockGauge
          current={supply.currentBoxes}
          minimum={supply.minimumAlertBoxes}
          unit={supply.unit}
        />

        <div className="mt-4 rounded-lg bg-gray-50 p-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <p className="text-sm text-gray-500">{t('inventory.currentStockLabel')}</p>
              <p className="text-2xl font-bold text-gray-900">
                {supply.currentBoxes}
                <span className="ml-1 text-sm font-normal text-gray-500">{supply.unit}s</span>
              </p>
            </div>
            {supply.itemsPerUnit && (
              <div>
                <p className="text-sm text-gray-500">{t('inventory.estimatedItemsStat')}</p>
                <p className="text-2xl font-bold text-gray-900">
                  ~{totalItems}
                  <span className="ml-1 text-sm font-normal text-gray-500">
                    {t('inventory.itemsSuffix')}
                  </span>
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Recent Movements */}
      <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-gray-900">
            {t('inventory.recentMovementsTitle')}
          </h2>
          <Link
            to={`/inventory/movements?itemType=SUPPLY&itemId=${supply.id}`}
            className="text-sm font-medium text-primary-600 hover:text-primary-700"
          >
            {t('common.viewAll')}
          </Link>
        </div>

        <MovementHistory
          movements={supplyMovements}
          loading={movementsLoading}
          unit={supply.unit}
        />
      </div>

      {/* Modals */}
      {showAddBoxesModal && (
        <AddBoxesModal
          supply={supply}
          onClose={() => {
            setShowAddBoxesModal(false);
          }}
          onSuccess={() => {
            setShowAddBoxesModal(false);
            handleStockUpdated();
          }}
        />
      )}

      {showUseBoxModal && (
        <UseBoxModal
          supply={supply}
          onClose={() => {
            setShowUseBoxModal(false);
          }}
          onSuccess={() => {
            setShowUseBoxModal(false);
            handleStockUpdated();
          }}
        />
      )}

      <ConfirmDialog
        open={showDeleteConfirm}
        title={t('inventory.deleteSupplyTitle')}
        description={t('inventory.deleteSupplyConfirm', { name: supply.name })}
        confirmLabel={t('common.delete')}
        variant="danger"
        onConfirm={handleDelete}
        onCancel={() => {
          setShowDeleteConfirm(false);
        }}
      />
    </div>
  );
}

export default SupplyDetail;
