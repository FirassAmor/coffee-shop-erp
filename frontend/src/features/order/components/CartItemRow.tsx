import { Plus, Minus, Trash2 } from 'lucide-react';
import type { CustomerCartItem } from '../store/customerOrderStore';

interface CartItemRowProps {
  item: CustomerCartItem;
  index: number;
  onUpdateQuantity: (index: number, quantity: number) => void;
  onRemove: (index: number) => void;
}

import { formatPrice } from '@/utils/format';

export function CartItemRow({ item, index, onUpdateQuantity, onRemove }: CartItemRowProps) {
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
    <div className="flex gap-3.5 py-3.5 border-b border-gray-50 last:border-0">
      <div className="flex-1 min-w-0">
        <p className="font-bold text-gray-900 text-[14px] leading-snug">{item.menuItem.name}</p>
        {item.variant && (
          <p className="text-xs text-amber-600 font-medium mt-0.5">{item.variant.name}</p>
        )}
        {item.selectedOptions.length > 0 && (
          <p className="text-xs text-gray-400 mt-0.5">
            + {item.selectedOptions.map((so) => so.option.name).join(', ')}
          </p>
        )}
        {item.notes && <p className="text-xs text-gray-400 italic mt-0.5">{item.notes}</p>}
        <p className="text-sm font-black text-amber-500 mt-1.5">{formatPrice(lineTotal)}</p>
      </div>

      {/* Quantity controls */}
      <div className="flex items-center gap-1.5 self-center">
        {item.quantity === 1 ? (
          <button
            onClick={() => {
              onRemove(index);
            }}
            className="h-7 w-7 rounded-full bg-red-50 text-red-400 hover:bg-red-100 hover:text-red-500 flex items-center justify-center transition-colors"
            aria-label="Remove item"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        ) : (
          <button
            onClick={() => {
              onUpdateQuantity(index, item.quantity - 1);
            }}
            className="h-7 w-7 rounded-full bg-gray-100 hover:bg-gray-200 flex items-center justify-center transition-colors"
            aria-label="Decrease quantity"
          >
            <Minus className="h-3.5 w-3.5 text-gray-600" />
          </button>
        )}
        <span className="w-5 text-center text-sm font-bold text-gray-800">{item.quantity}</span>
        <button
          onClick={() => {
            onUpdateQuantity(index, item.quantity + 1);
          }}
          className="h-7 w-7 rounded-full bg-amber-500 hover:bg-amber-600 text-white flex items-center justify-center transition-colors shadow-sm shadow-amber-500/30"
          aria-label="Increase quantity"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
