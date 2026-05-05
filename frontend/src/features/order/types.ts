// Shared types for the customer order flow
// Extracted here to avoid circular type-inference issues with the Zustand persist store

export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'preparing'
  | 'ready'
  | 'served'
  | 'completed'
  | 'cancelled';

export interface PlacedOrderItem {
  name: string;
  quantity: number;
  variant?: string;
  options: string[];
  total: number;
}

export interface PlacedOrder {
  id: string;
  items: PlacedOrderItem[];
  total: number;
  customerName?: string;
  notes?: string;
  placedAt: string;
  status: OrderStatus;
  billRequested: boolean;
  billAcknowledged: boolean;
}
