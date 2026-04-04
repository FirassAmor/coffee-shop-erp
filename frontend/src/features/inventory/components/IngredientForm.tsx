import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Save, Plus, AlertTriangle, Package, Info } from 'lucide-react';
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

const CATEGORIES: { value: IngredientCategory; tKey: string; descKey: string }[] = [
  { value: 'COFFEE', tKey: 'inventory.catCoffee', descKey: 'inventory.catCoffeeDesc' },
  { value: 'MILK', tKey: 'inventory.catMilk', descKey: 'inventory.catMilkDesc' },
  { value: 'SYRUP', tKey: 'inventory.catSyrup', descKey: 'inventory.catSyrupDesc' },
  { value: 'PASTRY', tKey: 'inventory.catPastry', descKey: 'inventory.catPastryDesc' },
  { value: 'PRODUCE', tKey: 'inventory.catProduce', descKey: 'inventory.catProduceDesc' },
  { value: 'CONDIMENT', tKey: 'inventory.catCondiment', descKey: 'inventory.catCondimentDesc' },
  { value: 'OTHER', tKey: 'inventory.catOther', descKey: 'inventory.catOtherDesc' },
];

const PURCHASE_UNITS: { value: PurchaseUnit; tKey: string; exKey: string }[] = [
  { value: 'Bag', tKey: 'inventory.unitBag', exKey: 'inventory.unitBagEx' },
  { value: 'Bottle', tKey: 'inventory.unitBottle', exKey: 'inventory.unitBottleEx' },
  { value: 'Box', tKey: 'inventory.unitBox', exKey: 'inventory.unitBoxEx' },
  { value: 'Gallon', tKey: 'inventory.unitGallon', exKey: 'inventory.unitGallonEx' },
  { value: 'Kilogram', tKey: 'inventory.unitKilogram', exKey: 'inventory.unitKilogramEx' },
  { value: 'Liter', tKey: 'inventory.unitLiter', exKey: 'inventory.unitLiterEx' },
  { value: 'Case', tKey: 'inventory.unitCase', exKey: 'inventory.unitCaseEx' },
  { value: 'Piece', tKey: 'inventory.unitPiece', exKey: 'inventory.unitPieceEx' },
];

interface FormData {
  name: string;
  category: IngredientCategory | '';
  purchaseUnit: PurchaseUnit | '';
  portionsPerUnit: number;
  currentPortions: number | '';
  minimumAlertPortions: number | '';
  costPerUnit: number | '';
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
      {hint && !error && <p className="text-xs text-gray-500">{hint}</p>}
      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  );
}

interface UnitPreviewProps {
  readonly purchaseUnit: PurchaseUnit | '';
  readonly portionsPerUnit: number;
  readonly category: IngredientCategory | '';
}

