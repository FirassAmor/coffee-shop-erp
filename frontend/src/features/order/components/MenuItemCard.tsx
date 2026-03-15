import { useState } from 'react';
import { Coffee, Plus, Check } from 'lucide-react';
import { resolveImageUrl } from '@/utils/imageUrl';
import type { MenuItem } from '@/types';

interface MenuItemCardProps {
  item: MenuItem;
  onAdd: () => void;
}

import { formatPrice } from '@/utils/format';

export function MenuItemCard({ item, onAdd }: MenuItemCardProps) {
  const [justAdded, setJustAdded] = useState(false);

  const handleAdd = () => {
    onAdd();
    setJustAdded(true);
    setTimeout(() => { setJustAdded(false); }, 800);
  };

  const hasModifiers =
    // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing
    (item.options && item.options.length > 0) ||
    (item.variants && item.variants.length > 1);

  // Show price range if variants exist
  const priceRange = item.variants && item.variants.length > 1
    ? {
        min: item.price + Math.min(...item.variants.map(v => v.priceModifier)),
        max: item.price + Math.max(...item.variants.map(v => v.priceModifier)),
      }
    : null;

  return (
    <div className="bg-white rounded-xl p-3.5 shadow-sm border border-gray-100 active:scale-[0.98] transition-transform">
      <div className="flex gap-3">
        <div className="w-20 h-20 bg-gradient-to-br from-amber-50 to-amber-100 rounded-xl flex-shrink-0 flex items-center justify-center overflow-hidden">
          {item.imageUrl ? (
            <img
              src={resolveImageUrl(item.imageUrl)}
              alt={item.name}
              className="w-full h-full object-cover rounded-xl"
            />
          ) : (
            <Coffee className="h-8 w-8 text-amber-400" />
          )}
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="font-semibold text-gray-900 text-[15px] leading-snug">
            {item.name}
          </h3>
          {item.description && (
            <p className="text-sm text-gray-500 mt-0.5 line-clamp-2 leading-relaxed">
              {item.description}
            </p>
          )}
          <div className="flex items-center justify-between mt-2">
            <div>
              {priceRange && priceRange.min !== priceRange.max ? (
                <span className="font-bold text-amber-600">
                  {formatPrice(priceRange.min)} – {formatPrice(priceRange.max)}
                </span>
              ) : (
                <span className="font-bold text-amber-600">
                  {formatPrice(item.price)}
                </span>
              )}
              {hasModifiers && (
                <span className="text-xs text-gray-400 ml-1.5">
                  Customizable
                </span>
              )}
            </div>
            <button
              onClick={(e) => {
                e.stopPropagation();
                handleAdd();
              }}
              className={`h-9 w-9 rounded-full flex items-center justify-center transition-all duration-200 ${
                justAdded
                  ? 'bg-green-500 text-white scale-110'
                  : 'bg-amber-500 text-white hover:bg-amber-600 active:scale-95'
              }`}
            >
              {justAdded ? (
                <Check className="h-4 w-4" />
              ) : (
                <Plus className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
