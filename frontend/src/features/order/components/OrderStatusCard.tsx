import { useState } from 'react';
import { Receipt, ChefHat, Clock, Bell, CheckCircle, XCircle, Loader2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { formatPrice } from '@/utils/format';
import { useRequestBillForOrder, useCancelOrder } from '../hooks/useOrderTracking';
import type { PlacedOrder, PlacedOrderItem, OrderStatus } from '../types';
import { OrderStatusBadge } from './OrderStatusBadge';
import toast from 'react-hot-toast';

interface OrderStatusCardProps {
  order: PlacedOrder;
}

const STEPS: { status: OrderStatus; icon: React.ElementType }[] = [
  { status: 'pending', icon: Clock },
  { status: 'preparing', icon: ChefHat },
  { status: 'ready', icon: Bell },
  { status: 'served', icon: CheckCircle },
];

function toProgressStatus(status: OrderStatus): OrderStatus {
  if (status === 'confirmed') {
    return 'pending';
  }
  return status;
}

const ACTIVE_STATUSES: OrderStatus[] = ['pending', 'confirmed', 'preparing', 'ready', 'served'];

function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

const STATUS_BORDER: Record<OrderStatus, string> = {
  pending: 'border-l-amber-400',
  confirmed: 'border-l-blue-400',
  preparing: 'border-l-orange-400',
  ready: 'border-l-green-500',
  served: 'border-l-teal-400',
  completed: 'border-l-gray-300',
  cancelled: 'border-l-red-400',
};

export function OrderStatusCard({ order }: OrderStatusCardProps) {
  const { t } = useTranslation();
  const requestBillForOrder = useRequestBillForOrder();
  const cancelOrder = useCancelOrder();
  const [requesting, setRequesting] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [cancelReason, setCancelReason] = useState('');

  const canCancel = order.status === 'pending' || order.status === 'confirmed';

  const isActive = ACTIVE_STATUSES.includes(order.status);
  const isFinished = order.status === 'completed' || order.status === 'cancelled';
  const progressStatus = toProgressStatus(order.status);
  const currentStepIndex = STEPS.findIndex((s) => s.status === progressStatus);

  const handleRequestBill = async () => {
    setRequesting(true);
    try {
      await requestBillForOrder(order.id);
      toast.success(t('customerOrder.toast.billRequested'));
    } catch {
      toast.error(t('customerOrder.toast.failedToRequestBill'));
    } finally {
      setRequesting(false);
    }
  };

  const handleCancelConfirm = async () => {
    setCancelling(true);
    try {
      await cancelOrder(order.id, cancelReason);
      setShowCancelModal(false);
      setCancelReason('');
      toast.success(t('customerOrder.toast.orderCancelled'));
    } catch {
      toast.error(t('customerOrder.toast.cancelFailed'));
    } finally {
      setCancelling(false);
    }
  };

  return (
    <div
      className={`bg-white rounded-2xl border-l-4 shadow-[0_2px_12px_rgba(0,0,0,0.06)] overflow-hidden transition-shadow hover:shadow-[0_4px_20px_rgba(0,0,0,0.1)] ${
        order.status === 'ready' ? 'shadow-[0_2px_16px_rgba(34,197,94,0.15)]' : ''
      } ${STATUS_BORDER[order.status]}`}
    >
      {/* Green banner for ready orders */}
      {order.status === 'ready' && (
        <div className="bg-gradient-to-r from-green-500 to-emerald-500 px-4 py-2 flex items-center gap-2">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-white" />
          </span>
          <span className="text-white text-xs font-bold tracking-wide uppercase">
            {t('customerOrder.status.ready')} — {t('customerOrder.orders.comingUp')}
          </span>
        </div>
      )}

      <div className="p-4 space-y-4">
        {/* Header row */}
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="font-black text-gray-900 text-sm tracking-tight">
              #{order.id.slice(0, 8).toUpperCase()}
            </p>
            <p className="text-xs text-gray-400 mt-0.5">{formatTime(order.placedAt)}</p>
            {order.customerName && (
              <p className="text-xs text-gray-500 mt-0.5 font-medium">{order.customerName}</p>
            )}
          </div>
          <OrderStatusBadge status={order.status} />
        </div>

        {/* Progress timeline (active orders only) */}
        {isActive && (
          <div className="flex items-start">
            {STEPS.map((step, i) => {
              const Icon = step.icon;
              const isDone = i < currentStepIndex;
              const isCurrent = i === currentStepIndex;
              const isLast = i === STEPS.length - 1;
              return (
                <div key={step.status} className="flex-1 flex flex-col items-center">
                  <div className="flex items-center w-full">
                    <div
                      className={`flex items-center justify-center h-9 w-9 rounded-full flex-shrink-0 transition-all duration-300 ${
                        isCurrent
                          ? 'bg-amber-500 text-white ring-4 ring-amber-100 scale-110'
                          : isDone
                            ? 'bg-green-500 text-white'
                            : 'bg-gray-100 text-gray-300'
                      }`}
                    >
                      {isDone ? <CheckCircle className="h-4 w-4" /> : <Icon className="h-4 w-4" />}
                    </div>
                    {!isLast && (
                      <div
                        className={`flex-1 h-0.5 mx-0.5 rounded-full transition-colors duration-300 ${
                          isDone ? 'bg-green-400' : 'bg-gray-100'
                        }`}
                      />
                    )}
                  </div>
                  <span
                    className={`text-[10px] mt-1.5 text-center font-medium leading-tight ${
                      isCurrent ? 'text-amber-600' : isDone ? 'text-green-600' : 'text-gray-300'
                    }`}
                  >
                    {t(`customerOrder.progressSteps.${step.status}`)}
                  </span>
                </div>
              );
            })}
          </div>
        )}

        {/* Order items */}
        <div className="space-y-1.5 text-sm bg-gray-50/80 rounded-xl p-3">
          {order.items.map((item: PlacedOrderItem, i: number) => (
            <div key={i} className="flex justify-between items-start gap-2">
              <span className="text-gray-700 flex-1 min-w-0">
                <span className="font-semibold text-gray-900">{item.quantity}×</span> {item.name}
                {item.variant ? <span className="text-gray-400"> · {item.variant}</span> : null}
                {item.options.length > 0 && (
                  <span className="text-gray-400 text-xs block truncate">
                    + {item.options.join(', ')}
                  </span>
                )}
              </span>
              <span className="text-gray-900 font-semibold flex-shrink-0">
                {formatPrice(item.total)}
              </span>
            </div>
          ))}
          <div className="border-t border-gray-200 pt-1.5 flex justify-between font-bold">
            <span className="text-gray-600">{t('customerOrder.cart.total')}</span>
            <span className="text-amber-500 font-black">{formatPrice(order.total)}</span>
          </div>
        </div>

        {/* Cancel button — only while order is still received (pending/confirmed) */}
        {canCancel && (
          <button
            onClick={() => {
              setShowCancelModal(true);
            }}
            disabled={cancelling}
            className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-bold border-2 border-red-200 text-red-500 bg-red-50 hover:bg-red-100 transition-all active:scale-[0.98] disabled:opacity-70"
          >
            <XCircle className="w-4 h-4" />
            {t('customerOrder.orders.cancelOrder')}
          </button>
        )}

        {/* Bill request */}
        {!isFinished && order.status !== 'pending' && order.status !== 'confirmed' && (
          <button
            onClick={() => {
              void handleRequestBill();
            }}
            disabled={order.billRequested || requesting}
            className={`w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-bold transition-all active:scale-[0.98] ${
              order.billAcknowledged
                ? 'bg-green-500 text-white shadow-sm shadow-green-500/20'
                : order.billRequested
                  ? 'bg-amber-50 text-amber-700 border-2 border-amber-200'
                  : 'bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-sm shadow-amber-500/25 hover:shadow-amber-500/40'
            } disabled:opacity-70`}
          >
            {order.billAcknowledged ? (
              <CheckCircle className="w-4 h-4" />
            ) : (
              <Receipt className="w-4 h-4" />
            )}
            {order.billAcknowledged
              ? t('customerOrder.success.billIsOnTheWay')
              : order.billRequested
                ? t('customerOrder.success.billRequestedStaff')
                : requesting
                  ? t('customerOrder.success.requesting')
                  : t('customerOrder.success.requestBill')}
          </button>
        )}

        {/* Cancelled note */}
        {order.status === 'cancelled' && (
          <div className="flex items-center gap-2 text-sm text-red-500 bg-red-50 rounded-xl px-3 py-2">
            <XCircle className="w-4 h-4 flex-shrink-0" />
            <span>{t('customerOrder.orders.cancelledNote')}</span>
          </div>
        )}
      </div>

      {/* Cancel confirmation modal */}
      {showCancelModal && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-4 sm:items-center">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-sm p-6 space-y-4">
            <h3 className="text-lg font-bold text-gray-900">
              {t('customerOrder.cancelConfirmTitle')}
            </h3>
            <p className="text-sm text-gray-600">{t('customerOrder.cancelConfirmDesc')}</p>
            <textarea
              value={cancelReason}
              onChange={(e) => {
                setCancelReason(e.target.value);
              }}
              placeholder={t('customerOrder.cancelReasonPlaceholder')}
              rows={2}
              className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-300 resize-none"
            />
            <div className="flex gap-3">
              <button
                className="flex-1 py-2.5 rounded-xl border-2 border-gray-200 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                onClick={() => {
                  setShowCancelModal(false);
                  setCancelReason('');
                }}
                disabled={cancelling}
              >
                {t('customerOrder.cancelModalBack')}
              </button>
              <button
                className="flex-1 py-2.5 rounded-xl bg-red-500 hover:bg-red-600 text-white text-sm font-semibold disabled:opacity-50 flex items-center justify-center gap-2"
                onClick={() => {
                  void handleCancelConfirm();
                }}
                disabled={cancelling}
              >
                {cancelling ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  t('customerOrder.orders.cancelOrder')
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
