import { useState, useMemo, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import {
  Plus,
  Search,
  Filter,
  MoreVertical,
  Edit,
  Trash2,
  TrendingUp,
  TrendingDown,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  Package,
  X,
} from 'lucide-react';
import { Select } from '@/components/ui/Select';
import { ResponsiveButtonLink } from '@/components/ui/ResponsiveButton';
import toast from 'react-hot-toast';
import { useInventoryStore } from '@/store/inventoryStore';
import { StockStatusBadge } from './StockStatusBadge';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import type { Ingredient, IngredientCategory, StockStatus } from '@/types/inventory';

// ============================================================================
// Constants
// ============================================================================

const CATEGORIES: { value: IngredientCategory; tKey: string }[] = [
  { value: 'COFFEE', tKey: 'inventory.catCoffee' },
  { value: 'MILK', tKey: 'inventory.catMilk' },
  { value: 'SYRUP', tKey: 'inventory.catSyrup' },
  { value: 'PASTRY', tKey: 'inventory.catPastry' },
  { value: 'PRODUCE', tKey: 'inventory.catProduce' },
  { value: 'CONDIMENT', tKey: 'inventory.catCondiment' },
  { value: 'OTHER', tKey: 'inventory.catOther' },
];

const STATUS_OPTIONS: { value: StockStatus; tKey: string }[] = [
  { value: 'IN_STOCK', tKey: 'inventory.statusInStock' },
  { value: 'LOW_STOCK', tKey: 'inventory.statusLowStock' },
  { value: 'OUT_OF_STOCK', tKey: 'inventory.statusOutOfStock' },
];

const PAGE_SIZE_OPTIONS = [10, 25, 50, 100];

type SortField = 'name' | 'category' | 'currentPortions' | 'stockStatus';
type SortOrder = 'asc' | 'desc';

// ============================================================================
// Sub-Components
// ============================================================================

interface SortableHeaderProps {
  readonly label: string;
  readonly field: SortField;
  readonly currentSort: SortField;
  readonly sortOrder: SortOrder;
  readonly onSort: (field: SortField) => void;
}

function SortableHeader({ label, field, currentSort, sortOrder, onSort }: SortableHeaderProps) {
  const isActive = currentSort === field;

  return (
    <th
      className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500 cursor-pointer hover:bg-gray-100 select-none"
      onClick={() => {
        onSort(field);
      }}
    >
      <div className="flex items-center gap-1">
        {label}
        {isActive &&
          (sortOrder === 'asc' ? (
            <ChevronUp className="h-4 w-4" />
          ) : (
            <ChevronDown className="h-4 w-4" />
          ))}
      </div>
    </th>
  );
}

interface IngredientRowProps {
  readonly ingredient: Ingredient;
  readonly isSelected: boolean;
  readonly onSelect: (id: string, selected: boolean) => void;
  readonly onAddStock: (ingredient: Ingredient) => void;
  readonly onReduceStock: (ingredient: Ingredient) => void;
  readonly onEdit: (ingredient: Ingredient) => void;
  readonly onDelete: (ingredient: Ingredient) => void;
}

function IngredientRow({
  ingredient,
  isSelected,
  onSelect,
  onAddStock,
  onReduceStock,
  onEdit,
  onDelete,
}: IngredientRowProps) {
  const { t } = useTranslation();
  const [showMenu, setShowMenu] = useState(false);
  const navigate = useNavigate();

  const handleRowClick = () => {
    navigate(`/inventory/ingredients/${ingredient.id}`);
  };

  return (
    <tr
      className={`hover:bg-gray-50 cursor-pointer ${isSelected ? 'bg-primary-50' : ''}`}
      onClick={handleRowClick}
    >
      <td
        className="px-4 py-3"
        onClick={(e) => {
          e.stopPropagation();
        }}
      >
        <input
          type="checkbox"
          checked={isSelected}
          onChange={(e) => {
            onSelect(ingredient.id, e.target.checked);
          }}
          className="h-4 w-4 rounded border-gray-300 text-primary-600 focus:ring-primary-500"
        />
      </td>
      <td className="px-4 py-3">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary-50">
            <Package className="h-4 w-4 text-primary-600" />
          </div>
          <div>
            <p className="font-medium text-gray-900">{ingredient.name}</p>
            <p className="text-xs text-gray-500">{ingredient.purchaseUnit}</p>
          </div>
        </div>
      </td>
      <td className="px-4 py-3">
        <span className="inline-flex rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-700">
          {ingredient.category}
        </span>
      </td>
      <td className="px-4 py-3">
        <div>
          <span className="font-medium text-gray-900">{ingredient.currentUnits}</span>
          <span className="text-gray-500 text-sm ml-1">units</span>
        </div>
      </td>
      <td className="px-4 py-3">
        <div>
          <span className="font-medium text-gray-900">{ingredient.currentPortions}</span>
          {ingredient.remainingPortions > 0 && (
            <span className="text-gray-400 text-xs ml-1">(+{ingredient.remainingPortions})</span>
          )}
        </div>
      </td>
      <td className="px-4 py-3">
        <StockStatusBadge status={ingredient.stockStatus} size="sm" />
      </td>
      <td className="px-4 py-3 text-gray-500 text-sm">&lt;{ingredient.minimumAlertPortions}</td>
      <td
        className="px-4 py-3"
        onClick={(e) => {
          e.stopPropagation();
        }}
      >
        <div className="flex items-center gap-1">
          <button
            onClick={() => {
              onAddStock(ingredient);
            }}
            className="rounded p-1.5 text-green-600 hover:bg-green-50"
            title={t('inventory.addStockTooltip')}
          >
            <TrendingUp className="h-4 w-4" />
          </button>
          <button
            onClick={() => {
              onReduceStock(ingredient);
            }}
            className="rounded p-1.5 text-red-600 hover:bg-red-50"
            title={t('inventory.reduceStockTooltip')}
            disabled={ingredient.currentPortions === 0}
          >
            <TrendingDown className="h-4 w-4" />
          </button>
          <div className="relative">
            <button
              onClick={() => {
                setShowMenu(!showMenu);
              }}
              className="rounded p-1.5 text-gray-600 hover:bg-gray-100"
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
                <div className="absolute right-0 z-20 mt-1 w-32 rounded-lg border border-gray-200 bg-white py-1 shadow-lg">
                  <button
                    onClick={() => {
                      onEdit(ingredient);
                      setShowMenu(false);
                    }}
                    className="flex w-full items-center gap-2 px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-100"
                  >
                    <Edit className="h-3.5 w-3.5" />
                    {t('common.edit')}
                  </button>
                  <button
                    onClick={() => {
                      onDelete(ingredient);
                      setShowMenu(false);
                    }}
                    className="flex w-full items-center gap-2 px-3 py-1.5 text-sm text-red-600 hover:bg-red-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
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

interface PaginationProps {
  readonly currentPage: number;
  readonly totalPages: number;
  readonly totalItems: number;
  readonly pageSize: number;
  readonly onPageChange: (page: number) => void;
  readonly onPageSizeChange: (size: number) => void;
}

function Pagination({
  currentPage,
  totalPages,
  totalItems,
  pageSize,
  onPageChange,
  onPageSizeChange,
}: PaginationProps) {
  const { t } = useTranslation();
  const startItem = (currentPage - 1) * pageSize + 1;
  const endItem = Math.min(currentPage * pageSize, totalItems);

  return (
    <div className="flex flex-col gap-3 border-t border-gray-200 bg-white px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-4">
        <span className="text-sm text-gray-700">
          {t('inventory.filterShowing', { from: startItem, to: endItem, total: totalItems })}
        </span>
        <Select
          value={pageSize}
          onChange={(e) => {
            onPageSizeChange(Number(e.target.value));
          }}
          className="py-1 text-sm"
        >
          {PAGE_SIZE_OPTIONS.map((size) => (
            <option key={size} value={size}>
              {size} {t('common.perPage')}
            </option>
          ))}
        </Select>
      </div>
      <div className="flex items-center gap-2">
        <button
          onClick={() => {
            onPageChange(currentPage - 1);
          }}
          disabled={currentPage === 1}
          className="rounded border border-gray-300 p-1.5 text-gray-600 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        {Array.from({ length: Math.min(3, totalPages) }, (_, i) => {
          let pageNum: number;
          if (totalPages <= 3) {
            pageNum = i + 1;
          } else if (currentPage <= 2) {
            pageNum = i + 1;
          } else if (currentPage >= totalPages - 1) {
            pageNum = totalPages - 2 + i;
          } else {
            pageNum = currentPage - 1 + i;
          }
          return (
            <button
              key={pageNum}
              onClick={() => {
                onPageChange(pageNum);
              }}
              className={`rounded px-3 py-1 text-sm font-medium ${
                currentPage === pageNum
                  ? 'bg-primary-600 text-white'
                  : 'border border-gray-300 text-gray-700 hover:bg-gray-50'
              }`}
            >
              {pageNum}
            </button>
          );
        })}
        <button
          onClick={() => {
            onPageChange(currentPage + 1);
          }}
          disabled={currentPage === totalPages}
          className="rounded border border-gray-300 p-1.5 text-gray-600 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

function IngredientListSkeleton() {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="h-8 w-48 animate-pulse rounded bg-gray-200" />
        <div className="h-10 w-36 animate-pulse rounded bg-gray-200" />
      </div>
      <div className="flex gap-4">
        <div className="h-10 flex-1 animate-pulse rounded bg-gray-200" />
        <div className="h-10 w-32 animate-pulse rounded bg-gray-200" />
        <div className="h-10 w-32 animate-pulse rounded bg-gray-200" />
      </div>
      <div className="rounded-lg border border-gray-200 bg-white">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="flex items-center gap-4 border-b border-gray-100 px-4 py-4">
            <div className="h-4 w-4 animate-pulse rounded bg-gray-200" />
            <div className="h-9 w-9 animate-pulse rounded-lg bg-gray-200" />
            <div className="flex-1 space-y-2">
              <div className="h-4 w-32 animate-pulse rounded bg-gray-200" />
              <div className="h-3 w-20 animate-pulse rounded bg-gray-200" />
            </div>
            <div className="h-6 w-16 animate-pulse rounded-full bg-gray-200" />
            <div className="h-4 w-12 animate-pulse rounded bg-gray-200" />
            <div className="h-4 w-16 animate-pulse rounded bg-gray-200" />
          </div>
        ))}
      </div>
    </div>
  );
}

