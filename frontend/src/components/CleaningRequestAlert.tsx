import { useNotificationStore } from '@/store/notificationStore';
import { useTableStore } from '@/store/tableStore';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';
import { SprayCan, Check } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import toast from 'react-hot-toast';

export function CleaningRequestAlert() {
  const { t } = useTranslation();
  const { cleaningRequests, removeCleaningRequest } = useNotificationStore();
  const { markTableAsClean } = useTableStore();

  if (cleaningRequests.length === 0) {
    return null;
  }

  const handleMarkClean = async (tableId: string) => {
    try {
      await markTableAsClean(tableId);
      removeCleaningRequest(tableId);
      toast.success(t('cleaningRequest.toast.success'));
    } catch {
      toast.error(t('cleaningRequest.toast.error'));
    }
  };

  return (
    <div>
      <div className="bg-blue-50 border-2 border-blue-400 rounded-2xl shadow-lg overflow-hidden">
        {/* Header */}
        <div className="bg-blue-500 px-4 py-2 flex items-center justify-between">
          <div className="flex items-center gap-2 text-white">
            <SprayCan className="w-5 h-5" />
            <span className="font-bold">
              Tables to Clean ({cleaningRequests.length})
            </span>
          </div>
        </div>

        {/* Requests list */}
        <div className="max-h-96 overflow-y-auto">
          {cleaningRequests.map((req) => (
            <div
              key={req.tableId}
              className="px-4 py-3 border-b border-blue-200 last:border-0"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1">
                  <p className="font-bold text-gray-900">
                    Table {req.tableNumber}
                  </p>
                  {req.location && (
                    <p className="text-sm text-gray-600">{req.location}</p>
                  )}
                  {req.orderTotal > 0 && (
                    <p className="text-sm text-gray-700 mt-0.5">
                      Order total: {(req.orderTotal / 100).toFixed(2)}
                    </p>
                  )}
                  <p className="text-xs text-blue-700 mt-1">
                    {formatDistanceToNow(new Date(req.completedAt), {
                      addSuffix: true,
                    })}
                  </p>
                </div>

                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => { void handleMarkClean(req.tableId); }}
                  className="shrink-0 text-green-700 hover:bg-green-100"
                  title="Mark as clean"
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
