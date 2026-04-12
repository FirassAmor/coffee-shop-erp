import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Save, AlertTriangle, Package, Info } from 'lucide-react';
import { BackIconButton } from '../../../components/ui/BackIconButton';
import { Select } from '@/components/ui/Select';
import { useInventoryStore } from '@/store/inventoryStore';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { ingredientSchema, type IngredientFormValues } from '@/lib/schemas';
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
        {required && (
          <span className="text-red-500 ml-1" aria-hidden="true">
            *
          </span>
        )}
      </label>
      {children}
      {hint && !error && <p className="text-xs text-gray-500">{hint}</p>}
      {error && (
        <p className="text-xs text-red-600" role="alert">
          {error}
        </p>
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
  const submitActionRef = useRef<'create' | 'addAnother'>('create');

  const {
    register,
    handleSubmit,
    control,
    watch,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<IngredientFormValues>({
    resolver: zodResolver(ingredientSchema),
    defaultValues: {
      name: '',
      portionsPerUnit: undefined,
      currentPortions: undefined,
      minimumAlertPortions: undefined,
      costPerUnit: undefined,
    },
  });

  const watchedCategory = watch('category');
  const watchedPurchaseUnit = watch('purchaseUnit');
  const watchedPortionsPerUnit = watch('portionsPerUnit');
  const showPortionsWarning =
    mode === 'edit' && ingredient !== undefined
      ? watchedPortionsPerUnit !== ingredient.portionsPerUnit
      : false;

  // Initialize form for edit mode
  useEffect(() => {
    if (mode === 'edit' && ingredient) {
      reset({
        name: ingredient.name,
        category: ingredient.category,
        purchaseUnit: ingredient.purchaseUnit,
        portionsPerUnit: ingredient.portionsPerUnit,
        currentPortions: ingredient.currentPortions,
        minimumAlertPortions: ingredient.minimumAlertPortions,
        costPerUnit: ingredient.costPerUnit,
      });
    }
  }, [mode, ingredient, reset]);

  // Clear store error on mount
  useEffect(() => {
    clearError();
  }, [clearError]);

  // RHF submit handler
  const onSubmit = async (data: IngredientFormValues) => {
    try {
      if (mode === 'create') {
        const input: CreateIngredientInput = {
          name: data.name.trim(),
          category: data.category as IngredientCategory,
          purchaseUnit: data.purchaseUnit as PurchaseUnit,
          portionsPerUnit: data.portionsPerUnit,
          currentPortions: data.currentPortions,
          minimumAlertPortions: data.minimumAlertPortions,
          costPerUnit: data.costPerUnit,
        };
        await createIngredient(input);
        if (submitActionRef.current === 'addAnother') {
          reset();
        } else {
          navigate('/inventory/ingredients');
        }
        // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
      } else if (mode === 'edit' && ingredient) {
        const input: UpdateIngredientInput = {
          name: data.name.trim(),
          category: data.category as IngredientCategory,
          portionsPerUnit: data.portionsPerUnit,
          minimumAlertPortions: data.minimumAlertPortions,
          costPerUnit: data.costPerUnit,
        };
        await updateIngredient(ingredient.id, input);
        navigate(`/inventory/ingredients/${ingredient.id}`);
      }
    } catch {
      // Error is handled by the store
    }
  };

  return (
    <div className="mx-auto max-w-2xl">
      {/* Header */}
      <div className="mb-6 flex items-center gap-4">
        <BackIconButton
          onClick={() => {
            navigate(-1);
          }}
        />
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
        <div
          className="mb-6 rounded-lg border border-red-200 bg-red-50 p-4 text-red-700"
          role="alert"
        >
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            <span>{storeError}</span>
          </div>
        </div>
      )}

      {/* Form */}
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6" noValidate>
        <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
          <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold text-gray-900">
            <Package className="h-5 w-5 text-primary-600" aria-hidden="true" />
            {t('inventory.basicInfo')}
          </h2>

          <div className="space-y-4">
            {/* Name */}
            <FormField
              label={t('inventory.ingredientName')}
              htmlFor="name"
              error={errors.name?.message}
              required
            >
              <input
                id="name"
                type="text"
                aria-invalid={!!errors.name}
                {...register('name')}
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
              error={errors.category?.message}
              required
            >
              <Controller
                name="category"
                control={control}
                render={({ field }) => (
                  <Select
                    id="category"
                    value={(field.value as string | undefined) ?? ''}
                    onChange={(e) => {
                      field.onChange(e.target.value);
                    }}
                    aria-invalid={!!errors.category}
                    className={
                      errors.category
                        ? 'border-red-300 focus:border-red-500 focus:ring-red-500/20'
                        : undefined
                    }
                  >
                    <option value="">{t('inventory.selectCategory')}</option>
                    {CATEGORIES.map((cat) => (
                      <option key={cat.value} value={cat.value}>
                        {t(cat.tKey)}
                      </option>
                    ))}
                  </Select>
                )}
              />
              {(watchedCategory as string | undefined) && (
                <p className="mt-1 text-xs text-gray-500">
                  {t(CATEGORIES.find((c) => c.value === watchedCategory)?.descKey ?? '')}
                </p>
              )}
            </FormField>

            {/* Purchase Unit */}
            <FormField
              label={t('inventory.purchaseUnitLabel')}
              htmlFor="purchaseUnit"
              error={errors.purchaseUnit?.message}
              required
              hint={t('inventory.purchaseUnitHint')}
            >
              <Controller
                name="purchaseUnit"
                control={control}
                render={({ field }) => (
                  <Select
                    id="purchaseUnit"
                    value={(field.value as string | undefined) ?? ''}
                    onChange={(e) => {
                      field.onChange(e.target.value);
                    }}
                    disabled={mode === 'edit'}
                    aria-invalid={!!errors.purchaseUnit}
                    className={
                      errors.purchaseUnit
                        ? 'border-red-300 focus:border-red-500 focus:ring-red-500/20'
                        : undefined
                    }
                  >
                    <option value="">{t('inventory.selectUnit')}</option>
                    {PURCHASE_UNITS.map((unit) => (
                      <option key={unit.value} value={unit.value}>
                        {t(unit.tKey)}
                      </option>
                    ))}
                  </Select>
                )}
              />
              {(watchedPurchaseUnit as string | undefined) && (
                <p className="mt-1 text-xs text-gray-500">
                  {t(PURCHASE_UNITS.find((u) => u.value === watchedPurchaseUnit)?.exKey ?? '')}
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
              error={errors.portionsPerUnit?.message}
              required
              hint={t('inventory.portionsPerUnitHint')}
            >
              <input
                id="portionsPerUnit"
                type="number"
                min="1"
                aria-invalid={!!errors.portionsPerUnit}
                {...register('portionsPerUnit', { valueAsNumber: true })}
                className={`w-full rounded-lg border px-4 py-2 focus:outline-none focus:ring-1 ${
                  errors.portionsPerUnit
                    ? 'border-red-300 focus:border-red-500 focus:ring-red-500'
                    : 'border-gray-300 focus:border-primary-500 focus:ring-primary-500'
                }`}
              />
            </FormField>

            {/* Portions Warning */}
            {showPortionsWarning && (
              <div className="rounded-lg border border-yellow-200 bg-yellow-50 p-3" role="alert">
                <div className="flex items-center gap-2 text-yellow-700">
                  <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                  <span className="text-sm font-medium">{t('inventory.portionsWarningTitle')}</span>
                </div>
                <p className="mt-1 text-sm text-yellow-600">{t('inventory.portionsWarningText')}</p>
              </div>
            )}

            {/* Unit Preview */}
            <UnitPreview
              purchaseUnit={(watchedPurchaseUnit as PurchaseUnit | undefined) ?? ''}
              portionsPerUnit={(watchedPortionsPerUnit as number | undefined) ?? 0}
              category={(watchedCategory as IngredientCategory | undefined) ?? ''}
            />

            {/* Initial Stock (only for create mode) */}
            {mode === 'create' && (
              <FormField
                label={t('inventory.initialStockPortions')}
                htmlFor="currentPortions"
                error={errors.currentPortions?.message}
                hint={t('inventory.initialStockHint')}
              >
                <input
                  id="currentPortions"
                  type="number"
                  min="0"
                  placeholder="0"
                  aria-invalid={!!errors.currentPortions}
                  {...register('currentPortions', { valueAsNumber: true })}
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
              error={errors.minimumAlertPortions?.message}
              hint={t('inventory.minimumThresholdHint')}
            >
              <input
                id="minimumAlertPortions"
                type="number"
                min="0"
                placeholder="0"
                aria-invalid={!!errors.minimumAlertPortions}
                {...register('minimumAlertPortions', { valueAsNumber: true })}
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
              error={errors.costPerUnit?.message}
              hint={t('inventory.costHint')}
            >
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500">$</span>
                <input
                  id="costPerUnit"
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="0.00"
                  aria-invalid={!!errors.costPerUnit}
                  {...register('costPerUnit', { valueAsNumber: true })}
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
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={() => {
              navigate(-1);
            }}
            className="w-full rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 sm:w-auto"
          >
            {t('common.cancel')}
          </button>
          {mode === 'create' && (
            <button
              type="submit"
              disabled={isSubmitting}
              onClick={() => {
                submitActionRef.current = 'addAnother';
              }}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-primary-600 bg-white px-4 py-2 text-sm font-medium text-primary-600 shadow-sm hover:bg-primary-50 disabled:opacity-50 sm:w-auto"
            >
              {t('inventory.saveAndAddAnother')}
            </button>
          )}
          <button
            type="submit"
            disabled={isSubmitting}
            onClick={() => {
              submitActionRef.current = 'create';
            }}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-primary-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-primary-700 disabled:opacity-50 sm:w-auto"
          >
            {isSubmitting ? (
              <>
                <LoadingSpinner size="sm" />
                {t('common.saving')}
              </>
            ) : (
              <>
                <Save className="h-4 w-4" aria-hidden="true" />
                {mode === 'create' ? t('inventory.createIngredient') : t('inventory.saveChanges')}
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}

export default IngredientForm;
