import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Save,
  Plus,
  AlertTriangle,
  Box,
} from 'lucide-react';
import { useInventoryStore } from '@/store/inventoryStore';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import type {
  Supply,
  SupplyCategory,
  CreateSupplyInput,
  UpdateSupplyInput,
} from '@/types/inventory';

// ============================================================================
// Constants
// ============================================================================

const CATEGORIES: { value: SupplyCategory; label: string; description: string }[] = [
  { value: 'CUPS', label: 'Cups', description: 'Disposable cups and containers' },
  { value: 'LIDS', label: 'Lids', description: 'Cup lids and covers' },
  { value: 'NAPKINS', label: 'Napkins', description: 'Paper napkins and tissues' },
  { value: 'STRAWS', label: 'Straws', description: 'Drinking straws' },
  { value: 'BAGS', label: 'Bags', description: 'Paper and plastic bags' },
  { value: 'UTENSILS', label: 'Utensils', description: 'Forks, spoons, knives, stirrers' },
  { value: 'CLEANING', label: 'Cleaning', description: 'Cleaning supplies' },
  { value: 'OTHER', label: 'Other', description: 'Other supply items' },
];

const UNITS = ['Box', 'Roll', 'Case', 'Pack', 'Bag', 'Bundle'];

interface FormData {
  name: string;
  category: SupplyCategory | '';
  unit: string;
  itemsPerUnit: number | null;
  currentBoxes: number;
  minimumAlertBoxes: number;
  costPerUnit: number;
}

interface FormErrors {
  name?: string;
  category?: string;
  unit?: string;
  itemsPerUnit?: string;
  currentBoxes?: string;
  minimumAlertBoxes?: string;
  costPerUnit?: string;
}

// ============================================================================
// Sub-Components
// ============================================================================

interface FormFieldProps {
  readonly label: string;
  readonly htmlFor: string;
  readonly error?: string;
  readonly required?: boolean;
  readonly hint?: string;
  readonly children: React.ReactNode;
}

function FormField({ label, htmlFor, error, required, hint, children }: FormFieldProps) {
  return (
    <div className="space-y-1">
      <label htmlFor={htmlFor} className="block text-sm font-medium text-gray-700">
        {label}
        {required && <span className="text-red-500 ml-1">*</span>}
      </label>
      {children}
      {hint && !error && (
        <p className="text-xs text-gray-500">{hint}</p>
      )}
      {error && (
        <p className="text-xs text-red-600">{error}</p>
      )}
    </div>
  );
}

// ============================================================================
// Main Component
// ============================================================================

interface SupplyFormProps {
  readonly mode: 'create' | 'edit';
  readonly supply?: Supply;
}

