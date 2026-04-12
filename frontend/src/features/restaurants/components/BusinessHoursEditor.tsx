import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useRestaurantStore } from '@/store/restaurantStore';
import { Card, CardHeader, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { DAY_NAMES, DEFAULT_BUSINESS_HOURS, type BusinessHour } from '@/types/restaurant';
import toast from 'react-hot-toast';

interface BusinessHoursEditorProps {
  restaurantId: string;
}

export function BusinessHoursEditor({ restaurantId }: BusinessHoursEditorProps) {
  const { t } = useTranslation();
  const [hours, setHours] = useState<BusinessHour[]>(DEFAULT_BUSINESS_HOURS);
  const [isSaving, setIsSaving] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  const { fetchBusinessHours, updateBusinessHours } = useRestaurantStore();

  useEffect(() => {
    const loadHours = async () => {
      try {
        const data = await fetchBusinessHours(restaurantId);
        if (data.length === 7) {
          setHours(data);
        }
      } catch (error) {
        console.error('Failed to load business hours:', error);
      } finally {
        setIsLoading(false);
      }
    };

    void loadHours();
  }, [restaurantId, fetchBusinessHours]);

  const handleToggleDay = (dayOfWeek: number) => {
    setHours((prev) =>
      prev.map((h) => (h.dayOfWeek === dayOfWeek ? { ...h, isOpen: !h.isOpen } : h))
    );
  };

  const handleTimeChange = (dayOfWeek: number, field: 'openTime' | 'closeTime', value: string) => {
    setHours((prev) => prev.map((h) => (h.dayOfWeek === dayOfWeek ? { ...h, [field]: value } : h)));
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await updateBusinessHours(restaurantId, hours);
      toast.success('Business hours updated');
    } catch {
      toast.error('Failed to update business hours');
    } finally {
      setIsSaving(false);
    }
  };

  const handleCopyToAll = (sourceDay: number) => {
    const source = hours.find((h) => h.dayOfWeek === sourceDay);
    if (!source) {
      return;
    }

    setHours((prev) =>
      prev.map((h) => ({
        ...h,
        isOpen: source.isOpen,
        openTime: source.openTime,
        closeTime: source.closeTime,
      }))
    );
  };

  const handleApplyPreset = (preset: 'weekdays' | 'everyday' | 'custom') => {
    switch (preset) {
      case 'weekdays':
        setHours((prev) =>
          prev.map((h) => ({
            ...h,
            isOpen: h.dayOfWeek >= 1 && h.dayOfWeek <= 5,
            openTime: '09:00',
            closeTime: '17:00',
          }))
        );
        break;
      case 'everyday':
        setHours((prev) =>
          prev.map((h) => ({
            ...h,
            isOpen: true,
            openTime: '09:00',
            closeTime: '21:00',
          }))
        );
        break;
    }
  };

  if (isLoading) {
    return (
      <div className="flex justify-center py-12">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader
          title={t('common.businessHours')}
          action={
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  handleApplyPreset('weekdays');
                }}
              >
                Mon-Fri 9-5
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  handleApplyPreset('everyday');
                }}
              >
                Everyday 9-9
              </Button>
            </div>
          }
        />
        <CardContent>
          <div className="space-y-4">
            {hours.map((hour) => (
              <div
                key={hour.dayOfWeek}
                className={`flex items-center gap-4 rounded-lg p-4 ${
                  hour.isOpen ? 'bg-green-50' : 'bg-gray-50'
                }`}
              >
                {/* Day name and toggle */}
                <div className="w-32 flex items-center gap-3">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={hour.isOpen}
                    onClick={() => {
                      handleToggleDay(hour.dayOfWeek);
                    }}
                    className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2 ${
                      hour.isOpen ? 'bg-green-500' : 'bg-gray-200'
                    }`}
                  >
                    <span
                      className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                        hour.isOpen ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                  <span className="font-medium text-gray-900">{DAY_NAMES[hour.dayOfWeek]}</span>
                </div>

                {/* Time inputs */}
                {hour.isOpen ? (
                  <div className="flex flex-1 items-center gap-4">
                    <div className="flex items-center gap-2">
                      <input
                        type="time"
                        value={hour.openTime}
                        onChange={(e) => {
                          handleTimeChange(hour.dayOfWeek, 'openTime', e.target.value);
                        }}
                        className="rounded-md border-gray-300 shadow-sm focus:border-primary-500 focus:ring-primary-500"
                      />
                      <span className="text-gray-500">to</span>
                      <input
                        type="time"
                        value={hour.closeTime}
                        onChange={(e) => {
                          handleTimeChange(hour.dayOfWeek, 'closeTime', e.target.value);
                        }}
                        className="rounded-md border-gray-300 shadow-sm focus:border-primary-500 focus:ring-primary-500"
                      />
                    </div>

                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        handleCopyToAll(hour.dayOfWeek);
                      }}
                      title={t('common.copyToAll')}
                    >
                      {t('common.copyToAll')}
                    </Button>
                  </div>
                ) : (
                  <span className="text-gray-500">{t('common.closed')}</span>
                )}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button onClick={handleSave} isLoading={isSaving}>
          Save Business Hours
        </Button>
      </div>
    </div>
  );
}

export default BusinessHoursEditor;
