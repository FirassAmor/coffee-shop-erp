import { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { X, Coffee, Clock, Flame, Star, FlaskConical } from 'lucide-react';
import { useMenuStore } from '@/store/menuStore';
import { useInventoryStore } from '@/store/inventoryStore';
import { useRestaurantStore } from '@/store/restaurantStore';
import { recipeService } from '@/services/recipeService';
import { RecipeBuilder } from './RecipeBuilder';
import type { RecipeRow } from './RecipeBuilder';
import { CanMakePreview } from './CanMakePreview';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { ImageUpload } from '@/components/ui/ImageUpload';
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
  const { currentRestaurant } = useRestaurantStore();
  const {
    ingredients: availableIngredients,
    fetchIngredients,
    setRestaurantId,
  } = useInventoryStore();
  const isEditing = !!item;
  const { t } = useTranslation();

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

  // Recipe state
  const [recipeIngredients, setRecipeIngredients] = useState<RecipeRow[]>([]);
  const [recipeLoading, setRecipeLoading] = useState(false);
  const [recipeSaveKey, setRecipeSaveKey] = useState(0);

  // Load ingredients for recipe builder
  useEffect(() => {
    if (isOpen && currentRestaurant?.id) {
      setRestaurantId(currentRestaurant.id);
      void fetchIngredients();
    }
  }, [isOpen, currentRestaurant?.id, setRestaurantId, fetchIngredients]);

  // Load existing recipe when editing
  const loadRecipe = useCallback(async (menuItemId: string) => {
    setRecipeLoading(true);
    try {
      const recipe = await recipeService.getRecipe(menuItemId);
      setRecipeIngredients(
        recipe.ingredients.map((ing) => ({
          ingredientId: ing.ingredient.id,
          ingredientName: ing.ingredient.name,
          portionsRequired: ing.portionsRequired,
          isOptional: ing.isOptional,
          currentStock: ing.ingredient.currentPortions,
        }))
      );
    } catch {
      // No recipe assigned yet — that's fine
      setRecipeIngredients([]);
    } finally {
      setRecipeLoading(false);
    }
  }, []);

  // Initialize form
  useEffect(() => {
    if (item) {
      setFormData({
        name: item.name,
        description: item.description ?? '',
        categoryId: item.categoryId,
        price: centsToPrice(item.price).toFixed(2),
        image: item.image ?? '',
        isAvailable: item.isAvailable,
        isFeatured: item.isFeatured,
        prepTime: item.prepTime?.toString() ?? '',
        calories: item.calories?.toString() ?? '',
        tags: item.tags?.join(', ') ?? '',
        allergens: item.allergens?.join(', ') ?? '',
      });
      void loadRecipe(item.id);
    } else {
      setFormData({
        name: '',
        description: '',
        categoryId: defaultCategoryId ?? categories[0]?.id ?? '',
        price: '',
        image: '',
        isAvailable: true,
        isFeatured: false,
        prepTime: '',
        calories: '',
        tags: '',
        allergens: '',
      });
      setRecipeIngredients([]);
    }
    setErrors({});
    clearError();
  }, [item, defaultCategoryId, categories, clearError, isOpen, loadRecipe]);

  const validate = (): boolean => {
    const newErrors: FormErrors = {};

    if (!formData.name.trim()) {
      newErrors.name = t('menu.form.nameRequired');
    } else if (formData.name.length > 200) {
      newErrors.name = t('menu.form.nameTooLong');
    }

    if (!formData.categoryId) {
      newErrors.categoryId = t('menu.form.categoryRequired');
    }

    const price = Number.parseFloat(formData.price);
    if (!formData.price || Number.isNaN(price) || price < 0) {
      newErrors.price = t('menu.form.priceRequired');
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const saveRecipe = async (menuItemId: string) => {
    if (recipeIngredients.length === 0) {
      return;
    }
    await recipeService.assignRecipe(menuItemId, {
      ingredients: recipeIngredients.map((r) => ({
        ingredientId: r.ingredientId,
        portionsRequired: r.portionsRequired,
        isOptional: r.isOptional,
      })),
    });
    setRecipeSaveKey((k) => k + 1);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validate()) {
      return;
    }

    setIsSubmitting(true);

    const price = priceToCents(Number.parseFloat(formData.price));
    const prepTime = formData.prepTime ? Number.parseInt(formData.prepTime, 10) : undefined;
    const calories = formData.calories ? Number.parseInt(formData.calories, 10) : undefined;
    const tags = formData.tags
      .split(',')
      .map((tag) => tag.trim())
      .filter(Boolean);
    const allergens = formData.allergens
      .split(',')
      .map((a) => a.trim())
      .filter(Boolean);

    try {
      if (item) {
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
        await saveRecipe(item.id);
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
        const created = await createItem(data);
        await saveRecipe(created.id);
      }
      onClose();
    } catch {
      // Error handled by store
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) {
    return null;
  }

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
              {isEditing ? t('menu.form.editItem') : t('menu.form.addItem')}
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
            <h3 className="text-sm font-medium text-gray-900">{t('menu.form.basicInfo')}</h3>

            <div className="grid gap-4 sm:grid-cols-2">
              {/* Name */}
              <div className="sm:col-span-2">
                <label htmlFor="name" className="mb-1 block text-sm font-medium text-gray-700">
                  {t('menu.form.itemName')} <span className="text-red-500">*</span>
                </label>
                <input
                  id="name"
                  type="text"
                  value={formData.name}
                  onChange={(e) => {
                    setFormData({ ...formData, name: e.target.value });
                  }}
                  placeholder={t('menu.form.namePlaceholder')}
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
                <label
                  htmlFor="categoryId"
                  className="mb-1 block text-sm font-medium text-gray-700"
                >
                  {t('menu.category')} <span className="text-red-500">*</span>
                </label>
                <select
                  id="categoryId"
                  value={formData.categoryId}
                  onChange={(e) => {
                    setFormData({ ...formData, categoryId: e.target.value });
                  }}
                  className={`w-full rounded-lg border px-4 py-2 focus:outline-none focus:ring-1 ${
                    errors.categoryId
                      ? 'border-red-300 focus:border-red-500 focus:ring-red-500'
                      : 'border-gray-300 focus:border-primary-500 focus:ring-primary-500'
                  }`}
                >
                  <option value="">{t('menu.form.selectCategory')}</option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
                {errors.categoryId && (
                  <p className="mt-1 text-xs text-red-600">{errors.categoryId}</p>
                )}
              </div>

              {/* Price */}
              <div>
                <label htmlFor="price" className="mb-1 block text-sm font-medium text-gray-700">
                  {t('menu.price')} <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-medium text-gray-400">
                    DT
                  </span>
                  <input
                    id="price"
                    type="number"
                    step="0.01"
                    min="0"
                    value={formData.price}
                    onChange={(e) => {
                      setFormData({ ...formData, price: e.target.value });
                    }}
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
                {t('menu.form.description')}
              </label>
              <textarea
                id="description"
                value={formData.description}
                onChange={(e) => {
                  setFormData({ ...formData, description: e.target.value });
                }}
                placeholder={t('menu.form.descriptionPlaceholder')}
                rows={3}
                className="w-full rounded-lg border border-gray-300 px-4 py-2 focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500"
              />
            </div>

            {/* Image Upload */}
            <ImageUpload
              value={formData.image}
              onChange={(url) => {
                setFormData({ ...formData, image: url });
              }}
            />
          </div>

          {/* Details */}
          <div className="space-y-4 border-t border-gray-200 pt-6">
            <h3 className="text-sm font-medium text-gray-900">{t('menu.form.details')}</h3>

            <div className="grid gap-4 sm:grid-cols-2">
              {/* Prep Time */}
              <div>
                <label htmlFor="prepTime" className="mb-1 block text-sm font-medium text-gray-700">
                  {t('menu.form.prepTime')}
                </label>
                <div className="relative">
                  <Clock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                  <input
                    id="prepTime"
                    type="number"
                    min="0"
                    value={formData.prepTime}
                    onChange={(e) => {
                      setFormData({ ...formData, prepTime: e.target.value });
                    }}
                    placeholder="5"
                    className="w-full rounded-lg border border-gray-300 py-2 pl-10 pr-4 focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500"
                  />
                </div>
              </div>

              {/* Calories */}
              <div>
                <label htmlFor="calories" className="mb-1 block text-sm font-medium text-gray-700">
                  {t('menu.form.calories')}
                </label>
                <div className="relative">
                  <Flame className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                  <input
                    id="calories"
                    type="number"
                    min="0"
                    value={formData.calories}
                    onChange={(e) => {
                      setFormData({ ...formData, calories: e.target.value });
                    }}
                    placeholder="100"
                    className="w-full rounded-lg border border-gray-300 py-2 pl-10 pr-4 focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500"
                  />
                </div>
              </div>

              {/* Tags */}
              <div>
                <label htmlFor="tags" className="mb-1 block text-sm font-medium text-gray-700">
                  {t('menu.form.tags')}
                </label>
                <input
                  id="tags"
                  type="text"
                  value={formData.tags}
                  onChange={(e) => {
                    setFormData({ ...formData, tags: e.target.value });
                  }}
                  placeholder={t('menu.form.tagsPlaceholder')}
                  className="w-full rounded-lg border border-gray-300 px-4 py-2 focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500"
                />
                <p className="mt-1 text-xs text-gray-500">{t('menu.form.separateWithCommas')}</p>
              </div>

              {/* Allergens */}
              <div>
                <label htmlFor="allergens" className="mb-1 block text-sm font-medium text-gray-700">
                  {t('menu.form.allergens')}
                </label>
                <input
                  id="allergens"
                  type="text"
                  value={formData.allergens}
                  onChange={(e) => {
                    setFormData({ ...formData, allergens: e.target.value });
                  }}
                  placeholder={t('menu.form.allergensPlaceholder')}
                  className="w-full rounded-lg border border-gray-300 px-4 py-2 focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500"
                />
                <p className="mt-1 text-xs text-gray-500">{t('menu.form.separateWithCommas')}</p>
              </div>
            </div>
          </div>

          {/* Recipe Builder */}
          <div className="space-y-4 border-t border-gray-200 pt-6">
            <div className="flex items-center gap-2">
              <FlaskConical className="h-4 w-4 text-gray-600" />
              <h3 className="text-sm font-medium text-gray-900">{t('menu.form.recipe')}</h3>
            </div>

            {recipeLoading ? (
              <div className="flex items-center justify-center py-4">
                <LoadingSpinner size="sm" />
                <span className="ml-2 text-sm text-gray-500">{t('menu.form.loadingRecipe')}</span>
              </div>
            ) : (
              <RecipeBuilder
                ingredients={recipeIngredients}
                onChange={setRecipeIngredients}
                availableIngredients={availableIngredients}
              />
            )}

            {/* Can Make Preview (edit mode only, after recipe saved) */}
            {item && recipeIngredients.length > 0 && (
              <CanMakePreview menuItemId={item.id} refreshKey={recipeSaveKey} />
            )}
          </div>

          {/* Toggles */}
          <div className="space-y-3 border-t border-gray-200 pt-6">
            <h3 className="text-sm font-medium text-gray-900">{t('menu.form.settings')}</h3>

            {/* Available Toggle */}
            <div className="flex items-center justify-between rounded-lg border border-gray-200 p-3">
              <div className="flex items-center gap-3">
                <div className="rounded-lg bg-green-50 p-2">
                  <Coffee className="h-4 w-4 text-green-600" />
                </div>
                <div>
                  <p className="text-sm font-medium text-gray-700">{t('menu.available')}</p>
                  <p className="text-xs text-gray-500">{t('menu.form.availableDesc')}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setFormData({ ...formData, isAvailable: !formData.isAvailable });
                }}
                className={`relative h-6 w-11 rounded-full transition-colors ${
                  formData.isAvailable ? 'bg-green-600' : 'bg-gray-300'
                }`}
              >
                <span
                  className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
                    formData.isAvailable ? 'translate-x-5' : 'translate-x-0'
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
                  <p className="text-sm font-medium text-gray-700">
                    {t('menu.form.featuredLabel')}
                  </p>
                  <p className="text-xs text-gray-500">{t('menu.form.featuredDesc')}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setFormData({ ...formData, isFeatured: !formData.isFeatured });
                }}
                className={`relative h-6 w-11 rounded-full transition-colors ${
                  formData.isFeatured ? 'bg-yellow-500' : 'bg-gray-300'
                }`}
              >
                <span
                  className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
                    formData.isFeatured ? 'translate-x-5' : 'translate-x-0'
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
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-primary-600 px-4 py-2 text-sm font-medium text-white hover:bg-primary-700 disabled:opacity-50"
            >
              {isSubmitting ? (
                <>
                  <LoadingSpinner size="sm" />
                  {t('common.saving')}
                </>
              ) : isEditing ? (
                t('menu.form.saveChanges')
              ) : (
                t('menu.form.createItem')
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default MenuItemFormModal;