function UnitPreview({ purchaseUnit, portionsPerUnit, category }: UnitPreviewProps) {
  const { t } = useTranslation();
  if (!purchaseUnit || portionsPerUnit <= 0) {
    return null;
  }

  const getExampleText = () => {
    switch (category) {
      case 'COFFEE':
        return t('inventory.unitPreviewCoffee', { unit: purchaseUnit, count: portionsPerUnit });
      case 'MILK':
        return t('inventory.unitPreviewMilk', { unit: purchaseUnit, count: portionsPerUnit });
      case 'SYRUP':
        return t('inventory.unitPreviewSyrup', { unit: purchaseUnit, count: portionsPerUnit });
      default:
        return t('inventory.unitPreviewDefault', { unit: purchaseUnit, count: portionsPerUnit });
    }
  };

  return (
    <div className="rounded-lg bg-blue-50 border border-blue-200 p-3">
      <div className="flex items-center gap-2 text-blue-700">
        <Info className="h-4 w-4" />
        <span className="text-sm font-medium">{t('inventory.unitPreviewTitle')}</span>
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
  const { t } = useTranslation();
  const { createIngredient, updateIngredient, error: storeError, clearError } = useInventoryStore();

  const [formData, setFormData] = useState<FormData>({
    name: '',
    category: '',
    purchaseUnit: '',
    portionsPerUnit: 1,
    currentPortions: '',
    minimumAlertPortions: '',
    costPerUnit: '',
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
      newErrors.name = t('inventory.nameRequired');
    } else if (formData.name.length > 200) {
      newErrors.name = t('inventory.nameTooLong');
    }

    if (!formData.category) {
      newErrors.category = t('inventory.categoryRequired');
    }

    if (!formData.purchaseUnit) {
      newErrors.purchaseUnit = t('inventory.purchaseUnitRequired');
    }

    if (formData.portionsPerUnit < 1) {
      newErrors.portionsPerUnit = t('inventory.portionsMin1');
    }

    if (Number(formData.currentPortions) < 0) {
      newErrors.currentPortions = t('inventory.portionsNegative');
    }

    if (Number(formData.minimumAlertPortions) < 0) {
      newErrors.minimumAlertPortions = t('inventory.minimumNegative');
    }

    if (Number(formData.costPerUnit) < 0) {
      newErrors.costPerUnit = t('inventory.costNegative');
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

    if (!validate()) {
      return;
    }

    setIsSubmitting(true);

    try {
      if (mode === 'create') {
        const input: CreateIngredientInput = {
          name: formData.name.trim(),
          category: formData.category as IngredientCategory,
          purchaseUnit: formData.purchaseUnit as PurchaseUnit,
          portionsPerUnit: formData.portionsPerUnit,
          currentPortions: Number(formData.currentPortions),
          minimumAlertPortions: Number(formData.minimumAlertPortions),
          costPerUnit: Number(formData.costPerUnit),
        };
        await createIngredient(input);

        if (saveAndAddAnother) {
          // Reset form
          setFormData({
            name: '',
            category: formData.category, // Keep category for convenience
            purchaseUnit: '',
            portionsPerUnit: 1,
            currentPortions: '',
            minimumAlertPortions: '',
            costPerUnit: '',
          });
          setSaveAndAddAnother(false);
        } else {
          navigate('/inventory/ingredients');
        }
        // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
      } else if (mode === 'edit' && ingredient) {
        const input: UpdateIngredientInput = {
          name: formData.name.trim(),
          category: formData.category as IngredientCategory,
          portionsPerUnit: formData.portionsPerUnit,
          minimumAlertPortions: Number(formData.minimumAlertPortions),
          costPerUnit: Number(formData.costPerUnit),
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
          onClick={() => {
            navigate(-1);
          }}
          className="rounded-lg p-2 text-gray-600 hover:bg-gray-100"
          aria-label={t('common.back')}
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            {mode === 'create'
              ? t('inventory.addIngredientTitle')
              : t('inventory.editIngredientTitle')}
          </h1>
          <p className="text-sm text-gray-500">
            {mode === 'create'
              ? t('inventory.addIngredientSubtitle')
              : t('inventory.editIngredientSubtitle', { name: ingredient?.name })}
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
            {t('inventory.basicInfo')}
          </h2>

          <div className="space-y-4">
            {/* Name */}
            <FormField
              label={t('inventory.ingredientName')}
              htmlFor="name"
              error={errors.name}
              required
            >
              <input
                id="name"
                type="text"
                value={formData.name}
                onChange={(e) => {
                  handleChange('name', e.target.value);
                }}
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
              label={t('common.category')}
              htmlFor="category"
              error={errors.category}
              required
            >
              <select
                id="category"
                value={formData.category}
                onChange={(e) => {
                  handleChange('category', e.target.value);
                }}
                className={`w-full rounded-lg border px-4 py-2 focus:outline-none focus:ring-1 ${
                  errors.category
                    ? 'border-red-300 focus:border-red-500 focus:ring-red-500'
                    : 'border-gray-300 focus:border-primary-500 focus:ring-primary-500'
                }`}
              >
                <option value="">{t('inventory.selectCategory')}</option>
                {CATEGORIES.map((cat) => (
                  <option key={cat.value} value={cat.value}>
                    {t(cat.tKey)}
                  </option>
                ))}
              </select>
              {formData.category && (
                <p className="mt-1 text-xs text-gray-500">
                  {t(CATEGORIES.find((c) => c.value === formData.category)?.descKey ?? '')}
                </p>
              )}
            </FormField>

            {/* Purchase Unit */}
            <FormField
              label={t('inventory.purchaseUnitLabel')}
              htmlFor="purchaseUnit"
              error={errors.purchaseUnit}
              required
              hint={t('inventory.purchaseUnitHint')}
            >
              <select
                id="purchaseUnit"
                value={formData.purchaseUnit}
                onChange={(e) => {
                  handleChange('purchaseUnit', e.target.value);
                }}
                disabled={mode === 'edit'}
                className={`w-full rounded-lg border px-4 py-2 focus:outline-none focus:ring-1 ${
                  errors.purchaseUnit
                    ? 'border-red-300 focus:border-red-500 focus:ring-red-500'
                    : 'border-gray-300 focus:border-primary-500 focus:ring-primary-500'
                } ${mode === 'edit' ? 'bg-gray-100 cursor-not-allowed' : ''}`}
              >
                <option value="">{t('inventory.selectUnit')}</option>
                {PURCHASE_UNITS.map((unit) => (
                  <option key={unit.value} value={unit.value}>
                    {t(unit.tKey)}
                  </option>
                ))}
              </select>
              {formData.purchaseUnit && (
                <p className="mt-1 text-xs text-gray-500">
                  {t(PURCHASE_UNITS.find((u) => u.value === formData.purchaseUnit)?.exKey ?? '')}
                </p>
              )}
            </FormField>
          </div>
        </div>

        {/* Stock Settings */}
        <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
          <h2 className="mb-4 text-lg font-semibold text-gray-900">
            {t('inventory.stockSettings')}
          </h2>

          <div className="space-y-4">
            {/* Portions per Unit */}
            <FormField
              label={t('inventory.portionsPerUnitLabel')}
              htmlFor="portionsPerUnit"
              error={errors.portionsPerUnit}
              required
              hint={t('inventory.portionsPerUnitHint')}
            >
              <input
                id="portionsPerUnit"
                type="number"
                min="1"
                value={formData.portionsPerUnit}
                onChange={(e) => {
                  handleChange('portionsPerUnit', Number.parseInt(e.target.value, 10) || 0);
                }}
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
                  <span className="text-sm font-medium">{t('inventory.portionsWarningTitle')}</span>
                </div>
                <p className="mt-1 text-sm text-yellow-600">{t('inventory.portionsWarningText')}</p>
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
                label={t('inventory.initialStockPortions')}
                htmlFor="currentPortions"
                error={errors.currentPortions}
                hint={t('inventory.initialStockHint')}
              >
                <input
                  id="currentPortions"
                  type="number"
                  min="0"
                  value={formData.currentPortions}
                  placeholder="0"
                  onChange={(e) => {
                    handleChange(
                      'currentPortions',
                      e.target.value === '' ? '' : Number.parseInt(e.target.value, 10)
                    );
                  }}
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
              label={t('inventory.minimumThresholdPortions')}
              htmlFor="minimumAlertPortions"
              error={errors.minimumAlertPortions}
              hint={t('inventory.minimumThresholdHint')}
            >
              <input
                id="minimumAlertPortions"
                type="number"
                min="0"
                value={formData.minimumAlertPortions}
                placeholder="0"
                onChange={(e) => {
                  handleChange(
                    'minimumAlertPortions',
                    e.target.value === '' ? '' : Number.parseInt(e.target.value, 10)
                  );
                }}
                className={`w-full rounded-lg border px-4 py-2 focus:outline-none focus:ring-1 ${
                  errors.minimumAlertPortions
                    ? 'border-red-300 focus:border-red-500 focus:ring-red-500'
                    : 'border-gray-300 focus:border-primary-500 focus:ring-primary-500'
                }`}
              />
            </FormField>

            {/* Cost per Unit */}
            <FormField
              label={t('inventory.costPerUnitDollar')}
              htmlFor="costPerUnit"
              error={errors.costPerUnit}
              hint={t('inventory.costHint')}
            >
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500">$</span>
                <input
                  id="costPerUnit"
                  type="number"
                  min="0"
                  step="0.01"
                  value={formData.costPerUnit}
                  placeholder="0.00"
                  onChange={(e) => {
                    handleChange(
                      'costPerUnit',
                      e.target.value === '' ? '' : Number.parseFloat(e.target.value)
                    );
                  }}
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
            onClick={() => {
              navigate(-1);
            }}
            className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
          >
            {t('common.cancel')}
          </button>

          <div className="flex items-center gap-3">
            {mode === 'create' && (
              <button
                type="submit"
                onClick={() => {
                  setSaveAndAddAnother(true);
                }}
                disabled={isSubmitting}
                className="flex items-center gap-2 rounded-lg border border-primary-300 bg-primary-50 px-4 py-2 text-sm font-medium text-primary-700 hover:bg-primary-100 disabled:opacity-50"
              >
                <Plus className="h-4 w-4" />
                {t('inventory.saveAndAddAnother')}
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
                  {t('common.saving')}
                </>
              ) : (
                <>
                  <Save className="h-4 w-4" />
                  {mode === 'create' ? t('inventory.createIngredient') : t('inventory.saveChanges')}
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
