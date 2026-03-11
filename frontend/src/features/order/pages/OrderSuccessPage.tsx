import { useState, useEffect, useRef } from 'react';
import { useParams, useSearchParams, useNavigate } from 'react-router-dom';
import { CheckCircle, Receipt, UtensilsCrossed, Plus, MessageSquareWarning } from 'lucide-react';
import { publicService } from '@/services/publicService';
import { useCustomerOrderStore } from '../store/customerOrderStore';
import { CustomerClaimForm } from '@/features/claims/components/CustomerClaimForm';
import toast from 'react-hot-toast';

export default function OrderSuccessPage() {
  const { slug, tableId } = useParams<{ slug: string; tableId: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const orderId = searchParams.get('orderId');
  const tableInfo = useCustomerOrderStore((s) => s.tableInfo);
  const [requestingBill, setRequestingBill] = useState(false);
  const [billRequested, setBillRequested] = useState(false);
  const [billAcknowledged, setBillAcknowledged] = useState(false);
  const [showClaimForm, setShowClaimForm] = useState(false);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const handleRequestBill = async () => {
    if (!orderId) {
      toast.error('No active order found');
      return;
    }
    setRequestingBill(true);
    try {
      await publicService.requestBill(orderId);
      setBillRequested(true);
      toast.success('Bill requested. Staff will bring it shortly.');
    } catch {
      toast.error('Failed to request bill');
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
          toast.success('Staff is on the way with your bill!');
        }
      } catch {
        // Silently ignore polling errors
      }
    };

    // Check immediately, then poll every 5 seconds
    void checkStatus();
    pollRef.current = setInterval(() => { void checkStatus(); }, 5000);

    return () => {
      if (pollRef.current) {
        clearInterval(pollRef.current);
        pollRef.current = null;
      }
    };
  }, [orderId, billRequested, billAcknowledged]);

  const steps = [
    { label: 'Order Received', icon: CheckCircle, done: true },
    { label: 'Preparing', icon: UtensilsCrossed, done: false },
    { label: 'Ready', icon: UtensilsCrossed, done: false },
  ];

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <div className="max-w-sm w-full space-y-6">
        {/* Success hero */}
        <div className="text-center">
          <div className="flex justify-center mb-4">
            <div className="h-20 w-20 rounded-full bg-green-100 flex items-center justify-center">
              <CheckCircle className="h-10 w-10 text-green-500" />
            </div>
          </div>
          <h1 className="text-2xl font-bold text-gray-900">Order Placed!</h1>
          <p className="mt-1 text-gray-500">
            Your order has been sent to the kitchen
          </p>
        </div>

        {/* Order details card */}
        <div className="bg-white rounded-xl p-4 shadow-sm border border-gray-100 space-y-3">
          {orderId && (
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Order ID</span>
              <span className="font-medium text-gray-900 font-mono">
                #{orderId.slice(0, 8)}
              </span>
            </div>
          )}
          {tableInfo && (
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Table</span>
              <span className="font-medium text-gray-900">
                Table {tableInfo.tableNumber}
              </span>
            </div>
          )}
        </div>

        {/* Progress steps */}
        <div className="bg-white rounded-xl p-4 shadow-sm border border-gray-100">
          <div className="flex items-center justify-between">
            {steps.map((step, i) => (
              <div key={step.label} className="flex items-center flex-1">
                <div className="flex flex-col items-center flex-1">
                  <div
                    className={`h-10 w-10 rounded-full flex items-center justify-center text-sm font-medium ${
                      step.done
                        ? 'bg-green-500 text-white'
                        : 'bg-gray-100 text-gray-400'
                    }`}
                  >
                    {i + 1}
                  </div>
                  <span className={`text-xs mt-1.5 text-center ${
                    step.done ? 'text-green-600 font-medium' : 'text-gray-400'
                  }`}>
                    {step.label}
                  </span>
                </div>
                {i < steps.length - 1 && (
                  <div className={`w-full h-0.5 -mt-5 mx-1 ${
                    step.done ? 'bg-green-300' : 'bg-gray-200'
                  }`} />
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Primary Actions */}
        <div className="space-y-3">
          {/* Request Bill - prominent CTA */}
          {orderId && (
            <button
              onClick={() => { void handleRequestBill(); }}
              disabled={requestingBill || billRequested}
              className={`w-full flex items-center justify-center gap-3 py-4 px-4 rounded-xl text-base font-semibold transition-all active:scale-[0.98] ${
                billAcknowledged
                  ? 'bg-green-500 text-white'
                  : billRequested
                    ? 'bg-amber-100 text-amber-700 border-2 border-amber-300'
                    : 'bg-amber-500 hover:bg-amber-600 text-white shadow-lg shadow-amber-500/25'
              } disabled:opacity-70`}
            >
              <Receipt className="w-5 h-5" />
              {billAcknowledged
                ? 'Bill Is On The Way!'
                : billRequested
                  ? 'Bill Requested — Staff Notified'
                  : requestingBill
                    ? 'Requesting...'
                    : 'Request Bill'}
            </button>
          )}

          {billRequested && !billAcknowledged && (
            <p className="text-center text-sm text-gray-500">
              A staff member will bring your bill shortly
            </p>
          )}

          {/* Add more items */}
          <button
            onClick={() => {
              navigate(`/order/${slug}/${tableId}`);
            }}
            className="w-full flex items-center justify-center gap-2 py-3.5 px-4 rounded-xl text-base font-medium bg-white border-2 border-gray-200 text-gray-700 hover:bg-gray-50 transition-all active:scale-[0.98]"
          >
            <Plus className="w-5 h-5" />
            Add More Items
          </button>

          {/* Feedback */}
          <button
            onClick={() => { setShowClaimForm(true); }}
            className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl text-sm font-medium text-gray-500 hover:text-gray-700 hover:bg-gray-100 transition-all"
          >
            <MessageSquareWarning className="w-4 h-4" />
            Report an Issue or Give Feedback
          </button>
        </div>
      </div>

      {/* Claim/Feedback Form */}
      {showClaimForm && tableInfo && (
        <CustomerClaimForm
          restaurantId={tableInfo.restaurantId}
          orderId={orderId ?? undefined}
          restaurantSlug={slug}
          onClose={() => { setShowClaimForm(false); }}
        />
      )}
    </div>
  );
}
