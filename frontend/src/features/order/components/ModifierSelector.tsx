import { useState } from 'react';
import { X, Check } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { MenuItem, MenuItemVariant } from '@/types';
import type { CustomerCartItemOption } from '../store/customerOrderStore';

interface ModifierSelectorProps {
  item: MenuItem;
  onConfirm: (
    selectedOptions: CustomerCartItemOption[],
    variant: MenuItemVariant | undefined,
    notes: string
  ) => void;
  onClose: () => void;
}

import { formatPrice } from '@/utils/format';

export function ModifierSelector({ item, onConfirm, onClose }: ModifierSelectorProps) {
  const { t } = useTranslation();
  const [selectedVariant, setSelectedVariant] = useState<MenuItemVariant | undefined>(
    item.variants?.find((v) => v.isDefault) ?? item.variants?.[0]
  );
  const [selectedOptions, setSelectedOptions] = useState<Set<string>>(new Set());
  const [notes, setNotes] = useState('');

  const options = item.options?.filter((o) => o.isAvailable) ?? [];
  const variants = item.variants?.filter((v) => v.isAvailable) ?? [];

  const toggleOption = (optionId: string) => {
    setSelectedOptions((prev) => {
      const next = new Set(prev);
      if (next.has(optionId)) {
        next.delete(optionId);
      } else {
        next.add(optionId);
      }
      return next;
    });
  };

  const computedTotal = () => {
    let total = item.price;
    if (selectedVariant) {
      total += selectedVariant.priceModifier;
    }
    for (const optId of selectedOptions) {
      const opt = options.find((o) => o.id === optId);
      if (opt) {
        total += opt.priceModifier;
      }
    }
    return total;
  };

  const handleConfirm = () => {
    const cartOptions: CustomerCartItemOption[] = [];
    for (const optId of selectedOptions) {
      const opt = options.find((o) => o.id === optId);
      if (opt) {
        cartOptions.push({ option: opt, quantity: 1 });
      }
    }
    onConfirm(cartOptions, selectedVariant, notes);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />

      {/* Sheet */}
      <div className="relative bg-white w-full max-w-lg rounded-t-3xl max-h-[82vh] flex flex-col animate-slide-up shadow-[0_-8px_40px_rgba(0,0,0,0.18)]">
        {/* Handle bar */}
        <div className="flex justify-center pt-3 pb-1">
          <div className="h-1 w-10 bg-gray-200 rounded-full" />
        </div>

        {/* Gradient accent strip */}
        <div className="h-1 mx-5 rounded-full bg-gradient-to-r from-amber-400 to-orange-400 mb-3" />

        {/* Header */}
        <div className="flex items-start justify-between px-5 pb-3 border-b border-gray-100">
          <div className="flex-1 min-w-0 pr-4">
            <h3 className="text-base font-bold text-gray-900 leading-snug">{item.name}</h3>
            <p className="text-xs text-gray-400 mt-0.5">
              {t('customerOrder.modifier.customizeOrder')}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-gray-100 transition-colors flex-shrink-0"
          >
            <X className="h-5 w-5 text-gray-400" />
          </button>
        </div>

        {/* Scrollable content */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-6">
          {/* Variants */}
          {variants.length > 1 && (
            <div>
              <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-3">
                {t('customerOrder.modifier.chooseSize')}
              </p>
              <div className="flex gap-2 flex-wrap">
                {variants.map((v) => (
                  <button
                    key={v.id}
                    onClick={() => {
                      setSelectedVariant(v);
                    }}
                    className={`px-4 py-2.5 rounded-2xl text-sm font-semibold border-2 transition-all ${
                      selectedVariant?.id === v.id
                        ? 'border-amber-500 bg-amber-500 text-white shadow-sm shadow-amber-500/25'
                        : 'border-gray-200 text-gray-600 hover:border-amber-200 hover:bg-amber-50'
                    }`}
                  >
                    {v.name}
                    {v.priceModifier !== 0 && (
                      <span
                        className={`ml-1.5 text-xs ${
                          selectedVariant?.id === v.id ? 'opacity-80' : 'text-gray-400'
                        }`}
                      >
                        {v.priceModifier > 0 ? '+' : ''}
                        {formatPrice(v.priceModifier)}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Options */}
          {options.length > 0 && (
            <div>
              <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-3">
                {t('customerOrder.modifier.addOns')}
              </p>
              <div className="space-y-2">
                {options.map((opt) => {
                  const isSelected = selectedOptions.has(opt.id);
                  return (
                    <button
                      key={opt.id}
                      onClick={() => {
                        toggleOption(opt.id);
                      }}
                      className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl border-2 transition-all text-left ${
                        isSelected
                          ? 'border-amber-400 bg-amber-50'
                          : 'border-gray-100 bg-gray-50 hover:border-amber-200 hover:bg-amber-50/50'
                      }`}
                    >
                      <div
                        className={`h-5 w-5 rounded-full flex items-center justify-center flex-shrink-0 transition-all ${
                          isSelected ? 'bg-amber-500 text-white' : 'border-2 border-gray-300'
                        }`}
                      >
                        {isSelected && <Check className="h-3 w-3" />}
                      </div>
                      <span className="flex-1 text-sm text-gray-800 font-medium">{opt.name}</span>
                      {opt.priceModifier !== 0 && (
                        <span className="text-xs font-semibold text-gray-400 bg-white px-2 py-0.5 rounded-full border border-gray-200">
                          +{formatPrice(opt.priceModifier)}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Notes */}
          <div>
            <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-3">
              {t('customerOrder.modifier.specialInstructions')}
            </p>
            <textarea
              value={notes}
              onChange={(e) => {
                setNotes(e.target.value);
              }}
              placeholder={t('customerOrder.modifier.instructionsPlaceholder')}
              rows={2}
              className="w-full px-4 py-3 border border-gray-200 rounded-2xl text-sm focus:ring-2 focus:ring-amber-400 focus:border-transparent resize-none bg-gray-50 placeholder:text-gray-400 transition-all"
            />
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-4 border-t border-gray-100">
          <button
            onClick={handleConfirm}
            className="w-full bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white font-bold py-4 rounded-2xl text-base transition-all active:scale-[0.98] shadow-lg shadow-amber-500/25"
          >
            {t('customerOrder.modifier.addToOrder', { total: formatPrice(computedTotal()) })}
          </button>
        </div>
      </div>
    </div>
  );
}
