import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Printer } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';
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

  const table = tables.find((t) => t.id === id);
  const slug = currentRestaurant?.slug ?? 'restaurant';
  const orderUrl = table
    ? `${window.location.origin}/order/${slug}/${table.qrCode}`
    : '';

  const handlePrint = () => {
    window.print();
  };

  if (isLoading && !table) {
    return (
      <div className="max-w-lg mx-auto p-6 flex flex-col items-center gap-6">
        <div className="animate-pulse h-8 w-48 bg-gray-200 rounded" />
        <div className="animate-pulse w-64 h-64 bg-gray-200 rounded-2xl" />
        <div className="flex gap-3">
          <div className="animate-pulse h-9 w-36 bg-gray-200 rounded" />
          <div className="animate-pulse h-9 w-28 bg-gray-200 rounded" />
        </div>
      </div>
    );
  }

  if (!table) {
    return (
      <div className="max-w-lg mx-auto p-6 text-center">
        <p className="text-gray-500">{t('tables.tableNotFound')}</p>
        <Button
          variant="ghost"
          className="mt-4"
          onClick={() => { navigate('/tables'); }}
        >
          {t('tables.backToTables')}
        </Button>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto p-6 print:p-2">
      {/* Header - hidden when printing */}
      <div className="flex items-center justify-between mb-8 print:hidden">
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              navigate('/tables');
            }}
            leftIcon={<ArrowLeft className="w-5 h-5" />}
          >
            {t('common.back')}
          </Button>
          <div>
            <h1 className="text-2xl font-bold">{t('tables.qrCode')}</h1>
            <p className="text-gray-500 text-sm">
              Table {table.tableNumber}
              {table.location ? ` \u00B7 ${table.location}` : ''}
            </p>
          </div>
        </div>

        <Button
          variant="outline"
          onClick={handlePrint}
          leftIcon={<Printer className="w-4 h-4" />}
        >
          {t('tables.print')}
        </Button>
      </div>

      {/* Tab buttons - hidden when printing */}
      <div className="flex gap-2 mb-6 print:hidden">
        <button
          onClick={() => {
            setActiveTab('preview');
          }}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
            activeTab === 'preview'
              ? 'bg-primary-600 text-white'
              : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
          }`}
        >
          {t('tables.qrPreview')}
        </button>
        <button
          onClick={() => { setActiveTab('tent'); }}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
            activeTab === 'tent'
              ? 'bg-primary-600 text-white'
              : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
          }`}
        >
          {t('tables.tableTentPreview')}
        </button>
      </div>

      {/* Tab content - hidden when printing */}
      <div className="print:hidden">
        {activeTab === 'preview' && (
          <div>
            <div className="flex justify-center py-6">
              <QRCodeCard
                table={table}
                orderUrl={orderUrl}
                size={280}
                showActions={true}
              />
            </div>

            <div className="mt-8 bg-blue-50 rounded-2xl p-5 text-sm text-blue-800 space-y-2">
              <p className="font-semibold">{t('tables.howToUse')}</p>
              <ol className="list-decimal list-inside space-y-1 text-blue-700">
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
            <p className="text-sm text-gray-500 text-center max-w-md">
              {t('tables.tableTentDesc')}
            </p>

            <div className="scale-110 origin-top mt-4">
              <QRCodeTent
                table={table}
                orderUrl={orderUrl}
                restaurantName={currentRestaurant?.name ?? 'Coffee House'}
              />
            </div>

            <Button
              onClick={handlePrint}
              className="mt-6"
              leftIcon={<Printer className="w-4 h-4" />}
            >
              {t('tables.printTentCard')}
            </Button>
          </div>
        )}
      </div>

      {/* Print-only content */}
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
