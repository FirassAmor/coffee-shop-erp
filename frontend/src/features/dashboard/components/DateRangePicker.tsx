import { useTranslation } from 'react-i18next';
import { useAnalyticsStore } from '@/store/analyticsStore';
import { Button } from '@/components/ui/Button';
import { Calendar } from 'lucide-react';
import { format, startOfDay, endOfDay, subDays, startOfWeek, startOfMonth } from 'date-fns';

interface QuickRange {
  labelKey: string;
  getRange: () => { start: Date; end: Date };
}

const QUICK_RANGES: QuickRange[] = [
  {
    labelKey: 'dashboard.dateRange.today',
    getRange: () => ({
      start: startOfDay(new Date()),
      end: endOfDay(new Date()),
    }),
  },
  {
    labelKey: 'dashboard.dateRange.last7Days',
    getRange: () => ({
      start: startOfDay(subDays(new Date(), 7)),
      end: endOfDay(new Date()),
    }),
  },
  {
    labelKey: 'dashboard.dateRange.last30Days',
    getRange: () => ({
      start: startOfDay(subDays(new Date(), 30)),
      end: endOfDay(new Date()),
    }),
  },
  {
    labelKey: 'dashboard.dateRange.thisWeek',
    getRange: () => ({
      start: startOfWeek(new Date(), { weekStartsOn: 1 }),
      end: endOfDay(new Date()),
    }),
  },
  {
    labelKey: 'dashboard.dateRange.thisMonth',
    getRange: () => ({
      start: startOfMonth(new Date()),
      end: endOfDay(new Date()),
    }),
  },
];

export function DateRangePicker() {
  const { t } = useTranslation();
  const { startDate, endDate, setDateRange } = useAnalyticsStore();

  const handleQuickRange = (range: QuickRange) => {
    const { start, end } = range.getRange();
    setDateRange(start, end);
  };

  const handleStartChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newStart = startOfDay(new Date(e.target.value + 'T00:00:00'));
    if (!isNaN(newStart.getTime())) {
      setDateRange(newStart, endDate);
    }
  };

  const handleEndChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newEnd = endOfDay(new Date(e.target.value + 'T00:00:00'));
    if (!isNaN(newEnd.getTime())) {
      setDateRange(startDate, newEnd);
    }
  };

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:flex-wrap">
      {/* Quick select buttons */}
      <div className="flex flex-wrap gap-2">
        {QUICK_RANGES.map((range) => (
          <Button
            key={range.labelKey}
            variant="ghost"
            size="sm"
            onClick={() => {
              handleQuickRange(range);
            }}
          >
            {t(range.labelKey)}
          </Button>
        ))}
      </div>

      {/* Custom date inputs */}
      <div className="flex items-center gap-2">
        <Calendar className="h-4 w-4 text-gray-500" />
        <input
          type="date"
          value={format(startDate, 'yyyy-MM-dd')}
          onChange={handleStartChange}
          max={format(endDate, 'yyyy-MM-dd')}
          className="rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm shadow-sm focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500"
        />
        <span className="text-gray-400 text-sm">{t('dashboard.dateRange.to')}</span>
        <input
          type="date"
          value={format(endDate, 'yyyy-MM-dd')}
          onChange={handleEndChange}
          min={format(startDate, 'yyyy-MM-dd')}
          max={format(new Date(), 'yyyy-MM-dd')}
          className="rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm shadow-sm focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500"
        />
      </div>
    </div>
  );
}
