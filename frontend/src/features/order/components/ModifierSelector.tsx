import { useState } from 'react';
import { X, Check } from 'lucide-react';
import { Button } from '@/components/ui/Button';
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

const formatPrice = (cents: number) => `$${(cents / 100).toFixed(2)}`;

export function ModifierSelector({
  item,
  onConfirm,
  onClose,
}: ModifierSelectorProps) {
  const [selectedVariant, setSelectedVariant] = useState<
    MenuItemVariant | undefined
  >(item.variants?.find((v) => v.isDefault) ?? item.variants?.[0]);
  const [selectedOptions, setSelectedOptions] = useState<Set<string>>(
    new Set()
  );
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
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50">
      <div className="bg-white w-full max-w-lg rounded-t-2xl max-h-[80vh] flex flex-col animate-slide-up">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b">
          <div>
            <h3 className="text-lg font-semibold text-gray-900">{item.name}</h3>
            <p className="text-sm text-gray-500">Customize your order</p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-gray-100"
          >
            <X className="h-5 w-5 text-gray-500" />
          </button>
        </div>

        {/* Scrollable content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-5">
          {/* Variants */}
          {variants.length > 1 && (
            <div>
              <label className="block text-sm font-semibold text-gray-800 mb-2.5">
                Choose Size
              </label>
              <div className="flex gap-2 flex-wrap">
                {variants.map((v) => (
                  <button
                    key={v.id}
                    onClick={() => {
                      setSelectedVariant(v);
                    }}
                    className={`px-4 py-2.5 rounded-xl text-sm font-medium border-2 transition-all ${
                      selectedVariant?.id === v.id
                        ? 'border-amber-500 bg-amber-50 text-amber-700 shadow-sm'
                        : 'border-gray-200 text-gray-600 hover:border-gray-300'
                    }`}
                  >
                    {v.name}
                    {v.priceModifier !== 0 && (
                      <span className="ml-1.5 text-xs opacity-75">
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
              <label className="block text-sm font-semibold text-gray-800 mb-2.5">
                Add-ons
              </label>
              <div className="space-y-2">
                {options.map((opt) => {
                  const isSelected = selectedOptions.has(opt.id);
                  return (
                    <button
                      key={opt.id}
                      onClick={() => { toggleOption(opt.id); }}
                      className={`w-full flex items-center gap-3 p-3 rounded-xl border-2 transition-all text-left ${
                        isSelected
                          ? 'border-amber-500 bg-amber-50'
                          : 'border-gray-200 hover:border-gray-300'
                      }`}
                    >
                      <div className={`h-5 w-5 rounded-md flex items-center justify-center flex-shrink-0 transition-colors ${
                        isSelected
                          ? 'bg-amber-500 text-white'
                          : 'border-2 border-gray-300'
                      }`}>
                        {isSelected && <Check className="h-3.5 w-3.5" />}
                      </div>
                      <span className="flex-1 text-sm text-gray-700 font-medium">
                        {opt.name}
                      </span>
                      {opt.priceModifier !== 0 && (
                        <span className="text-sm text-gray-500">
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
            <label className="block text-sm font-semibold text-gray-800 mb-2">
              Special instructions
            </label>
            <textarea
              value={notes}
              onChange={(e) => {
                setNotes(e.target.value);
              }}
              placeholder="e.g. no ice, extra hot..."
              rows={2}
              className="w-full px-3 py-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-amber-500 focus:border-transparent resize-none"
            />
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t">
          <Button onClick={handleConfirm} className="w-full !py-3 !text-base !rounded-xl">
            Add to Order &mdash; {formatPrice(computedTotal())}
          </Button>
        </div>
      </div>
    </div>
  );
}
