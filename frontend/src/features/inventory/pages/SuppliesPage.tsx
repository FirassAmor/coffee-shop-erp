import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Plus,
  Search,
  Filter,
  MoreVertical,
  Edit,
  Trash2,
  TrendingUp,
  TrendingDown,
  Box,
  AlertTriangle,
  AlertCircle,
  ChevronDown,
} from 'lucide-react';
import { useInventoryStore } from '@/store/inventoryStore';
import { useRestaurantStore } from '@/store/restaurantStore';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import type { Supply, SupplyCategory } from '@/types/inventory';

// ============================================================================
// Constants
// ============================================================================

const CATEGORIES: { value: SupplyCategory; tKey: string }[] = [
  { value: 'CUPS', tKey: 'inventory.catCups' },
  { value: 'LIDS', tKey: 'inventory.catLids' },
  { value: 'NAPKINS', tKey: 'inventory.catNapkins' },
  { value: 'STRAWS', tKey: 'inventory.catStraws' },
  { value: 'BAGS', tKey: 'inventory.catBags' },
  { value: 'UTENSILS', tKey: 'inventory.catUtensils' },
  { value: 'CLEANING', tKey: 'inventory.catCleaning' },
  { value: 'OTHER', tKey: 'inventory.catOther' },
];

// ============================================================================
// Sub-Components
// ============================================================================

interface SupplyRowProps {
  supply: Supply;
  onEdit: (supply: Supply) => void;
  onDelete: (supply: Supply) => void;
  onAddBoxes: (supply: Supply) => void;
  onUseBox: (supply: Supply) => void;
}

