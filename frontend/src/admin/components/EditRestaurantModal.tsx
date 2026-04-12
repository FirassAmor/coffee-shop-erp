import { useState, useEffect } from 'react';
import { Select } from '@/components/ui/Select';
import { useTranslation } from 'react-i18next';
import { useAdminStore } from '../store/adminStore';
import type { Restaurant } from '../services/adminService';
import toast from 'react-hot-toast';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^[+\d][\d\s\-().]{4,}$/;
interface FormErrors {
  name?: string;
  email?: string;
  phone?: string;
  [k: string]: string | undefined;
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
  restaurant: Restaurant;
  onSaved: () => void;
}

export function EditRestaurantModal({ isOpen, onClose, restaurant, onSaved }: Props) {
  const { t } = useTranslation();
  const updateRestaurant = useAdminStore((s) => s.updateRestaurant);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState<FormErrors>({});
  const [form, setForm] = useState({
    name: '',
    type: 'coffee_shop',
    phone: '',
    email: '',
  });

  useEffect(() => {
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
    if (restaurant && isOpen) {
      setForm({
        name: restaurant.name,
        type: restaurant.type ?? 'coffee_shop',
        phone: restaurant.phone,
        email: restaurant.email,
      });
      setErrors({});
    }
  }, [restaurant, isOpen]);

  if (!isOpen) {
    return null;
  }

  const validate = (f: typeof form): FormErrors => {
    const e: FormErrors = {};
    if (!f.name.trim()) {
      e.name = t('admin.form.validation.required');
    } else if (f.name.trim().length < 2) {
      e.name = t('admin.form.validation.nameMin');
    }
    if (f.email && !EMAIL_RE.test(f.email)) {
      e.email = t('admin.form.validation.emailInvalid');
    }
    if (f.phone && !PHONE_RE.test(f.phone)) {
      e.phone = t('admin.form.validation.phoneInvalid');
    }
    return e;
  };

  const handleBlur = (field: string) => {
    const e = validate(form);
    setErrors((prev) => ({ ...prev, [field]: e[field] ?? '' }));
  };

  const update = (field: string, value: string) => {
    const next = { ...form, [field]: value };
    setForm(next);
    if (errors[field] !== undefined) {
      const e = validate(next);
      setErrors((prev) => ({ ...prev, [field]: e[field] ?? '' }));
    }
  };

  const fieldClass = (field: string) =>
    `block w-full px-3 py-2 border rounded-lg text-sm focus:outline-none focus:ring-2 ${
      errors[field] ? 'border-red-400 focus:ring-red-300' : 'border-gray-300 focus:ring-indigo-500'
    }`;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const allErrors = validate(form);
    setErrors(allErrors);
    if (Object.values(allErrors).some((v) => v)) {
      return;
    }
    setIsSubmitting(true);
    try {
      await updateRestaurant(restaurant.id, {
        name: form.name || undefined,
        type: form.type || undefined,
        phone: form.phone || undefined,
        email: form.email || undefined,
      });
      toast.success(t('admin.restaurants.toast.updated'));
      onSaved();
      onClose();
    } catch {
      toast.error(t('admin.restaurants.toast.updateError'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/50" onClick={onClose} />
      <div className="relative z-10 w-full max-w-md bg-white rounded-xl shadow-xl p-6 max-h-[90vh] overflow-y-auto">
        <h3 className="text-lg font-semibold text-gray-900">{t('admin.restaurants.edit')}</h3>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              {t('admin.restaurants.labelName')}
            </label>
            <input
              type="text"
              value={form.name}
              onChange={(e) => {
                update('name', e.target.value);
              }}
              onBlur={() => {
                handleBlur('name');
              }}
              className={fieldClass('name')}
            />
            {errors.name && <p className="mt-1 text-xs text-red-600">{errors.name}</p>}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              {t('admin.restaurants.typeLabel')}
            </label>
            <Select
              value={form.type}
              onChange={(e) => {
                update('type', e.target.value);
              }}
            >
              <option value="coffee_shop">{t('admin.restaurants.typeCoffeeShop')}</option>
              <option value="restaurant">{t('admin.restaurants.typeRestaurant')}</option>
            </Select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              {t('admin.form.phone')}
            </label>
            <input
              type="tel"
              value={form.phone}
              onChange={(e) => {
                update('phone', e.target.value.replace(/[^\d+\s\-().]/g, ''));
              }}
              onBlur={() => {
                handleBlur('phone');
              }}
              className={fieldClass('phone')}
            />
            {errors.phone && <p className="mt-1 text-xs text-red-600">{errors.phone}</p>}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              {t('admin.form.email')}
            </label>
            <input
              type="email"
              value={form.email}
              onChange={(e) => {
                update('email', e.target.value);
              }}
              onBlur={() => {
                handleBlur('email');
              }}
              className={fieldClass('email')}
            />
            {errors.email && <p className="mt-1 text-xs text-red-600">{errors.email}</p>}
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
              {isSubmitting ? t('admin.form.saving') : t('admin.form.saveChanges')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default EditRestaurantModal;
