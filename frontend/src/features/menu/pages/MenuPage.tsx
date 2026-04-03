import { useState, useEffect, useMemo } from 'react';
import { Plus, Search, RefreshCw, Coffee, AlertTriangle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useMenuStore } from '@/store/menuStore';
import { useRestaurantStore } from '@/store/restaurantStore';
import { useInventoryStore } from '@/store/inventoryStore';
import { recipeService } from '@/services/recipeService';
import { CategorySidebar } from '../components/CategorySidebar';
import { MenuItemCard } from '../components/MenuItemCard';
import { CategoryFormModal } from '../components/CategoryFormModal';
import { MenuItemFormModal } from '../components/MenuItemFormModal';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import type { MenuCategory, MenuItem, CanMakeAllResult } from '@/types/menu';

// ============================================================================
// Main Component
// ============================================================================

export default function MenuPage() {
  const { t } = useTranslation();
  const { currentRestaurant } = useRestaurantStore();
  const {
    categories,
    categoriesLoading,
    items,
    itemsLoading,
    error,
    fetchCategories,
    fetchItems,
    clearError,
  } = useMenuStore();

  const { setRestaurantId: setInventoryRestaurantId, fetchIngredients } = useInventoryStore();

  // Local state
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [canMakeData, setCanMakeData] = useState<CanMakeAllResult | null>(null);

  // Modal states
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [editingCategory, setEditingCategory] = useState<MenuCategory | null>(null);
  const [showItemModal, setShowItemModal] = useState(false);
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);

  // Fetch can-make data
  const fetchCanMake = async (restaurantId: string) => {
    try {
      const data = await recipeService.getCanMakeAll(restaurantId);
      setCanMakeData(data);
    } catch {
      // Non-critical — can-make badges just won't show
    }
  };

  // Fetch data on mount
  useEffect(() => {
    if (currentRestaurant?.id) {
      void fetchCategories(currentRestaurant.id);
      void fetchItems(currentRestaurant.id);
      void fetchCanMake(currentRestaurant.id);
      setInventoryRestaurantId(currentRestaurant.id);
      void fetchIngredients();
    }
  }, [
    currentRestaurant?.id,
    fetchCategories,
    fetchItems,
    setInventoryRestaurantId,
    fetchIngredients,
  ]);

  // Filter items based on category and search
  const filteredItems = useMemo(() => {
    let result = [...items];

    // Filter by category
    if (selectedCategoryId) {
      result = result.filter((item) => item.categoryId === selectedCategoryId);
    }

    // Filter by search
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      result = result.filter(
        (item) =>
          item.name.toLowerCase().includes(query) ||
          (item.description?.toLowerCase().includes(query) ?? false) ||
          (item.tags?.some((tag) => tag.toLowerCase().includes(query)) ?? false)
      );
    }

    return result;
  }, [items, selectedCategoryId, searchQuery]);

  // Handlers
  const handleRefresh = async () => {
    if (!currentRestaurant?.id) {
      return;
    }
    setIsRefreshing(true);
    clearError();
    await Promise.all([
      fetchCategories(currentRestaurant.id),
      fetchItems(currentRestaurant.id),
      fetchCanMake(currentRestaurant.id),
    ]);
    setIsRefreshing(false);
  };

  const handleAddCategory = () => {
    setEditingCategory(null);
    setShowCategoryModal(true);
  };

  const handleEditCategory = (category: MenuCategory) => {
    setEditingCategory(category);
    setShowCategoryModal(true);
  };

  const handleCloseCategoryModal = () => {
    setShowCategoryModal(false);
    setEditingCategory(null);
  };

  const handleAddItem = () => {
    setEditingItem(null);
    setShowItemModal(true);
  };

  const handleEditItem = (item: MenuItem) => {
    setEditingItem(item);
    setShowItemModal(true);
  };

  const handleViewItem = (item: MenuItem) => {
    // For now, open edit modal for viewing
    setEditingItem(item);
    setShowItemModal(true);
  };

  const handleCloseItemModal = () => {
    setShowItemModal(false);
    setEditingItem(null);
    // Refresh can-make data after potential recipe changes
    if (currentRestaurant?.id) {
      void fetchCanMake(currentRestaurant.id);
    }
  };

  // Get category name
  const getCategoryName = (categoryId: string) => {
    return categories.find((c) => c.id === categoryId)?.name ?? 'Unknown';
  };

  // Loading state
  const isLoading = categoriesLoading && itemsLoading && categories.length === 0;

  if (isLoading) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{t('menu.title')}</h1>
          <p className="mt-1 text-sm text-gray-500">{t('menu.subtitle')}</p>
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
            onClick={handleAddItem}
            className="flex items-center gap-2 rounded-lg bg-primary-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-primary-700"
          >
            <Plus className="h-4 w-4" />
            {t('menu.addItem')}
          </button>
        </div>
      </div>

      {/* Error Alert */}
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-700">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5" />
            <span>{error}</span>
            <button
              onClick={clearError}
              className="ml-auto text-sm font-medium text-red-600 hover:text-red-700"
            >
              {t('common.cancel')}
            </button>
          </div>
        </div>
      )}

      {/* Search */}
      <div className="flex gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            placeholder={t('menu.searchPlaceholder')}
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
            }}
            className="w-full rounded-lg border border-gray-300 py-2 pl-10 pr-4 focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500"
          />
        </div>
      </div>

      {/* Main Content */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-4">
        {/* Categories Sidebar */}
        <div className="lg:col-span-1">
          <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
            <h2 className="mb-4 font-semibold text-gray-900">{t('nav.menu')}</h2>
            <CategorySidebar
              categories={categories}
              selectedCategoryId={selectedCategoryId}
              onSelectCategory={setSelectedCategoryId}
              onAddCategory={handleAddCategory}
              onEditCategory={handleEditCategory}
              loading={categoriesLoading && categories.length === 0}
            />
          </div>
        </div>

        {/* Menu Items Grid */}
        <div className="lg:col-span-3">
          {/* Category Header */}
          {selectedCategoryId && (
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-gray-900">
                {getCategoryName(selectedCategoryId)}
              </h2>
              <span className="text-sm text-gray-500">
                {filteredItems.length}{' '}
                {filteredItems.length !== 1
                  ? t('menu.addItem').replace('Add ', '').toLowerCase() + 's'
                  : t('menu.addItem').replace('Add ', '').toLowerCase()}
              </span>
            </div>
          )}

          {/* Items */}
          {itemsLoading && items.length === 0 ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="rounded-xl border border-gray-200 bg-white">
                  <div className="aspect-video animate-pulse bg-gray-200 rounded-t-xl" />
                  <div className="p-4 space-y-3">
                    <div className="h-4 w-24 animate-pulse rounded bg-gray-200" />
                    <div className="h-3 w-full animate-pulse rounded bg-gray-200" />
                    <div className="flex justify-between">
                      <div className="h-5 w-16 animate-pulse rounded bg-gray-200" />
                      <div className="h-5 w-20 animate-pulse rounded-full bg-gray-200" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="rounded-xl border border-gray-200 bg-white py-16 text-center">
              <Coffee className="mx-auto h-12 w-12 text-gray-400" />
              <h3 className="mt-4 text-lg font-medium text-gray-900">
                {searchQuery ? t('menu.noItems') : t('menu.noItemsInCategory')}
              </h3>
              <p className="mt-2 text-gray-500">
                {searchQuery ? t('common.search') : t('menu.addItem')}
              </p>
              {!searchQuery && (
                <button
                  onClick={handleAddItem}
                  className="mt-4 inline-flex items-center gap-2 rounded-lg bg-primary-600 px-4 py-2 text-sm font-medium text-white hover:bg-primary-700"
                >
                  <Plus className="h-4 w-4" />
                  {t('menu.addItem')}
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {filteredItems.map((item) => (
                <MenuItemCard
                  key={item.id}
                  item={item}
                  onEdit={handleEditItem}
                  onView={handleViewItem}
                  canMake={canMakeData?.results[item.id]}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Category Modal */}
      <CategoryFormModal
        isOpen={showCategoryModal}
        onClose={handleCloseCategoryModal}
        category={editingCategory ?? undefined}
      />

      {/* Item Modal */}
      <MenuItemFormModal
        isOpen={showItemModal}
        onClose={handleCloseItemModal}
        item={editingItem ?? undefined}
        categories={categories}
        defaultCategoryId={selectedCategoryId ?? undefined}
      />
    </div>
  );
}
