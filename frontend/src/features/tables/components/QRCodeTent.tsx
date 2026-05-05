import { useTranslation } from 'react-i18next';
import { useQRCode } from '../hooks/useQRCode';
import type { Table } from '@/types';

interface QRCodeTentProps {
  table: Table;
  orderUrl: string;
  restaurantName?: string;
}

export function QRCodeTent({ table, orderUrl, restaurantName = 'Coffee House' }: QRCodeTentProps) {
  const { t } = useTranslation();
  const { dataUrl } = useQRCode(orderUrl, {
    size: 200,
    color: '#1a1a1a',
    backgroundColor: '#ffffff',
  });

  return (
    <div
      className="qr-tent w-[10cm] h-[14cm] flex flex-col border border-dashed border-gray-300 bg-white break-inside-avoid"
      style={{ pageBreakInside: 'avoid' }}
    >
      {/* Back panel (top half, upside down when folded) */}
      <div className="flex-1 flex flex-col items-center justify-center border-b-2 border-dashed border-gray-400 rotate-180 px-4 py-3">
        <p className="text-xs text-gray-400 font-medium tracking-widest uppercase">
          {restaurantName}
        </p>
        <p className="text-2xl font-bold text-gray-900 mt-1">Table {table.tableNumber}</p>
      </div>

      {/* Front panel (bottom half, visible face) */}
      <div className="flex-1 flex flex-col items-center justify-between px-4 py-4">
        <div className="text-center">
          <p className="text-xs text-gray-400 tracking-widest uppercase font-medium">
            {restaurantName}
          </p>
          <p className="font-bold text-gray-900 text-base mt-0.5">Table {table.tableNumber}</p>
        </div>

        <div className="flex flex-col items-center gap-2">
          {dataUrl ? (
            <img
              src={dataUrl}
              alt={`QR Code for Table ${table.tableNumber}`}
              className="w-[130px] h-[130px]"
            />
          ) : (
            <div className="w-[130px] h-[130px] bg-gray-100 rounded-lg flex items-center justify-center">
              <span className="text-xs text-gray-400">Loading...</span>
            </div>
          )}
        </div>

        <div className="text-center">
          <p className="text-sm font-bold text-gray-800">{t('tables.scanToOrder')}</p>
          <p className="text-xs text-gray-400 mt-0.5">{t('tables.pointCamera')}</p>
        </div>
      </div>
    </div>
  );
}