export function SupplyForm({ mode, supply }: SupplyFormProps) {
  const navigate = useNavigate();
  const { createSupply, updateSupply, error: storeError, clearError } = useInventoryStore();

  const [formData, setFormData] = useState<FormData>({
    name: '',
    category: '',
    unit: 'Box',
    itemsPerUnit: null,
    currentBoxes: 0,
    minimumAlertBoxes: 0,
    costPerUnit: 0,
  });

  const [errors, setErrors] = useState<FormErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [saveAndAddAnother, setSaveAndAddAnother] = useState(false);

  // Initialize form with supply data in edit mode
  useEffect(() => {
    if (mode === 'edit' && supply) {
      setFormData({
        name: supply.name,
        category: supply.category,
        unit: supply.unit,
        itemsPerUnit: supply.itemsPerUnit || null,
        currentBoxes: supply.currentBoxes,
        minimumAlertBoxes: supply.minimumAlertBoxes,
        costPerUnit: supply.costPerUnit,
      });
    }
  }, [mode, supply]);

  // Clear store error on mount
  useEffect(() => {
    clearError();
  }, [clearError]);

  // Validate form
  const validate = (): boolean => {
    const newErrors: FormErrors = {};

    if (!formData.name.trim()) {
      newErrors.name = 'Name is required';
    } else if (formData.name.length > 200) {
      newErrors.name = 'Name must be 200 characters or less';
    }

    if (!formData.category) {
      newErrors.category = 'Category is required';
    }

    if (!formData.unit.trim()) {
      newErrors.unit = 'Unit is required';
    }

    if (formData.currentBoxes < 0) {
      newErrors.currentBoxes = 'Current stock cannot be negative';
    }

    if (formData.minimumAlertBoxes < 0) {
      newErrors.minimumAlertBoxes = 'Minimum alert cannot be negative';
    }

    if (formData.costPerUnit < 0) {
      newErrors.costPerUnit = 'Cost cannot be negative';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // Handle input changes
  const handleChange = (field: keyof FormData, value: string | number | null) => {
    setFormData((prev) => ({ ...prev, [field]: value }));

    // Clear field error when user types
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  };

  // Handle form submission
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validate()) return;

    setIsSubmitting(true);

    try {
      if (mode === 'create') {
        const input: CreateSupplyInput = {
          name: formData.name.trim(),
          category: formData.category as SupplyCategory,
          unit: formData.unit,
          itemsPerUnit: formData.itemsPerUnit || undefined,
          currentBoxes: formData.currentBoxes,
          minimumAlertBoxes: formData.minimumAlertBoxes,
          costPerUnit: formData.costPerUnit,
        };
        await createSupply(input);

        if (saveAndAddAnother) {
          setFormData({
            name: '',
            category: formData.category,
            unit: formData.unit,
            itemsPerUnit: null,
            currentBoxes: 0,
            minimumAlertBoxes: 0,
            costPerUnit: 0,
          });
          setSaveAndAddAnother(false);
        } else {
          navigate('/inventory/supplies');
        }
      } else if (mode === 'edit' && supply) {
        const input: UpdateSupplyInput = {
          name: formData.name.trim(),
          category: formData.category as SupplyCategory,
          unit: formData.unit,
          itemsPerUnit: formData.itemsPerUnit || undefined,
          minimumAlertBoxes: formData.minimumAlertBoxes,
          costPerUnit: formData.costPerUnit,
        };
        await updateSupply(supply.id, input);
        navigate(`/inventory/supplies/${supply.id}`);
      }
    } catch {
      // Error is handled by the store
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl">
      {/* Header */}
      <div className="mb-6 flex items-center gap-4">
        <button
          onClick={() => navigate(-1)}
          className="rounded-lg p-2 text-gray-600 hover:bg-gray-100"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            {mode === 'create' ? 'Add Supply' : 'Edit Supply'}
          </h1>
          <p className="text-sm text-gray-500">
            {mode === 'create'
              ? 'Create a new supply item for your inventory'
              : `Editing ${supply?.name}`}
          </p>
        </div>
      </div>

      {/* Error Alert */}
      {storeError && (
        <div className="mb-6 rounded-lg border border-red-200 bg-red-50 p-4 text-red-700">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5" />
            <span>{storeError}</span>
          </div>
        </div>
      )}

      {/* Form */}
      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
          <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold text-gray-900">
            <Box className="h-5 w-5 text-purple-600" />
            Basic Information
          </h2>

          <div className="space-y-4">
            {/* Name */}
            <FormField
              label="Supply Name"
              htmlFor="name"
              error={errors.name}
              required
            >
              <input
                id="name"
                type="text"
                value={formData.name}
                onChange={(e) => handleChange('name', e.target.value)}
                placeholder="e.g., 12oz Paper Cups"
                className={`w-full rounded-lg border px-4 py-2 focus:outline-none focus:ring-1 ${
                  errors.name
                    ? 'border-red-300 focus:border-red-500 focus:ring-red-500'
                    : 'border-gray-300 focus:border-primary-500 focus:ring-primary-500'
                }`}
              />
            </FormField>

            {/* Category */}
            <FormField
              label="Category"
              htmlFor="category"
              error={errors.category}
              required
            >
              <select
                id="category"
                value={formData.category}
                onChange={(e) => handleChange('category', e.target.value)}
                className={`w-full rounded-lg border px-4 py-2 focus:outline-none focus:ring-1 ${
                  errors.category
                    ? 'border-red-300 focus:border-red-500 focus:ring-red-500'
                    : 'border-gray-300 focus:border-primary-500 focus:ring-primary-500'
                }`}
              >
                <option value="">Select a category</option>
                {CATEGORIES.map((cat) => (
                  <option key={cat.value} value={cat.value}>
                    {cat.label}
                  </option>
                ))}
              </select>
              {formData.category && (
                <p className="mt-1 text-xs text-gray-500">
                  {CATEGORIES.find((c) => c.value === formData.category)?.description}
                </p>
              )}
            </FormField>

            {/* Unit */}
            <FormField
              label="Unit Type"
              htmlFor="unit"
              error={errors.unit}
              required
              hint="How is this supply packaged/counted?"
            >
              <select
                id="unit"
                value={formData.unit}
                onChange={(e) => handleChange('unit', e.target.value)}
                className={`w-full rounded-lg border px-4 py-2 focus:outline-none focus:ring-1 ${
                  errors.unit
                    ? 'border-red-300 focus:border-red-500 focus:ring-red-500'
                    : 'border-gray-300 focus:border-primary-500 focus:ring-primary-500'
                }`}
              >
                {UNITS.map((unit) => (
                  <option key={unit} value={unit}>
                    {unit}
                  </option>
                ))}
              </select>
            </FormField>

            {/* Items Per Unit */}
            <FormField
              label="Items per Unit (optional)"
              htmlFor="itemsPerUnit"
              error={errors.itemsPerUnit}
              hint="e.g., 50 cups per box"
            >
              <input
                id="itemsPerUnit"
                type="number"
                min="1"
                value={formData.itemsPerUnit || ''}
                onChange={(e) => handleChange('itemsPerUnit', e.target.value ? Number.parseInt(e.target.value, 10) : null)}
                placeholder="Leave empty if not applicable"
                className="w-full rounded-lg border border-gray-300 px-4 py-2 focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500"
              />
            </FormField>
          </div>
        </div>

        {/* Stock Settings */}
        <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
          <h2 className="mb-4 text-lg font-semibold text-gray-900">Stock Settings</h2>

          <div className="space-y-4">
            {/* Initial Stock (only for create mode) */}
            {mode === 'create' && (
              <FormField
                label={`Initial Stock (${formData.unit}s)`}
                htmlFor="currentBoxes"
                error={errors.currentBoxes}
                hint="Starting inventory amount"
              >
                <input
                  id="currentBoxes"
                  type="number"
                  min="0"
                  value={formData.currentBoxes}
                  onChange={(e) => handleChange('currentBoxes', Number.parseInt(e.target.value, 10) || 0)}
                  className={`w-full rounded-lg border px-4 py-2 focus:outline-none focus:ring-1 ${
                    errors.currentBoxes
                      ? 'border-red-300 focus:border-red-500 focus:ring-red-500'
                      : 'border-gray-300 focus:border-primary-500 focus:ring-primary-500'
                  }`}
                />
              </FormField>
            )}

            {/* Minimum Alert Threshold */}
            <FormField
              label={`Minimum Alert Threshold (${formData.unit}s)`}
              htmlFor="minimumAlertBoxes"
              error={errors.minimumAlertBoxes}
              hint="You'll be alerted when stock falls below this level"
            >
              <input
                id="minimumAlertBoxes"
                type="number"
                min="0"
                value={formData.minimumAlertBoxes}
                onChange={(e) => handleChange('minimumAlertBoxes', Number.parseInt(e.target.value, 10) || 0)}
                className={`w-full rounded-lg border px-4 py-2 focus:outline-none focus:ring-1 ${
                  errors.minimumAlertBoxes
                    ? 'border-red-300 focus:border-red-500 focus:ring-red-500'
                    : 'border-gray-300 focus:border-primary-500 focus:ring-primary-500'
                }`}
              />
            </FormField>

            {/* Cost per Unit */}
            <FormField
              label={`Cost per ${formData.unit} ($)`}
              htmlFor="costPerUnit"
              error={errors.costPerUnit}
              hint="Purchase cost for reporting"
            >
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500">$</span>
                <input
                  id="costPerUnit"
                  type="number"
                  min="0"
                  step="0.01"
                  value={formData.costPerUnit}
                  onChange={(e) => handleChange('costPerUnit', Number.parseFloat(e.target.value) || 0)}
                  className={`w-full rounded-lg border py-2 pl-8 pr-4 focus:outline-none focus:ring-1 ${
                    errors.costPerUnit
                      ? 'border-red-300 focus:border-red-500 focus:ring-red-500'
                      : 'border-gray-300 focus:border-primary-500 focus:ring-primary-500'
                  }`}
                />
              </div>
            </FormField>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
          >
            Cancel
          </button>

          <div className="flex items-center gap-3">
            {mode === 'create' && (
              <button
                type="submit"
                onClick={() => setSaveAndAddAnother(true)}
                disabled={isSubmitting}
                className="flex items-center gap-2 rounded-lg border border-primary-300 bg-primary-50 px-4 py-2 text-sm font-medium text-primary-700 hover:bg-primary-100 disabled:opacity-50"
              >
                <Plus className="h-4 w-4" />
                Save & Add Another
              </button>
            )}
            <button
              type="submit"
              disabled={isSubmitting}
              className="flex items-center gap-2 rounded-lg bg-primary-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-primary-700 disabled:opacity-50"
            >
              {isSubmitting ? (
                <>
                  <LoadingSpinner size="sm" />
                  Saving...
                </>
              ) : (
                <>
                  <Save className="h-4 w-4" />
                  {mode === 'create' ? 'Create Supply' : 'Save Changes'}
                </>
              )}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}

export default SupplyForm;
