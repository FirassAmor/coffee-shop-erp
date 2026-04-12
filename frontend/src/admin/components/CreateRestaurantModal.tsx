import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Select } from '@/components/ui/Select';
import { useTranslation } from 'react-i18next';
import { useAdminStore } from '../store/adminStore';
import toast from 'react-hot-toast';
import { createRestaurantSchema, type CreateRestaurantFormValues } from '@/lib/schemas';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onCreated: () => void;
}

export function CreateRestaurantModal({ isOpen, onClose, onCreated }: Props) {
  const { t } = useTranslation();
  const createRestaurant = useAdminStore((s) => s.createRestaurant);

  const {
    register,
    handleSubmit,
    control,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CreateRestaurantFormValues>({
    resolver: zodResolver(createRestaurantSchema),
    defaultValues: {
      type: 'coffee_shop',
      timezone: 'America/New_York',
      currency: 'USD',
    },
  });

  if (!isOpen) {
    return null;
  }

  const onSubmit = async (data: CreateRestaurantFormValues) => {
    try {
      await createRestaurant(data);
      toast.success(t('admin.restaurants.toast.created'));
      reset();
      onCreated();
      onClose();
    } catch {
      toast.error(t('admin.restaurants.toast.createError'));
    }
  };

  const inputClass = (hasError: boolean) =>
    `block w-full px-3 py-2 border rounded-lg text-sm focus:outline-none focus:ring-2 ${
      hasError ? 'border-red-400 focus:ring-red-300' : 'border-gray-300 focus:ring-indigo-500'
    }`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/50" onClick={onClose} />
      <div className="relative z-10 w-full max-w-lg bg-white rounded-xl shadow-xl p-6 max-h-[90vh] overflow-y-auto">
        <h3 className="text-lg font-semibold text-gray-900">
          {t('admin.restaurants.createRestaurant')}
        </h3>

        <form onSubmit={handleSubmit(onSubmit)} className="mt-4 space-y-3">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              {t('admin.form.nameRequired')}
            </label>
            <input
              type="text"
              {...register('name')}
              aria-invalid={!!errors.name}
              className={inputClass(!!errors.name)}
            />
            {errors.name && (
              <p className="mt-1 text-xs text-red-600" role="alert">
                {errors.name.message}
              </p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              {t('admin.restaurants.typeLabel')}
            </label>
            <Controller
              name="type"
              control={control}
              render={({ field }) => (
                <Select
                  value={field.value}
                  onChange={(e) => {
                    field.onChange(e.target.value);
                  }}
                >
                  <option value="coffee_shop">{t('admin.restaurants.typeCoffeeShop')}</option>
                  <option value="restaurant">{t('admin.restaurants.typeRestaurant')}</option>
                </Select>
              )}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                {t('admin.form.phone')}
              </label>
              <input
                type="tel"
                {...register('phone')}
                aria-invalid={!!errors.phone}
                className={inputClass(!!errors.phone)}
              />
              {errors.phone && (
                <p className="mt-1 text-xs text-red-600" role="alert">
                  {errors.phone.message}
                </p>
              )}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                {t('admin.form.email')}
              </label>
              <input
                type="email"
                {...register('email')}
                aria-invalid={!!errors.email}
                className={inputClass(!!errors.email)}
              />
              {errors.email && (
                <p className="mt-1 text-xs text-red-600" role="alert">
                  {errors.email.message}
                </p>
              )}
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              {t('admin.form.address')}
            </label>
            <input
              type="text"
              {...register('addressLine1')}
              className="block w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                {t('admin.restaurants.cityLabel')}
              </label>
              <input
                type="text"
                {...register('city')}
                className="block w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                {t('admin.restaurants.stateLabel')}
              </label>
              <input
                type="text"
                {...register('state')}
                className="block w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                {t('admin.restaurants.timezoneLabel')}
              </label>
              <input
                type="text"
                {...register('timezone')}
                className="block w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                {t('admin.restaurants.currencyLabel')}
              </label>
              <input
                type="text"
                {...register('currency')}
                className="block w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="w-full rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 sm:w-auto"
            >
              {t('admin.form.cancel')}
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50 sm:w-auto"
            >
              {isSubmitting ? t('admin.form.creating') : t('admin.restaurants.createRestaurant')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default CreateRestaurantModal;
