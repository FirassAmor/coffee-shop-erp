import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { X, Users, MapPin, Download, Trash2, Clock, QrCode } from 'lucide-react';
import toast from 'react-hot-toast';
import { Button } from '@/components/ui/Button';
import { TableStatusBadge } from './TableStatusBadge';
import { TableForm } from './TableForm';
import { QRCodeCard } from './QRCodeCard';
import { useTableStore } from '@/store/tableStore';
import { useRestaurantStore } from '@/store/restaurantStore';
import { useOrderStore } from '@/store/orderStore';
import type { Table } from '@/types';

interface TableDetailModalProps {
  table: Table;
  onClose: () => void;
}

function getOccupiedDuration(occupiedAt?: string): string | null {
  if (!occupiedAt) {
    return null;
  }
  const diff = Date.now() - new Date(occupiedAt).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 60) {
    return `${mins}m`;
  }
  const hrs = Math.floor(mins / 60);
  return `${hrs}h ${mins % 60}m`;
}

export function TableDetailModal({ table, onClose }: TableDetailModalProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [isEditing, setIsEditing] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  const {
    updateTableStatus,
    markTableAsClean,
    markTableForCleaning,
    deleteTable,
    updateTable,
    downloadQRCode,
    isDownloading,
  } = useTableStore();
  const { currentRestaurant } = useRestaurantStore();
  const { fetchOrderById } = useOrderStore();
  const slug = currentRestaurant?.slug ?? 'restaurant';
  const orderUrl = `${window.location.origin}/order/${slug}/${table.qrCode}`;

  const handleViewQRCode = () => {
    onClose();
    navigate(`/tables/${table.id}/qr-code`);
  };

  const handleStatusAction = async (action: () => Promise<void>, successMsg: string) => {
    setActionLoading(true);
    try {
      await action();
      toast.success(successMsg);
      onClose();
    } catch {
      toast.error(t('tables.toast.statusError'));
    } finally {
      setActionLoading(false);
    }
  };

  const handleDelete = async () => {
    setActionLoading(true);
    try {
      await deleteTable(table.id);
      toast.success(t('tables.toast.deleted'));
      onClose();
    } catch {
      toast.error(t('tables.toast.deleteError'));
    } finally {
      setActionLoading(false);
    }
  };

  const handleEdit = async (data: { tableNumber: number; capacity: number; location?: string }) => {
    try {
      await updateTable(table.id, {
        tableNumber: data.tableNumber,
        capacity: data.capacity,
        location: data.location,
      });
      toast.success(t('tables.toast.updated'));
      setIsEditing(false);
      onClose();
    } catch {
      toast.error(t('tables.toast.updateError'));
    }
  };

  const handleDownloadQR = async () => {
    try {
      await downloadQRCode(table.id);
      toast.success(t('tables.toast.qrDownloaded'));
    } catch {
      toast.error(t('tables.toast.qrDownloadError'));
    }
  };

  const duration = table.status === 'occupied' ? getOccupiedDuration(table.occupiedAt) : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-xl shadow-xl w-full max-w-md mx-4 max-h-[90vh] overflow-y-auto"
        onClick={(e) => {
          e.stopPropagation();
        }}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b px-6 py-4">
          <div>
            <h2 className="text-xl font-bold text-gray-900">
              {t('tables.tableNumber', { number: table.tableNumber })}
            </h2>
            <TableStatusBadge status={table.status} />
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
            aria-label="Close table details"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="px-6 py-4 space-y-5">
          {isEditing ? (
            <TableForm
              mode="edit"
              initialData={{
                tableNumber: table.tableNumber,
                capacity: table.capacity,
                location: table.location,
              }}
              onSubmit={handleEdit}
              onCancel={() => {
                setIsEditing(false);
              }}
            />
          ) : (
            <>
              {/* Info */}
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-gray-600">
                  <Users className="h-4 w-4" />
                  <span className="text-sm">{t('tables.seats', { count: table.capacity })}</span>
                </div>
                {table.location && (
                  <div className="flex items-center gap-2 text-gray-600">
                    <MapPin className="h-4 w-4" />
                    <span className="text-sm">{table.location}</span>
                  </div>
                )}
                {duration && table.occupiedAt && (
                  <div className="flex items-center gap-2 text-red-600">
                    <Clock className="h-4 w-4" />
                    <span className="text-sm font-medium">
                      {t('tables.occupiedFor', {
                        duration,
                        time: new Date(table.occupiedAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        }),
                      })}
                    </span>
                  </div>
                )}
              </div>

              {/* Status Actions */}
              <div className="space-y-2">
                <p className="text-sm font-medium text-gray-700">{t('common.actions')}</p>

                {table.status === 'cleaning' && (
                  <Button
                    className="w-full bg-green-600 hover:bg-green-700 text-white"
                    onClick={() =>
                      handleStatusAction(
                        () => markTableAsClean(table.id),
                        t('tables.toast.markedAvailable')
                      )
                    }
                    disabled={actionLoading}
                    isLoading={actionLoading}
                  >
                    {t('tables.markCleanAvailable')}
                  </Button>
                )}

                {table.status === 'occupied' && (
                  <>
                    {table.currentOrderId && (
                      <Button
                        variant="outline"
                        className="w-full"
                        onClick={() => {
                          // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
                          void fetchOrderById(table.currentOrderId!);
                          onClose();
                          navigate('/orders');
                        }}
                      >
                        {t('tables.viewCurrentOrder')}
                      </Button>
                    )}
                    <Button
                      variant="outline"
                      className="w-full"
                      onClick={() =>
                        handleStatusAction(
                          () => markTableForCleaning(table.id),
                          t('tables.toast.markedCleaning')
                        )
                      }
                      disabled={actionLoading}
                      isLoading={actionLoading}
                    >
                      {t('tables.markCleaning')}
                    </Button>
                  </>
                )}

                {table.status === 'available' && (
                  <Button
                    variant="outline"
                    className="w-full"
                    onClick={() =>
                      handleStatusAction(
                        () => updateTableStatus(table.id, 'out_of_service'),
                        t('tables.toast.markedOutOfService')
                      )
                    }
                    disabled={actionLoading}
                    isLoading={actionLoading}
                  >
                    {t('tables.markOutOfService')}
                  </Button>
                )}

                {(table.status === 'out_of_service' || table.status === 'reserved') && (
                  <Button
                    className="w-full bg-green-600 hover:bg-green-700 text-white"
                    onClick={() =>
                      handleStatusAction(
                        () => updateTableStatus(table.id, 'available'),
                        t('tables.toast.markedAvailable')
                      )
                    }
                    disabled={actionLoading}
                    isLoading={actionLoading}
                  >
                    {t('tables.markAvailable')}
                  </Button>
                )}
              </div>

              {/* QR Code */}
              <div className="border-t pt-4 space-y-3">
                <div className="flex flex-col items-center gap-3 py-4 bg-gray-50 rounded-2xl">
                  <QRCodeCard table={table} orderUrl={orderUrl} size={140} showActions={false} />
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    className="flex-1"
                    onClick={handleDownloadQR}
                    disabled={isDownloading}
                    isLoading={isDownloading}
                    leftIcon={<Download className="h-4 w-4" />}
                  >
                    {t('tables.download')}
                  </Button>
                  <Button
                    variant="outline"
                    className="flex-1"
                    onClick={handleViewQRCode}
                    leftIcon={<QrCode className="h-4 w-4" />}
                  >
                    {t('tables.manageQR')}
                  </Button>
                </div>
              </div>

              {/* Edit & Delete */}
              <div className="border-t pt-4 flex items-center justify-between">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setIsEditing(true);
                  }}
                >
                  {t('tables.editTable')}
                </Button>

                {!showDeleteConfirm ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-red-600 hover:bg-red-50"
                    onClick={() => {
                      setShowDeleteConfirm(true);
                    }}
                    leftIcon={<Trash2 className="h-4 w-4" />}
                  >
                    {t('common.delete')}
                  </Button>
                ) : (
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setShowDeleteConfirm(false);
                      }}
                    >
                      {t('common.cancel')}
                    </Button>
                    <Button
                      variant="danger"
                      size="sm"
                      onClick={handleDelete}
                      disabled={actionLoading}
                      isLoading={actionLoading}
                    >
                      {t('tables.confirmDelete')}
                    </Button>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
