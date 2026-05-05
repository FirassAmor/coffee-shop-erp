import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Package,
  Coffee,
  AlertTriangle,
  AlertCircle,
  TrendingDown,
  TrendingUp,
  ArrowRight,
  Plus,
  Clock,
  Box,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  pageHeaderActionsClass,
  pageHeaderLayoutClass,
  pageSubtitleClass,
  pageTitleClass,
} from '../../../components/ui/PageHeader';
import { RefreshButton } from '@/components/ui/ResponsiveButton';
import { useInventoryStore } from '@/store/inventoryStore';
import { useRestaurantStore } from '@/store/restaurantStore';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { DashboardSkeleton } from '../components/DashboardSkeleton';
import { ReceiveStockModal } from '../components/ReceiveStockModal';
import type { StockMovement } from '@/types/inventory';

// ============================================================================
// Sub-Components
// ============================================================================

interface StatCardProps {
  title: string;
  value: number | string;
  icon: React.ReactNode;
  color: 'blue' | 'green' | 'yellow' | 'red' | 'purple';
  trend?: { value: number; isUp: boolean };
  link?: string;
}

function StatCard({ title, value, icon, color, trend, link }: StatCardProps) {
  const { t } = useTranslation();

  const colorClasses = {
    blue: 'bg-blue-50 text-blue-600 border-blue-200',
    green: 'bg-green-50 text-green-600 border-green-200',
    yellow: 'bg-yellow-50 text-yellow-600 border-yellow-200',
    red: 'bg-red-50 text-red-600 border-red-200',
    purple: 'bg-purple-50 text-purple-600 border-purple-200',
  };

  const iconBgClasses = {
    blue: 'bg-blue-100',
    green: 'bg-green-100',
    yellow: 'bg-yellow-100',
    red: 'bg-red-100',
    purple: 'bg-purple-100',
  };

  const content = (
    <div
      className={`flex h-full min-h-[180px] flex-col rounded-xl border p-6 ${colorClasses[color]} transition-all ${
        link
          ? 'cursor-pointer hover:shadow-md hover:scale-[1.02] hover:brightness-95'
          : 'transition-transform hover:scale-[1.02]'
      }`}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <p className="min-h-[3.5rem] text-sm font-medium opacity-75">{title}</p>
          {trend && (
            <div className="mt-2 flex items-center text-sm">
              {trend.isUp ? (
                <TrendingUp className="mr-1 h-4 w-4" />
              ) : (
                <TrendingDown className="mr-1 h-4 w-4" />
              )}
              <span>{trend.value}% vs last week</span>
            </div>
          )}
        </div>
        <div className={`shrink-0 rounded-full p-3 ${iconBgClasses[color]}`}>{icon}</div>
      </div>

      <div className="mt-auto flex items-end justify-between gap-3 pt-4">
        <p className="text-3xl font-bold">{value}</p>
        {link && (
          <p className="flex shrink-0 items-center gap-1 text-xs font-medium opacity-60">
            {t('inventory.viewAll')} <ArrowRight className="h-3 w-3" />
          </p>
        )}
      </div>
    </div>
  );

  if (link) {
    return (
      <Link to={link} className="block h-full">
        {content}
      </Link>
    );
  }

  return content;
}

interface AlertCardProps {
  type: 'critical' | 'low';
  items: { id: string; name: string; current: number; minimum: number; unit: string }[];
  onViewAll?: () => void;
}

function AlertCard({ type, items, onViewAll }: AlertCardProps) {
  const { t } = useTranslation();
  const isCritical = type === 'critical';
  const bgColor = isCritical ? 'bg-red-50' : 'bg-yellow-50';
  const borderColor = isCritical ? 'border-red-200' : 'border-yellow-200';
  const textColor = isCritical ? 'text-red-700' : 'text-yellow-700';
  const iconColor = isCritical ? 'text-red-500' : 'text-yellow-500';

  if (items.length === 0) {
    return null;
  }

  return (
    <div className={`rounded-xl border ${borderColor} ${bgColor} p-4`}>
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          {isCritical ? (
            <AlertCircle className={`h-5 w-5 ${iconColor}`} />
          ) : (
            <AlertTriangle className={`h-5 w-5 ${iconColor}`} />
          )}
          <h3 className={`font-semibold ${textColor}`}>
            {isCritical ? t('inventory.outOfStock') : t('inventory.lowStock')} ({items.length})
          </h3>
        </div>
        {onViewAll && (
          <button
            onClick={onViewAll}
            className={`text-sm font-medium ${textColor} hover:underline flex items-center gap-1`}
          >
            {t('inventory.viewAll')} <ArrowRight className="h-4 w-4" />
          </button>
        )}
      </div>
      <ul className="space-y-2">
        {items.slice(0, 5).map((item) => (
          <li
            key={item.id}
            className={`flex items-center justify-between rounded-lg bg-white/50 px-3 py-2 ${textColor}`}
          >
            <span className="font-medium">{item.name}</span>
            <span className="text-sm">
              {item.current} / {item.minimum} {item.unit}
            </span>
          </li>
        ))}
        {items.length > 5 && (
          <li className={`text-sm ${textColor} text-center py-1`}>
            +{items.length - 5} more items
          </li>
        )}
      </ul>
    </div>
  );
}

