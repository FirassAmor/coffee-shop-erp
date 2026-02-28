import { useState, useEffect, useRef } from 'react';
import { useParams, useSearchParams, useNavigate } from 'react-router-dom';
import { CheckCircle, Receipt } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { publicService } from '@/services/publicService';
import { useCustomerOrderStore } from '../store/customerOrderStore';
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
    { label: 'Order Received', active: true },
    { label: 'Preparing', active: false },
    { label: 'Delivered', active: false },
  ];

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <div className="max-w-sm w-full text-center space-y-6">
        {/* Success icon */}
        <div className="flex justify-center">
          <div className="h-20 w-20 rounded-full bg-green-100 flex items-center justify-center">
            <CheckCircle className="h-10 w-10 text-green-500" />
          </div>
        </div>

        <div>
          <h1 className="text-2xl font-bold text-gray-900">Order Placed!</h1>
          <p className="mt-1 text-gray-600">
            Your order has been sent to the kitchen
          </p>
        </div>

        {/* Order details */}
        <div className="bg-white rounded-xl p-4 shadow-sm border border-gray-100 text-left space-y-2">
          {orderId && (
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Order ID</span>
              <span className="font-medium text-gray-900">
                {orderId.slice(0, 8)}...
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
        <div className="flex items-center justify-center gap-2">
          {steps.map((step, i) => (
            <div key={step.label} className="flex items-center gap-2">
              <div className="flex flex-col items-center">
                <div
                  className={`h-8 w-8 rounded-full flex items-center justify-center text-sm font-medium ${
                    step.active
                      ? 'bg-green-500 text-white'
                      : 'bg-gray-200 text-gray-500'
                  }`}
                >
                  {i + 1}
                </div>
                <span className="text-xs text-gray-500 mt-1">{step.label}</span>
              </div>
              {i < steps.length - 1 && (
                <div className="w-8 h-0.5 bg-gray-200 mb-5" />
              )}
            </div>
          ))}
        </div>

        {/* Actions */}
        <div className="space-y-3">
          <Button
            onClick={() => {
              navigate(`/order/${slug}/${tableId}`);
            }}
            className="w-full"
          >
            Add More Items
          </Button>

          {orderId && (
            <Button
              onClick={() => { void handleRequestBill(); }}
              disabled={requestingBill || billRequested}
              variant={billRequested ? 'secondary' : 'outline'}
              className="w-full"
            >
              <Receipt className="w-5 h-5 mr-2" />
              {billAcknowledged
                ? 'Bill On The Way'
                : billRequested
                  ? 'Bill Requested'
                  : requestingBill
                    ? 'Requesting...'
                    : 'Request Bill'}
            </Button>
          )}

          {billRequested && (
            <p className="text-center text-sm text-gray-500">
              {billAcknowledged
                ? 'Staff is on the way with your bill!'
                : 'A staff member will bring your bill shortly'}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
