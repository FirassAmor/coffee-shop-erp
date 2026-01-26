import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { ShoppingCart, Plus, Minus, Coffee } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useCartStore } from '@/store/cartStore';

// Mock menu data for demo
const mockMenu = {
  categories: [
    {
      id: '1',
      name: 'Hot Drinks',
      items: [
        { id: '1', name: 'Espresso', description: 'Rich single shot', price: 295 },
        { id: '2', name: 'Cappuccino', description: 'Espresso with steamed milk', price: 445 },
        { id: '3', name: 'Latte', description: 'Smooth espresso with milk', price: 495 },
      ],
    },
    {
      id: '2',
      name: 'Cold Drinks',
      items: [
        { id: '4', name: 'Iced Latte', description: 'Chilled espresso with cold milk', price: 545 },
        { id: '5', name: 'Cold Brew', description: 'Slow-steeped for 20 hours', price: 495 },
      ],
    },
    {
      id: '3',
      name: 'Pastries',
      items: [
        { id: '6', name: 'Croissant', description: 'Buttery French pastry', price: 395 },
        { id: '7', name: 'Chocolate Muffin', description: 'Rich chocolate muffin', price: 345 },
      ],
    },
  ],
};

export default function PublicMenuPage() {
  const { slug, qrCode } = useParams();
  const [activeCategory, setActiveCategory] = useState('1');
  const cartItemCount = useCartStore((state) => state.getItemCount());

  // Format price from cents to dollars
  const formatPrice = (cents: number) => {
    return `$${(cents / 100).toFixed(2)}`;
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-white border-b shadow-sm">
        <div className="max-w-lg mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Coffee className="h-6 w-6 text-primary-600" />
            <span className="font-bold text-gray-900">Downtown Coffee</span>
          </div>
          <button className="relative p-2">
            <ShoppingCart className="h-6 w-6 text-gray-600" />
            {cartItemCount > 0 && (
              <span className="absolute -top-1 -right-1 h-5 w-5 bg-primary-600 text-white text-xs rounded-full flex items-center justify-center">
                {cartItemCount}
              </span>
            )}
          </button>
        </div>

        {/* Category tabs */}
        <div className="max-w-lg mx-auto px-4 pb-2 overflow-x-auto hide-scrollbar">
          <div className="flex gap-2">
            {mockMenu.categories.map((category) => (
              <button
                key={category.id}
                onClick={() => setActiveCategory(category.id)}
                className={`px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-colors ${
                  activeCategory === category.id
                    ? 'bg-primary-600 text-white'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                {category.name}
              </button>
            ))}
          </div>
        </div>
      </header>

      {/* Table info banner */}
      {qrCode && (
        <div className="max-w-lg mx-auto px-4 py-2">
          <div className="bg-primary-50 text-primary-800 rounded-lg px-4 py-2 text-sm text-center">
            You&apos;re ordering from Table {qrCode?.slice(-2)}
          </div>
        </div>
      )}

      {/* Menu Items */}
      <main className="max-w-lg mx-auto px-4 py-4 pb-24">
        {mockMenu.categories
          .filter((cat) => cat.id === activeCategory)
          .map((category) => (
            <div key={category.id} className="space-y-3">
              {category.items.map((item) => (
                <MenuItemCard
                  key={item.id}
                  item={item}
                  formatPrice={formatPrice}
                />
              ))}
            </div>
          ))}
      </main>

      {/* Cart Footer */}
      {cartItemCount > 0 && (
        <div className="fixed bottom-0 inset-x-0 bg-white border-t shadow-lg">
          <div className="max-w-lg mx-auto px-4 py-3">
            <Button className="w-full">
              <ShoppingCart className="h-4 w-4" />
              View Cart ({cartItemCount} items)
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

interface MenuItemCardProps {
  item: { id: string; name: string; description: string; price: number };
  formatPrice: (cents: number) => string;
}

function MenuItemCard({ item, formatPrice }: MenuItemCardProps) {
  const [quantity, setQuantity] = useState(0);

  return (
    <div className="bg-white rounded-xl p-4 shadow-soft border border-gray-100">
      <div className="flex gap-4">
        <div className="w-20 h-20 bg-gradient-to-br from-coffee-100 to-coffee-200 rounded-lg flex-shrink-0" />
        <div className="flex-1 min-w-0">
          <h3 className="font-semibold text-gray-900">{item.name}</h3>
          <p className="text-sm text-gray-500 mt-0.5">{item.description}</p>
          <div className="flex items-center justify-between mt-2">
            <span className="font-bold text-primary-600">{formatPrice(item.price)}</span>
            {quantity === 0 ? (
              <Button size="sm" onClick={() => setQuantity(1)}>
                <Plus className="h-4 w-4" />
                Add
              </Button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setQuantity(Math.max(0, quantity - 1))}
                  className="p-1 rounded-full bg-gray-100 hover:bg-gray-200"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="w-6 text-center font-medium">{quantity}</span>
                <button
                  onClick={() => setQuantity(quantity + 1)}
                  className="p-1 rounded-full bg-primary-100 hover:bg-primary-200 text-primary-600"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
