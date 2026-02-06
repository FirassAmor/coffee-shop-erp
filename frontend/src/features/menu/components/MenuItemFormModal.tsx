import { useState, useEffect } from 'react';
import { X, Coffee, DollarSign, Clock, Flame, Star } from 'lucide-react';
import { useMenuStore } from '@/store/menuStore';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { priceToCents, centsToPrice } from '@/types/menu';
import type { MenuItem, MenuCategory, CreateItemInput, UpdateItemInput } from '@/types/menu';

interface MenuItemFormModalProps {
  readonly isOpen: boolean;
  readonly onClose: () => void;
  readonly item?: MenuItem; // If provided, we're editing
  readonly categories: MenuCategory[];
  readonly defaultCategoryId?: string;
}

interface FormData {
  name: string;
  description: string;
  categoryId: string;
  price: string;
  image: string;
  isAvailable: boolean;
  isFeatured: boolean;
  prepTime: string;
  calories: string;
  tags: string;
  allergens: string;
}

interface FormErrors {
  name?: string;
  categoryId?: string;
  price?: string;
}

export function MenuItemFormModal({
  isOpen,
  onClose,
  item,
  categories,
  defaultCategoryId,
}: MenuItemFormModalProps) {
  const { createItem, updateItem, error: storeError, clearError } = useMenuStore();
  const isEditing = !!item;

  const [formData, setFormData] = useState<FormData>({
    name: '',
    description: '',
    categoryId: '',
    price: '',
    image: '',
    isAvailable: true,
    isFeatured: false,
    prepTime: '',
    calories: '',
    tags: '',
    allergens: '',
  });
  const [errors, setErrors] = useState<FormErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Initialize form
  useEffect(() => {
    if (item) {
      setFormData({
        name: item.name,
        description: item.description || '',
        categoryId: item.categoryId,
        price: centsToPrice(item.price).toFixed(2),
        image: item.image || '',
        isAvailable: item.isAvailable,
        isFeatured: item.isFeatured,
        prepTime: item.prepTime?.toString() || '',
        calories: item.calories?.toString() || '',
        tags: item.tags?.join(', ') || '',
        allergens: item.allergens?.join(', ') || '',
      });
    } else {
      setFormData({
        name: '',
        description: '',
        categoryId: defaultCategoryId || (categories[0]?.id || ''),
        price: '',
        image: '',
        isAvailable: true,
        isFeatured: false,
        prepTime: '',
        calories: '',
        tags: '',
        allergens: '',
      });
    }
    setErrors({});
    clearError();
  }, [item, defaultCategoryId, categories, clearError, isOpen]);

  const validate = (): boolean => {
    const newErrors: FormErrors = {};

    if (!formData.name.trim()) {
      newErrors.name = 'Item name is required';
    } else if (formData.name.length > 200) {
      newErrors.name = 'Name must be 200 characters or less';
    }

    if (!formData.categoryId) {
      newErrors.categoryId = 'Category is required';
    }

    const price = Number.parseFloat(formData.price);
    if (!formData.price || Number.isNaN(price) || price < 0) {
      newErrors.price = 'Valid price is required';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validate()) return;

    setIsSubmitting(true);

    const price = priceToCents(Number.parseFloat(formData.price));
    const prepTime = formData.prepTime ? Number.parseInt(formData.prepTime, 10) : undefined;
    const calories = formData.calories ? Number.parseInt(formData.calories, 10) : undefined;
    const tags = formData.tags
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    const allergens = formData.allergens
      .split(',')
      .map((a) => a.trim())
      .filter(Boolean);

    try {
      if (isEditing && item) {
        const data: UpdateItemInput = {
          name: formData.name.trim(),
          description: formData.description.trim() || undefined,
          categoryId: formData.categoryId,
          price,
          image: formData.image.trim() || undefined,
          isAvailable: formData.isAvailable,
          isFeatured: formData.isFeatured,
          prepTime,
          calories,
          tags: tags.length > 0 ? tags : undefined,
          allergens: allergens.length > 0 ? allergens : undefined,
        };
        await updateItem(item.id, data);
      } else {
        const data: CreateItemInput = {
          name: formData.name.trim(),
          description: formData.description.trim() || undefined,
          categoryId: formData.categoryId,
          price,
          image: formData.image.trim() || undefined,
          isAvailable: formData.isAvailable,
          isFeatured: formData.isFeatured,
          prepTime,
          calories,
          tags: tags.length > 0 ? tags : undefined,
          allergens: allergens.length > 0 ? allergens : undefined,
        };
        await createItem(data);
      }
      onClose();
    } catch {
      // Error handled by store
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-white p-6 shadow-lg">
        {/* Header */}
        <div className="mb-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-primary-50 p-2">
              <Coffee className="h-5 w-5 text-primary-600" />
            </div>
            <h2 className="text-lg font-semibold text-gray-900">
              {isEditing ? 'Edit Menu Item' : 'Add Menu Item'}
            </h2>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Error Alert */}
        {storeError && (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {storeError}
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Basic Info */}
          <div className="space-y-4">
            <h3 className="text-sm font-medium text-gray-900">Basic Information</h3>

            <div className="grid gap-4 sm:grid-cols-2">
              {/* Name */}
              <div className="sm:col-span-2">
                <label htmlFor="name" className="mb-1 block text-sm font-medium text-gray-700">
                  Item Name <span className="text-red-500">*</span>
                </label>
                <input
                  id="name"
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g., Espresso"
                  className={`w-full rounded-lg border px-4 py-2 focus:outline-none focus:ring-1 ${
                    errors.name
                      ? 'border-red-300 focus:border-red-500 focus:ring-red-500'
                      : 'border-gray-300 focus:border-primary-500 focus:ring-primary-500'
                  }`}
                />
                {errors.name && <p className="mt-1 text-xs text-red-600">{errors.name}</p>}
              </div>

              {/* Category */}
              <div>
                <label htmlFor="categoryId" className="mb-1 block text-sm font-medium text-gray-700">
                  Category <span className="text-red-500">*</span>
                </label>
                <select
                  id="categoryId"
                  value={formData.categoryId}
                  onChange={(e) => setFormData({ ...formData, categoryId: e.target.value })}
                  className={`w-full rounded-lg border px-4 py-2 focus:outline-none focus:ring-1 ${
                    errors.categoryId
                      ? 'border-red-300 focus:border-red-500 focus:ring-red-500'
                      : 'border-gray-300 focus:border-primary-500 focus:ring-primary-500'
                  }`}
                >
                  <option value="">Select category</option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
                {errors.categoryId && <p className="mt-1 text-xs text-red-600">{errors.categoryId}</p>}
              </div>

              {/* Price */}
              <div>
                <label htmlFor="price" className="mb-1 block text-sm font-medium text-gray-700">
                  Price <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <DollarSign className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                  <input
                    id="price"
                    type="number"
                    step="0.01"
                    min="0"
                    value={formData.price}
                    onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                    placeholder="0.00"
                    className={`w-full rounded-lg border py-2 pl-10 pr-4 focus:outline-none focus:ring-1 ${
                      errors.price
                        ? 'border-red-300 focus:border-red-500 focus:ring-red-500'
                        : 'border-gray-300 focus:border-primary-500 focus:ring-primary-500'
                    }`}
                  />
                </div>
                {errors.price && <p className="mt-1 text-xs text-red-600">{errors.price}</p>}
              </div>
            </div>

            {/* Description */}
            <div>
              <label htmlFor="description" className="mb-1 block text-sm font-medium text-gray-700">
                Description
              </label>
              <textarea
                id="description"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Describe this menu item"
                rows={3}
                className="w-full rounded-lg border border-gray-300 px-4 py-2 focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500"
              />
            </div>

            {/* Image URL */}
            <div>
              <label htmlFor="image" className="mb-1 block text-sm font-medium text-gray-700">
                Image URL
              </label>
              <input
                id="image"
                type="url"
                value={formData.image}
                onChange={(e) => setFormData({ ...formData, image: e.target.value })}
                placeholder="https://example.com/image.jpg"
                className="w-full rounded-lg border border-gray-300 px-4 py-2 focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500"
              />
            </div>
          </div>

          {/* Details */}
          <div className="space-y-4 border-t border-gray-200 pt-6">
            <h3 className="text-sm font-medium text-gray-900">Details</h3>

            <div className="grid gap-4 sm:grid-cols-2">
              {/* Prep Time */}
              <div>
                <label htmlFor="prepTime" className="mb-1 block text-sm font-medium text-gray-700">
                  Prep Time (minutes)
                </label>
                <div className="relative">
                  <Clock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                  <input
                    id="prepTime"
                    type="number"
                    min="0"
                    value={formData.prepTime}
                    onChange={(e) => setFormData({ ...formData, prepTime: e.target.value })}
                    placeholder="5"
                    className="w-full rounded-lg border border-gray-300 py-2 pl-10 pr-4 focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500"
                  />
                </div>
              </div>

              {/* Calories */}
              <div>
                <label htmlFor="calories" className="mb-1 block text-sm font-medium text-gray-700">
                  Calories
                </label>
                <div className="relative">
                  <Flame className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                  <input
                    id="calories"
                    type="number"
                    min="0"
                    value={formData.calories}
                    onChange={(e) => setFormData({ ...formData, calories: e.target.value })}
                    placeholder="100"
                    className="w-full rounded-lg border border-gray-300 py-2 pl-10 pr-4 focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500"
                  />
                </div>
              </div>

              {/* Tags */}
              <div>
                <label htmlFor="tags" className="mb-1 block text-sm font-medium text-gray-700">
                  Tags
                </label>
                <input
                  id="tags"
                  type="text"
                  value={formData.tags}
                  onChange={(e) => setFormData({ ...formData, tags: e.target.value })}
                  placeholder="vegan, popular, new"
                  className="w-full rounded-lg border border-gray-300 px-4 py-2 focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500"
                />
                <p className="mt-1 text-xs text-gray-500">Separate with commas</p>
              </div>

              {/* Allergens */}
              <div>
                <label htmlFor="allergens" className="mb-1 block text-sm font-medium text-gray-700">
                  Allergens
                </label>
                <input
                  id="allergens"
                  type="text"
                  value={formData.allergens}
                  onChange={(e) => setFormData({ ...formData, allergens: e.target.value })}
                  placeholder="dairy, nuts, gluten"
                  className="w-full rounded-lg border border-gray-300 px-4 py-2 focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500"
                />
                <p className="mt-1 text-xs text-gray-500">Separate with commas</p>
              </div>
            </div>
          </div>

          {/* Toggles */}
          <div className="space-y-3 border-t border-gray-200 pt-6">
            <h3 className="text-sm font-medium text-gray-900">Settings</h3>

            {/* Available Toggle */}
            <div className="flex items-center justify-between rounded-lg border border-gray-200 p-3">
              <div className="flex items-center gap-3">
                <div className="rounded-lg bg-green-50 p-2">
                  <Coffee className="h-4 w-4 text-green-600" />
                </div>
                <div>
                  <p className="text-sm font-medium text-gray-700">Available</p>
                  <p className="text-xs text-gray-500">Show this item on the menu</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setFormData({ ...formData, isAvailable: !formData.isAvailable })}
                className={`relative h-6 w-11 rounded-full transition-colors ${
                  formData.isAvailable ? 'bg-green-600' : 'bg-gray-300'
                }`}
              >
                <span
                  className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
                    formData.isAvailable ? 'translate-x-5' : 'translate-x-0.5'
                  }`}
                />
              </button>
            </div>

            {/* Featured Toggle */}
            <div className="flex items-center justify-between rounded-lg border border-gray-200 p-3">
              <div className="flex items-center gap-3">
                <div className="rounded-lg bg-yellow-50 p-2">
                  <Star className="h-4 w-4 text-yellow-600" />
                </div>
                <div>
                  <p className="text-sm font-medium text-gray-700">Featured</p>
                  <p className="text-xs text-gray-500">Highlight this item on the menu</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setFormData({ ...formData, isFeatured: !formData.isFeatured })}
                className={`relative h-6 w-11 rounded-full transition-colors ${
                  formData.isFeatured ? 'bg-yellow-500' : 'bg-gray-300'
                }`}
              >
                <span
                  className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
                    formData.isFeatured ? 'translate-x-5' : 'translate-x-0.5'
                  }`}
                />
              </button>
            </div>
          </div>

          {/* Actions */}
          <div className="flex gap-3 border-t border-gray-200 pt-6">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-primary-600 px-4 py-2 text-sm font-medium text-white hover:bg-primary-700 disabled:opacity-50"
            >
              {isSubmitting ? (
                <>
                  <LoadingSpinner size="sm" />
                  Saving...
                </>
              ) : isEditing ? (
                'Save Changes'
              ) : (
                'Create Item'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default MenuItemFormModal;
