import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useMenuStore } from '@/store/menuStore';
import { useRestaurantStore } from '@/store/restaurantStore';
import { Input } from '@/components/ui/Input';
import { Search } from 'lucide-react';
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
    <div className="flex h-full overflow-hidden">
      {/* Left: Menu browser */}
      <div className="flex-1 flex flex-col overflow-hidden border-r">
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
        <div className="flex gap-2 px-4 pb-3 overflow-x-auto shrink-0">
          {categoryOptions.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => {
                setActiveCategory(cat.id);
              }}
              className={`shrink-0 px-4 py-1.5 rounded-full text-sm font-medium transition-colors border ${
                activeCategory === cat.id
                  ? 'bg-amber-600 text-white border-amber-600'
                  : 'bg-white text-gray-600 border-gray-200 hover:border-gray-300'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>

        {/* Menu items grid */}
        <div className="flex-1 overflow-y-auto px-4 pb-4">
          <MenuItemPicker items={filtered} cartItems={cartItems} onAdd={onAddToCart} />
        </div>
      </div>

      {/* Right: Cart */}
      <div className="w-72 shrink-0 flex flex-col overflow-hidden">
        <OrderCartSidebar
          cartItems={cartItems}
          orderNotes={orderNotes}
          onRemove={onRemoveFromCart}
          onUpdateQuantity={onUpdateQuantity}
          onNotesChange={onNotesChange}
        />
      </div>
    </div>
  );
}
