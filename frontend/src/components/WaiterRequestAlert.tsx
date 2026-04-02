import { useNotificationStore } from '@/store/notificationStore';
import { Button } from '@/components/ui/Button';
import { Bell, X } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import toast from 'react-hot-toast';

export function WaiterRequestAlert() {
  const { waiterRequests, acknowledgeWaiterRequest } = useNotificationStore();

  if (waiterRequests.length === 0) {return null;}

  const handleDismiss = async (id: string) => {
    try {
      await acknowledgeWaiterRequest(id);
    } catch {
      toast.error('Failed to acknowledge waiter request');
    }
  };

  return (
    <div>
      <div className="bg-blue-50 border-2 border-blue-400 rounded-2xl shadow-lg overflow-hidden">
        <div className="bg-blue-500 px-4 py-2 flex items-center justify-between">
          <div className="flex items-center gap-2 text-white">
            <Bell className="w-5 h-5" />
            <span className="font-bold">
              Waiter Requests ({waiterRequests.length})
            </span>
          </div>
        </div>

        <div className="max-h-96 overflow-y-auto">
          {waiterRequests.map((req) => (
            <div
              key={req.id}
              className="px-4 py-3 border-b border-blue-200 last:border-0"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1">
                  <p className="font-bold text-gray-900">
                    {req.tableNumber
                      ? `Table ${req.tableNumber}`
                      : 'Unknown Table'}
                  </p>
                  <p className="text-sm text-gray-700 mt-0.5 capitalize">
                    {req.type === 'assistance' ? 'Needs assistance' : req.type}
                  </p>
                  <p className="text-xs text-blue-700 mt-1">
                    {formatDistanceToNow(new Date(req.requestedAt), {
                      addSuffix: true,
                    })}
                  </p>
                </div>

                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => { void handleDismiss(req.id); }}
                  className="shrink-0 text-gray-500 hover:bg-gray-100"
                  title="Acknowledge"
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
