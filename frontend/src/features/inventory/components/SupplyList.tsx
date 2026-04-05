import { useState, useMemo, useCallback } from 'react';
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
  Box,
  X,
} from 'lucide-react';
import { Select } from '@/components/ui/Select';
import { ResponsiveButtonLink } from '@/components/ui/ResponsiveButton';
import toast from 'react-hot-toast';
import { useInventoryStore } from '@/store/inventoryStore';
import { StockStatusBadge } from './StockStatusBadge';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import type { Supply, SupplyCategory, StockStatus } from '@/types/inventory';

// ============================================================================
// Constants
// ============================================================================

const CATEGORIES: { value: SupplyCategory; label: string }[] = [
  { value: 'CUPS', label: 'Cups' },
  { value: 'LIDS', label: 'Lids' },
  { value: 'NAPKINS', label: 'Napkins' },
  { value: 'STRAWS', label: 'Straws' },
  { value: 'BAGS', label: 'Bags' },
  { value: 'UTENSILS', label: 'Utensils' },
  { value: 'CLEANING', label: 'Cleaning' },
  { value: 'OTHER', label: 'Other' },
];

const STATUS_OPTIONS: { value: StockStatus; label: string }[] = [
  { value: 'IN_STOCK', label: 'In Stock' },
  { value: 'LOW_STOCK', label: 'Low Stock' },
  { value: 'OUT_OF_STOCK', label: 'Out of Stock' },
];

const PAGE_SIZE_OPTIONS = [10, 25, 50, 100];

type SortField = 'name' | 'category' | 'currentBoxes' | 'stockStatus';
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

interface SupplyRowProps {
  readonly supply: Supply;
  readonly isSelected: boolean;
  readonly onSelect: (id: string, selected: boolean) => void;
  readonly onAddBoxes: (supply: Supply) => void;
  readonly onUseBox: (supply: Supply) => void;
  readonly onEdit: (supply: Supply) => void;
  readonly onDelete: (supply: Supply) => void;
}

function SupplyRow({
  supply,
  isSelected,
  onSelect,
  onAddBoxes,
  onUseBox,
  onEdit,
  onDelete,
}: SupplyRowProps) {
  const [showMenu, setShowMenu] = useState(false);
  const navigate = useNavigate();

  const handleRowClick = () => {
    navigate(`/inventory/supplies/${supply.id}`);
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
            onSelect(supply.id, e.target.checked);
          }}
          className="h-4 w-4 rounded border-gray-300 text-primary-600 focus:ring-primary-500"
        />
      </td>
      <td className="px-4 py-3">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-purple-50">
            <Box className="h-4 w-4 text-purple-600" />
          </div>
          <div>
            <p className="font-medium text-gray-900">{supply.name}</p>
            <p className="text-xs text-gray-500">{supply.unit}</p>
          </div>
        </div>
      </td>
      <td className="px-4 py-3">
        <span className="inline-flex rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-700">
          {supply.category}
        </span>
      </td>
      <td className="px-4 py-3">
        <div>
          <span className="font-medium text-gray-900">{supply.currentBoxes}</span>
          <span className="text-gray-500 text-sm ml-1">{supply.unit}s</span>
        </div>
        {supply.itemsPerUnit && (
          <p className="text-xs text-gray-400">
            ~{supply.currentBoxes * supply.itemsPerUnit} items
          </p>
        )}
      </td>
      <td className="px-4 py-3">
        <StockStatusBadge status={supply.stockStatus} size="sm" />
      </td>
      <td className="px-4 py-3 text-gray-500 text-sm">
        &lt;{supply.minimumAlertBoxes} {supply.unit}s
      </td>
      <td
        className="px-4 py-3"
        onClick={(e) => {
          e.stopPropagation();
        }}
      >
        <div className="flex items-center gap-1">
          <button
            onClick={() => {
              onAddBoxes(supply);
            }}
            className="rounded p-1.5 text-green-600 hover:bg-green-50"
            title="Add Boxes"
          >
            <TrendingUp className="h-4 w-4" />
          </button>
          <button
            onClick={() => {
              onUseBox(supply);
            }}
            className="rounded p-1.5 text-red-600 hover:bg-red-50"
            title="Use Box"
            disabled={supply.currentBoxes === 0}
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
                      onEdit(supply);
                      setShowMenu(false);
                    }}
                    className="flex w-full items-center gap-2 px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-100"
                  >
                    <Edit className="h-3.5 w-3.5" />
                    Edit
                  </button>
                  <button
                    onClick={() => {
                      onDelete(supply);
                      setShowMenu(false);
                    }}
                    className="flex w-full items-center gap-2 px-3 py-1.5 text-sm text-red-600 hover:bg-red-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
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
  const startItem = (currentPage - 1) * pageSize + 1;
  const endItem = Math.min(currentPage * pageSize, totalItems);

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-t border-gray-200 bg-white px-4 py-3">
      <div className="flex items-center gap-3">
        <span className="text-sm text-gray-700">
          Showing <span className="font-medium">{startItem}</span> to{' '}
          <span className="font-medium">{endItem}</span> of{' '}
          <span className="font-medium">{totalItems}</span> results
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
              {size} per page
            </option>
          ))}
        </Select>
      </div>
      <div className="flex items-center gap-1">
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

