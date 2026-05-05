import { useAnalyticsStore } from '@/store/analyticsStore';
import {
  DateRangePicker as GenericDateRangePicker,
  DEFAULT_QUICK_RANGES,
} from '@/components/ui/DateRangePicker';

export function DateRangePicker() {
  const { startDate, endDate, setDateRange } = useAnalyticsStore();

  return (
    <GenericDateRangePicker
      startDate={startDate}
      endDate={endDate}
      onStartChange={(d) => {
        setDateRange(d, endDate);
      }}
      onEndChange={(d) => {
        setDateRange(startDate, d);
      }}
      onRangeChange={(start, end) => {
        setDateRange(start, end);
      }}
      quickRanges={DEFAULT_QUICK_RANGES}
    />
  );
}
