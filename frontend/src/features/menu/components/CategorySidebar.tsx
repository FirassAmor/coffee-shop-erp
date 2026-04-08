import { useState, useRef } from 'react';
import { Plus, Edit2, Trash2, MoreVertical, GripVertical } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useMenuStore } from '@/store/menuStore';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import type { MenuCategory } from '@/types/menu';

interface CategorySidebarProps {
  readonly categories: MenuCategory[];
  readonly selectedCategoryId: string | null;
  readonly onSelectCategory: (categoryId: string | null) => void;
  readonly onAddCategory: () => void;
  readonly onEditCategory: (category: MenuCategory) => void;
  readonly loading: boolean;
}

export function CategorySidebar({
  categories,
  selectedCategoryId,
  onSelectCategory,
  onAddCategory,
  onEditCategory,
  loading,
}: CategorySidebarProps) {
  const { deleteCategory, reorderCategories, items } = useMenuStore();
  const { t } = useTranslation();
  const [menuOpen, setMenuOpen] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<MenuCategory | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const dragIdRef = useRef<string | null>(null);

  const handleDelete = async () => {
    if (!deleteTarget) {
      return;
    }
    await deleteCategory(deleteTarget.id);
    if (selectedCategoryId === deleteTarget.id) {
      onSelectCategory(null);
    }
    setDeleteTarget(null);
  };

  // Count items per category from the store's items array
  const getItemCount = (categoryId: string) => {
    return items.filter((item) => item.categoryId === categoryId).length;
  };

  const handleDragStart = (e: React.DragEvent, id: string) => {
    dragIdRef.current = id;
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e: React.DragEvent, id: string) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragIdRef.current !== id) {
      setDragOverId(id);
    }
  };

  const handleDrop = (e: React.DragEvent, targetId: string) => {
    e.preventDefault();
    const sourceId = dragIdRef.current;
    dragIdRef.current = null;
    setDragOverId(null);
    if (!sourceId || sourceId === targetId) {
      return;
    }
    const ids = categories.map((c) => c.id);
    const fromIdx = ids.indexOf(sourceId);
    const toIdx = ids.indexOf(targetId);
    if (fromIdx === -1 || toIdx === -1) {
      return;
    }
    const reordered = [...ids];
    reordered.splice(fromIdx, 1);
    reordered.splice(toIdx, 0, sourceId);
    void reorderCategories(reordered);
  };

  const handleDragEnd = () => {
    dragIdRef.current = null;
    setDragOverId(null);
  };

  if (loading) {
    return (
      <div className="space-y-2">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="h-10 animate-pulse rounded-lg bg-gray-200" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-1">
      {/* All Items */}
      <button
        onClick={() => {
          onSelectCategory(null);
        }}
        className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-left transition-colors ${
          selectedCategoryId === null
            ? 'bg-primary-50 text-primary-700 font-medium'
            : 'text-gray-600 hover:bg-gray-50'
        }`}
      >
        <span>{t('menu.allItems')}</span>
        <span className="text-xs text-gray-400">
          {categories.reduce((sum, cat) => sum + getItemCount(cat.id), 0)}
        </span>
      </button>

      {/* Divider */}
      <div className="my-2 border-t border-gray-200" />

      {/* Categories */}
      {categories.map((category) => (
        <div
          key={category.id}
          className={`group relative transition-all ${dragOverId === category.id ? 'border-t-2 border-primary-400' : ''}`}
          draggable
          onDragStart={(e) => {
            handleDragStart(e, category.id);
          }}
          onDragOver={(e) => {
            handleDragOver(e, category.id);
          }}
          onDrop={(e) => {
            handleDrop(e, category.id);
          }}
          onDragEnd={handleDragEnd}
        >
          <div
            role="button"
            tabIndex={0}
            onClick={() => {
              onSelectCategory(category.id);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                onSelectCategory(category.id);
              }
            }}
            className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-left transition-colors cursor-pointer ${
              selectedCategoryId === category.id
                ? 'bg-primary-50 text-primary-700 font-medium'
                : 'text-gray-600 hover:bg-gray-50'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <GripVertical className="h-4 w-4 text-gray-300 opacity-0 group-hover:opacity-100 cursor-grab flex-shrink-0" />
              <span className="truncate">{category.name}</span>
              {!category.isActive && (
                <span className="text-xs text-gray-400">({t('menu.hidden')})</span>
              )}
            </div>
            <div className="flex items-center gap-1">
              <span className="text-xs text-gray-400">{getItemCount(category.id)}</span>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setMenuOpen(menuOpen === category.id ? null : category.id);
                }}
                className="p-1 rounded opacity-0 group-hover:opacity-100 hover:bg-gray-200"
              >
                <MoreVertical className="h-4 w-4 text-gray-500" />
              </button>
            </div>
          </div>

          {/* Dropdown Menu */}
          {menuOpen === category.id && (
            <>
              <div
                className="fixed inset-0 z-10"
                onClick={() => {
                  setMenuOpen(null);
                }}
              />
              <div className="absolute right-0 top-full z-20 mt-1 w-36 rounded-lg border border-gray-200 bg-white py-1 shadow-lg">
                <button
                  onClick={() => {
                    onEditCategory(category);
                    setMenuOpen(null);
                  }}
                  className="flex w-full items-center gap-2 px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-100"
                >
                  <Edit2 className="h-3.5 w-3.5" />
                  {t('menu.edit')}
                </button>
                <button
                  onClick={() => {
                    setDeleteTarget(category);
                    setMenuOpen(null);
                  }}
                  className="flex w-full items-center gap-2 px-3 py-1.5 text-sm text-red-600 hover:bg-red-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  {t('menu.delete')}
                </button>
              </div>
            </>
          )}
        </div>
      ))}

      {/* Add Category Button */}
      <div className="pt-2 mt-2 border-t border-gray-200">
        <button
          onClick={onAddCategory}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-dashed border-gray-300 text-gray-600 hover:border-primary-300 hover:text-primary-600 hover:bg-primary-50 transition-colors"
        >
          <Plus className="h-4 w-4" />
          {t('menu.addCategory')}
        </button>
      </div>

      <ConfirmDialog
        open={!!deleteTarget}
        title={t('menu.deleteCategoryTitle')}
        description={t('menu.deleteCategoryDescription', { name: deleteTarget?.name })}
        confirmLabel={t('menu.delete')}
        variant="danger"
        onConfirm={handleDelete}
        onCancel={() => {
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}

export default CategorySidebar;
