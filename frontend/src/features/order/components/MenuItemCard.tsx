import { useState } from 'react';
import { Coffee, Plus, Check } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { resolveImageUrl } from '@/utils/imageUrl';
import type { MenuItem } from '@/types';

interface MenuItemCardProps {
  item: MenuItem;
  onAdd: () => void;
}

import { formatPrice } from '@/utils/format';

export function MenuItemCard({ item, onAdd }: MenuItemCardProps) {
  const { t } = useTranslation();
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
    <div className="bg-white rounded-2xl overflow-hidden shadow-[0_2px_12px_rgba(0,0,0,0.06)] hover:shadow-[0_4px_20px_rgba(0,0,0,0.10)] transition-all duration-200 active:scale-[0.98]">
      <div className="flex gap-0">
        {/* Image */}
        <div className="w-[88px] flex-shrink-0 bg-gradient-to-br from-amber-50 to-orange-50 flex items-center justify-center overflow-hidden">
          {item.imageUrl ? (
            <img
              src={resolveImageUrl(item.imageUrl)}
              alt={item.name}
              className="w-full h-full object-cover"
              style={{ minHeight: '90px' }}
            />
          ) : (
            <Coffee className="h-9 w-9 text-amber-300" />
          )}
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0 px-3.5 py-3 flex flex-col justify-between gap-2">
          <div>
            <h3 className="font-bold text-gray-900 text-[15px] leading-snug">
              {item.name}
            </h3>
            {item.description && (
              <p className="text-[13px] text-gray-400 mt-0.5 line-clamp-2 leading-relaxed">
                {item.description}
              </p>
            )}
          </div>

          <div className="flex items-center justify-between">
            <div>
              {priceRange && priceRange.min !== priceRange.max ? (
                <span className="font-black text-amber-500 text-[15px]">
                  {formatPrice(priceRange.min)} – {formatPrice(priceRange.max)}
                </span>
              ) : (
                <span className="font-black text-amber-500 text-[15px]">
                  {formatPrice(item.price)}
                </span>
              )}
              {hasModifiers && (
                <span className="text-[11px] text-gray-400 ml-1.5 bg-gray-100 px-1.5 py-0.5 rounded-full">
                  {t('customerOrder.modifier.customizable')}
                </span>
              )}
            </div>
            <button
              onClick={(e) => {
                e.stopPropagation();
                handleAdd();
              }}
              className={`h-9 w-9 rounded-full flex items-center justify-center transition-all duration-200 shadow-sm ${
                justAdded
                  ? 'bg-green-500 text-white scale-110 shadow-green-500/30'
                  : 'bg-amber-500 text-white hover:bg-amber-600 active:scale-95 shadow-amber-500/30'
              }`}
            >
              {justAdded ? (
                <Check className="h-4 w-4" />
              ) : (
                <Plus className="h-5 w-5" />
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
