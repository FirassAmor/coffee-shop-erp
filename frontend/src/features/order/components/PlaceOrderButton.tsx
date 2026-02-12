import { ShoppingCart } from 'lucide-react';

interface PlaceOrderButtonProps {
  cartCount: number;
  total: number;
  onViewCart: () => void;
}

const formatPrice = (cents: number) => `$${(cents / 100).toFixed(2)}`;

export function PlaceOrderButton({
  cartCount,
  total,
  onViewCart,
}: PlaceOrderButtonProps) {
  if (cartCount === 0) {
    return null;
  }

  return (
    <div className="fixed bottom-0 inset-x-0 z-40 bg-white border-t shadow-lg">
      <div className="max-w-lg mx-auto px-4 py-3">
        <button
          onClick={onViewCart}
          className="w-full bg-amber-500 hover:bg-amber-600 text-white font-semibold py-3 px-4 rounded-xl flex items-center justify-between transition-colors"
        >
          <span className="flex items-center gap-2">
            <ShoppingCart className="h-5 w-5" />
            <span className="bg-white/20 rounded-full px-2 py-0.5 text-sm">
              {cartCount}
            </span>
          </span>
          <span>View Order</span>
          <span>{formatPrice(total)}</span>
        </button>
      </div>
    </div>
  );
}