interface MovementItemProps {
  movement: StockMovement;
}

function MovementItem({ movement }: MovementItemProps) {
  const { t } = useTranslation();
  const isAdd = movement.movementType === 'ADD' || movement.movementType === 'RESTORE';
  const bgColor = isAdd ? 'bg-green-50' : 'bg-red-50';
  const textColor = isAdd ? 'text-green-700' : 'text-red-700';
  const icon = isAdd ? <TrendingUp className="h-4 w-4" /> : <TrendingDown className="h-4 w-4" />;

  const quantity =
    movement.quantityPortions ?? movement.quantityBoxes ?? movement.quantityUnits ?? 0;
  const unit = movement.itemType === 'INGREDIENT' ? 'portions' : 'boxes';

  return (
    <div className="flex items-center justify-between rounded-lg border border-gray-100 bg-white p-3 shadow-sm">
      <div className="flex items-center gap-3">
        <div className={`rounded-full p-2 ${bgColor} ${textColor}`}>{icon}</div>
        <div>
          <p className="font-medium text-gray-900">
            {movement.itemName ?? t('inventory.unknownItem')}
          </p>
          <p className="text-sm text-gray-500">
            {(movement.reason as string).replaceAll('_', ' ')} •{' '}
            {new Date(movement.createdAt).toLocaleDateString()}
          </p>
        </div>
      </div>
      <div className={`font-semibold ${textColor}`}>
        {isAdd ? '+' : '-'}
        {quantity} {unit}
      </div>
    </div>
  );
}

interface QuickActionProps {
  icon: React.ReactNode;
  label: string;
  onClick?: () => void;
  href?: string;
}

function QuickAction({ icon, label, onClick, href }: QuickActionProps) {
  const className = `
    flex h-full flex-col items-center justify-center gap-2 rounded-xl border border-gray-200 
    bg-white p-4 shadow-sm transition-all hover:border-primary-300 hover:shadow-md
    cursor-pointer
  `;

  if (href) {
    return (
      <Link to={href} className={className}>
        <div className="rounded-full bg-primary-50 p-3 text-primary-600">{icon}</div>
        <span className="text-sm font-medium text-gray-700">{label}</span>
      </Link>
    );
  }

  return (
    <button onClick={onClick} className={className}>
      <div className="rounded-full bg-primary-50 p-3 text-primary-600">{icon}</div>
      <span className="text-sm font-medium text-gray-700">{label}</span>
    </button>
  );
}

// ============================================================================
// Main Component
// ============================================================================

