import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Save, Plus, AlertTriangle, Box } from 'lucide-react';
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

const CATEGORIES: { value: SupplyCategory; tKey: string; descKey: string }[] = [
  { value: 'CUPS', tKey: 'inventory.catCups', descKey: 'inventory.catCupsDesc' },
  { value: 'LIDS', tKey: 'inventory.catLids', descKey: 'inventory.catLidsDesc' },
  { value: 'NAPKINS', tKey: 'inventory.catNapkins', descKey: 'inventory.catNapkinsDesc' },
  { value: 'STRAWS', tKey: 'inventory.catStraws', descKey: 'inventory.catStrawsDesc' },
  { value: 'BAGS', tKey: 'inventory.catBags', descKey: 'inventory.catBagsDesc' },
  { value: 'UTENSILS', tKey: 'inventory.catUtensils', descKey: 'inventory.catUtensilsDesc' },
  { value: 'CLEANING', tKey: 'inventory.catCleaning', descKey: 'inventory.catCleaningDesc' },
  { value: 'OTHER', tKey: 'inventory.catOther', descKey: 'inventory.catOtherSupplyDesc' },
];

const UNITS: { value: string; tKey: string }[] = [
  { value: 'Box', tKey: 'inventory.supUnitBox' },
  { value: 'Roll', tKey: 'inventory.supUnitRoll' },
  { value: 'Case', tKey: 'inventory.supUnitCase' },
  { value: 'Pack', tKey: 'inventory.supUnitPack' },
  { value: 'Bag', tKey: 'inventory.supUnitBag' },
  { value: 'Bundle', tKey: 'inventory.supUnitBundle' },
];

interface FormData {
  name: string;
  category: SupplyCategory | '';
  unit: string;
  itemsPerUnit: number | null;
  currentBoxes: number | '';
  minimumAlertBoxes: number | '';
  costPerUnit: number | '';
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
      {hint && !error && <p className="text-xs text-gray-500">{hint}</p>}
      {error && <p className="text-xs text-red-600">{error}</p>}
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
  const { t } = useTranslation();
  const { createSupply, updateSupply, error: storeError, clearError } = useInventoryStore();

