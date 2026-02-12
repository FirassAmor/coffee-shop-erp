import { QRCodeTent } from './QRCodeTent';
import type { Table } from '@/types';

interface QRCodeGridProps {
  tables: Table[];
  restaurantName?: string;
  restaurantSlug: string;
}

export function QRCodeGrid({
  tables,
  restaurantName,
  restaurantSlug,
}: QRCodeGridProps) {
  return (
    <div className="grid gap-6 grid-cols-2 sm:grid-cols-3 md:grid-cols-4 print:grid-cols-3 print:gap-4">
      {tables.map((table) => (
        <QRCodeTent
          key={table.id}
          table={table}
          orderUrl={`${window.location.origin}/order/${restaurantSlug}/${table.qrCode}`}
          restaurantName={restaurantName}
        />
      ))}
    </div>
  );
}
