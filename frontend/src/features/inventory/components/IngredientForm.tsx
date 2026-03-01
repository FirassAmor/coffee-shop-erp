import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Save,
  Plus,
  AlertTriangle,
  Package,
  Info,
} from 'lucide-react';
import { useInventoryStore } from '@/store/inventoryStore';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import type {
  Ingredient,
  IngredientCategory,
  PurchaseUnit,
  CreateIngredientInput,
  UpdateIngredientInput,
} from '@/types/inventory';

// ============================================================================
// Constants
// ============================================================================

const CATEGORIES: { value: IngredientCategory; label: string; description: string }[] = [
  { value: 'COFFEE', label: 'Coffee', description: 'Coffee beans, grounds, and espresso' },
  { value: 'MILK', label: 'Milk', description: 'Dairy and non-dairy milks' },
  { value: 'SYRUP', label: 'Syrup', description: 'Flavoring syrups and sauces' },
  { value: 'PASTRY', label: 'Pastry', description: 'Baked goods and pastries' },
  { value: 'PRODUCE', label: 'Produce', description: 'Fresh fruits and vegetables' },
  { value: 'CONDIMENT', label: 'Condiment', description: 'Toppings and condiments' },
  { value: 'OTHER', label: 'Other', description: 'Other ingredients' },
];

const PURCHASE_UNITS: { value: PurchaseUnit; label: string; example: string }[] = [
  { value: 'Bag', label: 'Bag', example: 'e.g., 2lb bag of coffee' },
  { value: 'Bottle', label: 'Bottle', example: 'e.g., 750ml syrup bottle' },
  { value: 'Box', label: 'Box', example: 'e.g., box of tea bags' },
  { value: 'Gallon', label: 'Gallon', example: 'e.g., gallon of milk' },
  { value: 'Kilogram', label: 'Kilogram', example: 'e.g., 1kg sugar' },
  { value: 'Liter', label: 'Liter', example: 'e.g., 1L oat milk' },
  { value: 'Case', label: 'Case', example: 'e.g., case of cups' },
  { value: 'Piece', label: 'Piece', example: 'e.g., individual items' },
];

interface FormData {
  name: string;
  category: IngredientCategory | '';
  purchaseUnit: PurchaseUnit | '';
  portionsPerUnit: number;
  currentPortions: number;
  minimumAlertPortions: number;
  costPerUnit: number;
}

interface FormErrors {
  name?: string;
  category?: string;
  purchaseUnit?: string;
  portionsPerUnit?: string;
  currentPortions?: string;
  minimumAlertPortions?: string;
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

interface UnitPreviewProps {
  readonly purchaseUnit: PurchaseUnit | '';
  readonly portionsPerUnit: number;
  readonly category: IngredientCategory | '';
}

function UnitPreview({ purchaseUnit, portionsPerUnit, category }: UnitPreviewProps) {
  if (!purchaseUnit || portionsPerUnit <= 0) return null;

  const getExampleText = () => {
    switch (category) {
      case 'COFFEE':
        return `1 ${purchaseUnit} = ${portionsPerUnit} espresso shots`;
      case 'MILK':
        return `1 ${purchaseUnit} = ${portionsPerUnit} drink servings`;
      case 'SYRUP':
        return `1 ${purchaseUnit} = ${portionsPerUnit} pumps`;
      default:
        return `1 ${purchaseUnit} = ${portionsPerUnit} portions`;
    }
  };

  return (
    <div className="rounded-lg bg-blue-50 border border-blue-200 p-3">
      <div className="flex items-center gap-2 text-blue-700">
        <Info className="h-4 w-4" />
        <span className="text-sm font-medium">Unit Preview</span>
      </div>
      <p className="mt-1 text-sm text-blue-600">{getExampleText()}</p>
    </div>
  );
}

// ============================================================================
// Main Component
// ============================================================================

interface IngredientFormProps {
  readonly mode: 'create' | 'edit';
  readonly ingredient?: Ingredient;
}

export function IngredientForm({ mode, ingredient }: IngredientFormProps) {
  const navigate = useNavigate();
  const { createIngredient, updateIngredient, error: storeError, clearError } = useInventoryStore();

  const [formData, setFormData] = useState<FormData>({
    name: '',
    category: '',
    purchaseUnit: '',
    portionsPerUnit: 1,
    currentPortions: 0,
    minimumAlertPortions: 0,
    costPerUnit: 0,
  });

  const [errors, setErrors] = useState<FormErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showPortionsWarning, setShowPortionsWarning] = useState(false);
  const [saveAndAddAnother, setSaveAndAddAnother] = useState(false);

