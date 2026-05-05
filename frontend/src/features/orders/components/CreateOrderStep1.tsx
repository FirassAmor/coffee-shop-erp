import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useTableStore } from '@/store/tableStore';
import { useRestaurantStore } from '@/store/restaurantStore';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';

type OrderSource = 'COUNTER' | 'PHONE' | 'DELIVERY';

interface CreateOrderStep1Props {
  tableId: string;
  orderSource: OrderSource;
  customerName: string;
  onTableChange: (id: string) => void;
  onSourceChange: (source: OrderSource) => void;
  onCustomerNameChange: (name: string) => void;
}

export function CreateOrderStep1({
  tableId,
  orderSource,
  customerName,
  onTableChange,
  onSourceChange,
  onCustomerNameChange,
}: CreateOrderStep1Props) {
  const { t } = useTranslation();
  const { tables, fetchTables } = useTableStore();
  const { currentRestaurant } = useRestaurantStore();

  const ORDER_SOURCES: { value: OrderSource; label: string; description: string }[] = [
    {
      value: 'COUNTER',
      label: t('orders.createOrder.step1.sources.counter'),
      description: t('orders.createOrder.step1.sources.counterDesc'),
    },
    {
      value: 'PHONE',
      label: t('orders.createOrder.step1.sources.phone'),
      description: t('orders.createOrder.step1.sources.phoneDesc'),
    },
    {
      value: 'DELIVERY',
      label: t('orders.createOrder.step1.sources.delivery'),
      description: t('orders.createOrder.step1.sources.deliveryDesc'),
    },
  ];

  useEffect(() => {
    if (currentRestaurant?.id) {
      void fetchTables(currentRestaurant.id);
    }
  }, [currentRestaurant?.id, fetchTables]);

  const availableTables = tables.filter((tbl) => tbl.status === 'available' && tbl.isActive);

  return (
    <div className="p-4 space-y-5 overflow-y-auto h-full sm:p-6 sm:space-y-6">
      {/* Order source */}
      <div className="space-y-3">
        <label className="text-base font-semibold text-gray-900 block">
          {t('orders.createOrder.step1.orderSource')} *
        </label>
        <div className="grid grid-cols-3 gap-2">
          {ORDER_SOURCES.map((source) => (
            <button
              key={source.value}
              type="button"
              onClick={() => {
                onSourceChange(source.value);
              }}
              className={`p-2.5 rounded-xl border-2 text-left transition-all sm:p-4 ${
                orderSource === source.value
                  ? 'border-amber-500 bg-amber-50'
                  : 'border-gray-200 bg-white hover:border-gray-300'
              }`}
            >
              <p
                className={`font-semibold text-xs leading-tight sm:text-sm ${
                  orderSource === source.value ? 'text-amber-800' : 'text-gray-900'
                }`}
              >
                {source.label}
              </p>
              <p className="mt-1 line-clamp-2 text-[10px] leading-tight text-gray-500 sm:text-xs">
                {source.description}
              </p>
            </button>
          ))}
        </div>
      </div>

      {/* Table selection (optional) */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <label className="text-base font-semibold text-gray-900">
            {t('orders.createOrder.step1.assignTable')}
          </label>
          <span className="text-xs text-gray-400">{t('orders.createOrder.step1.optional')}</span>
        </div>

        <Select
          value={tableId}
          onChange={(e) => {
            onTableChange(e.target.value);
          }}
          className="h-11"
        >
          <option value="">{t('orders.createOrder.step1.noTable')}</option>
          {availableTables.map((tbl) => (
            <option key={tbl.id} value={tbl.id}>
              {t('orders.createOrder.step1.tableLabel', { number: tbl.tableNumber })}
              {tbl.location ? ` -- ${tbl.location}` : ''}{' '}
              {t('orders.createOrder.step1.seats', { count: tbl.capacity })}
            </option>
          ))}
        </Select>

        {availableTables.length === 0 && (
          <p className="text-xs text-amber-600 bg-amber-50 px-3 py-2 rounded-lg">
            {t('orders.createOrder.step1.noTablesAvailable')}
          </p>
        )}
      </div>

      {/* Customer name (optional) */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <label className="text-base font-semibold text-gray-900">
            {t('orders.createOrder.step1.customerName')}
          </label>
          <span className="text-xs text-gray-400">{t('orders.createOrder.step1.optional')}</span>
        </div>
        <Input
          placeholder={t('orders.createOrder.step1.customerNamePlaceholder')}
          value={customerName}
          onChange={(e) => {
            onCustomerNameChange(e.target.value);
          }}
          className="h-11"
        />
      </div>
    </div>
  );
}
