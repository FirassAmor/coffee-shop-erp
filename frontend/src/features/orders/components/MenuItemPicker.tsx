import type { MenuItem } from '@/types/menu';

interface CartItem {
  menuItemId: string;
  menuItemName: string;
  price: number;
  quantity: number;
  notes: string;
}

interface MenuItemPickerProps {
  items: MenuItem[];
  cartItems: CartItem[];
  onAdd: (item: CartItem) => void;
}

import { formatPrice } from '@/utils/format';

function formatCurrency(cents: number): string {
  return formatPrice(cents);
}

export function MenuItemPicker({ items, cartItems, onAdd }: MenuItemPickerProps) {
  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <p className="text-base font-semibold text-gray-900">No items found</p>
        <p className="mt-1 text-sm text-gray-500">Try a different category or search</p>
      </div>
    );
  }

  const getCartQuantity = (menuItemId: string) => {
    return cartItems.find((i) => i.menuItemId === menuItemId)?.quantity ?? 0;
  };

  return (
    <div className="grid grid-cols-2 gap-3">
      {items.map((item) => {
        const qty = getCartQuantity(item.id);

        return (
          <button
            key={item.id}
            type="button"
            className={`rounded-xl border p-3 flex flex-col gap-2 transition-all text-left ${
              qty > 0
                ? 'border-amber-400 bg-amber-50'
                : 'border-gray-200 bg-white hover:border-gray-300'
            }`}
            onClick={() => {
              onAdd({
                menuItemId: item.id,
                menuItemName: item.name,
                price: item.price,
                quantity: 1,
                notes: '',
              });
            }}
          >
            <div className="flex-1">
              <p className="font-semibold text-sm text-gray-900 leading-tight">
                {item.name}
              </p>
              {item.description && (
                <p className="text-xs text-gray-400 mt-0.5 line-clamp-2">
                  {item.description}
                </p>
              )}
            </div>

            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-amber-700">
                {formatCurrency(item.price)}
              </span>
              {qty > 0 && (
                <span className="text-xs font-bold bg-amber-600 text-white w-6 h-6 rounded-full flex items-center justify-center">
                  {qty}
                </span>
              )}
            </div>
          </button>
        );
      })}
    </div>
  );
}
