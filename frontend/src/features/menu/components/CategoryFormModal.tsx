import { useState, useEffect } from 'react';
import { X, FolderPlus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useMenuStore } from '@/store/menuStore';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import type { MenuCategory, CreateCategoryInput, UpdateCategoryInput } from '@/types/menu';

interface CategoryFormModalProps {
  readonly isOpen: boolean;
  readonly onClose: () => void;
  readonly category?: MenuCategory; // If provided, we're editing
}

interface FormData {
  name: string;
  description: string;
  image: string;
  isActive: boolean;
}

interface FormErrors {
  name?: string;
}

export function CategoryFormModal({ isOpen, onClose, category }: CategoryFormModalProps) {
  const { createCategory, updateCategory, error: storeError, clearError } = useMenuStore();
  const { t } = useTranslation();
  const isEditing = !!category;

  const [formData, setFormData] = useState<FormData>({
    name: '',
    description: '',
    image: '',
    isActive: true,
  });
  const [errors, setErrors] = useState<FormErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Initialize form with category data
  useEffect(() => {
    if (category) {
      setFormData({
        name: category.name,
        description: category.description ?? '',
        image: category.image ?? '',
        isActive: category.isActive,
      });
    } else {
      setFormData({
        name: '',
        description: '',
        image: '',
        isActive: true,
      });
    }
    setErrors({});
    clearError();
  }, [category, clearError, isOpen]);

  const validate = (): boolean => {
    const newErrors: FormErrors = {};

    if (!formData.name.trim()) {
      newErrors.name = t('menu.categoryForm.categoryNameRequired');
    } else if (formData.name.length > 100) {
      newErrors.name = t('menu.categoryForm.categoryNameTooLong');
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validate()) {
      return;
    }

    setIsSubmitting(true);

    try {
      // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
      if (isEditing && category) {
        const data: UpdateCategoryInput = {
          name: formData.name.trim(),
          description: formData.description.trim() || undefined,
          image: formData.image.trim() || undefined,
          isActive: formData.isActive,
        };
        await updateCategory(category.id, data);
      } else {
        const data: CreateCategoryInput = {
          name: formData.name.trim(),
          description: formData.description.trim() || undefined,
          image: formData.image.trim() || undefined,
          isActive: formData.isActive,
        };
        await createCategory(data);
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
      <div className="relative w-full max-w-md rounded-xl bg-white p-6 shadow-lg max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="mb-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-primary-50 p-2">
              <FolderPlus className="h-5 w-5 text-primary-600" />
            </div>
            <h2 className="text-lg font-semibold text-gray-900">
              {isEditing ? t('menu.editCategory') : t('menu.addCategory')}
            </h2>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
            aria-label="Close dialog"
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
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Name */}
          <div>
            <label htmlFor="name" className="mb-1 block text-sm font-medium text-gray-700">
              {t('menu.categoryForm.categoryName')} <span className="text-red-500">*</span>
            </label>
            <input
              id="name"
              type="text"
              value={formData.name}
              onChange={(e) => {
                setFormData({ ...formData, name: e.target.value });
              }}
              placeholder={t('menu.categoryForm.categoryNamePlaceholder')}
              className={`w-full rounded-lg border px-4 py-2 focus:outline-none focus:ring-1 ${
                errors.name
                  ? 'border-red-300 focus:border-red-500 focus:ring-red-500'
                  : 'border-gray-300 focus:border-primary-500 focus:ring-primary-500'
              }`}
            />
            {errors.name && <p className="mt-1 text-xs text-red-600">{errors.name}</p>}
          </div>

          {/* Description */}
          <div>
            <label htmlFor="description" className="mb-1 block text-sm font-medium text-gray-700">
              {t('menu.categoryForm.description')}
            </label>
            <textarea
              id="description"
              value={formData.description}
              onChange={(e) => {
                setFormData({ ...formData, description: e.target.value });
              }}
              placeholder={t('menu.categoryForm.descriptionPlaceholder')}
              rows={3}
              className="w-full rounded-lg border border-gray-300 px-4 py-2 focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500"
            />
          </div>

          {/* Image URL */}
          <div>
            <label htmlFor="image" className="mb-1 block text-sm font-medium text-gray-700">
              {t('menu.categoryForm.imageUrl')}
            </label>
            <input
              id="image"
              type="url"
              value={formData.image}
              onChange={(e) => {
                setFormData({ ...formData, image: e.target.value });
              }}
              placeholder={t('menu.categoryForm.imageUrlPlaceholder')}
              className="w-full rounded-lg border border-gray-300 px-4 py-2 focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500"
            />
          </div>

          {/* Active Toggle */}
          <div className="flex items-center justify-between rounded-lg border border-gray-200 p-3">
            <div>
              <p className="text-sm font-medium text-gray-700">{t('menu.categoryForm.active')}</p>
              <p className="text-xs text-gray-500">{t('menu.categoryForm.activeDesc')}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                setFormData({ ...formData, isActive: !formData.isActive });
              }}
              className={`relative h-6 w-11 rounded-full transition-colors ${
                formData.isActive ? 'bg-primary-600' : 'bg-gray-300'
              }`}
            >
              <span
                className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
                  formData.isActive ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* Actions */}
          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              className="w-full rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 sm:w-auto"
            >
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-primary-600 px-4 py-2 text-sm font-medium text-white hover:bg-primary-700 disabled:opacity-50 sm:w-auto"
            >
              {isSubmitting ? (
                <>
                  <LoadingSpinner size="sm" />
                  {t('menu.categoryForm.saving')}
                </>
              ) : isEditing ? (
                t('menu.categoryForm.saveChanges')
              ) : (
                t('menu.categoryForm.createCategory')
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default CategoryFormModal;
