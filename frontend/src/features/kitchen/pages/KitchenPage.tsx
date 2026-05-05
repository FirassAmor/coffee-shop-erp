import { useEffect, useCallback, useMemo, useState } from 'react';
import {
  ChefHat,
  AlertCircle,
  RefreshCw,
  Volume2,
  VolumeX,
  Clock,
  Loader2,
  CheckCircle2,
  Play,
  UtensilsCrossed,
  XCircle,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import { ResponsiveActionBar } from '@/components/ui/ResponsiveActionBar';
import { useRestaurantStore } from '@/store/restaurantStore';
import { useKitchenStore } from '@/store/kitchenStore';
import type { Order, OrderItem } from '@/types';

// ============================================================================
// Elapsed Timer Component
// ============================================================================

function ElapsedTimer({ createdAt }: { createdAt: string }) {
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const interval = setInterval(() => {
      setNow(Date.now());
    }, 1000);
    return () => {
      clearInterval(interval);
    };
  }, []);

  const diff = now - new Date(createdAt).getTime();
  const mins = Math.floor(diff / 60000);
  const elapsed =
    mins < 1 ? '< 1m' : mins < 60 ? `${mins}m` : `${Math.floor(mins / 60)}h ${mins % 60}m`;
  const urgencyColor = mins >= 15 ? 'text-red-400' : mins >= 8 ? 'text-amber-400' : 'text-gray-400';

  return (
    <span className={`flex items-center gap-1 text-xs font-mono ${urgencyColor}`}>
      <Clock className="h-3 w-3" />
      {elapsed}
    </span>
  );
}

// ============================================================================
// Station Tabs
// ============================================================================

function StationTabs() {
  const { t } = useTranslation();
  const { stations, activeStationId, setActiveStation, stationsLoading } = useKitchenStore();

  if (stationsLoading || stations.length === 0) {
    return null;
  }

  return (
    <ResponsiveActionBar
      title={t('kitchen.stations')}
      moreLabel={t('common.more')}
      visibleCount={3}
      desktopClassName="hidden sm:flex sm:flex-wrap sm:gap-2"
      mobileClassName="flex flex-wrap gap-2 sm:hidden"
      activeClassName="bg-white text-gray-900 border-white"
      inactiveClassName="bg-gray-800 text-gray-300 border-gray-700 hover:border-gray-500 hover:text-gray-100"
      sheetColumnsClassName="grid grid-cols-1 gap-3"
      items={[
        {
          id: 'all',
          label: t('kitchen.allStations'),
          selected: activeStationId === null,
          onSelect: () => {
            setActiveStation(null);
          },
        },
        ...stations
          .filter((s) => s.isActive)
          .map((station) => ({
            id: station.id,
            label: station.name,
            selected: activeStationId === station.id,
            icon: (
              <span
                className="inline-block h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: station.color }}
              />
            ),
            onSelect: () => {
              setActiveStation(station.id);
            },
          })),
      ]}
    />
  );
}

// ============================================================================
// Order Item Row
// ============================================================================

