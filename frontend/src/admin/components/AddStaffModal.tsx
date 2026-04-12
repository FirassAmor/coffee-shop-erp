import { useState } from 'react';
import { Select } from '@/components/ui/Select';
import { useTranslation } from 'react-i18next';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: {
    email: string;
    firstName: string;
    lastName: string;
    role: string;
    password: string;
  }) => Promise<void>;
}

const ROLES = ['OWNER', 'MANAGER', 'STAFF', 'KITCHEN', 'CASHIER'];

export function AddStaffModal({ isOpen, onClose, onSubmit }: Props) {
  const { t } = useTranslation();
  const [form, setForm] = useState({
    email: '',
    firstName: '',
    lastName: '',
    role: 'STAFF',
    password: '',
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen) {
    return null;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      await onSubmit(form);
      setForm({ email: '', firstName: '', lastName: '', role: 'STAFF', password: '' });
      onClose();
    } catch {
      // error handled by caller
    } finally {
      setIsSubmitting(false);
    }
  };

  const update = (field: string, value: string) => {
    setForm((f) => ({ ...f, [field]: value }));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/50" onClick={onClose} />
      <div className="relative z-10 w-full max-w-md bg-white rounded-xl shadow-xl p-6 max-h-[90vh] overflow-y-auto">
        <h3 className="text-lg font-semibold text-gray-900">{t('admin.staff.addStaffTitle')}</h3>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                {t('admin.form.firstName')}
              </label>
              <input
                type="text"
                required
                value={form.firstName}
                onChange={(e) => {
                  update('firstName', e.target.value);
                }}
                className="block w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                {t('admin.form.lastName')}
              </label>
              <input
                type="text"
                required
                value={form.lastName}
                onChange={(e) => {
                  update('lastName', e.target.value);
                }}
                className="block w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              {t('admin.form.email')}
            </label>
            <input
              type="email"
              required
              value={form.email}
              onChange={(e) => {
                update('email', e.target.value);
              }}
              className="block w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              {t('admin.form.password')}
            </label>
            <input
              type="password"
              required
              value={form.password}
              minLength={8}
              onChange={(e) => {
                update('password', e.target.value);
              }}
              className="block w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              {t('admin.form.role')}
            </label>
            <Select
              value={form.role}
              onChange={(e) => {
                update('role', e.target.value);
              }}
            >
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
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
              {isSubmitting ? t('admin.staff.adding') : t('admin.staff.addStaff')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default AddStaffModal;
