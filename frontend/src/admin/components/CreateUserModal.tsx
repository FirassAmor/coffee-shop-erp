import { useState } from 'react';
import { Select } from '@/components/ui/Select';
import { useTranslation } from 'react-i18next';
import { useAdminStore } from '../store/adminStore';
import toast from 'react-hot-toast';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onCreated: () => void;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^[+\d][\d\s\-().]{4,}$/;

interface FormErrors {
  firstName?: string;
  lastName?: string;
  email?: string;
  password?: string;
  phone?: string;
  [k: string]: string | undefined;
}

export function CreateUserModal({ isOpen, onClose, onCreated }: Props) {
  const { t } = useTranslation();
  const createUser = useAdminStore((s) => s.createUser);

  const ROLES = [
    { value: 'owner', label: t('admin.roles.owner') },
    { value: 'manager', label: t('admin.roles.manager') },
    { value: 'staff', label: t('admin.roles.staff') },
    { value: 'kitchen', label: t('admin.roles.kitchen') },
    { value: 'cashier', label: t('admin.roles.cashier') },
    { value: 'super_admin', label: t('admin.roles.superAdmin') },
  ];

  const emptyForm = {
    email: '',
    password: '',
    firstName: '',
    lastName: '',
    phone: '',
    role: 'staff',
  };
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState<FormErrors>({});
  const [touched, setTouched] = useState<Record<string, boolean>>({});

  if (!isOpen) {
    return null;
  }

  const validate = (f: typeof form): FormErrors => {
    const e: FormErrors = {};
    if (!f.firstName.trim()) {
      e.firstName = t('admin.form.validation.required');
    } else if (f.firstName.trim().length < 2) {
      e.firstName = t('admin.form.validation.nameMin');
    }
    if (!f.lastName.trim()) {
      e.lastName = t('admin.form.validation.required');
    } else if (f.lastName.trim().length < 2) {
      e.lastName = t('admin.form.validation.nameMin');
    }
    if (!f.email.trim()) {
      e.email = t('admin.form.validation.required');
    } else if (!EMAIL_RE.test(f.email)) {
      e.email = t('admin.form.validation.emailInvalid');
    }
    if (!f.password) {
      e.password = t('admin.form.validation.required');
    } else if (f.password.length < 8) {
      e.password = t('admin.form.validation.passwordMin');
    }
    if (f.phone && !PHONE_RE.test(f.phone)) {
      e.phone = t('admin.form.validation.phoneInvalid');
    }
    return e;
  };

  const update = (field: string, value: string) => {
    const next = { ...form, [field]: value };
    setForm(next);
    if (touched[field]) {
      setErrors((prev) => ({ ...prev, [field]: validate(next)[field] ?? '' }));
    }
  };

  const handleBlur = (field: string) => {
    setTouched((prev) => ({ ...prev, [field]: true }));
    setErrors((prev) => ({ ...prev, [field]: validate(form)[field] ?? '' }));
  };

  const fieldClass = (field: string) =>
    `block w-full px-3 py-2 border rounded-lg text-sm focus:outline-none focus:ring-2 ${
      errors[field] ? 'border-red-400 focus:ring-red-300' : 'border-gray-300 focus:ring-indigo-500'
    }`;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const allTouched = Object.fromEntries(Object.keys(form).map((k) => [k, true]));
    setTouched(allTouched);
    const errs = validate(form);
    setErrors(errs);
    if (Object.values(errs).some(Boolean)) {
      return;
    }
    setIsSubmitting(true);
    try {
      await createUser(form);
      toast.success(t('admin.users.toast.created'));
      setForm(emptyForm);
      setErrors({});
      setTouched({});
      onCreated();
      onClose();
    } catch {
      toast.error(t('admin.users.toast.createError'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/50" onClick={onClose} />
      <div className="relative z-10 w-full max-w-md bg-white rounded-xl shadow-xl p-6 max-h-[90vh] overflow-y-auto">
        <h3 className="text-lg font-semibold text-gray-900">{t('admin.users.createUser')}</h3>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                {t('admin.form.firstNameRequired')}
              </label>
              <input
                type="text"
                value={form.firstName}
                onChange={(e) => {
                  update('firstName', e.target.value);
                }}
                onBlur={() => {
                  handleBlur('firstName');
                }}
                className={fieldClass('firstName')}
              />
              {errors.firstName && <p className="mt-1 text-xs text-red-600">{errors.firstName}</p>}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                {t('admin.form.lastNameRequired')}
              </label>
              <input
                type="text"
                value={form.lastName}
                onChange={(e) => {
                  update('lastName', e.target.value);
                }}
                onBlur={() => {
                  handleBlur('lastName');
                }}
                className={fieldClass('lastName')}
              />
              {errors.lastName && <p className="mt-1 text-xs text-red-600">{errors.lastName}</p>}
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              {t('admin.form.emailRequired')}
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

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              {t('admin.form.passwordRequired')}
            </label>
            <input
              type="password"
              value={form.password}
              onChange={(e) => {
                update('password', e.target.value);
              }}
              onBlur={() => {
                handleBlur('password');
              }}
              className={fieldClass('password')}
            />
            {errors.password && <p className="mt-1 text-xs text-red-600">{errors.password}</p>}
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
              {t('admin.form.roleRequired')}
            </label>
            <Select
              value={form.role}
              onChange={(e) => {
                update('role', e.target.value);
              }}
            >
              {ROLES.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </Select>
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
              {isSubmitting ? t('admin.form.creating') : t('admin.users.createUser')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default CreateUserModal;