function KitchenItemRow({ item, orderId }: { item: OrderItem; orderId: string }) {
  const { t } = useTranslation();
  const { startPreparing, markItemReady, markItemServed, updatingItems } = useKitchenStore();
  const key = `${orderId}-${item.id}`;
  const isUpdating = updatingItems.has(key);
  const upperStatus = item.status.toUpperCase();

  const statusConfig: Record<string, { label: string; bg: string; text: string }> = {
    PENDING: { label: t('kitchen.statusPending'), bg: 'bg-amber-500/20', text: 'text-amber-300' },
    PREPARING: { label: t('kitchen.statusCooking'), bg: 'bg-blue-500/20', text: 'text-blue-300' },
    READY: { label: t('kitchen.statusReady'), bg: 'bg-green-500/20', text: 'text-green-300' },
    SERVED: { label: t('kitchen.statusServed'), bg: 'bg-gray-500/20', text: 'text-gray-400' },
    CANCELLED: { label: t('kitchen.statusCancelled'), bg: 'bg-red-500/20', text: 'text-red-400' },
  };

  const config = statusConfig[upperStatus] ?? {
    label: item.status,
    bg: 'bg-gray-500/20',
    text: 'text-gray-400',
  };
  const canAct = upperStatus !== 'SERVED' && upperStatus !== 'CANCELLED';

  const handleAction = useCallback(() => {
    if (upperStatus === 'PENDING') {
      void startPreparing(orderId, item.id);
    } else if (upperStatus === 'PREPARING') {
      void markItemReady(orderId, item.id);
    } else if (upperStatus === 'READY') {
      void markItemServed(orderId, item.id);
    }
  }, [upperStatus, orderId, item.id, startPreparing, markItemReady, markItemServed]);

  return (
    <div className="flex items-center justify-between py-2 px-3 rounded-lg bg-gray-800/50 group">
      <div className="flex items-center gap-3 min-w-0">
        <span className="text-amber-400 font-bold text-sm w-6 text-center shrink-0">
          {item.quantity}x
        </span>
        <div className="min-w-0">
          <p className="text-gray-100 text-sm font-medium truncate">
            {item.menuItemName}
            {item.variantName ? (
              <span className="text-gray-500 font-normal ml-1">({item.variantName})</span>
            ) : null}
          </p>
          {item.options && item.options.length > 0 ? (
            <p className="text-gray-500 text-xs truncate">
              {item.options.map((o) => o.optionName).join(', ')}
            </p>
          ) : null}
          {item.notes ? (
            <p className="text-amber-400/70 text-xs truncate">
              {t('kitchen.itemNote', { note: item.notes })}
            </p>
          ) : null}
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0 ml-2">
        {canAct ? (
          <button
            onClick={handleAction}
            disabled={isUpdating}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors disabled:opacity-50 ${
              upperStatus === 'PENDING'
                ? 'bg-amber-500/20 text-amber-300 hover:bg-amber-500/40 border border-amber-500/30'
                : upperStatus === 'PREPARING'
                  ? 'bg-blue-500/20 text-blue-300 hover:bg-blue-500/40 border border-blue-500/30'
                  : 'bg-green-500/20 text-green-300 hover:bg-green-500/40 border border-green-500/30'
            }`}
            aria-label={
              upperStatus === 'PENDING'
                ? t('kitchen.startPreparing')
                : upperStatus === 'PREPARING'
                  ? t('kitchen.markAsReady')
                  : t('kitchen.markAsServed')
            }
          >
            {isUpdating ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : upperStatus === 'PENDING' ? (
              <Play className="h-4 w-4" />
            ) : upperStatus === 'PREPARING' ? (
              <CheckCircle2 className="h-4 w-4" />
            ) : (
              <UtensilsCrossed className="h-4 w-4" />
            )}
            <span>
              {upperStatus === 'PENDING'
                ? t('kitchen.startPreparing')
                : upperStatus === 'PREPARING'
                  ? t('kitchen.markAsReady')
                  : t('kitchen.markAsServed')}
            </span>
          </button>
        ) : (
          <span className={`px-2 py-0.5 rounded text-xs font-medium ${config.bg} ${config.text}`}>
            {config.label}
          </span>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// Order Card
// ============================================================================

function KitchenOrderCard({ order }: { order: Order }) {
  const { t } = useTranslation();
  const {
    completeOrder,
    cancelOrder,
    startPreparing,
    markItemReady,
    markItemServed,
    updatingOrders,
  } = useKitchenStore();
  const isUpdating = updatingOrders.has(order.id);

  const [showCancelModal, setShowCancelModal] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelling, setCancelling] = useState(false);

  const allReady = order.items.every((item) => {
    const s = item.status.toUpperCase();
    return s === 'READY' || s === 'SERVED' || s === 'CANCELLED';
  });

  const allServed = order.items.every((item) => {
    const s = item.status.toUpperCase();
    return s === 'SERVED' || s === 'CANCELLED';
  });

  const pendingItems = order.items.filter((i) => i.status.toUpperCase() === 'PENDING');
  const preparingItems = order.items.filter((i) => i.status.toUpperCase() === 'PREPARING');
  const readyItems = order.items.filter((i) => i.status.toUpperCase() === 'READY');

  const handleCancelConfirm = useCallback(async () => {
    setCancelling(true);
    try {
      await cancelOrder(order.id, cancelReason);
      setShowCancelModal(false);
      setCancelReason('');
    } catch {
      toast.error(t('kitchen.cancelFailed'));
    } finally {
      setCancelling(false);
    }
  }, [cancelOrder, cancelReason, order.id, t]);

  const handleComplete = useCallback(() => {
    void completeOrder(order.id);
  }, [completeOrder, order.id]);

  const handleStartAll = useCallback(() => {
    void Promise.all(pendingItems.map((item) => startPreparing(order.id, item.id)));
  }, [order.id, pendingItems, startPreparing]);

  const handleReadyAll = useCallback(() => {
    void Promise.all(preparingItems.map((item) => markItemReady(order.id, item.id)));
  }, [order.id, preparingItems, markItemReady]);

  const handleServeAll = useCallback(() => {
    void Promise.all(readyItems.map((item) => markItemServed(order.id, item.id)));
  }, [order.id, readyItems, markItemServed]);

  // Border color by status
  const preparingCount = preparingItems.length;
  let borderColor = 'border-l-amber-500';
  if (preparingCount > 0) {
    borderColor = 'border-l-blue-500';
  }
  if (allReady) {
    borderColor = 'border-l-green-500';
  }

  return (
    <div
      className={`bg-gray-900 rounded-xl border border-gray-800 border-l-4 ${borderColor} overflow-hidden`}
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-gray-800">
        <div className="flex items-center gap-3">
          <span className="text-white font-mono font-bold text-lg">
            #{order.orderNumber.slice(-4)}
          </span>
          {order.tableId ? (
            <span className="px-2 py-0.5 rounded bg-gray-800 text-gray-400 text-xs">
              {t('kitchen.tableLabel')}
            </span>
          ) : (
            <span className="px-2 py-0.5 rounded bg-gray-800 text-gray-400 text-xs">
              {order.type === 'TAKEOUT'
                ? t('kitchen.takeout')
                : order.type === 'DELIVERY'
                  ? t('kitchen.delivery')
                  : t('kitchen.dineIn')}
            </span>
          )}
        </div>
        <ElapsedTimer createdAt={order.createdAt} />
      </div>

      {/* Customer name */}
      {order.customerName ? (
        <div className="px-4 py-1.5 border-b border-gray-800/50">
          <p className="text-gray-400 text-xs">{order.customerName}</p>
        </div>
      ) : null}

      {/* Items */}
      <div className="p-3 space-y-1.5">
        {order.items.map((item) => (
          <KitchenItemRow key={item.id} item={item} orderId={order.id} />
        ))}
      </div>

      {/* Order notes */}
      {order.notes ? (
        <div className="mx-3 mb-3 px-3 py-2 rounded-lg bg-amber-500/10 border border-amber-500/20">
          <p className="text-amber-300 text-xs">{order.notes}</p>
        </div>
      ) : null}

      {/* Bulk actions */}
      {pendingItems.length > 0 || preparingItems.length > 0 || readyItems.length > 0 ? (
        <div className="px-3 pb-2 flex gap-2">
          {pendingItems.length > 0 ? (
            <button
              onClick={handleStartAll}
              disabled={isUpdating}
              className="flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-sm font-semibold bg-amber-500/20 text-amber-300 hover:bg-amber-500/35 border border-amber-500/30 transition-colors disabled:opacity-50"
            >
              <Play className="h-4 w-4" />
              {t('kitchen.startAll', { count: pendingItems.length })}
            </button>
          ) : null}
          {preparingItems.length > 0 ? (
            <button
              onClick={handleReadyAll}
              disabled={isUpdating}
              className="flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-sm font-semibold bg-blue-500/20 text-blue-300 hover:bg-blue-500/35 border border-blue-500/30 transition-colors disabled:opacity-50"
            >
              <CheckCircle2 className="h-4 w-4" />
              {t('kitchen.readyAll', { count: preparingItems.length })}
            </button>
          ) : null}
          {readyItems.length > 0 ? (
            <button
              onClick={handleServeAll}
              disabled={isUpdating}
              className="flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-sm font-semibold bg-green-500/20 text-green-300 hover:bg-green-500/35 border border-green-500/30 transition-colors disabled:opacity-50"
            >
              <UtensilsCrossed className="h-4 w-4" />
              {t('kitchen.serveAll', { count: readyItems.length })}
            </button>
          ) : null}
        </div>
      ) : null}

      {/* Actions */}
      <div className="px-3 pb-3 flex gap-2">
        <button
          onClick={() => {
            setShowCancelModal(true);
          }}
          disabled={isUpdating}
          className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg text-sm font-medium bg-red-900/30 text-red-400 hover:bg-red-900/50 transition-colors disabled:opacity-50"
          title={t('kitchen.cancelOrderTitle')}
        >
          <XCircle className="h-4 w-4" />
          {t('kitchen.cancelOrder')}
        </button>
        <button
          onClick={handleComplete}
          disabled={!allServed || isUpdating}
          className={`flex-1 py-2.5 rounded-lg text-sm font-medium transition-colors ${
            allServed
              ? 'bg-green-600 hover:bg-green-500 text-white'
              : 'bg-gray-800 text-gray-600 cursor-not-allowed'
          } disabled:opacity-50`}
        >
          {isUpdating ? (
            <span className="flex items-center justify-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin" />
              {t('kitchen.completing')}
            </span>
          ) : allServed ? (
            t('kitchen.completeOrder')
          ) : (
            t('kitchen.itemsRemaining', {
              count: pendingItems.length + preparingItems.length + readyItems.length,
            })
          )}
        </button>
      </div>

      {/* Cancel confirmation modal */}
      {showCancelModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-sm p-6 space-y-4">
            <h3 className="text-lg font-semibold text-gray-900">
              {t('kitchen.cancelConfirmTitle')}
            </h3>
            <p className="text-sm text-gray-600">
              {t('kitchen.cancelConfirmDesc', { number: order.orderNumber.slice(-4) })}
            </p>
            <textarea
              value={cancelReason}
              onChange={(e) => {
                setCancelReason(e.target.value);
              }}
              placeholder={t('kitchen.cancelReasonPlaceholder')}
              rows={2}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-red-400 resize-none"
            />
            <div className="flex gap-3">
              <button
                className="flex-1 py-2 rounded-lg border border-gray-300 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                onClick={() => {
                  setShowCancelModal(false);
                  setCancelReason('');
                }}
                disabled={cancelling}
              >
                {t('common.back')}
              </button>
              <button
                className="flex-1 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-sm font-medium disabled:opacity-50 flex items-center justify-center gap-2"
                onClick={() => {
                  void handleCancelConfirm();
                }}
                disabled={cancelling}
              >
                {cancelling ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  t('kitchen.cancelOrder')
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// Column Component
// ============================================================================

function KitchenColumn({
  title,
  icon,
  orders,
  color,
}: {
  title: string;
  icon: React.ReactNode;
  orders: Order[];
  color: string;
}) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col min-h-0">
      {/* Column header */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <span className={color}>{icon}</span>
          <h2 className="text-white font-semibold text-sm">{title}</h2>
        </div>
        <span className="bg-gray-800 text-gray-400 text-xs font-mono px-2 py-0.5 rounded-full">
          {orders.length}
        </span>
      </div>

      {/* Cards */}
      <div className="flex-1 space-y-3 overflow-y-auto pr-1 scrollbar-thin">
        {orders.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-32 rounded-xl border border-dashed border-gray-800">
            <ChefHat className="h-6 w-6 text-gray-600 mb-1" />
            <p className="text-gray-600 text-sm">{t('kitchen.noOrdersInColumn')}</p>
          </div>
        ) : (
          orders.map((order) => <KitchenOrderCard key={order.id} order={order} />)
        )}
      </div>
    </div>
  );
}

// ============================================================================
// Main KDS Page
// ============================================================================

export default function KitchenPage() {
  const { t } = useTranslation();
  const { currentRestaurant } = useRestaurantStore();
  const {
    orders,
    isLoading,
    error,
    soundEnabled,
    fetchOrders,
    fetchStations,
    startPolling,
    stopPolling,
    toggleSound,
    clearError,
  } = useKitchenStore();

  const restaurantId = currentRestaurant?.id;

  useEffect(() => {
    if (!restaurantId) {
      return;
    }
    void fetchStations(restaurantId);
    startPolling(restaurantId, 10000);
    return () => {
      stopPolling();
    };
  }, [restaurantId, fetchStations, startPolling, stopPolling]);

  // Re-fetch when station changes
  const activeStationId = useKitchenStore((s) => s.activeStationId);
  useEffect(() => {
    if (!restaurantId) {
      return;
    }
    void fetchOrders(restaurantId);
  }, [activeStationId, restaurantId, fetchOrders]);

  const handleRefresh = useCallback(() => {
    if (restaurantId) {
      void fetchOrders(restaurantId);
    }
  }, [restaurantId, fetchOrders]);

  // Categorize orders by their "dominant" status
  const { newOrders, preparingOrders, readyOrders } = useMemo(() => {
    const newOrd: Order[] = [];
    const prepOrd: Order[] = [];
    const readyOrd: Order[] = [];

    for (const order of orders) {
      const statuses = order.items.map((i) => i.status.toUpperCase());
      const allReady = statuses.every((s) => s === 'READY' || s === 'SERVED' || s === 'CANCELLED');
      const anyPreparing = statuses.some((s) => s === 'PREPARING');

      if (allReady) {
        readyOrd.push(order);
      } else if (anyPreparing) {
        prepOrd.push(order);
      } else {
        newOrd.push(order);
      }
    }

    return { newOrders: newOrd, preparingOrders: prepOrd, readyOrders: readyOrd };
  }, [orders]);

  if (!currentRestaurant) {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center">
        <div className="text-center">
          <AlertCircle className="h-12 w-12 text-gray-600 mx-auto mb-4" />
          <p className="text-gray-400">{t('common.pleaseSelectRestaurant')}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-950 -m-6 -mt-6 p-4 flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-amber-500/20 rounded-lg">
            <ChefHat className="h-5 w-5 text-amber-400" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-white">{t('kitchen.title')}</h1>
            <div className="flex items-center gap-2">
              <div className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse" />
              <span className="text-gray-500 text-xs">{t('kitchen.liveUpdates')}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <StationTabs />

          <button
            onClick={toggleSound}
            className="p-2 rounded-lg bg-gray-800 text-gray-400 hover:text-white transition-colors"
            title={soundEnabled ? t('kitchen.muteNotifications') : t('kitchen.enableNotifications')}
            aria-label={
              soundEnabled ? t('kitchen.muteNotifications') : t('kitchen.enableNotifications')
            }
          >
            {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          </button>

          <button
            onClick={handleRefresh}
            disabled={isLoading}
            className="p-2 rounded-lg bg-gray-800 text-gray-400 hover:text-white transition-colors disabled:opacity-50"
            aria-label={t('kitchen.refreshOrders')}
          >
            <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Error banner */}
      {error ? (
        <div className="mb-4 px-4 py-3 rounded-lg bg-red-500/10 border border-red-500/20 flex items-center gap-2">
          <AlertCircle className="h-4 w-4 text-red-400 shrink-0" />
          <p className="text-red-300 text-sm flex-1">{t('kitchen.errorOccurred')}</p>
          <button onClick={clearError} className="text-red-400 hover:text-red-300 text-xs">
            {t('kitchen.dismiss')}
          </button>
        </div>
      ) : null}

      {/* Loading */}
      {isLoading && orders.length === 0 ? (
        <div className="flex-1 flex items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-gray-600" />
        </div>
      ) : orders.length === 0 ? (
        /* Empty state */
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center">
            <ChefHat className="h-16 w-16 mx-auto text-gray-700 mb-4" />
            <p className="text-gray-400 text-lg font-medium">{t('kitchen.noActiveOrders')}</p>
            <p className="text-gray-600 text-sm mt-1">{t('kitchen.newOrdersAppear')}</p>
          </div>
        </div>
      ) : (
        /* Three-column grid */
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-3 gap-4 min-h-0">
          <KitchenColumn
            title={t('kitchen.colNew')}
            icon={<Clock className="h-4 w-4" />}
            orders={newOrders}
            color="text-amber-400"
          />
          <KitchenColumn
            title={t('kitchen.colPreparing')}
            icon={<ChefHat className="h-4 w-4" />}
            orders={preparingOrders}
            color="text-blue-400"
          />
          <KitchenColumn
            title={t('kitchen.colReady')}
            icon={<CheckCircle2 className="h-4 w-4" />}
            orders={readyOrders}
            color="text-green-400"
          />
        </div>
      )}
    </div>
  );
}
