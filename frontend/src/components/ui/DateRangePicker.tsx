import { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import { ResponsiveActionBar } from './ResponsiveActionBar';
import {
  format,
  startOfDay,
  endOfDay,
  subDays,
  startOfWeek,
  startOfMonth,
  addMonths,
  subMonths,
  startOfMonth as soMonth,
  endOfMonth,
  eachDayOfInterval,
  isSameMonth,
  isSameDay,
  isWithinInterval,
  isAfter,
  isBefore,
  getDay,
} from 'date-fns';
import { fr as frLocale, enUS } from 'date-fns/locale';
import type { Locale } from 'date-fns';

// ── Mini Calendar ─────────────────────────────────────────────────────────────

// Monday-first weekday abbreviations derived from date-fns locale at runtime
const getWeekdays = (locale: Locale): string[] => {
  const monday = new Date(2023, 0, 2); // a known Monday
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    return format(d, 'EEEEEE', { locale }); // 2-char: Mo/Lu, Tu/Ma …
  });
};

interface MiniCalendarProps {
  month: Date;
  selected: Date;
  rangeStart?: Date;
  rangeEnd?: Date;
  hoverDate?: Date;
  minDate?: Date;
  maxDate?: Date;
  dateFnsLocale: Locale;
  onSelect: (d: Date) => void;
  onHover: (d: Date | undefined) => void;
  onMonthChange: (d: Date) => void;
}

