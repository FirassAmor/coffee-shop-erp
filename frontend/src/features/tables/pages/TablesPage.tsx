import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, AlertCircle, QrCode } from 'lucide-react';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import {
  pageHeaderActionsClass,
  pageHeaderLayoutClass,
  pageSubtitleClass,
  pageTitleClass,
} from '../../../components/ui/PageHeader';
import { RefreshButton, ResponsiveButton } from '@/components/ui/ResponsiveButton';
import { useTableStore } from '@/store/tableStore';
import { useRestaurantStore } from '@/store/restaurantStore';
import { OccupancyStatsBar } from '../components/OccupancyStatsBar';
import { TableFilters } from '../components/TableFilters';
import { TableGrid } from '../components/TableGrid';
import { TableDetailModal } from '../components/TableDetailModal';
import { TableForm } from '../components/TableForm';
import type { Table } from '@/types';

export default function TablesPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [selectedTable, setSelectedTable] = useState<Table | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const {
    tables,
    isLoading,
    occupancyStats,
    statsLoading,
    filters,
    error,
    fetchTables,
    fetchStats,
    createTable,
    setFilters,
    startPolling,
    stopPolling,
    clearError,
  } = useTableStore();

  const { currentRestaurant } = useRestaurantStore();

  useEffect(() => {
    if (!currentRestaurant?.id) {
      return;
    }
    void fetchTables(currentRestaurant.id);
    void fetchStats();
    startPolling(currentRestaurant.id, 30000);
    return () => {
      stopPolling();
    };
  }, [currentRestaurant?.id, fetchTables, fetchStats, startPolling, stopPolling]);

  useEffect(() => {
    if (error) {
      toast.error(error);
      clearError();
    }
  }, [error, clearError]);

  const handleRefresh = useCallback(async () => {
    if (!currentRestaurant?.id) {
      return;
    }
    setIsRefreshing(true);
    try {
      await Promise.all([fetchTables(currentRestaurant.id), fetchStats()]);
    } finally {
      setIsRefreshing(false);
    }
  }, [currentRestaurant?.id, fetchTables, fetchStats]);

  const handleCreate = useCallback(
    async (data: { tableNumber: number; capacity: number; location?: string }) => {
      if (!currentRestaurant?.id) {
        toast.error(t('tables.toast.noRestaurant'));
        return;
      }
      await createTable({
        restaurantId: currentRestaurant.id,
        tableNumber: data.tableNumber,
        capacity: data.capacity,
        location: data.location,
      });
      toast.success(t('tables.toast.created'));
      setShowCreateForm(false);
    },
    [currentRestaurant?.id, createTable, t]
  );

  const handleTableClick = useCallback((table: Table) => {
    setSelectedTable(table);
  }, []);

  // Filter tables client-side (store may also filter server-side, but we filter here for instant feedback)
  const filteredTables = tables.filter((t) => {
    if (filters.status && t.status !== filters.status) {
      return false;
    }
    if (filters.location && t.location !== filters.location) {
      return false;
    }
    return true;
  });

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
      {/* Header */}
      <div className={pageHeaderLayoutClass}>
        <div>
          <h1 className={pageTitleClass}>{t('tables.title')}</h1>
          <p className={pageSubtitleClass}>{t('tables.subtitle')}</p>
        </div>
        <div className={pageHeaderActionsClass}>
          <RefreshButton
            size="sm"
            onClick={handleRefresh}
            disabled={isRefreshing}
            label={t('common.refresh')}
            spinning={isRefreshing}
          />
          <ResponsiveButton
            variant="outline"
            size="sm"
            onClick={() => {
              navigate('/tables/qr-print');
            }}
            label={t('tables.printQrCodes')}
            icon={<QrCode className="h-4 w-4" />}
          />
          <ResponsiveButton
            size="sm"
            onClick={() => {
              setShowCreateForm(true);
            }}
            label={t('tables.addTable')}
            icon={<Plus className="h-4 w-4" />}
          />
        </div>
      </div>

      {/* Stats */}
      <OccupancyStatsBar stats={occupancyStats} loading={statsLoading} />

      {/* Filters */}
      <TableFilters filters={filters} onChange={setFilters} tables={tables} />

      {/* Grid */}
      <TableGrid tables={filteredTables} loading={isLoading} onTableClick={handleTableClick} />

      {/* Create Modal */}
      {showCreateForm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50"
          onClick={() => {
            setShowCreateForm(false);
          }}
        >
          <div
            className="bg-white rounded-xl shadow-xl w-full max-w-md mx-4 p-6"
            onClick={(e) => {
              e.stopPropagation();
            }}
          >
            <h2 className="text-xl font-bold text-gray-900 mb-4">{t('tables.addNewTable')}</h2>
            <TableForm
              mode="create"
              onSubmit={handleCreate}
              onCancel={() => {
                setShowCreateForm(false);
              }}
            />
          </div>
        </div>
      )}

      {/* Detail Modal */}
      {selectedTable && (
        <TableDetailModal
          table={selectedTable}
          onClose={() => {
            setSelectedTable(null);
          }}
        />
      )}
    </div>
  );
}