function EmptyState() {
  const { t } = useTranslation();
  return (
    <div className="rounded-xl border border-gray-200 bg-white py-16 text-center">
      <Package className="mx-auto h-12 w-12 text-gray-400" />
      <h3 className="mt-4 text-lg font-medium text-gray-900">
        {t('inventory.noIngredientsFound')}
      </h3>
      <p className="mt-2 text-gray-500">{t('inventory.addFirstIngredient')}</p>
      <Link
        to="/inventory/ingredients/new"
        className="mt-4 inline-flex items-center gap-2 rounded-lg bg-primary-600 px-4 py-2 text-sm font-medium text-white hover:bg-primary-700"
      >
        <Plus className="h-4 w-4" />
        {t('inventory.addIngredient')}
      </Link>
    </div>
  );
}

// ============================================================================
// Main Component
// ============================================================================

interface IngredientListProps {
  readonly onAddStock?: (ingredient: Ingredient) => void;
  readonly onReduceStock?: (ingredient: Ingredient) => void;
}

export function IngredientList({ onAddStock, onReduceStock }: IngredientListProps) {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { ingredients, ingredientsLoading, deleteIngredient } = useInventoryStore();
  const [deleteTarget, setDeleteTarget] = useState<Ingredient | null>(null);

  // Local state
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<IngredientCategory | null>(null);
  const [statusFilter, setStatusFilter] = useState<StockStatus | null>(null);
  const [sortField, setSortField] = useState<SortField>('name');
  const [sortOrder, setSortOrder] = useState<SortOrder>('asc');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [showCategoryFilter, setShowCategoryFilter] = useState(false);
  const [showStatusFilter, setShowStatusFilter] = useState(false);

  // Filter and sort
  const filteredIngredients = useMemo(() => {
    let result = [...ingredients];

    // Search
    if (search) {
      const searchLower = search.toLowerCase();
      result = result.filter(
        (ing) =>
          ing.name.toLowerCase().includes(searchLower) ||
          ing.category.toLowerCase().includes(searchLower)
      );
    }

    // Category filter
    if (categoryFilter) {
      result = result.filter((ing) => ing.category === categoryFilter);
    }

    // Status filter
    if (statusFilter) {
      result = result.filter((ing) => ing.stockStatus === statusFilter);
    }

    // Sort
    result.sort((a, b) => {
      let comparison = 0;
      switch (sortField) {
        case 'name':
          comparison = a.name.localeCompare(b.name);
          break;
        case 'category':
          comparison = a.category.localeCompare(b.category);
          break;
        case 'currentPortions':
          comparison = a.currentPortions - b.currentPortions;
          break;
        case 'stockStatus': {
          const statusOrder = { OUT_OF_STOCK: 0, LOW_STOCK: 1, IN_STOCK: 2 };
          comparison = statusOrder[a.stockStatus] - statusOrder[b.stockStatus];
          break;
        }
      }
      return sortOrder === 'asc' ? comparison : -comparison;
    });

    return result;
  }, [ingredients, search, categoryFilter, statusFilter, sortField, sortOrder]);

  // Pagination
  const totalPages = Math.ceil(filteredIngredients.length / pageSize);
  const paginatedIngredients = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredIngredients.slice(start, start + pageSize);
  }, [filteredIngredients, currentPage, pageSize]);

  // Handlers
  const handleSort = useCallback(
    (field: SortField) => {
      if (sortField === field) {
        setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
      } else {
        setSortField(field);
        setSortOrder('asc');
      }
    },
    [sortField]
  );

  const handleSelect = useCallback((id: string, selected: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (selected) {
        next.add(id);
      } else {
        next.delete(id);
      }
      return next;
    });
  }, []);

  const handleSelectAll = useCallback(
    (selected: boolean) => {
      if (selected) {
        setSelectedIds(new Set(paginatedIngredients.map((i) => i.id)));
      } else {
        setSelectedIds(new Set());
      }
    },
    [paginatedIngredients]
  );

  const handleAddStock = useCallback(
    (ingredient: Ingredient) => {
      if (onAddStock) {
        onAddStock(ingredient);
      }
    },
    [onAddStock]
  );

  const handleReduceStock = useCallback(
    (ingredient: Ingredient) => {
      if (onReduceStock) {
        onReduceStock(ingredient);
      }
    },
    [onReduceStock]
  );

  const handleEdit = useCallback(
    (ingredient: Ingredient) => {
      navigate(`/inventory/ingredients/${ingredient.id}/edit`);
    },
    [navigate]
  );

  const confirmDelete = useCallback(async () => {
    if (!deleteTarget) {
      return;
    }
    await deleteIngredient(deleteTarget.id);
    setDeleteTarget(null);
  }, [deleteTarget, deleteIngredient]);

  const handlePageChange = useCallback((page: number) => {
    setCurrentPage(page);
    setSelectedIds(new Set());
  }, []);

  const handlePageSizeChange = useCallback((size: number) => {
    setPageSize(size);
    setCurrentPage(1);
    setSelectedIds(new Set());
  }, []);

  const clearFilters = useCallback(() => {
    setSearch('');
    setCategoryFilter(null);
    setStatusFilter(null);
  }, []);

  // Loading state
  if (ingredientsLoading && ingredients.length === 0) {
    return <IngredientListSkeleton />;
  }

  // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing
  const hasActiveFilters = search || categoryFilter || statusFilter;
  const allSelected =
    paginatedIngredients.length > 0 && paginatedIngredients.every((i) => selectedIds.has(i.id));

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">{t('inventory.ingredientsTitle')}</h2>
          <p className="text-sm text-gray-500">
            {t('inventory.ingredientCount', { count: filteredIngredients.length })}
          </p>
        </div>
        <ResponsiveButtonLink
          to="/inventory/ingredients/new"
          label={t('inventory.addIngredient')}
          icon={<Plus className="h-4 w-4" />}
          className="flex-shrink-0 shadow-sm"
        />
      </div>

      {/* Bulk Actions */}
      {selectedIds.size > 0 && (
        <div className="flex items-center gap-4 rounded-lg bg-primary-50 px-4 py-2">
          <span className="text-sm font-medium text-primary-700">
            {t('inventory.selectedCount', { count: selectedIds.size })}
          </span>
          <button
            onClick={() => {
              setSelectedIds(new Set());
            }}
            className="text-sm text-primary-600 hover:text-primary-700"
          >
            {t('common.clear')}
          </button>
          <div className="h-4 w-px bg-primary-200" />
          <button
            onClick={() => {
              toast.success(t('inventory.ingredientsActivated', { count: selectedIds.size }));
              setSelectedIds(new Set());
            }}
            className="text-sm text-primary-600 hover:text-primary-700"
          >
            {t('common.activate')}
          </button>
          <button
            onClick={() => {
              toast.success(t('inventory.ingredientsDeactivated', { count: selectedIds.size }));
              setSelectedIds(new Set());
            }}
            className="text-sm text-primary-600 hover:text-primary-700"
          >
            {t('common.deactivate')}
          </button>
        </div>
      )}

      {/* Search and Filters */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:flex-wrap">
        <div className="relative sm:flex-1 sm:min-w-[200px]">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            placeholder={t('inventory.searchIngredients')}
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setCurrentPage(1);
            }}
            className="w-full rounded-lg border border-gray-300 py-2 pl-10 pr-4 focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          {/* Category Filter */}
          <div className="relative">
            <button
              onClick={() => {
                setShowCategoryFilter(!showCategoryFilter);
                setShowStatusFilter(false);
              }}
              className={`flex items-center gap-2 rounded-lg border px-4 py-2 text-sm font-medium ${
                categoryFilter
                  ? 'border-primary-300 bg-primary-50 text-primary-700'
                  : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-50'
              }`}
            >
              <Filter className="h-4 w-4" />
              {t('common.category')}
              {categoryFilter && (
                <span className="rounded-full bg-primary-600 px-1.5 text-xs text-white">1</span>
              )}
              <ChevronDown className="h-4 w-4" />
            </button>
            {showCategoryFilter && (
              <>
                <div
                  className="fixed inset-0 z-10"
                  onClick={() => {
                    setShowCategoryFilter(false);
                  }}
                />
                <div className="absolute left-0 z-20 mt-1 w-48 rounded-lg border border-gray-200 bg-white py-1 shadow-lg">
                  <button
                    onClick={() => {
                      setCategoryFilter(null);
                      setShowCategoryFilter(false);
                      setCurrentPage(1);
                    }}
                    className={`w-full px-4 py-2 text-left text-sm hover:bg-gray-100 ${
                      !categoryFilter ? 'bg-gray-50 font-medium' : ''
                    }`}
                  >
                    {t('common.allCategories')}
                  </button>
                  {CATEGORIES.map((cat) => (
                    <button
                      key={cat.value}
                      onClick={() => {
                        setCategoryFilter(cat.value);
                        setShowCategoryFilter(false);
                        setCurrentPage(1);
                      }}
                      className={`w-full px-4 py-2 text-left text-sm hover:bg-gray-100 ${
                        categoryFilter === cat.value
                          ? 'bg-primary-50 font-medium text-primary-700'
                          : ''
                      }`}
                    >
                      {t(cat.tKey)}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>

          {/* Status Filter */}
          <div className="relative">
            <button
              onClick={() => {
                setShowStatusFilter(!showStatusFilter);
                setShowCategoryFilter(false);
              }}
              className={`flex items-center gap-2 rounded-lg border px-4 py-2 text-sm font-medium ${
                statusFilter
                  ? 'border-primary-300 bg-primary-50 text-primary-700'
                  : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-50'
              }`}
            >
              <Filter className="h-4 w-4" />
              {t('common.status')}
              {statusFilter && (
                <span className="rounded-full bg-primary-600 px-1.5 text-xs text-white">1</span>
              )}
              <ChevronDown className="h-4 w-4" />
            </button>
            {showStatusFilter && (
              <>
                <div
                  className="fixed inset-0 z-10"
                  onClick={() => {
                    setShowStatusFilter(false);
                  }}
                />
                <div className="absolute left-0 z-20 mt-1 w-48 rounded-lg border border-gray-200 bg-white py-1 shadow-lg">
                  <button
                    onClick={() => {
                      setStatusFilter(null);
                      setShowStatusFilter(false);
                      setCurrentPage(1);
                    }}
                    className={`w-full px-4 py-2 text-left text-sm hover:bg-gray-100 ${
                      !statusFilter ? 'bg-gray-50 font-medium' : ''
                    }`}
                  >
                    {t('common.allStatuses')}
                  </button>
                  {STATUS_OPTIONS.map((status) => (
                    <button
                      key={status.value}
                      onClick={() => {
                        setStatusFilter(status.value);
                        setShowStatusFilter(false);
                        setCurrentPage(1);
                      }}
                      className={`w-full px-4 py-2 text-left text-sm hover:bg-gray-100 ${
                        statusFilter === status.value
                          ? 'bg-primary-50 font-medium text-primary-700'
                          : ''
                      }`}
                    >
                      {t(status.tKey)}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>

          {/* Clear Filters */}
          {hasActiveFilters && (
            <button
              onClick={clearFilters}
              className="flex items-center gap-1 rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-600 hover:bg-gray-50"
            >
              <X className="h-4 w-4" />
              {t('common.clear')}
            </button>
          )}
        </div>
      </div>

      {/* Table */}
      {filteredIngredients.length === 0 ? (
        <EmptyState />
      ) : (
        <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-4 py-3 text-left">
                    <input
                      type="checkbox"
                      checked={allSelected}
                      onChange={(e) => {
                        handleSelectAll(e.target.checked);
                      }}
                      className="h-4 w-4 rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                    />
                  </th>
                  <SortableHeader
                    label={t('inventory.colName')}
                    field="name"
                    currentSort={sortField}
                    sortOrder={sortOrder}
                    onSort={handleSort}
                  />
                  <SortableHeader
                    label={t('common.category')}
                    field="category"
                    currentSort={sortField}
                    sortOrder={sortOrder}
                    onSort={handleSort}
                  />
                  <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                    {t('inventory.colUnits')}
                  </th>
                  <SortableHeader
                    label={t('inventory.colPortions')}
                    field="currentPortions"
                    currentSort={sortField}
                    sortOrder={sortOrder}
                    onSort={handleSort}
                  />
                  <SortableHeader
                    label={t('common.status')}
                    field="stockStatus"
                    currentSort={sortField}
                    sortOrder={sortOrder}
                    onSort={handleSort}
                  />
                  <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                    {t('inventory.colAlertAt')}
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-medium uppercase tracking-wider text-gray-500">
                    {t('common.actions')}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {paginatedIngredients.map((ingredient) => (
                  <IngredientRow
                    key={ingredient.id}
                    ingredient={ingredient}
                    isSelected={selectedIds.has(ingredient.id)}
                    onSelect={handleSelect}
                    onAddStock={handleAddStock}
                    onReduceStock={handleReduceStock}
                    onEdit={handleEdit}
                    onDelete={setDeleteTarget}
                  />
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <Pagination
              currentPage={currentPage}
              totalPages={totalPages}
              totalItems={filteredIngredients.length}
              pageSize={pageSize}
              onPageChange={handlePageChange}
              onPageSizeChange={handlePageSizeChange}
            />
          )}
        </div>
      )}

      {/* Loading overlay */}
      {ingredientsLoading && ingredients.length > 0 && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/20">
          <LoadingSpinner size="lg" />
        </div>
      )}

      <ConfirmDialog
        open={!!deleteTarget}
        title={t('inventory.deleteIngredientTitle')}
        description={t('inventory.deleteIngredientConfirm', { name: deleteTarget?.name })}
        confirmLabel={t('common.delete')}
        variant="danger"
        onConfirm={confirmDelete}
        onCancel={() => {
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}

export default IngredientList;
