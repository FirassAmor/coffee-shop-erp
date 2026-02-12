import { useState } from 'react';
import { X } from 'lucide-react';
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
          <h3 className="text-lg font-semibold text-gray-900">{item.name}</h3>
          <button
            onClick={onClose}
            className="p-1 rounded-full hover:bg-gray-100"
          >
            <X className="h-5 w-5 text-gray-500" />
          </button>
        </div>

        {/* Scrollable content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-5">
          {/* Variants */}
          {variants.length > 1 && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Size
              </label>
              <div className="flex gap-2 flex-wrap">
                {variants.map((v) => (
                  <button
                    key={v.id}
                    onClick={() => {
                      setSelectedVariant(v);
                    }}
                    className={`px-4 py-2 rounded-lg text-sm font-medium border transition-colors ${
                      selectedVariant?.id === v.id
                        ? 'border-amber-500 bg-amber-50 text-amber-700'
                        : 'border-gray-200 text-gray-600 hover:border-gray-300'
                    }`}
                  >
                    {v.name}
                    {v.priceModifier !== 0 && (
                      <span className="ml-1 text-xs">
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
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Add-ons
              </label>
              <div className="space-y-2">
                {options.map((opt) => (
                  <label
                    key={opt.id}
                    className="flex items-center gap-3 p-3 rounded-lg border border-gray-200 cursor-pointer hover:bg-gray-50"
                  >
                    <input
                      type="checkbox"
                      checked={selectedOptions.has(opt.id)}
                      onChange={() => {
                        toggleOption(opt.id);
                      }}
                      className="h-4 w-4 rounded border-gray-300 text-amber-500 focus:ring-amber-500"
                    />
                    <span className="flex-1 text-sm text-gray-700">
                      {opt.name}
                    </span>
                    {opt.priceModifier !== 0 && (
                      <span className="text-sm text-gray-500">
                        +{formatPrice(opt.priceModifier)}
                      </span>
                    )}
                  </label>
                ))}
              </div>
            </div>
          )}

          {/* Notes */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Special instructions
            </label>
            <textarea
              value={notes}
              onChange={(e) => {
                setNotes(e.target.value);
              }}
              placeholder="e.g. no ice, extra hot..."
              rows={2}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-amber-500 focus:border-transparent resize-none"
            />
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t">
          <Button onClick={handleConfirm} className="w-full">
            Add to Cart &mdash; {formatPrice(computedTotal())}
          </Button>
        </div>
      </div>
    </div>
  );
}
