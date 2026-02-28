import React from 'react';
import type { Order } from '@/types';
import type { Restaurant } from '@/types/restaurant';

function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(amount / 100);
}

interface OrderReceiptProps {
  order: Order;
  restaurant: Restaurant | null;
  tableNumber?: number;
}

export const OrderReceipt = React.forwardRef<HTMLDivElement, OrderReceiptProps>(
  function OrderReceipt({ order, restaurant, tableNumber }, ref) {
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
                  {restaurant.address.city}, {restaurant.address.state}{' '}
                  {restaurant.address.zipCode}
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
              <span>Order #</span>
              <span>{order.orderNumber}</span>
            </div>
            <div className="receipt-row">
              <span>Date</span>
              <span>{new Date(order.createdAt).toLocaleString()}</span>
            </div>
            <div className="receipt-row">
              <span>Type</span>
              <span>{order.type.replace('_', ' ')}</span>
            </div>
            {tableNumber && (
              <div className="receipt-row">
                <span>Table</span>
                <span>{tableNumber}</span>
              </div>
            )}
            {order.customerName && (
              <div className="receipt-row">
                <span>Customer</span>
                <span>{order.customerName}</span>
              </div>
            )}
          </div>

          <div className="receipt-divider" />

          {/* Items */}
          <table className="receipt-items">
            <thead>
              <tr>
                <th className="receipt-item-qty">Qty</th>
                <th className="receipt-item-name">Item</th>
                <th className="receipt-item-price">Price</th>
              </tr>
            </thead>
            <tbody>
              {order.items?.map((item) => (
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
                        Note: {item.notes}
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
              <span>Subtotal</span>
              <span>{formatCurrency(order.subtotal)}</span>
            </div>
            {order.tax > 0 && (
              <div className="receipt-row">
                <span>Tax</span>
                <span>{formatCurrency(order.tax)}</span>
              </div>
            )}
            {order.serviceCharge > 0 && (
              <div className="receipt-row">
                <span>Service Charge</span>
                <span>{formatCurrency(order.serviceCharge)}</span>
              </div>
            )}
            {order.tip > 0 && (
              <div className="receipt-row">
                <span>Tip</span>
                <span>{formatCurrency(order.tip)}</span>
              </div>
            )}
            <div className="receipt-divider-thin" />
            <div className="receipt-row receipt-total">
              <span>TOTAL</span>
              <span>{formatCurrency(order.total)}</span>
            </div>
          </div>

          {/* Payment Info */}
          {order.paymentStatus === 'PAID' && order.paymentMethod && (
            <>
              <div className="receipt-divider" />
              <div className="receipt-payment">
                <div className="receipt-row">
                  <span>Payment</span>
                  <span>{order.paymentMethod}</span>
                </div>
                <div className="receipt-row">
                  <span>Status</span>
                  <span>PAID</span>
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
              <p>Thank you for your visit!</p>
            )}
          </div>
        </div>
      </div>
    );
  }
);
