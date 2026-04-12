import { useEffect, useState } from 'react';
import {
  AlertCircle,
  Loader2,
  ShoppingCart,
  Eye,
  Plus,
  ChevronLeft,
  ChevronRight,
  XCircle,
  Calendar,
  UtensilsCrossed,
  Table2,
  SlidersHorizontal,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { MobileBottomSheet } from '@/components/ui/MobileBottomSheet';
import { pageSubtitleClass, pageTitleClass } from '../../../components/ui/PageHeader';
import { ResponsiveActionBar } from '@/components/ui/ResponsiveActionBar';
import { RefreshButton, ResponsiveButton } from '@/components/ui/ResponsiveButton';
import { Select } from '@/components/ui/Select';
import { useRestaurantStore } from '@/store/restaurantStore';
import { useOrderStore } from '@/store/orderStore';
import { useTableStore } from '@/store/tableStore';
import { useAuthStore } from '@/store/authStore';
import type { OrderFilterStatus, OrderDateRangeFilter, OrderTypeFilter } from '@/store/orderStore';
import { CreateOrderModal } from '../components/CreateOrderModal';
import { OrderDetailModal } from '../components/OrderDetailModal';
import { OrderStatusBadge } from '../components/OrderStatusBadge';
import type { OrderStatus, UserRole } from '@/types';

import { formatPrice } from '@/utils/format';

function formatCurrency(amount: number): string {
  return formatPrice(amount);
}

const STAFF_ROLES: UserRole[] = ['OWNER', 'MANAGER', 'STAFF', 'KITCHEN', 'SUPER_ADMIN'];

function canCancelOrder(status: string, isStaff: boolean): boolean {
  const terminal = ['COMPLETED', 'CANCELLED'];
  if (terminal.includes(status)) {
    return false;
  }
  return isStaff || status === 'PENDING';
}

const ORDER_TYPE_KEY: Record<string, string> = {
  dine_in: 'orders.dineIn',
  DINE_IN: 'orders.dineIn',
  takeout: 'orders.takeout',
  TAKEOUT: 'orders.takeout',
  delivery: 'orders.delivery',
  DELIVERY: 'orders.delivery',
};

const STATUS_FILTER_OPTIONS: { value: OrderFilterStatus; tKey: string }[] = [
  { value: 'ALL', tKey: 'orders.allOrders' },
  { value: 'PENDING', tKey: 'orders.pending' },
  { value: 'CONFIRMED', tKey: 'orders.confirmed' },
  { value: 'PREPARING', tKey: 'orders.preparing' },
  { value: 'READY', tKey: 'orders.ready' },
  { value: 'SERVED', tKey: 'orders.served' },
  { value: 'COMPLETED', tKey: 'orders.completed' },
  { value: 'CANCELLED', tKey: 'orders.cancelled' },
];

const DATE_RANGE_OPTIONS: { value: OrderDateRangeFilter; tKey: string }[] = [
  { value: 'all', tKey: 'orders.allTime' },
  { value: 'today', tKey: 'orders.today' },
  { value: 'last7', tKey: 'orders.last7Days' },
  { value: 'last30', tKey: 'orders.last30Days' },
];

const ORDER_TYPE_OPTIONS: { value: OrderTypeFilter; tKey: string }[] = [
  { value: 'all', tKey: 'orders.allTypes' },
  { value: 'dine_in', tKey: 'orders.dineIn' },
  { value: 'takeout', tKey: 'orders.takeout' },
  { value: 'delivery', tKey: 'orders.delivery' },
];

export default function OrdersPage() {
  const { t } = useTranslation();
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelling, setCancelling] = useState(false);
  const [showMobileFilters, setShowMobileFilters] = useState(false);

  const { user } = useAuthStore();
  const isStaff = user ? STAFF_ROLES.includes(user.role) : false;

  const { currentRestaurant } = useRestaurantStore();
  const { tables, fetchTables } = useTableStore();

  const {
    orders,
    loading,
    error,
    filters,
    totalOrders,
    statusCounts,
    lastFetchedAt,
    updatingOrders,
    startPolling,
    stopPolling,
    fetchOrders,
    setFilters,
    setPage,
    setSelectedOrder,
    updateOrderStatus,
    cancelOrder,
    clearError,
  } = useOrderStore();

  // Load tables for the filter dropdown
  useEffect(() => {
    if (currentRestaurant?.id) {
      void fetchTables(currentRestaurant.id);
    }
  }, [currentRestaurant?.id, fetchTables]);

  // Build a tableId → tableNumber lookup
  const tableNumberMap = new Map(tables.map((t) => [t.id, t.tableNumber]));

  // Start polling on mount, stop on unmount
  useEffect(() => {
    if (currentRestaurant?.id) {
      startPolling(currentRestaurant.id, 15000);
    }
    return () => {
      stopPolling();
    };
  }, [currentRestaurant?.id, startPolling, stopPolling]);

  // Refetch when filters change (date range, order type, status, tableId)
  useEffect(() => {
    if (currentRestaurant?.id) {
      void fetchOrders(currentRestaurant.id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    currentRestaurant?.id,
    filters.dateRange,
    filters.orderType,
    filters.status,
    filters.tableId,
    filters.page,
  ]);

  const handleUpdateStatus = async (orderId: string, newStatus: OrderStatus) => {
    try {
      await updateOrderStatus(orderId, newStatus);
    } catch (err) {
      console.error('Failed to update order status:', err);
    }
  };

  const handleCancelConfirm = async () => {
    if (!confirmCancelId) {
      return;
    }
    setCancelling(true);
    try {
      await cancelOrder(confirmCancelId, cancelReason);
      toast.success(t('orders.toast.cancelled'));
      setConfirmCancelId(null);
      setCancelReason('');
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('ORDER_CANNOT_CANCEL')) {
        toast.error(t('orders.toast.cannotCancel'));
      } else {
        toast.error(t('orders.toast.cancelFailed'));
      }
    } finally {
      setCancelling(false);
    }
  };

  const handleRefresh = () => {
    if (currentRestaurant?.id) {
      void fetchOrders(currentRestaurant.id);
    }
  };

  const handleOrderCreated = () => {
    if (currentRestaurant?.id) {
      void fetchOrders(currentRestaurant.id);
    }
  };

  // Client-side active count for the filter button
  const getTabCount = (status: OrderFilterStatus): number | undefined => {
    return statusCounts[status];
  };

  const selectedDateLabel = t(
    DATE_RANGE_OPTIONS.find((opt) => opt.value === filters.dateRange)?.tKey ?? 'orders.today'
  );
  const selectedTypeLabel = t(
    ORDER_TYPE_OPTIONS.find((opt) => opt.value === filters.orderType)?.tKey ?? 'orders.allTypes'
  );
  const selectedTableLabel =
    filters.tableId && tableNumberMap.get(filters.tableId)
      ? `${t('orders.table')} ${tableNumberMap.get(filters.tableId)}`
      : t('orders.allTables');

  if (!currentRestaurant) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <AlertCircle className="h-12 w-12 text-gray-400 mx-auto mb-4" />
          <p className="text-gray-500">{t('common.pleaseSelectRestaurant')}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div>
          <h1 className={pageTitleClass}>{t('orders.title')}</h1>
          <p className={pageSubtitleClass}>{t('orders.subtitle')}</p>
          {lastFetchedAt && (
            <p className="text-xs text-gray-400 mt-0.5">
              -- {t('orders.updatedAt', { time: lastFetchedAt.toLocaleTimeString() })}
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start">
          <ResponsiveButton
            onClick={() => {
              setShowCreateModal(true);
            }}
            label={t('orders.newOrder')}
            icon={<Plus className="w-4 h-4" />}
            className="bg-amber-600 hover:bg-amber-700 text-white"
          />
          <RefreshButton
            onClick={handleRefresh}
            disabled={loading}
            label={t('common.refresh')}
            spinning={loading}
          />
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap gap-2 sm:hidden">
          <button
            type="button"
            onClick={() => {
              setShowMobileFilters(true);
            }}
            className="inline-flex min-h-11 items-center gap-2 rounded-2xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 shadow-sm"
          >
            <Calendar className="h-4 w-4 text-amber-600" />
            <span>{selectedDateLabel}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setShowMobileFilters(true);
            }}
            className="inline-flex min-h-11 items-center gap-2 rounded-2xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 shadow-sm"
          >
            <UtensilsCrossed className="h-4 w-4 text-amber-600" />
            <span>{selectedTypeLabel}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setShowMobileFilters(true);
            }}
            className="inline-flex min-h-11 items-center gap-2 rounded-2xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 shadow-sm"
          >
            <Table2 className="h-4 w-4 text-amber-600" />
            <span>{selectedTableLabel}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setShowMobileFilters(true);
            }}
            className="inline-flex min-h-11 items-center gap-2 rounded-2xl border border-gray-200 bg-gray-50 px-4 py-2.5 text-sm font-medium text-gray-700 shadow-sm"
          >
            <SlidersHorizontal className="h-4 w-4" />
            <span>{t('common.filters')}</span>
          </button>
        </div>
        <div className="hidden sm:flex sm:flex-wrap gap-3 items-center">
          <div className="flex shrink-0 items-center gap-1.5">
            <span className="whitespace-nowrap text-sm text-gray-500">
              {t('orders.filterDate')}
            </span>
            <Select
              className="py-1.5"
              value={filters.dateRange}
              onChange={(e) => {
                setFilters({ dateRange: e.target.value as OrderDateRangeFilter });
              }}
            >
              {DATE_RANGE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {t(opt.tKey)}
                </option>
              ))}
            </Select>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <span className="whitespace-nowrap text-sm text-gray-500">
              {t('orders.filterType')}
            </span>
            <Select
              className="py-1.5"
              value={filters.orderType}
              onChange={(e) => {
                setFilters({ orderType: e.target.value as OrderTypeFilter });
              }}
            >
              {ORDER_TYPE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {t(opt.tKey)}
                </option>
              ))}
            </Select>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <span className="whitespace-nowrap text-sm text-gray-500">
              {t('orders.filterTable')}
            </span>
            <Select
              className="py-1.5"
              value={filters.tableId ?? ''}
              onChange={(e) => {
                setFilters({ tableId: e.target.value || undefined });
              }}
            >
              <option value="">{t('orders.allTables')}</option>
              {tables
                .slice()
                .sort((a, b) => a.tableNumber - b.tableNumber)
                .map((t_) => (
                  <option key={t_.id} value={t_.id}>
                    {t('orders.table')} {t_.tableNumber}
                  </option>
                ))}
            </Select>
          </div>
        </div>
        <ResponsiveActionBar
          title={t('orders.title')}
          moreLabel={t('common.more')}
          visibleCount={4}
          items={STATUS_FILTER_OPTIONS.map((opt) => ({
            id: opt.value,
            label: t(opt.tKey),
            badge: getTabCount(opt.value),
            selected: filters.status === opt.value,
            onSelect: () => {
              setFilters({ status: opt.value });
            },
          }))}
        />
      </div>

      <MobileBottomSheet
        open={showMobileFilters}
        title={t('common.filters')}
        onClose={() => {
          setShowMobileFilters(false);
        }}
      >
        <div className="space-y-4">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-gray-700">
              {t('orders.filterDate')}
            </label>
            <Select
              value={filters.dateRange}
              onChange={(e) => {
                setFilters({ dateRange: e.target.value as OrderDateRangeFilter });
              }}
            >
              {DATE_RANGE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {t(opt.tKey)}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-gray-700">
              {t('orders.filterType')}
            </label>
            <Select
              value={filters.orderType}
              onChange={(e) => {
                setFilters({ orderType: e.target.value as OrderTypeFilter });
              }}
            >
              {ORDER_TYPE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {t(opt.tKey)}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-gray-700">
              {t('orders.filterTable')}
            </label>
            <Select
              value={filters.tableId ?? ''}
              onChange={(e) => {
                setFilters({ tableId: e.target.value || undefined });
              }}
            >
              <option value="">{t('orders.allTables')}</option>
              {tables
                .slice()
                .sort((a, b) => a.tableNumber - b.tableNumber)
                .map((t_) => (
                  <option key={t_.id} value={t_.id}>
                    {t('orders.table')} {t_.tableNumber}
                  </option>
                ))}
            </Select>
          </div>
          <Button
            className="w-full"
            onClick={() => {
              setShowMobileFilters(false);
            }}
          >
            {t('common.done')}
          </Button>
        </div>
      </MobileBottomSheet>

      {/* Error display */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-md p-4 flex items-center gap-2 text-red-700">
          <AlertCircle className="h-5 w-5" />
          {error}
          <Button variant="ghost" size="sm" onClick={clearError} className="ml-auto text-red-700">
            {t('common.cancel')}
          </Button>
        </div>
      )}

      {/* Loading state */}
      {loading && orders.length === 0 && (
        <div className="flex items-center justify-center h-48">
          <Loader2 className="h-8 w-8 animate-spin text-primary-500" />
        </div>
      )}

      {/* Empty state */}
      {!loading && orders.length === 0 && (
        <Card className="py-12 text-center">
          <ShoppingCart className="h-16 w-16 mx-auto text-gray-300 mb-4" />
          <p className="text-xl font-medium text-gray-600">{t('orders.noOrders')}</p>
          <p className="text-gray-500 mt-1">
            {filters.status === 'ALL'
              ? t('orders.noOrdersDesc')
              : t('orders.noStatusOrders', { status: t(`orders.${filters.status.toLowerCase()}`) })}
          </p>
        </Card>
      )}

      {/* Orders Grid */}
      {orders.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {orders.map((order) => {
            const isUpdating = updatingOrders.has(order.id);

            return (
              <Card key={order.id} className="hover:shadow-md transition-shadow">
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <p className="font-mono font-bold text-gray-900">#{order.orderNumber}</p>
                    {order.tableId && (
                      <p className="text-sm text-gray-500">
                        {t('orders.table')} {tableNumberMap.get(order.tableId) ?? '—'}
                      </p>
                    )}
                    <p className="text-xs text-gray-400">
                      {t(ORDER_TYPE_KEY[order.type] ?? order.type)}
                    </p>
                  </div>
                  <OrderStatusBadge status={order.status} />
                </div>

                <div className="flex items-end justify-between mb-4">
                  <p className="text-xs text-gray-400">
                    {t('orders.createOrder.itemCount', { count: order.items.length || 0 })}
                  </p>
                  <p className="text-xl font-extrabold text-gray-900">
                    {formatCurrency(order.total)}
                  </p>
                </div>

                {/* Action buttons */}
                <div className="pt-3 border-t border-gray-100 flex items-center gap-2">
                  {/* View */}
                  <button
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold text-gray-600 bg-gray-50 hover:bg-gray-100 border border-gray-200 transition-all"
                    onClick={() => {
                      setSelectedOrder(order);
                    }}
                  >
                    <Eye className="h-3.5 w-3.5" />
                    {t('orders.view')}
                  </button>

                  {/* Status progression */}
                  {order.status === 'PENDING' && (
                    <button
                      className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 disabled:opacity-50 transition-all"
                      onClick={() => handleUpdateStatus(order.id, 'CONFIRMED')}
                      disabled={isUpdating}
                    >
                      {isUpdating ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        t('orders.confirmed')
                      )}
                    </button>
                  )}
                  {order.status === 'CONFIRMED' && (
                    <button
                      className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold text-purple-700 bg-purple-50 hover:bg-purple-100 border border-purple-200 disabled:opacity-50 transition-all"
                      onClick={() => handleUpdateStatus(order.id, 'PREPARING')}
                      disabled={isUpdating}
                    >
                      {isUpdating ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        t('orders.preparing')
                      )}
                    </button>
                  )}
                  {order.status === 'READY' && (
                    <button
                      className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 disabled:opacity-50 transition-all"
                      onClick={() => handleUpdateStatus(order.id, 'SERVED')}
                      disabled={isUpdating}
                    >
                      {isUpdating ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        t('orders.served')
                      )}
                    </button>
                  )}
                  {order.status === 'SERVED' && (
                    <button
                      className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200 disabled:opacity-50 transition-all"
                      onClick={() => handleUpdateStatus(order.id, 'COMPLETED')}
                      disabled={isUpdating}
                    >
                      {isUpdating ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        t('orders.completed')
                      )}
                    </button>
                  )}

                  {/* Cancel */}
                  {canCancelOrder(order.status, isStaff) && (
                    <button
                      className="inline-flex items-center justify-center w-8 h-8 rounded-xl text-red-500 bg-red-50 hover:bg-red-100 border border-red-200 disabled:opacity-50 transition-all flex-shrink-0"
                      onClick={() => {
                        setConfirmCancelId(order.id);
                      }}
                      disabled={isUpdating}
                      title={t('orders.cancel')}
                    >
                      <XCircle className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {totalOrders > 0 &&
        (() => {
          const totalPages = Math.ceil(totalOrders / filters.pageSize);
          const from = (filters.page - 1) * filters.pageSize + 1;
          const to = Math.min(filters.page * filters.pageSize, totalOrders);
          return (
            <div className="flex items-center justify-between border-t border-gray-200 pt-4">
              <p className="text-sm text-gray-500">
                {t('orders.showing', { from, to, total: totalOrders })}
              </p>
              {totalPages > 1 && (
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setPage(filters.page - 1);
                    }}
                    disabled={filters.page <= 1}
                  >
                    <ChevronLeft className="h-4 w-4 mr-1" />
                    {t('orders.previous')}
                  </Button>
                  <span className="text-sm text-gray-600">
                    {t('orders.pageOf', { page: filters.page, total: totalPages })}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setPage(filters.page + 1);
                    }}
                    disabled={filters.page >= totalPages}
                  >
                    {t('orders.next')}
                    <ChevronRight className="h-4 w-4 ml-1" />
                  </Button>
                </div>
              )}
            </div>
          );
        })()}

      {/* Create Order Modal */}
      <CreateOrderModal
        open={showCreateModal}
        onClose={() => {
          setShowCreateModal(false);
        }}
        onCreated={handleOrderCreated}
      />

      {/* Order Detail Modal -- reads from store, refreshes on open */}
      <OrderDetailModal />

      {/* Cancel Order Confirm Dialog */}
      {confirmCancelId !== null &&
        (() => {
          const order = orders.find((o) => o.id === confirmCancelId);
          return (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
              <div className="bg-white rounded-xl shadow-xl w-full max-w-sm p-6 space-y-4">
                <h3 className="text-lg font-semibold text-gray-900">
                  {t('orders.cancelConfirmTitle')}
                </h3>
                <p className="text-sm text-gray-600">
                  {t('orders.cancelConfirmDesc', { number: order?.orderNumber ?? '' })}
                </p>
                <textarea
                  value={cancelReason}
                  onChange={(e) => {
                    setCancelReason(e.target.value);
                  }}
                  placeholder={t('orders.cancelReasonPlaceholder')}
                  rows={2}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-red-400 resize-none"
                />
                <div className="flex gap-3">
                  <Button
                    variant="outline"
                    className="flex-1"
                    onClick={() => {
                      setConfirmCancelId(null);
                      setCancelReason('');
                    }}
                    disabled={cancelling}
                  >
                    {t('common.back')}
                  </Button>
                  <Button
                    className="flex-1 bg-red-600 hover:bg-red-700 text-white"
                    onClick={handleCancelConfirm}
                    disabled={cancelling}
                  >
                    {cancelling ? <Loader2 className="h-4 w-4 animate-spin" /> : t('orders.cancel')}
                  </Button>
                </div>
              </div>
            </div>
          );
        })()}
    </div>
  );
}
