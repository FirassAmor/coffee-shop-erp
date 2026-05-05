import { useMemo } from 'react';
import { UtensilsCrossed } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { TableCard, TableCardSkeleton } from './TableCard';
import type { Table, TableStatus } from '@/types';

interface TableGridProps {
  tables: Table[];
  loading: boolean;
  onTableClick: (table: Table) => void;
}

const statusPriority: Record<TableStatus, number> = {
  occupied: 0,
  cleaning: 1,
  reserved: 2,
  available: 3,
  out_of_service: 4,
};

export function TableGrid({ tables, loading, onTableClick }: TableGridProps) {
  const { t } = useTranslation();
  const sorted = useMemo(() => {
    return [...tables].sort((a, b) => {
      const pa = statusPriority[a.status];
      const pb = statusPriority[b.status];
      if (pa !== pb) {
        return pa - pb;
      }
      return a.tableNumber - b.tableNumber;
    });
  }, [tables]);

  if (loading && tables.length === 0) {
    return (
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <TableCardSkeleton key={i} />
        ))}
      </div>
    );
  }

  if (tables.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-gray-500">
        <UtensilsCrossed className="h-10 w-10 text-gray-300 mb-3" />
        <p className="text-lg font-medium">{t('tables.noTablesFound')}</p>
        <p className="text-sm mt-1">{t('tables.noTablesDesc')}</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
      {sorted.map((table) => (
        <TableCard
          key={table.id}
          table={table}
          onClick={() => {
            onTableClick(table);
          }}
        />
      ))}
    </div>
  );
}
