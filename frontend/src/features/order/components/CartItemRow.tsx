import { Plus, Minus, Trash2 } from 'lucide-react';
import type { CustomerCartItem } from '../store/customerOrderStore';

interface CartItemRowProps {
  item: CustomerCartItem;
  index: number;
  onUpdateQuantity: (index: number, quantity: number) => void;
  onRemove: (index: number) => void;
}

const formatPrice = (cents: number) => `$${(cents / 100).toFixed(2)}`;

export function CartItemRow({
  item,
  index,
  onUpdateQuantity,
  onRemove,
}: CartItemRowProps) {
  let unitPrice = item.menuItem.price;
  if (item.variant) {
    unitPrice += item.variant.priceModifier;
  }
  const optionsPrice = item.selectedOptions.reduce(
    (sum, so) => sum + so.option.priceModifier * so.quantity,
    0
  );
  const lineTotal = (unitPrice + optionsPrice) * item.quantity;

  return (
    <div className="flex gap-3 py-3">
      <div className="flex-1 min-w-0">
        <p className="font-medium text-gray-900">{item.menuItem.name}</p>
        {item.variant && (
          <p className="text-xs text-gray-500">{item.variant.name}</p>
        )}
        {item.selectedOptions.length > 0 && (
          <p className="text-xs text-gray-500">
            {item.selectedOptions.map((so) => so.option.name).join(', ')}
          </p>
        )}
        {item.notes && (
          <p className="text-xs text-gray-400 italic">{item.notes}</p>
        )}
        <p className="text-sm font-semibold text-gray-900 mt-1">
          {formatPrice(lineTotal)}
        </p>
      </div>
      <div className="flex items-center gap-2">
        {item.quantity === 1 ? (
          <button
            onClick={() => {
              onRemove(index);
            }}
            className="p-1.5 rounded-full bg-red-50 text-red-500 hover:bg-red-100"
            aria-label="Remove item from cart"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        ) : (
          <button
            onClick={() => {
              onUpdateQuantity(index, item.quantity - 1);
            }}
            className="p-1.5 rounded-full bg-gray-100 hover:bg-gray-200"
            aria-label="Decrease quantity"
          >
            <Minus className="h-4 w-4" />
          </button>
        )}
        <span className="w-6 text-center text-sm font-medium">
          {item.quantity}
        </span>
        <button
          onClick={() => {
            onUpdateQuantity(index, item.quantity + 1);
          }}
          className="p-1.5 rounded-full bg-amber-100 text-amber-600 hover:bg-amber-200"
          aria-label="Increase quantity"
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