function MiniCalendar({
  month,
  selected,
  rangeStart,
  rangeEnd,
  hoverDate,
  minDate,
  maxDate,
  dateFnsLocale,
  onSelect,
  onHover,
  onMonthChange,
}: MiniCalendarProps) {
  const monthStart = soMonth(month);
  const monthEnd = endOfMonth(month);
  const days = eachDayOfInterval({ start: monthStart, end: monthEnd });

  // pad start so Mo=0
  const startPad = (getDay(monthStart) + 6) % 7;
  const WEEKDAYS = getWeekdays(dateFnsLocale);

  const effectiveEnd =
    hoverDate && rangeStart && !rangeEnd
      ? isAfter(hoverDate, rangeStart)
        ? hoverDate
        : rangeStart
      : rangeEnd;

  const isDisabled = (day: Date) => {
    if (minDate && isBefore(day, startOfDay(minDate))) {
      return true;
    }
    if (maxDate && isAfter(day, startOfDay(maxDate))) {
      return true;
    }
    return false;
  };

  const isInRange = (day: Date) => {
    if (!rangeStart || !effectiveEnd) {
      return false;
    }
    const lo = isBefore(rangeStart, effectiveEnd) ? rangeStart : effectiveEnd;
    const hi = isAfter(effectiveEnd, rangeStart) ? effectiveEnd : rangeStart;
    return (
      isWithinInterval(day, { start: lo, end: hi }) && !isSameDay(day, lo) && !isSameDay(day, hi)
    );
  };

  const isRangeStart = (day: Date) =>
    rangeStart ? isSameDay(day, rangeStart) : isSameDay(day, selected);
  const isRangeEnd = (day: Date) => (effectiveEnd ? isSameDay(day, effectiveEnd) : false);

  return (
    <div className="w-64 select-none">
      {/* Month nav */}
      <div className="flex items-center justify-between mb-3">
        <button
          type="button"
          onClick={() => {
            onMonthChange(subMonths(month, 1));
          }}
          className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-500 hover:text-gray-800 transition-colors"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <span className="text-sm font-semibold text-gray-800">
          {format(month, 'MMMM yyyy', { locale: dateFnsLocale })}
        </span>
        <button
          type="button"
          onClick={() => {
            onMonthChange(addMonths(month, 1));
          }}
          disabled={maxDate ? !isBefore(monthStart, soMonth(addMonths(maxDate, 1))) : false}
          className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-500 hover:text-gray-800 transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      {/* Weekday headers */}
      <div className="grid grid-cols-7 mb-1">
        {WEEKDAYS.map((d) => (
          <div key={d} className="text-center text-[11px] font-semibold text-gray-400 py-1">
            {d}
          </div>
        ))}
      </div>

      {/* Day grid */}
      <div className="grid grid-cols-7">
        {Array.from({ length: startPad }).map((_, i) => (
          <div key={`pad-${i}`} />
        ))}
        {days.map((day) => {
          const disabled = isDisabled(day);
          const inRange = isInRange(day);
          const isStart = isRangeStart(day);
          const isEnd = isRangeEnd(day);
          const isToday = isSameDay(day, new Date());
          const isOtherMonth = !isSameMonth(day, month);

          return (
            <div
              key={day.toISOString()}
              className={`relative flex items-center justify-center h-8 ${
                inRange ? 'bg-amber-50' : ''
              } ${isStart && (inRange || isEnd) ? 'rounded-l-full' : ''} ${
                isEnd && (inRange || isStart) ? 'rounded-r-full' : ''
              }`}
            >
              <button
                type="button"
                onClick={() => {
                  if (!disabled) {
                    onSelect(day);
                  }
                }}
                onMouseEnter={() => {
                  if (!disabled) {
                    onHover(day);
                  }
                }}
                onMouseLeave={() => {
                  onHover(undefined);
                }}
                disabled={disabled}
                className={`
                  relative z-10 w-7 h-7 rounded-full text-xs font-medium transition-all
                  ${disabled ? 'text-gray-300 cursor-not-allowed' : ''}
                  ${isOtherMonth && !disabled ? 'text-gray-300' : ''}
                  ${
                    isStart || isEnd
                      ? 'bg-amber-500 text-white shadow-md shadow-amber-200 font-semibold scale-105'
                      : !disabled && !isOtherMonth
                        ? 'text-gray-700 hover:bg-amber-100 hover:text-amber-700'
                        : ''
                  }
                  ${isToday && !isStart && !isEnd ? 'ring-1 ring-amber-400 ring-offset-1' : ''}
                `}
              >
                {format(day, 'd')}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ── DateInput (standalone, used in MovementHistoryPage) ───────────────────────

interface DateInputProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  min?: string;
  max?: string;
  className?: string;
}

export function DateInput({ id, value, onChange, min, max, className }: DateInputProps) {
  const { t, i18n } = useTranslation();
  const dateFnsLocale = i18n.language.startsWith('fr') ? frLocale : enUS;
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(() => {
    const d = value ? new Date(value + 'T00:00:00') : new Date();
    return isNaN(d.getTime()) ? new Date() : d;
  });
  const [hover, setHover] = useState<Date | undefined>();
  const ref = useRef<HTMLDivElement>(null);

  const selected = value ? new Date(value + 'T00:00:00') : new Date();
  const minDate = min ? new Date(min + 'T00:00:00') : undefined;
  const maxDate = max ? new Date(max + 'T00:00:00') : undefined;

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => {
      document.removeEventListener('mousedown', handler);
    };
  }, []);

  const handleSelect = (d: Date) => {
    onChange(format(d, 'yyyy-MM-dd'));
    setOpen(false);
  };

  return (
    <div ref={ref} className={`relative ${className ?? ''}`}>
      {/* Native input for label association and testability; visually hidden */}
      <input
        id={id}
        type="date"
        value={value}
        min={min}
        max={max}
        onChange={(e) => {
          onChange(e.target.value);
        }}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
      />
      <button
        id={`${id ?? ''}-btn`}
        type="button"
        onClick={() => {
          setOpen((v) => !v);
        }}
        className="flex items-center gap-2 h-9 w-full rounded-xl border border-gray-200 bg-white pl-2.5 pr-3 text-sm text-gray-700 shadow-sm hover:border-amber-300 focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-100 transition-all"
      >
        <Calendar className="h-3.5 w-3.5 text-amber-500 flex-shrink-0" />
        <span>{value || '—'}</span>
      </button>

      {open && (
        <div className="absolute left-0 top-full mt-1.5 z-50 bg-white rounded-2xl shadow-xl border border-gray-100 p-4">
          <MiniCalendar
            month={month}
            selected={selected}
            minDate={minDate}
            maxDate={maxDate}
            dateFnsLocale={dateFnsLocale}
            onSelect={handleSelect}
            onHover={setHover}
            onMonthChange={setMonth}
            hoverDate={hover}
          />
          <div className="flex justify-between mt-3 pt-3 border-t border-gray-100">
            <button
              type="button"
              onClick={() => {
                onChange('');
                setOpen(false);
              }}
              className="text-xs text-gray-400 hover:text-gray-700 transition-colors"
            >
              {t('common.clear')}
            </button>
            <button
              type="button"
              onClick={() => {
                handleSelect(new Date());
              }}
              className="text-xs font-semibold text-amber-600 hover:text-amber-700 transition-colors"
            >
              {t('dashboard.dateRange.today')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ── DateQuickRange types ──────────────────────────────────────────────────────

export interface DateQuickRange {
  labelKey: string;
  getRange: () => { start: Date; end: Date };
}

// eslint-disable-next-line react-refresh/only-export-components
export const DEFAULT_QUICK_RANGES: DateQuickRange[] = [
  {
    labelKey: 'dashboard.dateRange.today',
    getRange: () => ({ start: startOfDay(new Date()), end: endOfDay(new Date()) }),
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

// ── DateRangePicker ───────────────────────────────────────────────────────────

interface DateRangePickerProps {
  startDate: Date;
  endDate: Date;
  onStartChange: (d: Date) => void;
  onEndChange: (d: Date) => void;
  onRangeChange?: (start: Date, end: Date) => void;
  quickRanges?: DateQuickRange[];
  maxDate?: Date;
  className?: string;
}

type SelectionPhase = 'start' | 'end';

export function DateRangePicker({
  startDate,
  endDate,
  onStartChange,
  onEndChange,
  onRangeChange,
  quickRanges = DEFAULT_QUICK_RANGES,
  maxDate,
  className,
}: DateRangePickerProps) {
  const { t, i18n } = useTranslation();
  const dateFnsLocale = i18n.language.startsWith('fr') ? frLocale : enUS;
  const [open, setOpen] = useState(false);
  const [phase, setPhase] = useState<SelectionPhase>('start');
  const [tempStart, setTempStart] = useState<Date>(startDate);
  const [tempEnd, setTempEnd] = useState<Date>(endDate);
  const [month, setMonth] = useState<Date>(startDate);
  const [hover, setHover] = useState<Date | undefined>();
  const ref = useRef<HTMLDivElement>(null);
  const maxD = maxDate ?? new Date();

  // Detect which quick range is currently active
  const activeRangeKey = useMemo(() => {
    return (
      quickRanges.find((range) => {
        const { start, end } = range.getRange();
        return isSameDay(start, startDate) && isSameDay(end, endDate);
      })?.labelKey ?? null
    );
  }, [quickRanges, startDate, endDate]);

  // Sync external changes
  useEffect(() => {
    setTempStart(startDate);
  }, [startDate]);
  useEffect(() => {
    setTempEnd(endDate);
  }, [endDate]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
        setPhase('start');
      }
    };
    document.addEventListener('mousedown', handler);
    return () => {
      document.removeEventListener('mousedown', handler);
    };
  }, []);

  const handleDaySelect = useCallback(
    (day: Date) => {
      if (phase === 'start') {
        setTempStart(day);
        setTempEnd(day);
        setPhase('end');
      } else {
        if (isBefore(day, tempStart)) {
          // swap: clicked before start becomes new start
          setTempEnd(tempStart);
          setTempStart(day);
        } else {
          setTempEnd(day);
        }
        // Apply atomically so callers with stale closure values don't overwrite each other
        const s = isBefore(day, tempStart) ? day : tempStart;
        const e_ = isAfter(day, tempStart) ? day : tempStart;
        if (onRangeChange) {
          onRangeChange(startOfDay(s), endOfDay(e_));
        } else {
          onStartChange(startOfDay(s));
          onEndChange(endOfDay(e_));
        }
        setOpen(false);
        setPhase('start');
        setHover(undefined);
      }
    },
    [phase, tempStart, onStartChange, onEndChange, onRangeChange]
  );

  const handleQuickRange = (range: DateQuickRange) => {
    const { start, end } = range.getRange();
    if (onRangeChange) {
      onRangeChange(start, end);
    } else {
      onStartChange(start);
      onEndChange(end);
    }
    setTempStart(start);
    setTempEnd(end);
    setMonth(start);
    setOpen(false);
    setPhase('start');
  };

  const formatRange = () => {
    // Always display in chronological order regardless of prop order
    const from = isBefore(startDate, endDate) ? startDate : endDate;
    const to = isBefore(startDate, endDate) ? endDate : startDate;
    if (isSameDay(from, to)) {
      return format(from, 'MMM d, yyyy', { locale: dateFnsLocale });
    }
    return `${format(from, 'MMM d', { locale: dateFnsLocale })} – ${format(to, 'MMM d, yyyy', { locale: dateFnsLocale })}`;
  };

  return (
    <div
      ref={ref}
      className={`flex flex-col gap-2.5 sm:flex-row sm:items-center sm:flex-wrap ${className ?? ''}`}
    >
      {/* Quick range pills */}
      {quickRanges.length > 0 && (
        <ResponsiveActionBar
          title="Quick ranges"
          moreLabel="More"
          visibleCount={3}
          desktopClassName="hidden sm:flex sm:flex-wrap sm:gap-1.5"
          mobileClassName="flex flex-wrap gap-1.5 sm:hidden"
          activeClassName="bg-amber-500 text-white border-amber-500 shadow-sm"
          inactiveClassName="text-amber-700 bg-amber-50 border-amber-200 hover:bg-amber-100 hover:border-amber-300"
          sheetColumnsClassName="grid grid-cols-1 gap-3"
          items={quickRanges.map((range) => ({
            id: range.labelKey,
            label: t(range.labelKey),
            selected: range.labelKey === activeRangeKey,
            onSelect: () => {
              handleQuickRange(range);
            },
          }))}
        />
      )}

      {/* Trigger button */}
      <div className="relative">
        <button
          type="button"
          onClick={() => {
            setOpen((v) => !v);
            setPhase('start');
            setMonth(startDate);
          }}
          className="flex items-center gap-2 h-9 px-3 rounded-xl border border-gray-200 bg-white text-sm font-medium text-gray-700 shadow-sm hover:border-amber-300 focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-100 transition-all"
        >
          <Calendar className="h-3.5 w-3.5 text-amber-500" />
          <span>{formatRange()}</span>
        </button>

        {/* Calendar popover */}
        {open && (
          <div className="absolute left-0 top-full mt-1.5 z-50 bg-white rounded-2xl shadow-2xl border border-gray-100 overflow-hidden">
            {/* Phase hint */}
            <div className="flex items-center gap-2 px-4 pt-4 pb-2">
              <div
                className={`flex-1 text-center py-1.5 px-3 rounded-lg text-xs font-semibold transition-all ${phase === 'start' ? 'bg-amber-500 text-white' : 'bg-gray-100 text-gray-500'}`}
              >
                {format(tempStart, 'MMM d, yyyy', { locale: dateFnsLocale })}
              </div>
              <span className="text-gray-300 text-sm">→</span>
              <div
                className={`flex-1 text-center py-1.5 px-3 rounded-lg text-xs font-semibold transition-all ${phase === 'end' ? 'bg-amber-500 text-white' : 'bg-gray-100 text-gray-500'}`}
              >
                {phase === 'end'
                  ? hover && isAfter(hover, tempStart)
                    ? format(hover, 'MMM d, yyyy', { locale: dateFnsLocale })
                    : format(tempEnd, 'MMM d, yyyy', { locale: dateFnsLocale })
                  : format(tempEnd, 'MMM d, yyyy', { locale: dateFnsLocale })}
              </div>
            </div>

            <div className="px-4 pb-4">
              <MiniCalendar
                month={month}
                selected={phase === 'start' ? tempStart : tempEnd}
                rangeStart={tempStart}
                rangeEnd={phase === 'end' ? undefined : tempEnd}
                hoverDate={phase === 'end' ? hover : undefined}
                maxDate={maxD}
                dateFnsLocale={dateFnsLocale}
                onSelect={handleDaySelect}
                onHover={setHover}
                onMonthChange={setMonth}
              />
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between px-4 py-3 bg-gray-50 border-t border-gray-100">
              <p className="text-xs text-gray-400">
                {phase === 'start'
                  ? t('dashboard.dateRange.selectStart')
                  : t('dashboard.dateRange.selectEnd')}
              </p>
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  setPhase('start');
                }}
                className="text-xs font-semibold text-gray-500 hover:text-gray-800 transition-colors"
              >
                {t('common.cancel')}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
