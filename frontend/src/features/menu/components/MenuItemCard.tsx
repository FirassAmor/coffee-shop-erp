import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Edit2, Trash2, MoreVertical, Star } from 'lucide-react';
import { useMenuStore } from '@/store/menuStore';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { formatPrice } from '@/types/menu';
import { resolveImageUrl } from '@/utils/imageUrl';
import type { MenuItem, CanMakeResult } from '@/types/menu';

interface MenuItemCardProps {
  readonly item: MenuItem;
  readonly onEdit: (item: MenuItem) => void;
  readonly onView: (item: MenuItem) => void;
  readonly canMake?: CanMakeResult;
}

export function MenuItemCard({ item, onEdit, onView, canMake }: MenuItemCardProps) {
  const { deleteItem, toggleItemAvailability } = useMenuStore();
  const { t } = useTranslation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [isToggling, setIsToggling] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  const handleDelete = async () => {
    await deleteItem(item.id);
    setShowDeleteConfirm(false);
    setMenuOpen(false);
  };

  const handleToggleAvailability = async () => {
    setIsToggling(true);
    try {
      await toggleItemAvailability(item.id);
    } finally {
      setIsToggling(false);
    }
  };

  return (
    <div
      className={`group relative rounded-xl border bg-white shadow-sm transition-all hover:shadow-md ${
        item.isAvailable ? 'border-gray-200' : 'border-red-200 bg-gray-50'
      }`}
    >
      {/* Image */}
      <div
        onClick={() => {
          onView(item);
        }}
        className="cursor-pointer aspect-video overflow-hidden rounded-t-xl bg-gradient-to-br from-coffee-100 to-coffee-200 relative"
      >
        {item.image ? (
          <img
            src={resolveImageUrl(item.image)}
            alt={item.name}
            className={`h-full w-full object-cover ${!item.isAvailable ? 'grayscale opacity-50' : ''}`}
          />
        ) : (
          <div
            className={`flex h-full items-center justify-center text-coffee-300 ${!item.isAvailable ? 'opacity-40' : ''}`}
          >
            <span className="text-4xl">☕</span>
          </div>
        )}
        {!item.isAvailable && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/30">
            <span className="rounded-full bg-red-600 px-3 py-1 text-sm font-semibold text-white">
              Unavailable
            </span>
          </div>
        )}
      </div>

      {/* Featured Badge */}
      {item.isFeatured && (
        <div className="absolute left-2 top-2 flex items-center gap-1 rounded-full bg-yellow-400 px-2 py-0.5 text-xs font-medium text-yellow-900">
          <Star className="h-3 w-3" />
          Featured
        </div>
      )}

      {/* Availability Toggle */}
      <div className="absolute right-2 top-2">
        <button
          onClick={handleToggleAvailability}
          disabled={isToggling}
          role="switch"
          aria-checked={item.isAvailable}
          title={item.isAvailable ? t('menu.markUnavailable') : t('menu.markAvailable')}
          aria-label={item.isAvailable ? t('menu.markUnavailable') : t('menu.markAvailable')}
          className={`relative h-6 w-11 rounded-full transition-colors disabled:opacity-70 ${
            item.isAvailable ? 'bg-green-500' : 'bg-gray-300'
          }`}
        >
          <span
            aria-hidden="true"
            className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
              item.isAvailable ? 'translate-x-5' : 'translate-x-0'
            }`}
          />
        </button>
      </div>

      {/* Content */}
      <div
        className="p-4"
        onClick={() => {
          onView(item);
        }}
      >
        <h3
          className={`font-semibold cursor-pointer hover:text-primary-600 ${item.isAvailable ? 'text-gray-900' : 'text-gray-400'}`}
        >
          {item.name}
        </h3>
        {item.description && (
          <p className="mt-1 text-sm text-gray-500 line-clamp-2">{item.description}</p>
        )}

        {/* Tags */}
        {item.tags && item.tags.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1">
            {item.tags.slice(0, 3).map((tag) => (
              <span
                key={tag}
                className="rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-600"
              >
                {tag}
              </span>
            ))}
            {item.tags.length > 3 && (
              <span className="text-xs text-gray-400">+{item.tags.length - 3}</span>
            )}
          </div>
        )}

        {/* Footer */}
        <div className="mt-3 flex items-center justify-between">
          <span
            className={`text-lg font-bold ${item.isAvailable ? 'text-primary-600' : 'text-gray-400 line-through'}`}
          >
            {formatPrice(item.price)}
          </span>
          <div className="flex items-center gap-2">
            {item.prepTime && <span className="text-xs text-gray-400">{item.prepTime} min</span>}
            {canMake && !canMake.isUnlimited && (
              <span
                className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                  canMake.canMake === 0
                    ? 'bg-red-50 text-red-600'
                    : canMake.canMake < 10
                      ? 'bg-yellow-50 text-yellow-600'
                      : 'bg-blue-50 text-blue-600'
                }`}
              >
                {canMake.canMake === 0
                  ? t('menu.outOfStock')
                  : t('menu.servings', { count: canMake.canMake })}
              </span>
            )}
            <span
              className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                item.isAvailable ? 'bg-green-50 text-green-600' : 'bg-red-50 text-red-600'
              }`}
            >
              {item.isAvailable ? t('menu.available') : t('menu.unavailable')}
            </span>
            {/* Actions — always visible, inline with badges */}
            <div
              className="relative"
              onClick={(e) => {
                e.stopPropagation();
              }}
            >
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setMenuOpen(!menuOpen);
                }}
                className="rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
                aria-label={t('menu.itemActionsMenu')}
              >
                <MoreVertical className="h-4 w-4" />
              </button>

              {menuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-10"
                    onClick={() => {
                      setMenuOpen(false);
                    }}
                  />
                  <div className="absolute bottom-full right-0 z-20 mb-1 w-32 rounded-lg border border-gray-200 bg-white py-1 shadow-lg">
                    <button
                      onClick={() => {
                        onEdit(item);
                        setMenuOpen(false);
                      }}
                      className="flex w-full items-center gap-2 px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-100"
                    >
                      <Edit2 className="h-3.5 w-3.5" />
                      {t('common.edit')}
                    </button>
                    <button
                      onClick={() => {
                        setShowDeleteConfirm(true);
                        setMenuOpen(false);
                      }}
                      className="flex w-full items-center gap-2 px-3 py-1.5 text-sm text-red-600 hover:bg-red-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      {t('common.delete')}
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={showDeleteConfirm}
        title={t('menu.deleteItem')}
        description={t('menu.deleteItemDescription', { name: item.name })}
        confirmLabel={t('common.delete')}
        cancelLabel={t('common.cancel')}
        variant="danger"
        onConfirm={handleDelete}
        onCancel={() => {
          setShowDeleteConfirm(false);
        }}
      />
    </div>
  );
}

export default MenuItemCard;
