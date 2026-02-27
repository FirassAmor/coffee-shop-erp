import { Coffee, Plus } from 'lucide-react';
import { resolveImageUrl } from '@/utils/imageUrl';
import type { MenuItem } from '@/types';

interface MenuItemCardProps {
  item: MenuItem;
  onAdd: () => void;
}

const formatPrice = (cents: number) => `$${(cents / 100).toFixed(2)}`;

export function MenuItemCard({ item, onAdd }: MenuItemCardProps) {
  return (
    <div className="bg-white rounded-xl p-4 shadow-sm border border-gray-100 active:scale-[0.98] transition-transform">
      <div className="flex gap-3">
        <div className="w-20 h-20 bg-gradient-to-br from-amber-50 to-amber-100 rounded-lg flex-shrink-0 flex items-center justify-center overflow-hidden">
          {item.imageUrl ? (
            <img
              src={resolveImageUrl(item.imageUrl)}
              alt={item.name}
              className="w-full h-full object-cover rounded-lg"
            />
          ) : (
            <Coffee className="h-8 w-8 text-amber-400" />
          )}
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="font-semibold text-gray-900">{item.name}</h3>
          {item.description && (
            <p className="text-sm text-gray-500 mt-0.5 line-clamp-2">
              {item.description}
            </p>
          )}
          <div className="flex items-center justify-between mt-2">
            <span className="font-bold text-amber-600">
              {formatPrice(item.price)}
            </span>
            <button
              onClick={(e) => {
                e.stopPropagation();
                onAdd();
              }}
              className="h-8 w-8 rounded-full bg-amber-500 text-white flex items-center justify-center hover:bg-amber-600 transition-colors"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
