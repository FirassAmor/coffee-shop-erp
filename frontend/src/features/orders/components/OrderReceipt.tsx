import React from 'react';
import { useTranslation } from 'react-i18next';
import type { Order } from '@/types';
import type { Restaurant } from '@/types/restaurant';

import { formatPrice } from '@/utils/format';

function formatCurrency(amount: number): string {
  return formatPrice(amount);
}

interface OrderReceiptProps {
  order: Order;
  restaurant: Restaurant | null;
  tableNumber?: number;
}

export const OrderReceipt = React.forwardRef<HTMLDivElement, OrderReceiptProps>(
  function OrderReceipt({ order, restaurant, tableNumber }, ref) {
    const { t } = useTranslation();
    const settings = restaurant?.settings;
    const showAddress = settings?.receiptShowAddress !== false;

    return (
      <div ref={ref} className="order-receipt">
        <div className="receipt-inner">
          {/* Restaurant Header */}
          <div className="receipt-header">
            <h1 className="receipt-restaurant-name">{restaurant?.name ?? 'Restaurant'}</h1>
            {showAddress && restaurant?.address && (
              <div className="receipt-address">
                <p>{restaurant.address.line1}</p>
                {restaurant.address.line2 && <p>{restaurant.address.line2}</p>}
                <p>
                  {restaurant.address.city}, {restaurant.address.state} {restaurant.address.zipCode}
                </p>
              </div>
            )}
            {restaurant?.phone && <p className="receipt-phone">{restaurant.phone}</p>}
            {settings?.receiptHeaderText && (
              <p className="receipt-custom-header">{settings.receiptHeaderText}</p>
            )}
          </div>

          <div className="receipt-divider" />

          {/* Order Info */}
          <div className="receipt-order-info">
            <div className="receipt-row">
              <span>{t('orders.receipt.orderNum')}</span>
              <span>{order.orderNumber}</span>
            </div>
            <div className="receipt-row">
              <span>{t('orders.receipt.date')}</span>
              <span>{new Date(order.createdAt).toLocaleString()}</span>
            </div>
            <div className="receipt-row">
              <span>{t('orders.type')}</span>
              <span>{order.type.replace('_', ' ')}</span>
            </div>
            {tableNumber && (
              <div className="receipt-row">
                <span>{t('orders.table')}</span>
                <span>{tableNumber}</span>
              </div>
            )}
            {order.customerName && (
              <div className="receipt-row">
                <span>{t('orders.customer')}</span>
                <span>{order.customerName}</span>
              </div>
            )}
          </div>

          <div className="receipt-divider" />

          {/* Items */}
          <table className="receipt-items">
            <thead>
              <tr>
                <th className="receipt-item-qty">{t('orders.receipt.qty')}</th>
                <th className="receipt-item-name">{t('orders.receipt.item')}</th>
                <th className="receipt-item-price">{t('orders.receipt.price')}</th>
              </tr>
            </thead>
            <tbody>
              {order.items.map((item) => (
                <React.Fragment key={item.id}>
                  <tr>
                    <td className="receipt-item-qty">{item.quantity}</td>
                    <td className="receipt-item-name">
                      {item.menuItemName}
                      {item.variantName && (
                        <span className="receipt-variant"> ({item.variantName})</span>
                      )}
                    </td>
                    <td className="receipt-item-price">{formatCurrency(item.totalPrice)}</td>
                  </tr>
                  {item.options?.map((opt) => (
                    <tr key={opt.id} className="receipt-option-row">
                      <td />
                      <td className="receipt-option-name">+ {opt.optionName}</td>
                      <td className="receipt-item-price">
                        {opt.priceModifier > 0 ? formatCurrency(opt.priceModifier) : ''}
                      </td>
                    </tr>
                  ))}
                  {item.notes && (
                    <tr className="receipt-option-row">
                      <td />
                      <td colSpan={2} className="receipt-note">
                        {t('orders.receipt.notePrefix')} {item.notes}
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              ))}
            </tbody>
          </table>

          <div className="receipt-divider" />

          {/* Totals */}
          <div className="receipt-totals">
            <div className="receipt-row">
              <span>{t('orders.subtotal')}</span>
              <span>{formatCurrency(order.subtotal)}</span>
            </div>
            {order.tax > 0 && (
              <div className="receipt-row">
                <span>{t('orders.tax')}</span>
                <span>{formatCurrency(order.tax)}</span>
              </div>
            )}
            {order.serviceCharge > 0 && (
              <div className="receipt-row">
                <span>{t('orders.serviceCharge')}</span>
                <span>{formatCurrency(order.serviceCharge)}</span>
              </div>
            )}
            {order.tip > 0 && (
              <div className="receipt-row">
                <span>{t('orders.tip')}</span>
                <span>{formatCurrency(order.tip)}</span>
              </div>
            )}
            <div className="receipt-divider-thin" />
            <div className="receipt-row receipt-total">
              <span>{t('orders.receipt.total')}</span>
              <span>{formatCurrency(order.total)}</span>
            </div>
          </div>

          {/* Payment Info */}
          {order.paymentStatus === 'PAID' && order.paymentMethod && (
            <>
              <div className="receipt-divider" />
              <div className="receipt-payment">
                <div className="receipt-row">
                  <span>{t('orders.receipt.payment')}</span>
                  <span>{order.paymentMethod}</span>
                </div>
                <div className="receipt-row">
                  <span>{t('orders.status')}</span>
                  <span>{t('orders.receipt.paid')}</span>
                </div>
              </div>
            </>
          )}

          {/* Footer */}
          <div className="receipt-divider" />
          <div className="receipt-footer">
            {settings?.receiptFooterText ? (
              <p>{settings.receiptFooterText}</p>
            ) : (
              <p>{t('orders.receipt.thankYou')}</p>
            )}
          </div>
        </div>
      </div>
    );
  }
);
