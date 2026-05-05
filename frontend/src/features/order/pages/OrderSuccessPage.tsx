import { useState, useEffect, useRef } from 'react';
import { useParams, useSearchParams, useNavigate } from 'react-router-dom';
import { CheckCircle, Receipt, UtensilsCrossed, Plus, MessageSquareWarning } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { publicService } from '@/services/publicService';
import { useCustomerOrderStore } from '../store/customerOrderStore';
import { CustomerClaimForm } from '@/features/claims/components/CustomerClaimForm';
import toast from 'react-hot-toast';

export default function OrderSuccessPage() {
  const { slug, tableId } = useParams<{ slug: string; tableId: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const orderId = searchParams.get('orderId');
  const tableInfo = useCustomerOrderStore((s) => s.tableInfo);
  const [requestingBill, setRequestingBill] = useState(false);
  const [billRequested, setBillRequested] = useState(false);
  const [billAcknowledged, setBillAcknowledged] = useState(false);
  const [showClaimForm, setShowClaimForm] = useState(false);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const handleRequestBill = async () => {
    if (!orderId) {
      toast.error(t('customerOrder.toast.noActiveOrder'));
      return;
    }
    setRequestingBill(true);
    try {
      await publicService.requestBill(orderId);
      setBillRequested(true);
      toast.success(t('customerOrder.toast.billRequested'));
    } catch {
      toast.error(t('customerOrder.toast.failedToRequestBill'));
    } finally {
      setRequestingBill(false);
    }
  };

  // Poll for bill acknowledgment when bill is requested but not yet acknowledged
  useEffect(() => {
    if (!orderId || !billRequested || billAcknowledged) {
      return;
    }

    const checkStatus = async () => {
      try {
        const status = await publicService.getBillStatus(orderId);
        if (status.billAcknowledged) {
          setBillAcknowledged(true);
          toast.success(t('customerOrder.toast.staffOnTheWay'));
        }
      } catch {
        // Silently ignore polling errors
      }
    };

    // Check immediately, then poll every 5 seconds
    void checkStatus();
    pollRef.current = setInterval(() => {
      void checkStatus();
    }, 5000);

    return () => {
      if (pollRef.current) {
        clearInterval(pollRef.current);
        pollRef.current = null;
      }
    };
  }, [orderId, billRequested, billAcknowledged, t]);

  const steps = [
    { label: t('customerOrder.success.steps.orderReceived'), icon: CheckCircle, done: true },
    { label: t('customerOrder.success.steps.preparing'), icon: UtensilsCrossed, done: false },
    { label: t('customerOrder.success.steps.ready'), icon: UtensilsCrossed, done: false },
  ];

  return (
    <div className="min-h-screen bg-[#FFF9F3] flex items-center justify-center p-4">
      <div className="max-w-sm w-full space-y-5">
        {/* Success hero */}
        <div className="text-center py-6">
          <div className="relative inline-flex mb-5">
            <div className="h-24 w-24 rounded-full bg-gradient-to-br from-green-400 to-emerald-500 flex items-center justify-center shadow-xl shadow-green-500/25">
              <CheckCircle className="h-12 w-12 text-white" />
            </div>
            <span className="absolute -top-1 -right-1 text-2xl">🎉</span>
          </div>
          <h1 className="text-2xl font-black text-gray-900">
            {t('customerOrder.success.orderPlaced')}
          </h1>
          <p className="mt-1.5 text-sm text-gray-400 leading-relaxed">
            {t('customerOrder.success.sentToKitchen')}
          </p>
        </div>

        {/* Order details card */}
        <div className="bg-white rounded-2xl shadow-[0_2px_12px_rgba(0,0,0,0.06)] border border-gray-100 overflow-hidden">
          <div className="bg-gradient-to-r from-amber-50 to-orange-50 px-4 py-3 border-b border-amber-100">
            <p className="text-xs font-bold text-amber-700 uppercase tracking-wider">
              Order Details
            </p>
          </div>
          <div className="px-4 py-3 space-y-2.5">
            {orderId && (
              <div className="flex justify-between text-sm">
                <span className="text-gray-400">{t('customerOrder.success.orderId')}</span>
                <span className="font-black text-gray-900 font-mono tracking-tight">
                  #{orderId.slice(0, 8).toUpperCase()}
                </span>
              </div>
            )}
            {tableInfo && (
              <div className="flex justify-between text-sm">
                <span className="text-gray-400">{t('customerOrder.success.table')}</span>
                <span className="font-bold text-gray-900">
                  {t('customerOrder.success.tableNumber', { number: tableInfo.tableNumber })}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Progress steps */}
        <div className="bg-white rounded-2xl shadow-[0_2px_12px_rgba(0,0,0,0.06)] border border-gray-100 px-5 py-4">
          <div className="flex items-start">
            {steps.map((step, i) => {
              const Icon = step.icon;
              const isLast = i === steps.length - 1;
              return (
                <div key={step.label} className="flex-1 flex flex-col items-center">
                  <div className="flex items-center w-full">
                    <div
                      className={`h-9 w-9 rounded-full flex items-center justify-center flex-shrink-0 ${
                        step.done
                          ? 'bg-green-500 text-white shadow-sm shadow-green-500/25'
                          : 'bg-gray-100 text-gray-300'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    {!isLast && (
                      <div
                        className={`flex-1 h-0.5 mx-0.5 rounded-full ${
                          step.done ? 'bg-green-300' : 'bg-gray-100'
                        }`}
                      />
                    )}
                  </div>
                  <span
                    className={`text-[10px] mt-1.5 text-center leading-tight font-medium ${
                      step.done ? 'text-green-600' : 'text-gray-300'
                    }`}
                  >
                    {step.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Actions */}
        <div className="space-y-3">
          {/* Request Bill CTA */}
          {orderId && (
            <button
              onClick={() => {
                void handleRequestBill();
              }}
              disabled={requestingBill || billRequested}
              className={`w-full flex items-center justify-center gap-3 py-4 px-4 rounded-2xl text-base font-bold transition-all active:scale-[0.98] ${
                billAcknowledged
                  ? 'bg-green-500 text-white shadow-lg shadow-green-500/20'
                  : billRequested
                    ? 'bg-amber-50 text-amber-700 border-2 border-amber-200'
                    : 'bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white shadow-lg shadow-amber-500/25'
              } disabled:opacity-70`}
            >
              <Receipt className="w-5 h-5" />
              {billAcknowledged
                ? t('customerOrder.success.billIsOnTheWay')
                : billRequested
                  ? t('customerOrder.success.billRequestedStaff')
                  : requestingBill
                    ? t('customerOrder.success.requesting')
                    : t('customerOrder.success.requestBill')}
            </button>
          )}

          {billRequested && !billAcknowledged && (
            <p className="text-center text-xs text-gray-400 -mt-1">
              {t('customerOrder.success.staffBringingBill')}
            </p>
          )}

          {/* Add more items */}
          <button
            onClick={() => {
              navigate(`/order/${slug}/${tableId}`);
            }}
            className="w-full flex items-center justify-center gap-2 py-3.5 rounded-2xl text-sm font-semibold bg-white border-2 border-dashed border-gray-200 text-gray-500 hover:border-amber-300 hover:text-amber-600 hover:bg-amber-50/50 transition-all active:scale-[0.98]"
          >
            <Plus className="w-4 h-4" />
            {t('customerOrder.success.addMoreItems')}
          </button>

          {/* Feedback */}
          <button
            onClick={() => {
              setShowClaimForm(true);
            }}
            className="w-full flex items-center justify-center gap-2 py-3 rounded-2xl text-xs font-medium text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-all"
          >
            <MessageSquareWarning className="w-4 h-4" />
            {t('customerOrder.success.reportIssue')}
          </button>
        </div>
      </div>

      {/* Claim/Feedback Form */}
      {showClaimForm && tableInfo && (
        <CustomerClaimForm
          restaurantId={tableInfo.restaurantId}
          orderId={orderId ?? undefined}
          restaurantSlug={slug}
          onClose={() => {
            setShowClaimForm(false);
          }}
        />
      )}
    </div>
  );
}
