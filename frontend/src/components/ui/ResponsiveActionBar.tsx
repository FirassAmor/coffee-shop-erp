import { useState } from 'react';
import { MoreHorizontal } from 'lucide-react';
import { MobileBottomSheet } from './MobileBottomSheet';

export interface ResponsiveActionItem {
  id: string;
  label: string;
  icon?: React.ReactNode;
  selected?: boolean;
  badge?: string | number;
  disabled?: boolean;
  onSelect: () => void;
}

interface ResponsiveActionBarProps {
  items: ResponsiveActionItem[];
  title: string;
  moreLabel?: string;
  visibleCount?: number;
  mobileScrollable?: boolean;
  desktopClassName?: string;
  mobileClassName?: string;
  activeClassName?: string;
  inactiveClassName?: string;
  sheetColumnsClassName?: string;
}

export function ResponsiveActionBar({
  items,
  title,
  moreLabel = 'More',
  visibleCount = 4,
  mobileScrollable = false,
  desktopClassName = 'hidden sm:flex sm:flex-wrap sm:gap-2',
  mobileClassName = 'flex flex-wrap gap-2 sm:hidden',
  activeClassName = 'bg-amber-600 text-white border-amber-600 shadow-sm',
  inactiveClassName = 'bg-white text-gray-600 border-gray-200 hover:border-gray-300 hover:bg-gray-50',
  sheetColumnsClassName = 'grid grid-cols-2 gap-3',
}: ResponsiveActionBarProps) {
  const [open, setOpen] = useState(false);

  if (items.length === 0) {
    return null;
  }

  const visibleItems = items.slice(0, visibleCount);
  const needsMore = items.length > visibleCount;

  const baseButtonClassName =
    'inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-2xl border px-4 py-2.5 text-sm font-medium transition-all';

  const resolvedMobileClassName = mobileScrollable
    ? 'flex gap-2 overflow-x-auto pb-1 sm:hidden [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden'
    : mobileClassName;

  return (
    <>
      <div className={resolvedMobileClassName}>
        {visibleItems.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={item.onSelect}
            disabled={item.disabled}
            className={`${baseButtonClassName} ${item.selected ? activeClassName : inactiveClassName}`}
          >
            {item.icon}
            <span className="truncate">{item.label}</span>
            {item.badge !== undefined && <span className="text-inherit/80">({item.badge})</span>}
          </button>
        ))}
        {needsMore && (
          <button
            type="button"
            onClick={() => {
              setOpen(true);
            }}
            className={`${baseButtonClassName} border-gray-200 bg-gray-50 text-gray-700 hover:bg-gray-100`}
          >
            <MoreHorizontal className="h-4 w-4" />
            <span>{moreLabel}</span>
          </button>
        )}
      </div>

      <div className={desktopClassName}>
        {items.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={item.onSelect}
            disabled={item.disabled}
            className={`${baseButtonClassName} ${item.selected ? activeClassName : inactiveClassName}`}
          >
            {item.icon}
            <span className="truncate">{item.label}</span>
            {item.badge !== undefined && <span className="text-inherit/80">({item.badge})</span>}
          </button>
        ))}
      </div>

      <MobileBottomSheet
        open={open}
        title={title}
        onClose={() => {
          setOpen(false);
        }}
      >
        <div className={sheetColumnsClassName}>
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              disabled={item.disabled}
              onClick={() => {
                item.onSelect();
                setOpen(false);
              }}
              className={`flex min-h-20 flex-col items-start justify-center gap-2 rounded-2xl border px-4 py-3 text-left transition-all ${
                item.selected ? activeClassName : inactiveClassName
              }`}
            >
              <div className="flex items-center gap-2 text-sm font-semibold">
                {item.icon}
                <span>{item.label}</span>
              </div>
              {item.badge !== undefined && (
                <span className="text-xs font-medium opacity-80">Count: {item.badge}</span>
              )}
            </button>
          ))}
        </div>
      </MobileBottomSheet>
    </>
  );
}
