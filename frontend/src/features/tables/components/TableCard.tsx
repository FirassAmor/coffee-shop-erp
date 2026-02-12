import { Users } from 'lucide-react';
import { clsx } from 'clsx';
import { TableStatusBadge } from './TableStatusBadge';
import type { Table, TableStatus } from '@/types';

interface TableCardProps {
  table: Table;
  onClick: () => void;
}

const borderColors: Record<TableStatus, string> = {
  available: 'border-green-300 hover:border-green-400',
  occupied: 'border-red-300 hover:border-red-400',
  reserved: 'border-yellow-300 hover:border-yellow-400',
  cleaning: 'border-orange-300 hover:border-orange-400',
  out_of_service: 'border-gray-300 hover:border-gray-400',
};

const statusEmoji: Record<TableStatus, string> = {
  available: '\u2705',
  occupied: '\ud83d\udd34',
  reserved: '\ud83d\udcc5',
  cleaning: '\ud83e\uddf9',
  out_of_service: '\ud83d\udee0\ufe0f',
};

function getOccupiedDuration(occupiedAt?: string): string | null {
  if (!occupiedAt) {return null;}
  const diff = Date.now() - new Date(occupiedAt).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 60) {return `${mins}m`;}
  const hrs = Math.floor(mins / 60);
  return `${hrs}h ${mins % 60}m`;
}

export function TableCard({ table, onClick }: TableCardProps) {
  const duration = table.status === 'occupied' ? getOccupiedDuration(table.occupiedAt) : null;

  return (
    <button
      type="button"
      onClick={onClick}
      className={clsx(
        'relative flex aspect-square flex-col items-center justify-center rounded-xl border-2 bg-white p-3',
        'cursor-pointer shadow-sm transition-all hover:shadow-md focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2',
        borderColors[table.status]
      )}
    >
      {table.status === 'occupied' && (
        <span className="absolute right-2 top-2 flex h-3 w-3">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-400 opacity-75" />
          <span className="relative inline-flex h-3 w-3 rounded-full bg-red-500" />
        </span>
      )}

      <span className="text-2xl">{statusEmoji[table.status]}</span>
      <span className="mt-1 text-xl font-bold text-gray-900">{table.tableNumber}</span>
      <div className="mt-1 flex items-center gap-1 text-gray-500">
        <Users className="h-3.5 w-3.5" />
        <span className="text-xs">{table.capacity} seats</span>
      </div>
      <div className="mt-1.5">
        {duration ? (
          <span className="text-xs font-medium text-red-600">{duration}</span>
        ) : table.location ? (
          <span className="text-xs text-gray-400 truncate max-w-full">{table.location}</span>
        ) : (
          <TableStatusBadge status={table.status} size="sm" />
        )}
      </div>
    </button>
  );
}

export function TableCardSkeleton() {
  return (
    <div className="flex aspect-square flex-col items-center justify-center rounded-xl border-2 border-gray-200 bg-gray-50 p-3">
      <div className="h-8 w-8 animate-pulse rounded-full bg-gray-200" />
      <div className="mt-2 h-5 w-8 animate-pulse rounded bg-gray-200" />
      <div className="mt-2 h-3 w-14 animate-pulse rounded bg-gray-200" />
      <div className="mt-2 h-4 w-16 animate-pulse rounded bg-gray-200" />
    </div>
  );
}
