import { useMemo } from 'react';
import { Button } from '@/components/ui/Button';
import type { Table, TableStatus } from '@/types';
import type { TableFilters as TableFiltersType } from '@/store/tableStore';

interface TableFiltersProps {
  filters: TableFiltersType;
  onChange: (f: TableFiltersType) => void;
  tables: Table[];
}

const statusOptions: { value: TableStatus; label: string }[] = [
  { value: 'available', label: 'Available' },
  { value: 'occupied', label: 'Occupied' },
  { value: 'reserved', label: 'Reserved' },
  { value: 'cleaning', label: 'Cleaning' },
  { value: 'out_of_service', label: 'Out of Service' },
];

export function TableFilters({ filters, onChange, tables }: TableFiltersProps) {
  const locations = useMemo(() => {
    const locs = new Set<string>();
    for (const t of tables) {
      if (t.location) {locs.add(t.location);}
    }
    return Array.from(locs).sort();
  }, [tables]);

  const hasActiveFilters = filters.status ?? filters.location;

  const filteredCount = tables.filter((t) => {
    if (filters.status && t.status !== filters.status) {return false;}
    if (filters.location && t.location !== filters.location) {return false;}
    return true;
  }).length;

  return (
    <div className="flex flex-wrap items-center gap-3">
      <select
        value={filters.status ?? ''}
        onChange={(e) => { onChange({ ...filters, status: (e.target.value || undefined) as TableStatus | undefined }); }}
        className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
      >
        <option value="">All Statuses</option>
        {statusOptions.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>

      {locations.length > 0 && (
        <select
          value={filters.location ?? ''}
          onChange={(e) => { onChange({ ...filters, location: e.target.value || undefined }); }}
          className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
        >
          <option value="">All Locations</option>
          {locations.map((loc) => (
            <option key={loc} value={loc}>
              {loc}
            </option>
          ))}
        </select>
      )}

      {hasActiveFilters && (
        <Button variant="ghost" size="sm" onClick={() => { onChange({}); }}>
          Clear filters
        </Button>
      )}

      <span className="ml-auto text-sm text-gray-500">
        {filteredCount} {filteredCount === 1 ? 'table' : 'tables'}
      </span>
    </div>
  );
}
