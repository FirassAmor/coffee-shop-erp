import { useEffect, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  ArrowLeft,
  Edit,
  Trash2,
  TrendingUp,
  TrendingDown,
  Package,
  AlertTriangle,
  Clock,
  DollarSign,
  Info,
} from 'lucide-react';
import { useInventoryStore } from '@/store/inventoryStore';
import { useRestaurantStore } from '@/store/restaurantStore';
import { StockStatusBadge } from './StockStatusBadge';
import { AddStockModal } from './AddStockModal';
import { ReduceStockModal } from './ReduceStockModal';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import type { Ingredient, StockMovement } from '@/types/inventory';

// ============================================================================
// Sub-Components
// ============================================================================

interface StockGaugeProps {
  readonly current: number;
  readonly minimum: number;
  readonly portionsPerUnit: number;
}

function StockGauge({ current, minimum, portionsPerUnit }: StockGaugeProps) {
  const { t } = useTranslation();
  // Calculate a reasonable max for the gauge (2x minimum or 5 units worth)
  const maxDisplay = Math.max(minimum * 2, portionsPerUnit * 5);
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
        {/* Threshold marker */}
        <div
          className="absolute top-0 h-full w-0.5 bg-gray-600"
          style={{ left: `${thresholdPercent}%` }}
        />
      </div>
      <div className="flex items-center justify-between text-xs text-gray-500">
        <span>0</span>
        <span className="flex items-center gap-1">
          <div className="h-2 w-2 rounded-full bg-gray-600" />
          {t('inventory.alertThresholdLabel', { minimum })}
        </span>
        <span>{maxDisplay}+</span>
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
}