  // Initialize form with ingredient data in edit mode
  useEffect(() => {
    if (mode === 'edit' && ingredient) {
      setFormData({
        name: ingredient.name,
        category: ingredient.category,
        purchaseUnit: ingredient.purchaseUnit,
        portionsPerUnit: ingredient.portionsPerUnit,
        currentPortions: ingredient.currentPortions,
        minimumAlertPortions: ingredient.minimumAlertPortions,
        costPerUnit: ingredient.costPerUnit,
      });
    }
  }, [mode, ingredient]);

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

    if (!formData.purchaseUnit) {
      newErrors.purchaseUnit = 'Purchase unit is required';
    }

    if (formData.portionsPerUnit < 1) {
      newErrors.portionsPerUnit = 'Portions per unit must be at least 1';
    }

    if (formData.currentPortions < 0) {
      newErrors.currentPortions = 'Current portions cannot be negative';
    }

    if (formData.minimumAlertPortions < 0) {
      newErrors.minimumAlertPortions = 'Minimum alert cannot be negative';
    }

    if (formData.costPerUnit < 0) {
      newErrors.costPerUnit = 'Cost cannot be negative';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // Handle input changes
  const handleChange = (field: keyof FormData, value: string | number) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    
    // Clear field error when user types
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }

    // Show warning when changing portions per unit in edit mode
    if (mode === 'edit' && field === 'portionsPerUnit' && ingredient) {
      setShowPortionsWarning(value !== ingredient.portionsPerUnit);
    }
  };

  // Handle form submission
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validate()) return;

    setIsSubmitting(true);

    try {
      if (mode === 'create') {
        const input: CreateIngredientInput = {
          name: formData.name.trim(),
          category: formData.category as IngredientCategory,
          purchaseUnit: formData.purchaseUnit as PurchaseUnit,
          portionsPerUnit: formData.portionsPerUnit,
          currentPortions: formData.currentPortions,
          minimumAlertPortions: formData.minimumAlertPortions,
          costPerUnit: formData.costPerUnit,
        };
        await createIngredient(input);

        if (saveAndAddAnother) {
          // Reset form
          setFormData({
            name: '',
            category: formData.category, // Keep category for convenience
            purchaseUnit: '',
            portionsPerUnit: 1,
            currentPortions: 0,
            minimumAlertPortions: 0,
            costPerUnit: 0,
          });
          setSaveAndAddAnother(false);
        } else {
          navigate('/inventory/ingredients');
        }
      } else if (mode === 'edit' && ingredient) {
        const input: UpdateIngredientInput = {
          name: formData.name.trim(),
          category: formData.category as IngredientCategory,
          portionsPerUnit: formData.portionsPerUnit,
          minimumAlertPortions: formData.minimumAlertPortions,
          costPerUnit: formData.costPerUnit,
        };
        await updateIngredient(ingredient.id, input);
        navigate(`/inventory/ingredients/${ingredient.id}`);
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
          aria-label="Go back"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            {mode === 'create' ? 'Add Ingredient' : 'Edit Ingredient'}
          </h1>
          <p className="text-sm text-gray-500">
            {mode === 'create'
              ? 'Create a new ingredient for your inventory'
              : `Editing ${ingredient?.name}`}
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
            <Package className="h-5 w-5 text-primary-600" />
            Basic Information
          </h2>

          <div className="space-y-4">
            {/* Name */}
            <FormField
              label="Ingredient Name"
              htmlFor="name"
              error={errors.name}
              required
            >
              <input
                id="name"
                type="text"
                value={formData.name}
                onChange={(e) => handleChange('name', e.target.value)}
                placeholder="e.g., Espresso Beans"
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

            {/* Purchase Unit */}
            <FormField
              label="Purchase Unit"
              htmlFor="purchaseUnit"
              error={errors.purchaseUnit}
              required
              hint="How is this ingredient purchased?"
            >
              <select
                id="purchaseUnit"
                value={formData.purchaseUnit}
                onChange={(e) => handleChange('purchaseUnit', e.target.value)}
                disabled={mode === 'edit'}
                className={`w-full rounded-lg border px-4 py-2 focus:outline-none focus:ring-1 ${
                  errors.purchaseUnit
                    ? 'border-red-300 focus:border-red-500 focus:ring-red-500'
                    : 'border-gray-300 focus:border-primary-500 focus:ring-primary-500'
                } ${mode === 'edit' ? 'bg-gray-100 cursor-not-allowed' : ''}`}
              >
                <option value="">Select a unit</option>
                {PURCHASE_UNITS.map((unit) => (
                  <option key={unit.value} value={unit.value}>
                    {unit.label}
                  </option>
                ))}
              </select>
              {formData.purchaseUnit && (
                <p className="mt-1 text-xs text-gray-500">
                  {PURCHASE_UNITS.find((u) => u.value === formData.purchaseUnit)?.example}
                </p>
              )}
            </FormField>
          </div>
        </div>

        {/* Stock Settings */}
        <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
          <h2 className="mb-4 text-lg font-semibold text-gray-900">Stock Settings</h2>

          <div className="space-y-4">
            {/* Portions per Unit */}
            <FormField
              label="Portions per Unit"
              htmlFor="portionsPerUnit"
              error={errors.portionsPerUnit}
              required
              hint="How many portions/servings does 1 unit provide?"
            >
              <input
                id="portionsPerUnit"
                type="number"
                min="1"
                value={formData.portionsPerUnit}
                onChange={(e) => handleChange('portionsPerUnit', Number.parseInt(e.target.value, 10) || 0)}
                className={`w-full rounded-lg border px-4 py-2 focus:outline-none focus:ring-1 ${
                  errors.portionsPerUnit
                    ? 'border-red-300 focus:border-red-500 focus:ring-red-500'
                    : 'border-gray-300 focus:border-primary-500 focus:ring-primary-500'
                }`}
              />
            </FormField>

            {/* Portions Warning */}
            {showPortionsWarning && (
              <div className="rounded-lg border border-yellow-200 bg-yellow-50 p-3">
                <div className="flex items-center gap-2 text-yellow-700">
                  <AlertTriangle className="h-4 w-4" />
                  <span className="text-sm font-medium">Warning</span>
                </div>
                <p className="mt-1 text-sm text-yellow-600">
                  Changing portions per unit will affect how stock is calculated. 
                  This may impact menu item availability calculations.
                </p>
              </div>
            )}

            {/* Unit Preview */}
            <UnitPreview
              purchaseUnit={formData.purchaseUnit}
              portionsPerUnit={formData.portionsPerUnit}
              category={formData.category}
            />

            {/* Initial Stock (only for create mode) */}
            {mode === 'create' && (
              <FormField
                label="Initial Stock (Portions)"
                htmlFor="currentPortions"
                error={errors.currentPortions}
                hint="Starting inventory amount in portions"
              >
                <input
                  id="currentPortions"
                  type="number"
                  min="0"
                  value={formData.currentPortions}
                  onChange={(e) => handleChange('currentPortions', Number.parseInt(e.target.value, 10) || 0)}
                  className={`w-full rounded-lg border px-4 py-2 focus:outline-none focus:ring-1 ${
                    errors.currentPortions
                      ? 'border-red-300 focus:border-red-500 focus:ring-red-500'
                      : 'border-gray-300 focus:border-primary-500 focus:ring-primary-500'
                  }`}
                />
              </FormField>
            )}

            {/* Minimum Alert Threshold */}
            <FormField
              label="Minimum Alert Threshold (Portions)"
              htmlFor="minimumAlertPortions"
              error={errors.minimumAlertPortions}
              hint="You'll be alerted when stock falls below this level"
            >
              <input
                id="minimumAlertPortions"
                type="number"
                min="0"
                value={formData.minimumAlertPortions}
                onChange={(e) => handleChange('minimumAlertPortions', Number.parseInt(e.target.value, 10) || 0)}
                className={`w-full rounded-lg border px-4 py-2 focus:outline-none focus:ring-1 ${
                  errors.minimumAlertPortions
                    ? 'border-red-300 focus:border-red-500 focus:ring-red-500'
                    : 'border-gray-300 focus:border-primary-500 focus:ring-primary-500'
                }`}
              />
            </FormField>

            {/* Cost per Unit */}
            <FormField
              label="Cost per Unit ($)"
              htmlFor="costPerUnit"
              error={errors.costPerUnit}
              hint="Purchase cost per unit for reporting"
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
                  {mode === 'create' ? 'Create Ingredient' : 'Save Changes'}
                </>
              )}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}

export default IngredientForm;
