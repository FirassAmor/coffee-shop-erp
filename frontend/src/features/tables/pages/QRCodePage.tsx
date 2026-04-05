import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Printer } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { BackIconButton } from '../../../components/ui/BackIconButton';
import { Button } from '../../../components/ui/Button';
import { pageSubtitleClass, pageTitleClass } from '../../../components/ui/PageHeader';
import { ResponsiveButton } from '@/components/ui/ResponsiveButton';
import { useTableStore } from '@/store/tableStore';
import { useRestaurantStore } from '@/store/restaurantStore';
import { QRCodeCard } from '../components/QRCodeCard';
import { QRCodeTent } from '../components/QRCodeTent';

type TabValue = 'preview' | 'tent';

export default function QRCodePage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<TabValue>('preview');

  const { tables, isLoading, fetchTables } = useTableStore();
  const { currentRestaurant } = useRestaurantStore();

  useEffect(() => {
    if (tables.length === 0 && currentRestaurant?.id) {
      void fetchTables(currentRestaurant.id);
    }
  }, [tables.length, currentRestaurant?.id, fetchTables]);

  const table = tables.find((item) => item.id === id);
  const slug = currentRestaurant?.slug ?? 'restaurant';
  const orderUrl = table ? `${window.location.origin}/order/${slug}/${table.qrCode}` : '';

  const handlePrint = () => {
    window.print();
  };

  if (isLoading && !table) {
    return (
      <div className="mx-auto flex max-w-lg flex-col items-center gap-6 p-6">
        <div className="h-8 w-48 animate-pulse rounded bg-gray-200" />
        <div className="h-64 w-64 animate-pulse rounded-2xl bg-gray-200" />
        <div className="flex gap-3">
          <div className="h-9 w-36 animate-pulse rounded bg-gray-200" />
          <div className="h-9 w-28 animate-pulse rounded bg-gray-200" />
        </div>
      </div>
    );
  }

  if (!table) {
    return (
      <div className="mx-auto max-w-lg p-6 text-center">
        <p className="text-gray-500">{t('tables.tableNotFound')}</p>
        <Button
          variant="ghost"
          className="mt-4"
          onClick={() => {
            navigate('/tables');
          }}
        >
          {t('tables.backToTables')}
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl p-6 print:p-2">
      <div className="mb-8 print:hidden">
        <div className="mb-8 flex items-center justify-between print:hidden">
          <div className="flex items-center gap-3">
            <BackIconButton
              onClick={() => {
                navigate('/tables');
              }}
            />
            <div>
              <h1 className={pageTitleClass}>{t('tables.qrCode')}</h1>
              <p className={pageSubtitleClass}>
                Table {table.tableNumber}
                {table.location ? ` · ${table.location}` : ''}
              </p>
            </div>
          </div>

          <ResponsiveButton
            variant="outline"
            onClick={handlePrint}
            label={t('tables.print')}
            icon={<Printer className="h-4 w-4" />}
          />
        </div>

        <div className="mb-6 flex gap-2 print:hidden">
          <button
            onClick={() => {
              setActiveTab('preview');
            }}
            className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
              activeTab === 'preview'
                ? 'bg-primary-600 text-white'
                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            }`}
          >
            {t('tables.qrPreview')}
          </button>
          <button
            onClick={() => {
              setActiveTab('tent');
            }}
            className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
              activeTab === 'tent'
                ? 'bg-primary-600 text-white'
                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            }`}
          >
            {t('tables.tableTentPreview')}
          </button>
        </div>

        <div className="print:hidden">
          {activeTab === 'preview' && (
            <div>
              <div className="flex justify-center py-6">
                <QRCodeCard table={table} orderUrl={orderUrl} size={280} showActions={true} />
              </div>

              <div className="mt-8 space-y-2 rounded-2xl bg-blue-50 p-5 text-sm text-blue-800">
                <p className="font-semibold">{t('tables.howToUse')}</p>
                <ol className="list-inside list-decimal space-y-1 text-blue-700">
                  <li>{t('tables.howToUseStep1')}</li>
                  <li>{t('tables.howToUseStep2')}</li>
                  <li>{t('tables.howToUseStep3')}</li>
                  <li>{t('tables.howToUseStep4')}</li>
                </ol>
              </div>
            </div>
          )}

          {activeTab === 'tent' && (
            <div className="flex flex-col items-center gap-6">
              <p className="max-w-md text-center text-sm text-gray-500">
                {t('tables.tableTentDesc')}
              </p>

              <div className="mt-4 origin-top scale-110">
                <QRCodeTent
                  table={table}
                  orderUrl={orderUrl}
                  restaurantName={currentRestaurant?.name ?? 'Coffee House'}
                />
              </div>

              <Button
                onClick={handlePrint}
                className="mt-6"
                leftIcon={<Printer className="h-4 w-4" />}
              >
                {t('tables.printTentCard')}
              </Button>
            </div>
          )}
        </div>
      </div>

      <div className="hidden print:block">
        <QRCodeTent
          table={table}
          orderUrl={orderUrl}
          restaurantName={currentRestaurant?.name ?? 'Coffee House'}
        />
      </div>
    </div>
  );
}
