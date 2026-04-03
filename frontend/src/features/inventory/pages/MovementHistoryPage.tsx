import { useState, useEffect, useMemo, useCallback } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  ArrowLeft,
  Search,
  Filter,
  Download,
  TrendingUp,
  TrendingDown,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Calendar,
  RefreshCw,
  X,
  Clock,
} from 'lucide-react';
import { useInventoryStore } from '@/store/inventoryStore';
import { useRestaurantStore } from '@/store/restaurantStore';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import type { StockMovement, MovementType, MovementReason, ItemType } from '@/types/inventory';

// ============================================================================
// Constants
// ============================================================================

const ITEM_TYPES: { value: ItemType; tKey: string }[] = [
  { value: 'INGREDIENT', tKey: 'inventory.itemTypeIngredients' },
  { value: 'SUPPLY', tKey: 'inventory.itemTypeSupplies' },
];

const MOVEMENT_TYPES: { value: MovementType; tKey: string }[] = [
  { value: 'ADD', tKey: 'inventory.movementTypeAdd' },
  { value: 'REDUCE', tKey: 'inventory.movementTypeReduce' },
  { value: 'AUTO_DEDUCT', tKey: 'inventory.movementTypeAutoDeduct' },
  { value: 'RESTORE', tKey: 'inventory.movementTypeRestore' },
];

const REASON_OPTIONS: { value: MovementReason; tKey: string }[] = [
  { value: 'PURCHASE', tKey: 'inventory.reasonPurchase' },
  { value: 'DONATION', tKey: 'inventory.reasonDonation' },
  { value: 'WASTE', tKey: 'inventory.reasonWaste' },
  { value: 'DAMAGED', tKey: 'inventory.reasonDamaged' },
  { value: 'THEFT', tKey: 'inventory.reasonTheft' },
  { value: 'CORRECTION', tKey: 'inventory.reasonCorrection' },
  { value: 'ORDER', tKey: 'inventory.reasonOrder' },
  { value: 'ORDER_CANCELLED', tKey: 'inventory.reasonOrderCancelled' },
];

const PAGE_SIZES = [10, 25, 50, 100];

// ============================================================================
// Sub-Components
// ============================================================================

interface MovementRowProps {
  readonly movement: StockMovement;
  readonly ingredients: Record<string, string>;
  readonly supplies: Record<string, string>;
}

