import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Printer, CheckSquare } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { BackIconButton } from '../../../components/ui/BackIconButton';
import { pageSubtitleClass, pageTitleClass } from '../../../components/ui/PageHeader';
import { ResponsiveButton } from '@/components/ui/ResponsiveButton';
import { useTableStore } from '@/store/tableStore';
import { useRestaurantStore } from '@/store/restaurantStore';
import { QRCodeGrid } from '../components/QRCodeGrid';

export default function QRCodePrintPage() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { tables, isLoading, fetchTables } = useTableStore();
  const { currentRestaurant } = useRestaurantStore();

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const activeTables = tables.filter((t) => t.isActive);
  const slug = currentRestaurant?.slug ?? 'restaurant';

  useEffect(() => {
    if (tables.length === 0 && currentRestaurant?.id) {
      void fetchTables(currentRestaurant.id);
    }
  }, [tables.length, currentRestaurant?.id, fetchTables]);

  // Default: select all active tables
  useEffect(() => {
    if (activeTables.length > 0 && selectedIds.size === 0) {
      setSelectedIds(new Set(activeTables.map((t) => t.id)));
    }
  }, [activeTables.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleToggleTable = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const handleSelectAll = () => {
    if (selectedIds.size === activeTables.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(activeTables.map((t) => t.id)));
    }
  };

  const selectedTables = activeTables.filter((t) => selectedIds.has(t.id));

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="max-w-5xl mx-auto p-6 print:p-0">
      {/* Header - hidden when printing */}
      <div className="print:hidden mb-8">
        <div className="flex flex-col gap-4 mb-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <BackIconButton
              onClick={() => {
                navigate('/tables');
              }}
            />
            <div>
              <h1 className={pageTitleClass}>{t('tables.printAllQrCodes')}</h1>
              <p className={pageSubtitleClass}>{t('tables.printAllSubtitle')}</p>
            </div>
          </div>
          <ResponsiveButton
            onClick={handlePrint}
            disabled={selectedTables.length === 0}
            label={t('tables.printQrCount', { count: selectedTables.length })}
            mobileLabel={t('tables.printQrCountMobile', { count: selectedTables.length })}
            icon={<Printer className="w-4 h-4" />}
            className="self-start sm:self-auto"
          />
        </div>

        {/* Selection controls */}
        {isLoading ? (
          <div className="flex gap-3 flex-wrap">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="animate-pulse h-9 w-32 bg-gray-200 rounded-lg" />
            ))}
          </div>
        ) : (
          <div className="bg-gray-50 rounded-2xl p-4">
            {/* Select all toggle */}
            <div className="flex items-center gap-3 mb-4">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={selectedIds.size === activeTables.length}
                  onChange={handleSelectAll}
                  className="h-4 w-4 rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                />
                <span className="font-semibold text-sm">
                  {t('tables.selectAll', { count: activeTables.length })}
                </span>
              </label>
            </div>

            {/* Individual table buttons */}
            <div className="flex flex-wrap gap-2">
              {activeTables.map((table) => {
                const isSelected = selectedIds.has(table.id);
                return (
                  <button
                    key={table.id}
                    onClick={() => {
                      handleToggleTable(table.id);
                    }}
                    className={`flex w-full items-center gap-2 px-4 py-2 rounded-xl border-2 text-sm font-medium transition-all sm:w-auto ${
                      isSelected
                        ? 'border-primary-500 bg-primary-50 text-primary-800'
                        : 'border-gray-200 bg-white text-gray-600 hover:border-gray-300'
                    }`}
                  >
                    <span
                      className={`w-4 h-4 rounded border-2 flex items-center justify-center text-[10px] font-bold ${
                        isSelected
                          ? 'border-primary-500 bg-primary-500 text-white'
                          : 'border-gray-300'
                      }`}
                    >
                      {isSelected && '✓'}
                    </span>
                    Table {table.tableNumber}
                    {table.location && (
                      <span className="text-gray-400 text-xs">
                        {' · '}
                        {table.location}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Print instructions */}
        <div className="mt-4 bg-blue-50 rounded-2xl p-4 text-sm text-blue-700">
          <p className="font-semibold mb-1">{t('tables.printingInstructions')}</p>
          <p>{t('tables.printingInstructionsText')}</p>
        </div>
      </div>

      {/* QR Grid */}
      {isLoading ? (
        <div className="grid grid-cols-3 gap-6 print:hidden">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="animate-pulse h-[14cm] w-[10cm] bg-gray-200 rounded-2xl" />
          ))}
        </div>
      ) : selectedTables.length === 0 ? (
        <div className="text-center py-20 text-gray-500 print:hidden">
          <CheckSquare className="w-12 h-12 mx-auto mb-4 opacity-30" />
          <p>{t('tables.noTablesSelected')}</p>
        </div>
      ) : (
        <QRCodeGrid
          tables={selectedTables}
          restaurantName={currentRestaurant?.name ?? 'Coffee House'}
          restaurantSlug={slug}
        />
      )}
    </div>
  );
}
