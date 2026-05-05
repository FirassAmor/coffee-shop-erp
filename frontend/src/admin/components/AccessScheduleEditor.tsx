import { useState } from 'react';
import { format } from 'date-fns';
import { useTranslation } from 'react-i18next';
import { adminService } from '../services/adminService';

type Mode = 'immediate' | 'scheduled' | 'unlimited';

interface Props {
  restaurantId: string;
  restaurantName: string;
  currentActiveFrom?: string;
  currentActiveUntil?: string;
  isOpen: boolean;
  onClose: () => void;
  onSaved: () => void;
}

export function AccessScheduleEditor({
  restaurantId,
  restaurantName,
  currentActiveFrom,
  currentActiveUntil,
  isOpen,
  onClose,
  onSaved,
}: Props) {
  const { t } = useTranslation();
  const getInitialMode = (): Mode => {
    if (!currentActiveFrom && !currentActiveUntil) {
      return 'unlimited';
    }
    if (currentActiveUntil) {
      return 'scheduled';
    }
    return 'immediate';
  };

  const [mode, setMode] = useState<Mode>(getInitialMode);
  const [activeFrom, setActiveFrom] = useState(
    currentActiveFrom ? format(new Date(currentActiveFrom), "yyyy-MM-dd'T'HH:mm") : ''
  );
  const [activeUntil, setActiveUntil] = useState(
    currentActiveUntil ? format(new Date(currentActiveUntil), "yyyy-MM-dd'T'HH:mm") : ''
  );
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) {
    return null;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsSubmitting(true);

    try {
      let fromValue: string | null = null;
      let untilValue: string | null = null;

      if (mode === 'immediate') {
        fromValue = new Date().toISOString();
        untilValue = null;
      } else if (mode === 'scheduled') {
        if (activeFrom) {
          fromValue = new Date(activeFrom).toISOString();
        }
        if (activeUntil) {
          untilValue = new Date(activeUntil).toISOString();
        }
      }
      // unlimited: both null

      await adminService.setAccessSchedule(restaurantId, {
        activeFrom: fromValue,
        activeUntil: untilValue,
        notes: notes.trim() || undefined,
      });

      onSaved();
      onClose();
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { error?: { message?: string } } } };
      setError(axiosErr.response?.data?.error?.message ?? 'Failed to update access schedule');
    } finally {
      setIsSubmitting(false);
    }
  };

  const getPreviewText = (): string => {
    if (mode === 'unlimited') {
      return t('admin.accessSchedule.previewUnlimited');
    }
    if (mode === 'immediate') {
      return t('admin.accessSchedule.previewImmediate');
    }
    const parts: string[] = [];
    if (activeFrom) {
      parts.push(
        t('admin.accessSchedule.previewAccessStarts', {
          date: format(new Date(activeFrom), 'PPP p'),
        })
      );
    }
    if (activeUntil) {
      parts.push(
        t('admin.accessSchedule.previewAccessEnds', {
          date: format(new Date(activeUntil), 'PPP p'),
        })
      );
    }
    return parts.join('. ') || t('admin.accessSchedule.previewConfigure');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="fixed inset-0 bg-black/50" onClick={onClose} />

      <div className="relative z-10 w-full max-w-lg bg-white rounded-xl shadow-xl p-6 mx-4">
        <h3 className="text-lg font-semibold text-gray-900">{t('admin.accessSchedule.title')}</h3>
        <p className="mt-1 text-sm text-gray-600">
          {t('admin.accessSchedule.subtitle', { name: restaurantName })}
        </p>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {error && <div className="rounded-lg bg-red-50 p-3 text-sm text-red-600">{error}</div>}

          {/* Mode selector */}
          <div className="space-y-2">
            <label className="block text-sm font-medium text-gray-700">
              {t('admin.accessSchedule.accessTypeLabel')}
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { value: 'immediate', label: t('admin.accessSchedule.immediate') },
                  { value: 'scheduled', label: t('admin.accessSchedule.scheduled') },
                  { value: 'unlimited', label: t('admin.accessSchedule.unlimited') },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    setMode(opt.value);
                  }}
                  className={`px-3 py-2 text-sm font-medium rounded-lg border transition-colors ${
                    mode === opt.value
                      ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                      : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-50'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Date pickers for scheduled mode */}
          {mode === 'scheduled' && (
            <div className="space-y-3">
              <div>
                <label
                  htmlFor="active-from"
                  className="block text-sm font-medium text-gray-700 mb-1"
                >
                  {t('admin.accessSchedule.activeFrom')}
                </label>
                <input
                  id="active-from"
                  type="datetime-local"
                  value={activeFrom}
                  onChange={(e) => {
                    setActiveFrom(e.target.value);
                  }}
                  className="block w-full px-3 py-2 border border-gray-300 rounded-lg shadow-sm text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                />
              </div>
              <div>
                <label
                  htmlFor="active-until"
                  className="block text-sm font-medium text-gray-700 mb-1"
                >
                  {t('admin.accessSchedule.activeUntil')}
                </label>
                <input
                  id="active-until"
                  type="datetime-local"
                  value={activeUntil}
                  onChange={(e) => {
                    setActiveUntil(e.target.value);
                  }}
                  min={activeFrom || undefined}
                  className="block w-full px-3 py-2 border border-gray-300 rounded-lg shadow-sm text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                />
              </div>
            </div>
          )}

          {/* Notes */}
          <div>
            <label
              htmlFor="schedule-notes"
              className="block text-sm font-medium text-gray-700 mb-1"
            >
              {t('admin.accessSchedule.notesLabel')}
            </label>
            <textarea
              id="schedule-notes"
              value={notes}
              onChange={(e) => {
                setNotes(e.target.value);
              }}
              rows={2}
              placeholder={t('admin.accessSchedule.notesPlaceholder')}
              className="block w-full px-3 py-2 border border-gray-300 rounded-lg shadow-sm placeholder-gray-400 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
            />
          </div>

          {/* Preview */}
          <div className="bg-gray-50 rounded-lg p-3">
            <p className="text-xs font-medium text-gray-500 uppercase mb-1">
              {t('admin.accessSchedule.preview')}
            </p>
            <p className="text-sm text-gray-700">{getPreviewText()}</p>
          </div>

          {/* Actions */}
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
              {isSubmitting
                ? t('admin.accessSchedule.saving')
                : t('admin.accessSchedule.saveSchedule')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default AccessScheduleEditor;
