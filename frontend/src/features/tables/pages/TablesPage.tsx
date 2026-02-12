import { useEffect, useState, useCallback } from 'react';
import { QrCode, Users, Plus, Loader2, AlertCircle, Trash2, Download } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { useTableStore } from '@/store/tableStore';
import { useRestaurantStore } from '@/store/restaurantStore';
import type { Table, TableStatus } from '@/types';

const statusConfig: Record<TableStatus, { label: string; color: string }> = {
  available: { label: 'Available', color: 'bg-green-100 text-green-800 border-green-200' },
  occupied: { label: 'Occupied', color: 'bg-red-100 text-red-800 border-red-200' },
  reserved: { label: 'Reserved', color: 'bg-yellow-100 text-yellow-800 border-yellow-200' },
  cleaning: { label: 'Cleaning', color: 'bg-gray-100 text-gray-800 border-gray-200' },
  out_of_service: { label: 'Out of Service', color: 'bg-orange-100 text-orange-800 border-orange-200' },
};

interface AddTableModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (tableNumber: number, capacity: number) => Promise<void>;
  isLoading: boolean;
}

function AddTableModal({ isOpen, onClose, onSubmit, isLoading }: AddTableModalProps) {
  const [tableNumber, setTableNumber] = useState('');
  const [capacity, setCapacity] = useState('4');
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const num = parseInt(tableNumber, 10);
    const cap = parseInt(capacity, 10);

    if (isNaN(num) || num < 1) {
      setError('Please enter a valid table number');
      return;
    }
    if (isNaN(cap) || cap < 1) {
      setError('Please enter a valid capacity');
      return;
    }

    try {
      await onSubmit(num, cap);
      setTableNumber('');
      setCapacity('4');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create table');
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-md p-6">
        <h2 className="text-xl font-bold mb-4">Add New Table</h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Table Number
            </label>
            <input
              type="number"
              min="1"
              value={tableNumber}
              onChange={(e) => setTableNumber(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
              placeholder="Enter table number"
              disabled={isLoading}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Capacity (seats)
            </label>
            <select
              value={capacity}
              onChange={(e) => setCapacity(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
              disabled={isLoading}
            >
              <option value="2">2 seats</option>
              <option value="4">4 seats</option>
              <option value="6">6 seats</option>
              <option value="8">8 seats</option>
              <option value="10">10 seats</option>
            </select>
          </div>
          {error && (
            <div className="text-red-600 text-sm flex items-center gap-1">
              <AlertCircle className="h-4 w-4" />
              {error}
            </div>
          )}
          <div className="flex gap-3 justify-end">
            <Button type="button" variant="outline" onClick={onClose} disabled={isLoading}>
              Cancel
            </Button>
            <Button type="submit" disabled={isLoading}>
              {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              Add Table
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface TableDetailsModalProps {
  table: Table | null;
  isOpen: boolean;
  onClose: () => void;
  onUpdateStatus: (id: string, status: TableStatus) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onDownloadQRCode: (id: string) => Promise<void>;
  isLoading: boolean;
  isDownloading: boolean;
}

function TableDetailsModal({ table, isOpen, onClose, onUpdateStatus, onDelete, onDownloadQRCode, isLoading, isDownloading }: TableDetailsModalProps) {
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  if (!isOpen || !table) return null;

  const handleStatusChange = async (status: TableStatus) => {
    await onUpdateStatus(table.id, status);
  };

  const handleDelete = async () => {
    await onDelete(table.id);
    setShowDeleteConfirm(false);
    onClose();
  };

  const handleDownloadQR = async () => {
    await onDownloadQRCode(table.id);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-md p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-bold">Table {table.tableNumber}</h2>
          <Button variant="ghost" size="sm" onClick={onClose}>
            ×
          </Button>
        </div>

        <div className="space-y-4">
          <div className="flex items-center gap-2 text-gray-600">
            <Users className="h-5 w-5" />
            <span>Capacity: {table.capacity} seats</span>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Change Status
            </label>
            <div className="grid grid-cols-2 gap-2">
              {(Object.keys(statusConfig) as TableStatus[]).map((status) => (
                <button
                  key={status}
                  onClick={() => handleStatusChange(status)}
                  disabled={isLoading || table.status === status}
                  className={`px-3 py-2 rounded-md text-sm font-medium border transition-colors ${
                    table.status === status
                      ? statusConfig[status].color + ' ring-2 ring-offset-1 ring-primary-500'
                      : 'bg-gray-50 hover:bg-gray-100 border-gray-200'
                  } disabled:opacity-50`}
                >
                  {statusConfig[status].label}
                </button>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              QR Code
            </label>
            <Button
              variant="outline"
              onClick={handleDownloadQR}
              disabled={isDownloading}
              className="w-full"
            >
              {isDownloading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Download className="h-4 w-4" />
              )}
              Download QR Code
            </Button>
          </div>

          <div className="pt-4 border-t flex justify-between">
            {!showDeleteConfirm ? (
              <Button
                variant="outline"
                onClick={() => setShowDeleteConfirm(true)}
                className="text-red-600 border-red-200 hover:bg-red-50"
              >
                <Trash2 className="h-4 w-4" />
                Delete Table
              </Button>
            ) : (
              <div className="flex gap-2">
                <Button variant="outline" onClick={() => setShowDeleteConfirm(false)}>
                  Cancel
                </Button>
                <Button
                  onClick={handleDelete}
                  disabled={isLoading}
                  className="bg-red-600 hover:bg-red-700"
                >
                  {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Confirm Delete'}
                </Button>
              </div>
            )}
            <Button variant="outline" onClick={onClose}>
              Close
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function TablesPage() {
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [selectedTable, setSelectedTable] = useState<Table | null>(null);
  const [isDetailsModalOpen, setIsDetailsModalOpen] = useState(false);

  const { tables, isLoading, isDownloading, error, fetchTables, createTable, updateTableStatus, deleteTable, downloadQRCode, downloadAllQRCodes } = useTableStore();
  const { currentRestaurant } = useRestaurantStore();

  // Fetch tables on mount
  useEffect(() => {
    if (currentRestaurant?.id) {
      fetchTables(currentRestaurant.id);
    }
  }, [currentRestaurant?.id, fetchTables]);

  // Calculate status counts
  const statusCounts = tables.reduce(
    (acc, table) => {
      acc[table.status] = (acc[table.status] || 0) + 1;
      return acc;
    },
    {} as Record<TableStatus, number>
  );

  const handleAddTable = useCallback(
    async (tableNumber: number, capacity: number) => {
      if (!currentRestaurant?.id) {
        throw new Error('No restaurant selected');
      }
      await createTable({ restaurantId: currentRestaurant.id, tableNumber, capacity });
    },
    [currentRestaurant?.id, createTable]
  );

  const handleTableClick = (table: Table) => {
    setSelectedTable(table);
    setIsDetailsModalOpen(true);
  };

  const handleUpdateStatus = async (id: string, status: TableStatus) => {
    await updateTableStatus(id, status);
  };

  const handleDeleteTable = async (id: string) => {
    await deleteTable(id);
  };

  const handleDownloadAllQRCodes = async () => {
    if (!currentRestaurant) {
      return;
    }
    try {
      await downloadAllQRCodes(currentRestaurant.id);
    } catch (err) {
      // Error is handled by the store
    }
  };

  const handleDownloadQRCode = async (tableId: string) => {
    try {
      await downloadQRCode(tableId);
    } catch (err) {
      // Error is handled by the store
    }
  };

  if (!currentRestaurant) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <AlertCircle className="h-12 w-12 text-gray-400 mx-auto mb-4" />
          <p className="text-gray-500">Please select a restaurant first</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Tables</h1>
          <p className="mt-1 text-gray-500">Manage restaurant tables and QR codes</p>
        </div>
        <Button onClick={() => setIsAddModalOpen(true)}>
          <Plus className="h-4 w-4" />
          Add Table
        </Button>
      </div>

      {/* Error display */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-md p-4 flex items-center gap-2 text-red-700">
          <AlertCircle className="h-5 w-5" />
          {error}
        </div>
      )}

      {/* Status Summary */}
      <div className="flex flex-wrap gap-4">
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded-full bg-green-500" />
          <span className="text-sm text-gray-600">Available ({statusCounts.available || 0})</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded-full bg-red-500" />
          <span className="text-sm text-gray-600">Occupied ({statusCounts.occupied || 0})</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded-full bg-yellow-500" />
          <span className="text-sm text-gray-600">Reserved ({statusCounts.reserved || 0})</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded-full bg-gray-400" />
          <span className="text-sm text-gray-600">Cleaning ({statusCounts.cleaning || 0})</span>
        </div>
      </div>

      {/* Loading state */}
      {isLoading && tables.length === 0 && (
        <div className="flex items-center justify-center h-48">
          <Loader2 className="h-8 w-8 animate-spin text-primary-500" />
        </div>
      )}

      {/* Empty state */}
      {!isLoading && tables.length === 0 && (
        <Card className="text-center py-12">
          <QrCode className="h-12 w-12 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">No tables yet</h3>
          <p className="text-gray-500 mb-4">Get started by adding your first table</p>
          <Button onClick={() => setIsAddModalOpen(true)}>
            <Plus className="h-4 w-4" />
            Add Table
          </Button>
        </Card>
      )}

      {/* Tables Grid */}
      {tables.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {tables.map((table) => {
            const status = statusConfig[table.status] || statusConfig.available;

            return (
              <Card
                key={table.id}
                className={`text-center cursor-pointer hover:shadow-md transition-shadow border-2 ${status.color}`}
                padding="sm"
                onClick={() => handleTableClick(table)}
              >
                <div className="aspect-square flex flex-col items-center justify-center">
                  <span className="text-3xl font-bold text-gray-900">{table.tableNumber}</span>
                  <div className="flex items-center gap-1 mt-2 text-gray-500">
                    <Users className="h-4 w-4" />
                    <span className="text-sm">{table.capacity}</span>
                  </div>
                  <span className="mt-2 text-xs font-medium">{status.label}</span>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Quick Actions */}
      {tables.length > 0 && (
        <Card>
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-semibold text-gray-900">QR Codes</h3>
              <p className="text-sm text-gray-500">Download QR codes for all tables</p>
            </div>
            <Button variant="outline" onClick={handleDownloadAllQRCodes} disabled={isDownloading}>
              {isDownloading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <QrCode className="h-4 w-4" />
              )}
              Download All QR Codes
            </Button>
          </div>
        </Card>
      )}

      {/* Add Table Modal */}
      <AddTableModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onSubmit={handleAddTable}
        isLoading={isLoading}
      />

      {/* Table Details Modal */}
      <TableDetailsModal
        table={selectedTable}
        isOpen={isDetailsModalOpen}
        onClose={() => {
          setIsDetailsModalOpen(false);
          setSelectedTable(null);
        }}
        onUpdateStatus={handleUpdateStatus}
        onDelete={handleDeleteTable}
        onDownloadQRCode={handleDownloadQRCode}
        isLoading={isLoading}
        isDownloading={isDownloading}
      />
    </div>
  );
}