function MovementRow({ movement, ingredients, supplies }: MovementRowProps) {
  const { t } = useTranslation();
  const isAdd = movement.movementType === 'ADD' || movement.movementType === 'RESTORE';

  // Get item name
  const itemName =
    movement.itemType === 'INGREDIENT'
      ? (ingredients[movement.itemId] ?? t('inventory.unknownIngredient'))
      : (supplies[movement.itemId] ?? t('inventory.unknownSupply'));

  // Format quantity
  const quantity =
    movement.itemType === 'INGREDIENT'
      ? movement.quantityPortions
        ? `${movement.quantityPortions} ${t('inventory.portions')}`
        : `${movement.quantityUnits ?? 0} ${t('inventory.units')}`
      : `${movement.quantityBoxes ?? 0} ${t('inventory.boxes')}`;

  // Translate movement type and reason
  const movementTypeLabel = MOVEMENT_TYPES.find((m) => m.value === movement.movementType)?.tKey;
  const reasonLabel = REASON_OPTIONS.find((r) => r.value === movement.reason)?.tKey;
  const itemTypeLabel = ITEM_TYPES.find((i) => i.value === movement.itemType)?.tKey;

  return (
    <tr className="hover:bg-gray-50">
      <td className="whitespace-nowrap px-4 py-3 text-sm text-gray-900">
        {new Date(movement.createdAt).toLocaleDateString()}
        <span className="ml-2 text-gray-500">
          {new Date(movement.createdAt).toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          })}
        </span>
      </td>
      <td className="px-4 py-3 text-sm">
        <Link
          to={`/inventory/${movement.itemType.toLowerCase()}s/${movement.itemId}`}
          className="font-medium text-primary-600 hover:text-primary-700"
        >
          {itemName}
        </Link>
        <span className="ml-2 inline-flex rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-600">
          {itemTypeLabel ? t(itemTypeLabel) : movement.itemType}
        </span>
      </td>
      <td className="whitespace-nowrap px-4 py-3 text-sm">
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${
            isAdd ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'
          }`}
        >
          {isAdd ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
          {movementTypeLabel ? t(movementTypeLabel) : movement.movementType.replaceAll('_', ' ')}
        </span>
      </td>
      <td className="whitespace-nowrap px-4 py-3 text-sm">
        <span className={isAdd ? 'text-green-600' : 'text-red-600'}>
          {isAdd ? '+' : '-'}
          {quantity}
        </span>
      </td>
      <td className="whitespace-nowrap px-4 py-3 text-sm text-gray-700">
        {reasonLabel ? t(reasonLabel) : movement.reason.replaceAll('_', ' ')}
      </td>
      <td className="px-4 py-3 text-sm text-gray-500">
        {(movement.notes as string | null | undefined) ?? '-'}
      </td>
      <td className="whitespace-nowrap px-4 py-3 text-sm text-gray-500">
        {movement.cost ? `${movement.cost.toFixed(3)} DT` : '-'}
      </td>
    </tr>
  );
}

function MovementListSkeleton() {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="h-8 w-48 animate-pulse rounded bg-gray-200" />
        <div className="h-10 w-32 animate-pulse rounded bg-gray-200" />
      </div>
      <div className="flex gap-4">
        <div className="h-10 flex-1 animate-pulse rounded bg-gray-200" />
        <div className="h-10 w-32 animate-pulse rounded bg-gray-200" />
        <div className="h-10 w-32 animate-pulse rounded bg-gray-200" />
      </div>
      <div className="rounded-lg border border-gray-200 bg-white">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="flex items-center gap-4 border-b border-gray-100 px-4 py-4">
            <div className="h-4 w-24 animate-pulse rounded bg-gray-200" />
            <div className="h-4 w-32 animate-pulse rounded bg-gray-200" />
            <div className="h-6 w-16 animate-pulse rounded-full bg-gray-200" />
            <div className="h-4 w-20 animate-pulse rounded bg-gray-200" />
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
      <Clock className="mx-auto h-12 w-12 text-gray-400" />
      <h3 className="mt-4 text-lg font-medium text-gray-900">{t('inventory.noMovementsFound')}</h3>
      <p className="mt-2 text-gray-500">{t('inventory.movementsAppearHere')}</p>
    </div>
  );
}

// ============================================================================
// Main Component
// ============================================================================

export function MovementHistoryPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { t } = useTranslation();
  const { currentRestaurant } = useRestaurantStore();
  const {
    movements,
    movementsLoading,
    ingredients,
    supplies,
    setRestaurantId,
    fetchMovements,
    fetchIngredients,
    fetchSupplies,
  } = useInventoryStore();

  // Filters from URL
  const itemTypeParam = searchParams.get('itemType') as ItemType | null;
  const itemIdParam = searchParams.get('itemId');
  const movementTypeParam = searchParams.get('movementType') as MovementType | null;
  const reasonParam = searchParams.get('reason') as MovementReason | null;

  // Local state
  const [search, setSearch] = useState('');
  const [itemTypeFilter, setItemTypeFilter] = useState<ItemType | null>(itemTypeParam);
  const [movementTypeFilter, setMovementTypeFilter] = useState<MovementType | null>(
    movementTypeParam
  );
  const [reasonFilter, setReasonFilter] = useState<MovementReason | null>(reasonParam);
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [showFilters, setShowFilters] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Create item name maps
  const ingredientNames = useMemo(() => {
    const map: Record<string, string> = {};
    for (const ing of ingredients) {
      map[ing.id] = ing.name;
    }
    return map;
  }, [ingredients]);

  const supplyNames = useMemo(() => {
    const map: Record<string, string> = {};
    for (const sup of supplies) {
      map[sup.id] = sup.name;
    }
    return map;
  }, [supplies]);

  // Initialize
  useEffect(() => {
    if (currentRestaurant?.id) {
      setRestaurantId(currentRestaurant.id);
      if (ingredients.length === 0) {
        void fetchIngredients();
      }
      if (supplies.length === 0) {
        void fetchSupplies();
      }
      void fetchMovements({
        itemType: itemTypeFilter ?? undefined,
        itemId: itemIdParam ?? undefined,
        movementType: movementTypeFilter ?? undefined,
        reason: reasonFilter ?? undefined,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        page: currentPage,
        limit: pageSize,
      });
    }
  }, [
    currentRestaurant?.id,
    setRestaurantId,
    fetchIngredients,
    fetchSupplies,
    fetchMovements,
    ingredients.length,
    supplies.length,
    itemTypeFilter,
    itemIdParam,
    movementTypeFilter,
    reasonFilter,
    startDate,
    endDate,
    currentPage,
    pageSize,
  ]);

  // Filter movements
  const filteredMovements = useMemo(() => {
    let result = [...movements];

    // Search by item name
    if (search) {
      const searchLower = search.toLowerCase();
      result = result.filter((m) => {
        const name =
          m.itemType === 'INGREDIENT' ? ingredientNames[m.itemId] : supplyNames[m.itemId];
        return name?.toLowerCase().includes(searchLower);
      });
    }

    // Filter by specific item ID (from URL)
    if (itemIdParam) {
      result = result.filter((m) => m.itemId === itemIdParam);
    }

    return result;
  }, [movements, search, itemIdParam, ingredientNames, supplyNames]);

  // Pagination
  const totalPages = Math.ceil(filteredMovements.length / pageSize);
  const paginatedMovements = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredMovements.slice(start, start + pageSize);
  }, [filteredMovements, currentPage, pageSize]);

  // Handlers
  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    await fetchMovements({
      itemType: itemTypeFilter ?? undefined,
      movementType: movementTypeFilter ?? undefined,
      reason: reasonFilter ?? undefined,
    });
    setIsRefreshing(false);
  }, [fetchMovements, itemTypeFilter, movementTypeFilter, reasonFilter]);

  const handleExportCSV = useCallback(() => {
    const headers = [
      'Date',
      'Time',
      'Item',
      'Type',
      'Movement Type',
      'Quantity',
      'Reason',
      'Notes',
      'Cost',
    ];
    const rows = filteredMovements.map((m) => {
      const name = m.itemType === 'INGREDIENT' ? ingredientNames[m.itemId] : supplyNames[m.itemId];
      const quantity =
        m.itemType === 'INGREDIENT'
          ? m.quantityPortions
            ? `${m.quantityPortions} portions`
            : `${m.quantityUnits ?? 0} units`
          : `${m.quantityBoxes ?? 0} boxes`;
      const isAdd = m.movementType === 'ADD' || m.movementType === 'RESTORE';

      return [
        new Date(m.createdAt).toLocaleDateString(),
        new Date(m.createdAt).toLocaleTimeString(),
        name ?? 'Unknown',
        m.itemType,
        m.movementType,
        `${isAdd ? '+' : '-'}${quantity}`,
        m.reason,
        (m.notes as string | null | undefined) ?? '',
        m.cost ? `${m.cost.toFixed(3)} DT` : '',
      ].join(',');
    });

    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `stock-movements-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }, [filteredMovements, ingredientNames, supplyNames]);

  const handleFilterChange = useCallback((key: string, value: string | null) => {
    setCurrentPage(1);
    switch (key) {
      case 'itemType':
        setItemTypeFilter(value as ItemType | null);
        break;
      case 'movementType':
        setMovementTypeFilter(value as MovementType | null);
        break;
      case 'reason':
        setReasonFilter(value as MovementReason | null);
        break;
    }
  }, []);

  const clearFilters = useCallback(() => {
    setSearch('');
    setItemTypeFilter(null);
    setMovementTypeFilter(null);
    setReasonFilter(null);
    setStartDate('');
    setEndDate('');
    setCurrentPage(1);
    setSearchParams({});
  }, [setSearchParams]);

  const hasActiveFilters = [
    search,
    itemTypeFilter,
    movementTypeFilter,
    reasonFilter,
    startDate,
    endDate,
  ].some(Boolean);

  // Loading state
  if (movementsLoading && movements.length === 0) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-4">
          <Link to="/inventory" className="rounded-lg p-2 text-gray-600 hover:bg-gray-100">
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <h1 className="text-2xl font-bold text-gray-900">
            {t('inventory.movementHistoryTitle')}
          </h1>
        </div>
        <MovementListSkeleton />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link to="/inventory" className="rounded-lg p-2 text-gray-600 hover:bg-gray-100">
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">
              {t('inventory.movementHistoryTitle')}
            </h1>
            <p className="text-sm text-gray-500">
              {filteredMovements.length} movement{filteredMovements.length !== 1 ? 's' : ''}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handleRefresh}
            disabled={isRefreshing}
            className="flex items-center gap-2 rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
            {t('common.refresh')}
          </button>
          <button
            onClick={handleExportCSV}
            className="flex items-center gap-2 rounded-lg bg-primary-600 px-4 py-2 text-sm font-medium text-white hover:bg-primary-700"
          >
            <Download className="h-4 w-4" />
            {t('common.exportCsv')}
          </button>
        </div>
      </div>

      {/* Search and Filters */}
      <div className="space-y-4">
        <div className="flex flex-wrap gap-3">
          {/* Search */}
          <div className="relative flex-1 min-w-0 sm:min-w-[200px]">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              placeholder={t('inventory.searchByItemName')}
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full rounded-lg border border-gray-300 py-2 pl-10 pr-4 focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500"
            />
          </div>

          {/* Filter Toggle */}
          <button
            onClick={() => {
              setShowFilters(!showFilters);
            }}
            className={`flex items-center gap-2 rounded-lg border px-4 py-2 text-sm font-medium ${
              hasActiveFilters
                ? 'border-primary-300 bg-primary-50 text-primary-700'
                : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-50'
            }`}
          >
            <Filter className="h-4 w-4" />
            {t('common.filters')}
            {hasActiveFilters && (
              <span className="rounded-full bg-primary-600 px-1.5 text-xs text-white">
                {
                  [itemTypeFilter, movementTypeFilter, reasonFilter, startDate, endDate].filter(
                    Boolean
                  ).length
                }
              </span>
            )}
            <ChevronDown
              className={`h-4 w-4 transition-transform ${showFilters ? 'rotate-180' : ''}`}
            />
          </button>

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

        {/* Filter Panel */}
        {showFilters && (
          <div className="rounded-lg border border-gray-200 bg-white p-4">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              {/* Item Type */}
              <div>
                <label
                  htmlFor="itemType-filter"
                  className="mb-1 block text-sm font-medium text-gray-700"
                >
                  {t('inventory.itemTypeLabel')}
                </label>
                <select
                  id="itemType-filter"
                  value={itemTypeFilter ?? ''}
                  onChange={(e) => {
                    handleFilterChange('itemType', e.target.value || null);
                  }}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500"
                >
                  <option value="">{t('inventory.allTypes')}</option>
                  {ITEM_TYPES.map((type) => (
                    <option key={type.value} value={type.value}>
                      {t(type.tKey)}
                    </option>
                  ))}
                </select>
              </div>

              {/* Movement Type */}
              <div>
                <label
                  htmlFor="movementType-filter"
                  className="mb-1 block text-sm font-medium text-gray-700"
                >
                  {t('inventory.movementTypeLabel')}
                </label>
                <select
                  id="movementType-filter"
                  value={movementTypeFilter ?? ''}
                  onChange={(e) => {
                    handleFilterChange('movementType', e.target.value || null);
                  }}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500"
                >
                  <option value="">{t('inventory.allMovementTypes')}</option>
                  {MOVEMENT_TYPES.map((type) => (
                    <option key={type.value} value={type.value}>
                      {t(type.tKey)}
                    </option>
                  ))}
                </select>
              </div>

              {/* Reason */}
              <div>
                <label
                  htmlFor="reason-filter"
                  className="mb-1 block text-sm font-medium text-gray-700"
                >
                  {t('inventory.reasonLabel')}
                </label>
                <select
                  id="reason-filter"
                  value={reasonFilter ?? ''}
                  onChange={(e) => {
                    handleFilterChange('reason', e.target.value || null);
                  }}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500"
                >
                  <option value="">{t('inventory.allReasons')}</option>
                  {REASON_OPTIONS.map((reason) => (
                    <option key={reason.value} value={reason.value}>
                      {t(reason.tKey)}
                    </option>
                  ))}
                </select>
              </div>

              {/* Start Date */}
              <div>
                <label htmlFor="startDate" className="mb-1 block text-sm font-medium text-gray-700">
                  {t('inventory.startDateLabel')}
                </label>
                <div className="relative">
                  <Calendar className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                  <input
                    id="startDate"
                    type="date"
                    value={startDate}
                    onChange={(e) => {
                      setStartDate(e.target.value);
                      setCurrentPage(1);
                    }}
                    className="w-full rounded-lg border border-gray-300 py-2 pl-10 pr-3 text-sm focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500"
                  />
                </div>
              </div>

              {/* End Date */}
              <div>
                <label htmlFor="endDate" className="mb-1 block text-sm font-medium text-gray-700">
                  {t('inventory.endDateLabel')}
                </label>
                <div className="relative">
                  <Calendar className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                  <input
                    id="endDate"
                    type="date"
                    value={endDate}
                    onChange={(e) => {
                      setEndDate(e.target.value);
                      setCurrentPage(1);
                    }}
                    className="w-full rounded-lg border border-gray-300 py-2 pl-10 pr-3 text-sm focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500"
                  />
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Table */}
      {filteredMovements.length === 0 ? (
        <EmptyState />
      ) : (
        <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                    {t('inventory.colDateTime')}
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                    {t('inventory.colItem')}
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                    {t('inventory.colType')}
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                    {t('inventory.colQuantity')}
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                    {t('inventory.colReason')}
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                    {t('inventory.colNotes')}
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                    {t('inventory.colCost')}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {paginatedMovements.map((movement) => (
                  <MovementRow
                    key={movement.id}
                    movement={movement}
                    ingredients={ingredientNames}
                    supplies={supplyNames}
                  />
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-gray-200 bg-white px-4 py-3">
              <div className="flex items-center gap-4">
                <span className="text-sm text-gray-700">
                  {t('inventory.filterShowing', {
                    from: (currentPage - 1) * pageSize + 1,
                    to: Math.min(currentPage * pageSize, filteredMovements.length),
                    total: filteredMovements.length,
                  })}
                </span>
                <select
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(Number(e.target.value));
                    setCurrentPage(1);
                  }}
                  className="rounded border border-gray-300 px-2 py-1 text-sm"
                >
                  {PAGE_SIZES.map((size) => (
                    <option key={size} value={size}>
                      {size} {t('common.perPage')}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    setCurrentPage((p) => Math.max(1, p - 1));
                  }}
                  disabled={currentPage === 1}
                  className="rounded border border-gray-300 p-1.5 text-gray-600 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                  let pageNum: number;
                  if (totalPages <= 5) {
                    pageNum = i + 1;
                  } else if (currentPage <= 3) {
                    pageNum = i + 1;
                  } else if (currentPage >= totalPages - 2) {
                    pageNum = totalPages - 4 + i;
                  } else {
                    pageNum = currentPage - 2 + i;
                  }
                  return (
                    <button
                      key={pageNum}
                      onClick={() => {
                        setCurrentPage(pageNum);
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
                    setCurrentPage((p) => Math.min(totalPages, p + 1));
                  }}
                  disabled={currentPage === totalPages}
                  className="rounded border border-gray-300 p-1.5 text-gray-600 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Loading overlay */}
      {movementsLoading && movements.length > 0 && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/20">
          <LoadingSpinner size="lg" />
        </div>
      )}
    </div>
  );
}

export default MovementHistoryPage;
