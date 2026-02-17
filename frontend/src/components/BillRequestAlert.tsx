import { useNotificationStore } from '@/store/notificationStore';
import { Button } from '@/components/ui/Button';
import { Receipt, Check } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import toast from 'react-hot-toast';

export function BillRequestAlert() {
  const { billRequests, acknowledgeBillRequest } = useNotificationStore();

  if (billRequests.length === 0) return null;

  const handleAcknowledge = async (orderId: string) => {
    try {
      await acknowledgeBillRequest(orderId);
      toast.success('Bill request acknowledged');
    } catch {
      toast.error('Failed to acknowledge');
    }
  };

  return (
    <div className="fixed top-20 right-4 z-50 w-96 max-w-[calc(100vw-2rem)]">
      <div className="bg-amber-50 border-2 border-amber-400 rounded-2xl shadow-lg overflow-hidden">
        {/* Header */}
        <div className="bg-amber-500 px-4 py-2 flex items-center justify-between">
          <div className="flex items-center gap-2 text-white">
            <Receipt className="w-5 h-5" />
            <span className="font-bold">
              Bill Requests ({billRequests.length})
            </span>
          </div>
        </div>

        {/* Requests list */}
        <div className="max-h-96 overflow-y-auto">
          {billRequests.map((req) => (
            <div
              key={req.orderId}
              className="px-4 py-3 border-b border-amber-200 last:border-0"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1">
                  <p className="font-bold text-gray-900">
                    {req.tableNumber
                      ? `Table ${req.tableNumber}`
                      : `Order #${req.orderNumber}`}
                  </p>
                  <p className="text-sm text-gray-700 mt-0.5">
                    Total: {(req.totalAmount / 100).toFixed(2)}
                  </p>
                  <p className="text-xs text-amber-700 mt-1">
                    {formatDistanceToNow(new Date(req.requestedAt), {
                      addSuffix: true,
                    })}
                  </p>
                </div>

                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => { void handleAcknowledge(req.orderId); }}
                  className="shrink-0 text-green-700 hover:bg-green-100"
                  title="Acknowledge"
                >
                  <Check className="w-4 h-4" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
