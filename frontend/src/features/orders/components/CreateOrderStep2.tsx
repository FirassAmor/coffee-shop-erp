import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useMenuStore } from '@/store/menuStore';
import { useRestaurantStore } from '@/store/restaurantStore';
import { ResponsiveActionBar } from '@/components/ui/ResponsiveActionBar';
import { Input } from '@/components/ui/Input';
import { Search, ShoppingCart } from 'lucide-react';
import { MenuItemPicker } from './MenuItemPicker';
import { OrderCartSidebar } from './OrderCartSidebar';

interface CartItem {
  menuItemId: string;
  menuItemName: string;
  price: number;
  quantity: number;
  notes: string;
}

interface CreateOrderStep2Props {
  cartItems: CartItem[];
  orderNotes: string;
  onAddToCart: (item: CartItem) => void;
  onRemoveFromCart: (menuItemId: string) => void;
  onUpdateQuantity: (menuItemId: string, quantity: number) => void;
  onNotesChange: (notes: string) => void;
}

export function CreateOrderStep2({
  cartItems,
  orderNotes,
  onAddToCart,
  onRemoveFromCart,
  onUpdateQuantity,
  onNotesChange,
}: CreateOrderStep2Props) {
  const { t } = useTranslation();
  const { items: menuItems, categories, fetchItems, fetchCategories } = useMenuStore();
  const { currentRestaurant } = useRestaurantStore();
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileView, setMobileView] = useState<'menu' | 'cart'>('menu');

  useEffect(() => {
    if (currentRestaurant?.id) {
      void fetchCategories(currentRestaurant.id);
      void fetchItems(currentRestaurant.id);
    }
  }, [currentRestaurant?.id, fetchCategories, fetchItems]);

  // Build category list from loaded categories
  const categoryOptions = [
    { id: 'all', name: t('orders.createOrder.step2.allCategory') },
    ...categories.filter((c) => c.isActive).map((c) => ({ id: c.id, name: c.name })),
  ];

  // Filter items
  const filtered = menuItems.filter((item) => {
    const matchesCategory = activeCategory === 'all' || item.categoryId === activeCategory;
    const matchesSearch =
      !searchQuery || item.name.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch && item.isAvailable;
  });

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Mobile tab bar */}
      <div className="flex border-b shrink-0 md:hidden">
        <button
          type="button"
          onClick={() => {
            setMobileView('menu');
          }}
          className={`flex-1 px-2 py-2.5 text-xs font-semibold transition-colors sm:text-sm ${
            mobileView === 'menu'
              ? 'text-amber-600 border-b-2 border-amber-600'
              : 'text-gray-500 hover:text-gray-700'
          }`}
        >
          {t('orders.createOrder.step2.menu')}
        </button>
        <button
          type="button"
          onClick={() => {
            setMobileView('cart');
          }}
          className={`flex-1 px-2 py-2.5 text-xs font-semibold transition-colors flex items-center justify-center gap-1 sm:text-sm ${
            mobileView === 'cart'
              ? 'text-amber-600 border-b-2 border-amber-600'
              : 'text-gray-500 hover:text-gray-700'
          }`}
        >
          <ShoppingCart className="w-3.5 h-3.5 shrink-0 sm:w-4 sm:h-4" />
          <span className="truncate">{t('orders.createOrder.step2.cart.summary')}</span>
          {cartItems.length > 0 && (
            <span className="shrink-0 rounded-full bg-amber-600 px-1.5 text-[11px] font-bold text-white">
              {cartItems.length}
            </span>
          )}
        </button>
      </div>

      {/* Main content */}
      <div className="flex flex-1 overflow-hidden">
        {/* Left: Menu browser */}
        <div
          className={`flex-col overflow-hidden border-r flex-1 ${
            mobileView === 'cart' ? 'hidden md:flex' : 'flex'
          }`}
        >
          {/* Search */}
          <div className="px-4 pt-4 pb-3 shrink-0">
            <Input
              placeholder={t('orders.createOrder.step2.searchPlaceholder')}
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
              }}
              leftIcon={<Search className="w-4 h-4" />}
            />
          </div>

          {/* Category tabs */}
          <div className="px-4 pb-3 shrink-0">
            <ResponsiveActionBar
              title={t('orders.createOrder.step2.allCategory')}
              moreLabel="More"
              visibleCount={3}
              mobileScrollable={true}
              items={categoryOptions.map((cat) => ({
                id: cat.id,
                label: cat.name,
                selected: activeCategory === cat.id,
                onSelect: () => {
                  setActiveCategory(cat.id);
                },
              }))}
            />
          </div>

          {/* Menu items grid */}
          <div className="flex-1 overflow-y-auto px-4 pb-4">
            <MenuItemPicker items={filtered} cartItems={cartItems} onAdd={onAddToCart} />
          </div>
        </div>

        {/* Right: Cart */}
        <div
          className={`shrink-0 flex-col overflow-hidden md:w-72 ${
            mobileView === 'menu' ? 'hidden md:flex' : 'flex w-full'
          }`}
        >
          <OrderCartSidebar
            cartItems={cartItems}
            orderNotes={orderNotes}
            onRemove={onRemoveFromCart}
            onUpdateQuantity={onUpdateQuantity}
            onNotesChange={onNotesChange}
          />
        </div>
      </div>
    </div>
  );
}