function MovementHistory({ movements, loading }: MovementHistoryProps) {
  const { t } = useTranslation();

  const reasonKeyMap: Record<string, string> = {
    PURCHASE: 'inventory.reasonPurchase',
    DONATION: 'inventory.reasonDonation',
    WASTE: 'inventory.reasonWaste',
    DAMAGED: 'inventory.reasonDamaged',
    THEFT: 'inventory.reasonTheft',
    CORRECTION: 'inventory.reasonCorrection',
    ORDER: 'inventory.reasonOrder',
    ORDER_CANCELLED: 'inventory.reasonOrderCancelled',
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
        const quantity = movement.quantityPortions ?? movement.quantityUnits ?? 0;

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
                  {t(reasonKeyMap[movement.reason] ?? 'inventory.portions')}
                </p>
                <p className="text-xs text-gray-500">
                  {new Date(movement.createdAt).toLocaleDateString()} at{' '}
                  {new Date(movement.createdAt).toLocaleTimeString()}
                </p>
              </div>
            </div>
            <div className={`font-semibold ${isAdd ? 'text-green-600' : 'text-red-600'}`}>
              {isAdd ? '+' : '-'}
              {quantity} {t('inventory.portions')}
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

export function IngredientDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { currentRestaurant } = useRestaurantStore();
  const {
    ingredients,
    ingredientsLoading,
    movements,
    movementsLoading,
    error,
    setRestaurantId,
    fetchIngredients,
    fetchMovements,
    deleteIngredient,
    setSelectedIngredient,
  } = useInventoryStore();

  const [showAddStockModal, setShowAddStockModal] = useState(false);
  const [showReduceStockModal, setShowReduceStockModal] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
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

  // Find the ingredient
  useEffect(() => {
    if (id && ingredients.length > 0) {
      const found = ingredients.find((i) => i.id === id);
      setIngredient(found ?? null);
      if (found) {
        setSelectedIngredient(found);
        // Fetch movements for this ingredient
        void fetchMovements({ itemType: 'INGREDIENT', itemId: id, limit: 10 });
      }
    }
  }, [id, ingredients, setSelectedIngredient, fetchMovements]);

  // Handlers
  const handleDelete = async () => {
    if (!ingredient) {
      return;
    }
    await deleteIngredient(ingredient.id);
    setShowDeleteConfirm(false);
    navigate('/inventory/ingredients');
  };

  const handleStockUpdated = () => {
    // Refresh data after stock change
    if (currentRestaurant?.id) {
      void fetchIngredients();
      if (id) {
        void fetchMovements({ itemType: 'INGREDIENT', itemId: id, limit: 10 });
      }
    }
  };

  // Loading state
  if (ingredientsLoading && !ingredient) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  // Not found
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

  // Filter movements for this ingredient
  const ingredientMovements = movements.filter(
    (m) => m.itemType === 'INGREDIENT' && m.itemId === ingredient.id
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <button
            onClick={() => {
              navigate('/inventory/ingredients');
            }}
            className="rounded-lg p-2 text-gray-600 hover:bg-gray-100"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">{ingredient.name}</h1>
            <div className="mt-1 flex items-center gap-2">
              <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-700">
                {ingredient.category}
              </span>
              <StockStatusBadge status={ingredient.stockStatus} size="sm" />
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Link
            to={`/inventory/ingredients/${ingredient.id}/edit`}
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
          value={`${ingredient.currentUnits} ${t('inventory.units')}`}
          subtitle={`+ ${ingredient.remainingPortions} ${t('inventory.portions')}`}
          icon={<Package className="h-5 w-5" />}
          color="blue"
        />
        <StatsCard
          title={t('inventory.totalPortionsStat')}
          value={ingredient.currentPortions}
          subtitle={t('inventory.portionsPerUnitSub', { count: ingredient.portionsPerUnit })}
          icon={<Info className="h-5 w-5" />}
          color="green"
        />
        <StatsCard
          title={t('inventory.alertThresholdStat')}
          value={ingredient.minimumAlertPortions}
          subtitle={t('inventory.portionsMinimum')}
          icon={<AlertTriangle className="h-5 w-5" />}
          color="yellow"
        />
        <StatsCard
          title={t('inventory.costPerUnitStat')}
          value={`${ingredient.costPerUnit.toFixed(3)} DT`}
          subtitle={ingredient.purchaseUnit}
          icon={<DollarSign className="h-5 w-5" />}
          color="purple"
        />
      </div>

      {/* Stock Level */}
      <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-gray-900">{t('inventory.stockLevel')}</h2>
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                setShowAddStockModal(true);
              }}
              className="flex items-center gap-2 rounded-lg bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-700"
            >
              <TrendingUp className="h-4 w-4" />
              {t('inventory.addStockTitle')}
            </button>
            <button
              onClick={() => {
                setShowReduceStockModal(true);
              }}
              disabled={ingredient.currentPortions === 0}
              className="flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <TrendingDown className="h-4 w-4" />
              {t('inventory.reduceStockTitle')}
            </button>
          </div>
        </div>

        <StockGauge
          current={ingredient.currentPortions}
          minimum={ingredient.minimumAlertPortions}
          portionsPerUnit={ingredient.portionsPerUnit}
        />

        <div className="mt-4 rounded-lg bg-gray-50 p-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <p className="text-sm text-gray-500">{t('inventory.currentStockLabel')}</p>
              <p className="text-2xl font-bold text-gray-900">
                {ingredient.currentPortions}
                <span className="ml-1 text-sm font-normal text-gray-500">
                  {t('inventory.portions')}
                </span>
              </p>
            </div>
            <div>
              <p className="text-sm text-gray-500">{t('inventory.fullUnits')}</p>
              <p className="text-2xl font-bold text-gray-900">
                {ingredient.currentUnits}
                <span className="ml-1 text-sm font-normal text-gray-500">
                  {ingredient.purchaseUnit}s
                </span>
              </p>
            </div>
            <div>
              <p className="text-sm text-gray-500">{t('inventory.partialUnit')}</p>
              <p className="text-2xl font-bold text-gray-900">
                {ingredient.remainingPortions}
                <span className="ml-1 text-sm font-normal text-gray-500">
                  {t('inventory.portionsLeft')}
                </span>
              </p>
            </div>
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
            to={`/inventory/movements?itemType=INGREDIENT&itemId=${ingredient.id}`}
            className="text-sm font-medium text-primary-600 hover:text-primary-700"
          >
            {t('common.viewAll')}
          </Link>
        </div>

        <MovementHistory movements={ingredientMovements} loading={movementsLoading} />
      </div>

      {/* Modals */}
      {showAddStockModal && (
        <AddStockModal
          ingredient={ingredient}
          onClose={() => {
            setShowAddStockModal(false);
          }}
          onSuccess={() => {
            setShowAddStockModal(false);
            handleStockUpdated();
          }}
        />
      )}

      {showReduceStockModal && (
        <ReduceStockModal
          ingredient={ingredient}
          onClose={() => {
            setShowReduceStockModal(false);
          }}
          onSuccess={() => {
            setShowReduceStockModal(false);
            handleStockUpdated();
          }}
        />
      )}

      <ConfirmDialog
        open={showDeleteConfirm}
        title={t('inventory.deleteIngredientTitle')}
        description={t('inventory.deleteIngredientConfirm', { name: ingredient.name })}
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

export default IngredientDetail;
