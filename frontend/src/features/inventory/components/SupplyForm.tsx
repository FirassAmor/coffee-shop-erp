import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Save, AlertTriangle, Box } from 'lucide-react';
import { BackIconButton } from '../../../components/ui/BackIconButton';
import { Select } from '@/components/ui/Select';
import { useInventoryStore } from '@/store/inventoryStore';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { supplySchema, type SupplyFormValues } from '@/lib/schemas';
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
  const submitActionRef = useRef<'create' | 'addAnother'>('create');

  const {
    register,
    handleSubmit,
    control,
    watch,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<SupplyFormValues>({
    resolver: zodResolver(supplySchema),
    defaultValues: {
      name: '',
      unit: 'Box',
      itemsPerUnit: null,
      currentBoxes: undefined,
      minimumAlertBoxes: undefined,
      costPerUnit: undefined,
    },
  });

  const watchedCategory = watch('category');
  const watchedUnit = watch('unit');

  // Initialize form for edit mode
  useEffect(() => {
    if (mode === 'edit' && supply) {
      reset({
        name: supply.name,
        category: supply.category,
        unit: supply.unit,
        itemsPerUnit: supply.itemsPerUnit ?? null,
        currentBoxes: supply.currentBoxes,
        minimumAlertBoxes: supply.minimumAlertBoxes,
        costPerUnit: supply.costPerUnit,
      });
    }
  }, [mode, supply, reset]);

  useEffect(() => {
    clearError();
  }, [clearError]);

  const onSubmit = async (data: SupplyFormValues) => {
    try {
      if (mode === 'create') {
        const input: CreateSupplyInput = {
          name: data.name.trim(),
          category: data.category as SupplyCategory,
          unit: data.unit,
          itemsPerUnit: data.itemsPerUnit ?? undefined,
          currentBoxes: data.currentBoxes,
          minimumAlertBoxes: data.minimumAlertBoxes,
          costPerUnit: data.costPerUnit,
        };
        await createSupply(input);
        if (submitActionRef.current === 'addAnother') {
          reset();
        } else {
          navigate('/inventory/supplies');
        }
        // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
      } else if (mode === 'edit' && supply) {
        const input: UpdateSupplyInput = {
          name: data.name.trim(),
          category: data.category as SupplyCategory,
          unit: data.unit,
          itemsPerUnit: data.itemsPerUnit ?? undefined,
          minimumAlertBoxes: data.minimumAlertBoxes,
          costPerUnit: data.costPerUnit,
        };
        await updateSupply(supply.id, input);
        navigate(`/inventory/supplies/${supply.id}`);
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
            <Box className="h-5 w-5 text-purple-600" aria-hidden="true" />
            {t('inventory.basicInfo')}
          </h2>

          <div className="space-y-4">
            {/* Name */}
            <FormField
              label={t('inventory.supplyName')}
              htmlFor="name"
              error={errors.name?.message}
              required
            >
              <input
                id="name"
                type="text"
                aria-invalid={!!errors.name}
                {...register('name')}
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

            {/* Unit */}
            <FormField
              label={t('inventory.unitTypeLabel')}
              htmlFor="unit"
              error={errors.unit?.message}
              required
              hint={t('inventory.unitTypeHint')}
            >
              <Controller
                name="unit"
                control={control}
                render={({ field }) => (
                  <Select
                    id="unit"
                    value={field.value}
                    onChange={(e) => {
                      field.onChange(e.target.value);
                    }}
                    aria-invalid={!!errors.unit}
                    className={
                      errors.unit
                        ? 'border-red-300 focus:border-red-500 focus:ring-red-500/20'
                        : undefined
                    }
                  >
                    {UNITS.map((unit) => (
                      <option key={unit.value} value={unit.value}>
                        {t(unit.tKey)}
                      </option>
                    ))}
                  </Select>
                )}
              />
            </FormField>

            {/* Items Per Unit */}
            <FormField
              label={t('inventory.itemsPerUnitOptional')}
              htmlFor="itemsPerUnit"
              error={errors.itemsPerUnit?.message}
              hint={t('inventory.itemsPerUnitHint')}
            >
              <Controller
                name="itemsPerUnit"
                control={control}
                render={({ field }) => (
                  <input
                    id="itemsPerUnit"
                    type="number"
                    min="1"
                    value={field.value ?? ''}
                    onChange={(e) => {
                      field.onChange(e.target.value ? Number.parseInt(e.target.value, 10) : null);
                    }}
                    placeholder="Leave empty if not applicable"
                    className="w-full rounded-lg border border-gray-300 px-4 py-2 focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500"
                  />
                )}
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
                label={t('inventory.initialStockUnits', { unit: watchedUnit })}
                htmlFor="currentBoxes"
                error={errors.currentBoxes?.message}
                hint={t('inventory.initialStockHint')}
              >
                <input
                  id="currentBoxes"
                  type="number"
                  min="0"
                  placeholder="0"
                  aria-invalid={!!errors.currentBoxes}
                  {...register('currentBoxes', { valueAsNumber: true })}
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
              label={t('inventory.minimumThresholdUnits', { unit: watchedUnit })}
              htmlFor="minimumAlertBoxes"
              error={errors.minimumAlertBoxes?.message}
              hint={t('inventory.minimumThresholdHint')}
            >
              <input
                id="minimumAlertBoxes"
                type="number"
                min="0"
                placeholder="0"
                aria-invalid={!!errors.minimumAlertBoxes}
                {...register('minimumAlertBoxes', { valueAsNumber: true })}
                className={`w-full rounded-lg border px-4 py-2 focus:outline-none focus:ring-1 ${
                  errors.minimumAlertBoxes
                    ? 'border-red-300 focus:border-red-500 focus:ring-red-500'
                    : 'border-gray-300 focus:border-primary-500 focus:ring-primary-500'
                }`}
              />
            </FormField>

            {/* Cost per Unit */}
            <FormField
              label={t('inventory.costPerUnitUnitDollar', { unit: watchedUnit })}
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
                {mode === 'create' ? t('inventory.createSupply') : t('inventory.saveChanges')}
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}

export default SupplyForm;