function SupplyListSkeleton() {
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
          </div>
        ))}
      </div>
    </div>
  );
}

function EmptyState() {
  return (
    <div className="rounded-xl border border-gray-200 bg-white py-16 text-center">
      <Box className="mx-auto h-12 w-12 text-gray-400" />
      <h3 className="mt-4 text-lg font-medium text-gray-900">No supplies found</h3>
      <p className="mt-2 text-gray-500">Get started by adding your first supply</p>
      <Link
        to="/inventory/supplies/new"
        className="mt-4 inline-flex items-center gap-2 rounded-lg bg-primary-600 px-4 py-2 text-sm font-medium text-white hover:bg-primary-700"
      >
        <Plus className="h-4 w-4" />
        Add Supply
      </Link>
    </div>
  );
}

// ============================================================================
// Main Component
// ============================================================================

interface SupplyListProps {
  readonly onAddBoxes?: (supply: Supply) => void;
  readonly onUseBox?: (supply: Supply) => void;
}

export function SupplyList({ onAddBoxes, onUseBox }: SupplyListProps) {
  const navigate = useNavigate();
  const { supplies, suppliesLoading, deleteSupply } = useInventoryStore();
  const [deleteTarget, setDeleteTarget] = useState<Supply | null>(null);

  // Local state
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<SupplyCategory | null>(null);
  const [statusFilter, setStatusFilter] = useState<StockStatus | null>(null);
  const [sortField, setSortField] = useState<SortField>('name');
  const [sortOrder, setSortOrder] = useState<SortOrder>('asc');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [showCategoryFilter, setShowCategoryFilter] = useState(false);
  const [showStatusFilter, setShowStatusFilter] = useState(false);

  // Filter and sort
  const filteredSupplies = useMemo(() => {
    let result = [...supplies];

    // Search
    if (search) {
      const searchLower = search.toLowerCase();
      result = result.filter(
        (sup) =>
          sup.name.toLowerCase().includes(searchLower) ||
          sup.category.toLowerCase().includes(searchLower)
      );
    }

    // Category filter
    if (categoryFilter) {
      result = result.filter((sup) => sup.category === categoryFilter);
    }

    // Status filter
    if (statusFilter) {
      result = result.filter((sup) => sup.stockStatus === statusFilter);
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
        case 'currentBoxes':
          comparison = a.currentBoxes - b.currentBoxes;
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
  }, [supplies, search, categoryFilter, statusFilter, sortField, sortOrder]);

  // Pagination
  const totalPages = Math.ceil(filteredSupplies.length / pageSize);
  const paginatedSupplies = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredSupplies.slice(start, start + pageSize);
  }, [filteredSupplies, currentPage, pageSize]);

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
        setSelectedIds(new Set(paginatedSupplies.map((s) => s.id)));
      } else {
        setSelectedIds(new Set());
      }
    },
    [paginatedSupplies]
  );

  const handleAddBoxes = useCallback(
    (supply: Supply) => {
      if (onAddBoxes) {
        onAddBoxes(supply);
      }
    },
    [onAddBoxes]
  );

  const handleUseBox = useCallback(
    (supply: Supply) => {
      if (onUseBox) {
        onUseBox(supply);
      }
    },
    [onUseBox]
  );

  const handleEdit = useCallback(
    (supply: Supply) => {
      navigate(`/inventory/supplies/${supply.id}/edit`);
    },
    [navigate]
  );

  const confirmDelete = useCallback(async () => {
    if (!deleteTarget) {
      return;
    }
    await deleteSupply(deleteTarget.id);
    setDeleteTarget(null);
  }, [deleteTarget, deleteSupply]);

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
  if (suppliesLoading && supplies.length === 0) {
    return <SupplyListSkeleton />;
  }

  // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing
  const hasActiveFilters = search || categoryFilter || statusFilter;
  const allSelected =
    paginatedSupplies.length > 0 && paginatedSupplies.every((s) => selectedIds.has(s.id));

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-gray-900">Supplies</h2>
          <p className="text-sm text-gray-500">
            {filteredSupplies.length} supply item{filteredSupplies.length !== 1 ? 's' : ''}
          </p>
        </div>
        <ResponsiveButtonLink
          to="/inventory/supplies/new"
          label="Add Supply"
          icon={<Plus className="h-4 w-4" />}
          className="flex-shrink-0 shadow-sm"
        />
      </div>

      {/* Bulk Actions */}
      {selectedIds.size > 0 && (
        <div className="flex items-center gap-4 rounded-lg bg-primary-50 px-4 py-2">
          <span className="text-sm font-medium text-primary-700">{selectedIds.size} selected</span>
          <button
            onClick={() => {
              setSelectedIds(new Set());
            }}
            className="text-sm text-primary-600 hover:text-primary-700"
          >
            Clear
          </button>
          <div className="h-4 w-px bg-primary-200" />
          <button
            onClick={() => {
              toast.success(`${selectedIds.size} supply item(s) activated`);
              setSelectedIds(new Set());
            }}
            className="text-sm text-primary-600 hover:text-primary-700"
          >
            Activate
          </button>
          <button
            onClick={() => {
              toast.success(`${selectedIds.size} supply item(s) deactivated`);
              setSelectedIds(new Set());
            }}
            className="text-sm text-primary-600 hover:text-primary-700"
          >
            Deactivate
          </button>
        </div>
      )}

      {/* Search and Filters */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:flex-wrap">
        <div className="relative sm:flex-1 sm:min-w-[200px]">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            placeholder="Search supplies..."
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
              className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium ${
                categoryFilter
                  ? 'border-primary-300 bg-primary-50 text-primary-700'
                  : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-50'
              }`}
            >
              <Filter className="h-4 w-4" />
              Category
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
                    All Categories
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
                      {cat.label}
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
              className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium ${
                statusFilter
                  ? 'border-primary-300 bg-primary-50 text-primary-700'
                  : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-50'
              }`}
            >
              <Filter className="h-4 w-4" />
              Status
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
                    All Status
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
                      {status.label}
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
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Table */}
      {filteredSupplies.length === 0 ? (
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
                    label="Name"
                    field="name"
                    currentSort={sortField}
                    sortOrder={sortOrder}
                    onSort={handleSort}
                  />
                  <SortableHeader
                    label="Category"
                    field="category"
                    currentSort={sortField}
                    sortOrder={sortOrder}
                    onSort={handleSort}
                  />
                  <SortableHeader
                    label="Current Stock"
                    field="currentBoxes"
                    currentSort={sortField}
                    sortOrder={sortOrder}
                    onSort={handleSort}
                  />
                  <SortableHeader
                    label="Status"
                    field="stockStatus"
                    currentSort={sortField}
                    sortOrder={sortOrder}
                    onSort={handleSort}
                  />
                  <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                    Alert At
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-medium uppercase tracking-wider text-gray-500">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {paginatedSupplies.map((supply) => (
                  <SupplyRow
                    key={supply.id}
                    supply={supply}
                    isSelected={selectedIds.has(supply.id)}
                    onSelect={handleSelect}
                    onAddBoxes={handleAddBoxes}
                    onUseBox={handleUseBox}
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
              totalItems={filteredSupplies.length}
              pageSize={pageSize}
              onPageChange={handlePageChange}
              onPageSizeChange={handlePageSizeChange}
            />
          )}
        </div>
      )}

      {/* Loading overlay */}
      {suppliesLoading && supplies.length > 0 && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/20">
          <LoadingSpinner size="lg" />
        </div>
      )}

      <ConfirmDialog
        open={!!deleteTarget}
        title="Delete Supply"
        description={`Are you sure you want to delete "${deleteTarget?.name}"?`}
        confirmLabel="Delete"
        variant="danger"
        onConfirm={confirmDelete}
        onCancel={() => {
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}

export default SupplyList;
