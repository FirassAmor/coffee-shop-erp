import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useTranslation } from 'react-i18next';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';

const tableSchema = z.object({
  tableNumber: z.coerce
    .number({ invalid_type_error: 'Table number is required' })
    .int('Must be a whole number')
    .min(1, 'Must be at least 1'),
  capacity: z.coerce
    .number({ invalid_type_error: 'Capacity is required' })
    .int('Must be a whole number')
    .min(1, 'Must be at least 1')
    .max(50, 'Maximum 50 seats'),
  location: z.string().optional(),
});

type TableFormData = z.infer<typeof tableSchema>;

interface TableFormProps {
  mode: 'create' | 'edit';
  initialData?: { tableNumber?: number; capacity?: number; location?: string };
  onSubmit: (data: TableFormData) => Promise<void>;
  onCancel: () => void;
}

export function TableForm({ mode, initialData, onSubmit, onCancel }: TableFormProps) {
  const { t } = useTranslation();
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<TableFormData>({
    resolver: zodResolver(tableSchema),
    defaultValues: {
      tableNumber: initialData?.tableNumber ?? undefined,
      capacity: initialData?.capacity ?? 4,
      location: initialData?.location ?? '',
    },
  });

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <Input
        label={t('tables.form.tableNumber')}
        type="number"
        min={1}
        placeholder="e.g. 1"
        error={errors.tableNumber?.message}
        {...register('tableNumber')}
      />
      <Input
        label={t('tables.form.capacity')}
        type="number"
        min={1}
        max={50}
        placeholder="e.g. 4"
        error={errors.capacity?.message}
        {...register('capacity')}
      />
      <Input
        label={t('tables.form.location')}
        placeholder="e.g. Patio, Window, Bar"
        error={errors.location?.message}
        {...register('location')}
      />
      <div className="flex justify-end gap-3 pt-2">
        <Button type="button" variant="outline" onClick={onCancel} disabled={isSubmitting}>
          {t('common.cancel')}
        </Button>
        <Button type="submit" isLoading={isSubmitting}>
          {mode === 'create' ? t('tables.addTable') : t('tables.form.saveChanges')}
        </Button>
      </div>
    </form>
  );
}