function SupplyRow({ supply, onEdit, onDelete, onAddBoxes, onUseBox }: SupplyRowProps) {
  const [showMenu, setShowMenu] = useState(false);
  const { t } = useTranslation();

  const statusConfig = {
    IN_STOCK: { bg: 'bg-green-100', text: 'text-green-700', label: t('inventory.statusInStock') },
    LOW_STOCK: {
      bg: 'bg-yellow-100',
      text: 'text-yellow-700',
      label: t('inventory.statusLowStock'),
    },
    OUT_OF_STOCK: {
      bg: 'bg-red-100',
      text: 'text-red-700',
      label: t('inventory.statusOutOfStock'),
    },
  };

  const status = statusConfig[supply.stockStatus];

  return (
    <tr className="hover:bg-gray-50">
      <td className="whitespace-nowrap px-6 py-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-purple-50">
            <Box className="h-5 w-5 text-purple-600" />
          </div>
          <div>
            <p className="font-medium text-gray-900">{supply.name}</p>
            <p className="text-sm text-gray-500">{supply.category}</p>
          </div>
        </div>
      </td>
      <td className="whitespace-nowrap px-6 py-4">
        <p className="font-medium text-gray-900">
          {supply.currentBoxes} {supply.unit}
          {supply.currentBoxes !== 1 ? 's' : ''}
        </p>
        {supply.itemsPerUnit && (
          <p className="text-sm text-gray-500">
            ~{supply.currentBoxes * supply.itemsPerUnit} {t('inventory.itemsSuffix')}
          </p>
        )}
      </td>
      <td className="whitespace-nowrap px-6 py-4">
        <p className="text-gray-900">
          {supply.minimumAlertBoxes} {supply.unit}s
        </p>
      </td>
      <td className="whitespace-nowrap px-6 py-4">
        <span
          className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium ${status.bg} ${status.text}`}
        >
          {supply.stockStatus === 'OUT_OF_STOCK' && <AlertCircle className="mr-1 h-3 w-3" />}
          {supply.stockStatus === 'LOW_STOCK' && <AlertTriangle className="mr-1 h-3 w-3" />}
          {status.label}
        </span>
      </td>
      <td className="whitespace-nowrap px-6 py-4">
        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              onAddBoxes(supply);
            }}
            className="rounded-lg border border-green-300 bg-green-50 p-2 text-green-600 hover:bg-green-100"
            title={t('inventory.addBoxesTooltip')}
          >
            <TrendingUp className="h-4 w-4" />
          </button>
          <button
            onClick={() => {
              onUseBox(supply);
            }}
            className="rounded-lg border border-red-300 bg-red-50 p-2 text-red-600 hover:bg-red-100"
            title={t('inventory.useBoxTooltip')}
            disabled={supply.currentBoxes === 0}
          >
            <TrendingDown className="h-4 w-4" />
          </button>
          <div className="relative">
            <button
              onClick={() => {
                setShowMenu(!showMenu);
              }}
              className="rounded-lg border border-gray-300 bg-white p-2 text-gray-600 hover:bg-gray-50"
            >
              <MoreVertical className="h-4 w-4" />
            </button>
            {showMenu && (
              <>
                <div
                  className="fixed inset-0 z-10"
                  onClick={() => {
                    setShowMenu(false);
                  }}
                />
                <div className="absolute right-0 z-20 mt-1 w-36 rounded-lg border border-gray-200 bg-white py-1 shadow-lg">
                  <button
                    onClick={() => {
                      onEdit(supply);
                      setShowMenu(false);
                    }}
                    className="flex w-full items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
                  >
                    <Edit className="h-4 w-4" />
                    {t('common.edit')}
                  </button>
                  <button
                    onClick={() => {
                      onDelete(supply);
                      setShowMenu(false);
                    }}
                    className="flex w-full items-center gap-2 px-4 py-2 text-sm text-red-600 hover:bg-red-50"
                  >
                    <Trash2 className="h-4 w-4" />
                    {t('common.delete')}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </td>
    </tr>
  );
}

// ============================================================================
// Main Component
// ============================================================================

export function SuppliesPage() {
  const [deleteTarget, setDeleteTarget] = useState<Supply | null>(null);
  const { t } = useTranslation();
  const { currentRestaurant } = useRestaurantStore();
  const {
    supplies,
    suppliesLoading,
    error,
    setRestaurantId,
    fetchSupplies,
    deleteSupply,
    clearError,
  } = useInventoryStore();

  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [showFilters, setShowFilters] = useState(false);

  // Fetch data
  useEffect(() => {
    if (currentRestaurant?.id) {
      setRestaurantId(currentRestaurant.id);
      void fetchSupplies();
    }
  }, [currentRestaurant?.id, setRestaurantId, fetchSupplies]);

  // Filter supplies
  const filteredSupplies = supplies.filter((supply) => {
    const matchesSearch =
      searchQuery === '' || supply.name.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = categoryFilter === '' || supply.category === categoryFilter;
    const matchesStatus = statusFilter === '' || supply.stockStatus === statusFilter;
    return matchesSearch && matchesCategory && matchesStatus;
  });

  // Handlers
  const handleEdit = (supply: Supply) => {
    // eslint-disable-next-line no-console
    console.log('Edit:', supply);
  };

  const handleDelete = async () => {
    if (!deleteTarget) {
      return;
    }
    await deleteSupply(deleteTarget.id);
    setDeleteTarget(null);
  };

  const handleAddBoxes = (supply: Supply) => {
    // eslint-disable-next-line no-console
    console.log('Add boxes:', supply);
  };

  const handleUseBox = async (supply: Supply) => {
    const store = useInventoryStore.getState();
    await store.useBox(supply.id, { boxes: 1, reason: 'WASTE' });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{t('inventory.suppliesTitle')}</h1>
          <p className="mt-1 text-gray-500">{t('inventory.suppliesSubtitle')}</p>
        </div>
        <Link
          to="/inventory/supplies/new"
          className="flex items-center gap-2 rounded-lg bg-primary-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-primary-700"
        >
          <Plus className="h-4 w-4" />
          {t('inventory.addSupply')}
        </Link>
      </div>

      {/* Error Alert */}
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-700">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-5 w-5" />
              <span>{error}</span>
            </div>
            <button onClick={clearError} className="text-red-500 hover:text-red-700">
              &times;
            </button>
          </div>
        </div>
      )}

      {/* Search and Filters */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            placeholder={t('inventory.searchSupplies')}
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
            }}
            className="w-full rounded-lg border border-gray-300 py-2 pl-10 pr-4 focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500"
          />
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => {
              setShowFilters(!showFilters);
            }}
            className={`flex items-center gap-2 rounded-lg border px-4 py-2 text-sm font-medium ${
              showFilters
                ? 'border-primary-300 bg-primary-50 text-primary-700'
                : 'border-gray-300 bg-white text-gray-700'
            }`}
          >
            <Filter className="h-4 w-4" />
            {t('common.filters')}
            <ChevronDown
              className={`h-4 w-4 transition-transform ${showFilters ? 'rotate-180' : ''}`}
            />
          </button>
        </div>
      </div>

      {/* Filter Panel */}
      {showFilters && (
        <div className="rounded-lg border border-gray-200 bg-gray-50 p-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="supply-category-filter"
                className="mb-1 block text-sm font-medium text-gray-700"
              >
                {t('common.category')}
              </label>
              <select
                id="supply-category-filter"
                value={categoryFilter}
                onChange={(e) => {
                  setCategoryFilter(e.target.value);
                }}
                className="w-full rounded-lg border border-gray-300 py-2 px-3 focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500"
              >
                <option value="">{t('common.allCategories')}</option>
                {CATEGORIES.map((cat) => (
                  <option key={cat.value} value={cat.value}>
                    {t(cat.tKey)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                htmlFor="supply-status-filter"
                className="mb-1 block text-sm font-medium text-gray-700"
              >
                {t('common.stockStatus')}
              </label>
              <select
                id="supply-status-filter"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                }}
                className="w-full rounded-lg border border-gray-300 py-2 px-3 focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500"
              >
                <option value="">{t('common.allStatuses')}</option>
                <option value="IN_STOCK">{t('inventory.statusInStock')}</option>
                <option value="LOW_STOCK">{t('inventory.statusLowStock')}</option>
                <option value="OUT_OF_STOCK">{t('inventory.statusOutOfStock')}</option>
              </select>
            </div>
          </div>
        </div>
      )}

      {/* Table */}
      {suppliesLoading ? (
        <div className="flex justify-center py-12">
          <LoadingSpinner size="lg" />
        </div>
      ) : filteredSupplies.length > 0 ? (
        <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                  {t('inventory.colSupply')}
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                  {t('inventory.colCurrentStock')}
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                  {t('inventory.colMinAlert')}
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                  {t('common.status')}
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                  {t('common.actions')}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {filteredSupplies.map((supply) => (
                <SupplyRow
                  key={supply.id}
                  supply={supply}
                  onEdit={handleEdit}
                  onDelete={(supply: Supply) => {
                    setDeleteTarget(supply);
                  }}
                  onAddBoxes={handleAddBoxes}
                  onUseBox={handleUseBox}
                />
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="rounded-xl border border-gray-200 bg-white p-12 text-center">
          <Box className="mx-auto h-12 w-12 text-gray-400" />
          <h3 className="mt-4 text-lg font-medium text-gray-900">
            {t('inventory.noSuppliesFound')}
          </h3>
          <p className="mt-2 text-gray-500">
            {searchQuery || categoryFilter || statusFilter
              ? t('common.tryAdjustingFilters')
              : t('inventory.addFirstSupply')}
          </p>
          {!searchQuery && !categoryFilter && !statusFilter && (
            <Link
              to="/inventory/supplies/new"
              className="mt-4 inline-flex items-center gap-2 rounded-lg bg-primary-600 px-4 py-2 text-sm font-medium text-white hover:bg-primary-700"
            >
              <Plus className="h-4 w-4" />
              {t('inventory.addSupply')}
            </Link>
          )}
        </div>
      )}

      {/* Stats Footer */}
      {filteredSupplies.length > 0 && (
        <div className="flex items-center justify-between rounded-lg border border-gray-200 bg-gray-50 px-4 py-3 text-sm text-gray-600">
          <span>
            {t('inventory.showingCount', {
              shown: filteredSupplies.length,
              total: supplies.length,
              type: t('inventory.suppliesTitle').toLowerCase(),
            })}
          </span>
          <div className="flex gap-4">
            <span className="flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-green-500" />
              {supplies.filter((s) => s.stockStatus === 'IN_STOCK').length}{' '}
              {t('inventory.statusInStock')}
            </span>
            <span className="flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-yellow-500" />
              {supplies.filter((s) => s.stockStatus === 'LOW_STOCK').length}{' '}
              {t('inventory.statusLowStock')}
            </span>
            <span className="flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-red-500" />
              {supplies.filter((s) => s.stockStatus === 'OUT_OF_STOCK').length}{' '}
              {t('inventory.statusOutOfStock')}
            </span>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={!!deleteTarget}
        title={t('inventory.deleteSupply')}
        description={t('inventory.deleteSupplyDesc', { name: deleteTarget?.name })}
        confirmLabel={t('common.delete')}
        variant="danger"
        onConfirm={handleDelete}
        onCancel={() => {
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}

export default SuppliesPage;