export function InventoryDashboardPage() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { currentRestaurant } = useRestaurantStore();
  const {
    ingredients,
    ingredientsLoading,
    supplies,
    suppliesLoading,
    movements,
    movementsLoading,
    dashboard,
    dashboardLoading,
    error,
    setRestaurantId,
    fetchIngredients,
    fetchSupplies,
    fetchMovements,
    fetchDashboard,
    fetchAlerts,
    clearError,
  } = useInventoryStore();

  const [isRefreshing, setIsRefreshing] = useState(false);
  const [showReceiveStock, setShowReceiveStock] = useState(false);

  // Set restaurant ID and fetch data
  useEffect(() => {
    if (currentRestaurant?.id) {
      setRestaurantId(currentRestaurant.id);
      void fetchDashboard();
      void fetchIngredients();
      void fetchSupplies();
      void fetchAlerts();
      void fetchMovements({ limit: 10 });
    }
  }, [
    currentRestaurant?.id,
    setRestaurantId,
    fetchDashboard,
    fetchIngredients,
    fetchSupplies,
    fetchAlerts,
    fetchMovements,
  ]);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    clearError();
    await Promise.all([
      fetchDashboard(),
      fetchIngredients(),
      fetchSupplies(),
      fetchAlerts(),
      fetchMovements({ limit: 10 }),
    ]);
    setIsRefreshing(false);
  };

  // Loading state
  const isLoading = dashboardLoading || ingredientsLoading || suppliesLoading;

  if (isLoading && !dashboard) {
    return <DashboardSkeleton />;
  }

  // Calculate stats
  const totalIngredients = dashboard?.summary.totalIngredients ?? ingredients.length;
  const totalSupplies = dashboard?.summary.totalSupplies ?? supplies.length;
  const lowStockCount =
    dashboard?.summary.lowStockCount ??
    ingredients.filter((i) => i.stockStatus === 'LOW_STOCK').length +
      supplies.filter((s) => s.stockStatus === 'LOW_STOCK').length;
  const outOfStockCount =
    dashboard?.summary.outOfStockCount ??
    ingredients.filter((i) => i.stockStatus === 'OUT_OF_STOCK').length +
      supplies.filter((s) => s.stockStatus === 'OUT_OF_STOCK').length;

  // Prepare alert items
  const criticalItems = [
    ...ingredients
      .filter((item) => item.stockStatus === 'OUT_OF_STOCK')
      .map((item) => ({
        id: item.id,
        name: item.name,
        current: item.currentPortions,
        minimum: item.minimumAlertPortions,
        unit: t('inventory.portions'),
      })),
    ...supplies
      .filter((item) => item.stockStatus === 'OUT_OF_STOCK')
      .map((item) => ({
        id: item.id,
        name: item.name,
        current: item.currentBoxes,
        minimum: item.minimumAlertBoxes,
        unit: t('inventory.boxes'),
      })),
  ];

  const lowStockItems = [
    ...ingredients
      .filter((item) => item.stockStatus === 'LOW_STOCK')
      .map((item) => ({
        id: item.id,
        name: item.name,
        current: item.currentPortions,
        minimum: item.minimumAlertPortions,
        unit: t('inventory.portions'),
      })),
    ...supplies
      .filter((item) => item.stockStatus === 'LOW_STOCK')
      .map((item) => ({
        id: item.id,
        name: item.name,
        current: item.currentBoxes,
        minimum: item.minimumAlertBoxes,
        unit: t('inventory.boxes'),
      })),
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className={pageHeaderLayoutClass}>
        <div>
          <h1 className={pageTitleClass}>{t('inventory.title')}</h1>
          <p className={pageSubtitleClass}>{t('inventory.subtitle')}</p>
        </div>
        <div className={pageHeaderActionsClass}>
          <RefreshButton
            onClick={handleRefresh}
            disabled={isRefreshing}
            label={t('common.refresh')}
            spinning={isRefreshing}
          />
        </div>
      </div>

      {/* Error Alert */}
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-700">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-5 w-5" />
            <span>{error}</span>
          </div>
        </div>
      )}

      {/* Stats Grid */}
      <div className="grid auto-rows-fr gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title={t('inventory.totalIngredients')}
          value={totalIngredients}
          icon={<Coffee className="h-6 w-6" />}
          color="blue"
          link="/inventory/ingredients"
        />
        <StatCard
          title={t('inventory.totalSupplies')}
          value={totalSupplies}
          icon={<Box className="h-6 w-6" />}
          color="purple"
          link="/inventory/supplies"
        />
        <StatCard
          title={t('inventory.lowStockItems')}
          value={lowStockCount}
          icon={<AlertTriangle className="h-6 w-6" />}
          color="yellow"
        />
        <StatCard
          title={t('inventory.outOfStock')}
          value={outOfStockCount}
          icon={<AlertCircle className="h-6 w-6" />}
          color="red"
        />
      </div>

      {/* Alerts Section */}
      {(criticalItems.length > 0 || lowStockItems.length > 0) && (
        <div className="grid gap-4 lg:grid-cols-2">
          {criticalItems.length > 0 && (
            <AlertCard
              type="critical"
              items={criticalItems}
              onViewAll={() => {
                navigate('/inventory/ingredients');
              }}
            />
          )}
          {lowStockItems.length > 0 && (
            <AlertCard
              type="low"
              items={lowStockItems}
              onViewAll={() => {
                navigate('/inventory/ingredients');
              }}
            />
          )}
        </div>
      )}

      {/* No Alerts Message */}
      {criticalItems.length === 0 && lowStockItems.length === 0 && (
        <div className="rounded-xl border border-green-200 bg-green-50 p-6 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-green-100">
            <Package className="h-6 w-6 text-green-600" />
          </div>
          <h3 className="font-semibold text-green-700">{t('inventory.allStockOk')}</h3>
          <p className="mt-1 text-sm text-green-600">{t('inventory.allStockOkDesc')}</p>
        </div>
      )}

      {/* Quick Actions */}
      <div>
        <h2 className="mb-4 text-lg font-semibold text-gray-900">{t('inventory.quickActions')}</h2>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <QuickAction
            icon={<Plus className="h-5 w-5" />}
            label={t('inventory.addIngredient')}
            href="/inventory/ingredients/new"
          />
          <QuickAction
            icon={<Plus className="h-5 w-5" />}
            label={t('inventory.addSupply')}
            href="/inventory/supplies/new"
          />
          <QuickAction
            icon={<TrendingUp className="h-5 w-5" />}
            label={t('inventory.receiveStock')}
            onClick={() => {
              setShowReceiveStock(true);
            }}
          />
          <QuickAction
            icon={<Clock className="h-5 w-5" />}
            label={t('inventory.viewHistory')}
            href="/inventory/movements"
          />
        </div>
      </div>

      {/* Ingredient Overview by Category */}
      <div>
        <h2 className="mb-4 text-lg font-semibold text-gray-900">
          {t('inventory.ingredientsByCategory')}
        </h2>
        <div className="grid auto-rows-fr gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {(['COFFEE', 'MILK', 'SYRUP', 'PASTRY'] as const).map((category) => {
            const categoryIngredients = ingredients.filter((i) => i.category === category);
            const lowCount = categoryIngredients.filter((i) => i.stockStatus !== 'IN_STOCK').length;

            return (
              <div
                key={category}
                className="flex h-full flex-col rounded-xl border border-gray-200 bg-white p-4 shadow-sm"
              >
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-sm font-semibold tracking-wide uppercase text-gray-700">
                    {category}
                  </h3>
                  <span className="text-xs font-medium text-gray-500">
                    {categoryIngredients.length} {t('inventory.items')}
                  </span>
                </div>
                {lowCount > 0 && (
                  <div className="mt-auto flex items-center gap-1 text-sm text-yellow-600">
                    <AlertTriangle className="h-4 w-4" />
                    <span>
                      {lowCount} {t('inventory.needAttention')}
                    </span>
                  </div>
                )}
                {lowCount === 0 && categoryIngredients.length > 0 && (
                  <div className="mt-auto flex items-center gap-1 text-sm text-green-600">
                    <Package className="h-4 w-4" />
                    <span>{t('inventory.allStocked')}</span>
                  </div>
                )}
                {categoryIngredients.length === 0 && (
                  <p className="mt-auto text-sm text-gray-400">{t('inventory.noItems')}</p>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Recent Movements */}
      <div>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-gray-900">{t('inventory.recentMovements')}</h2>
          <Link
            to="/inventory/movements"
            className="flex items-center gap-1 text-sm font-medium text-primary-600 hover:text-primary-700"
          >
            {t('inventory.viewAll')} <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {movementsLoading ? (
          <div className="flex justify-center py-8">
            <LoadingSpinner />
          </div>
        ) : movements.length > 0 ? (
          <div className="space-y-3">
            {movements.slice(0, 5).map((movement) => (
              <MovementItem key={movement.id} movement={movement} />
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-gray-200 bg-gray-50 p-8 text-center">
            <Clock className="mx-auto mb-3 h-10 w-10 text-gray-400" />
            <p className="text-gray-600">{t('inventory.noRecentMovements')}</p>
            <p className="mt-1 text-sm text-gray-500">{t('inventory.noRecentMovementsDesc')}</p>
          </div>
        )}
      </div>

      {showReceiveStock && (
        <ReceiveStockModal
          onClose={() => {
            setShowReceiveStock(false);
            void handleRefresh();
          }}
        />
      )}
    </div>
  );
}

export default InventoryDashboardPage;