  const [formData, setFormData] = useState<FormData>({
    name: '',
    category: '',
    unit: 'Box',
    itemsPerUnit: null,
    currentBoxes: '',
    minimumAlertBoxes: '',
    costPerUnit: '',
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
        itemsPerUnit: supply.itemsPerUnit ?? null,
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
      newErrors.name = t('inventory.nameRequired');
    } else if (formData.name.length > 200) {
      newErrors.name = t('inventory.nameTooLong');
    }

    if (!formData.category) {
      newErrors.category = t('inventory.categoryRequired');
    }

    if (!formData.unit.trim()) {
      newErrors.unit = t('inventory.unitRequired');
    }

    if (Number(formData.currentBoxes) < 0) {
      newErrors.currentBoxes = t('inventory.stockNegative');
    }

    if (Number(formData.minimumAlertBoxes) < 0) {
      newErrors.minimumAlertBoxes = t('inventory.minimumNegative');
    }

    if (Number(formData.costPerUnit) < 0) {
      newErrors.costPerUnit = t('inventory.costNegative');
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

    if (!validate()) {
      return;
    }

    setIsSubmitting(true);

    try {
      if (mode === 'create') {
        const input: CreateSupplyInput = {
          name: formData.name.trim(),
          category: formData.category as SupplyCategory,
          unit: formData.unit,
          // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing
          itemsPerUnit: formData.itemsPerUnit || undefined,
          currentBoxes: Number(formData.currentBoxes),
          minimumAlertBoxes: Number(formData.minimumAlertBoxes),
          costPerUnit: Number(formData.costPerUnit),
        };
        await createSupply(input);

        if (saveAndAddAnother) {
          setFormData({
            name: '',
            category: formData.category,
            unit: formData.unit,
            itemsPerUnit: null,
            currentBoxes: '',
            minimumAlertBoxes: '',
            costPerUnit: '',
          });
          setSaveAndAddAnother(false);
        } else {
          navigate('/inventory/supplies');
        }
        // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
      } else if (mode === 'edit' && supply) {
        const input: UpdateSupplyInput = {
          name: formData.name.trim(),
          category: formData.category as SupplyCategory,
          unit: formData.unit,
          // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing
          itemsPerUnit: formData.itemsPerUnit || undefined,
          minimumAlertBoxes: Number(formData.minimumAlertBoxes),
          costPerUnit: Number(formData.costPerUnit),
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
          onClick={() => {
            navigate(-1);
          }}
          className="rounded-lg p-2 text-gray-600 hover:bg-gray-100"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            {mode === 'create' ? t('inventory.addSupplyTitle') : t('inventory.editSupplyTitle')}
          </h1>
          <p className="text-sm text-gray-500">
            {mode === 'create'
              ? t('inventory.addSupplySubtitle')
              : t('inventory.editSupplySubtitle', { name: supply?.name })}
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
            {t('inventory.basicInfo')}
          </h2>

          <div className="space-y-4">
            {/* Name */}
            <FormField
              label={t('inventory.supplyName')}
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

            {/* Unit */}
            <FormField
              label={t('inventory.unitTypeLabel')}
              htmlFor="unit"
              error={errors.unit}
              required
              hint={t('inventory.unitTypeHint')}
            >
              <select
                id="unit"
                value={formData.unit}
                onChange={(e) => {
                  handleChange('unit', e.target.value);
                }}
                className={`w-full rounded-lg border px-4 py-2 focus:outline-none focus:ring-1 ${
                  errors.unit
                    ? 'border-red-300 focus:border-red-500 focus:ring-red-500'
                    : 'border-gray-300 focus:border-primary-500 focus:ring-primary-500'
                }`}
              >
                {UNITS.map((unit) => (
                  <option key={unit.value} value={unit.value}>
                    {t(unit.tKey)}
                  </option>
                ))}
              </select>
            </FormField>

            {/* Items Per Unit */}
            <FormField
              label={t('inventory.itemsPerUnitOptional')}
              htmlFor="itemsPerUnit"
              error={errors.itemsPerUnit}
              hint={t('inventory.itemsPerUnitHint')}
            >
              <input
                id="itemsPerUnit"
                type="number"
                min="1"
                // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing
                value={formData.itemsPerUnit || ''}
                onChange={(e) => {
                  handleChange(
                    'itemsPerUnit',
                    e.target.value ? Number.parseInt(e.target.value, 10) : null
                  );
                }}
                placeholder="Leave empty if not applicable"
                className="w-full rounded-lg border border-gray-300 px-4 py-2 focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500"
              />
            </FormField>
          </div>
        </div>

        {/* Stock Settings */}
        <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
          <h2 className="mb-4 text-lg font-semibold text-gray-900">
            {t('inventory.stockSettings')}
          </h2>

          <div className="space-y-4">
            {/* Initial Stock (only for create mode) */}
            {mode === 'create' && (
              <FormField
                label={t('inventory.initialStockUnits', { unit: formData.unit })}
                htmlFor="currentBoxes"
                error={errors.currentBoxes}
                hint={t('inventory.initialStockHint')}
              >
                <input
                  id="currentBoxes"
                  type="number"
                  min="0"
                  value={formData.currentBoxes}
                  placeholder="0"
                  onChange={(e) => {
                    handleChange(
                      'currentBoxes',
                      e.target.value === '' ? '' : Number.parseInt(e.target.value, 10)
                    );
                  }}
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
              label={t('inventory.minimumThresholdUnits', { unit: formData.unit })}
              htmlFor="minimumAlertBoxes"
              error={errors.minimumAlertBoxes}
              hint={t('inventory.minimumThresholdHint')}
            >
              <input
                id="minimumAlertBoxes"
                type="number"
                min="0"
                value={formData.minimumAlertBoxes}
                placeholder="0"
                onChange={(e) => {
                  handleChange(
                    'minimumAlertBoxes',
                    e.target.value === '' ? '' : Number.parseInt(e.target.value, 10)
                  );
                }}
                className={`w-full rounded-lg border px-4 py-2 focus:outline-none focus:ring-1 ${
                  errors.minimumAlertBoxes
                    ? 'border-red-300 focus:border-red-500 focus:ring-red-500'
                    : 'border-gray-300 focus:border-primary-500 focus:ring-primary-500'
                }`}
              />
            </FormField>

            {/* Cost per Unit */}
            <FormField
              label={t('inventory.costPerUnitUnitDollar', { unit: formData.unit })}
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
                  {mode === 'create' ? t('inventory.createSupply') : t('inventory.saveChanges')}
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
