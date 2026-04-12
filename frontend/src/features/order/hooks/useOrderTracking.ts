/**
 * Type-safe wrapper hooks for the customer order store.
 *
 * @typescript-eslint/no-unsafe-* rules cannot resolve types that flow through
 * Zustand's `persist` middleware generics in strict-type-checked mode.
 * These wrappers confine the cast to one place so component files stay clean.
 */

import { useCustomerOrderStore } from '../store/customerOrderStore';
import type { PlacedOrder } from '../types';

export function usePlacedOrders(): PlacedOrder[] {
  return useCustomerOrderStore((s) => s.placedOrders);
}

export function useFetchOrderStatus(): (orderId: string) => Promise<void> {
  return useCustomerOrderStore((s) => s.fetchOrderStatus) as (orderId: string) => Promise<void>;
}

export function useRequestBillForOrder(): (orderId: string) => Promise<void> {
  return useCustomerOrderStore((s) => s.requestBillForOrder) as (orderId: string) => Promise<void>;
}

export function useCancelOrder(): (orderId: string, reason?: string) => Promise<void> {
  return useCustomerOrderStore((s) => s.cancelOrder) as (
    orderId: string,
    reason?: string
  ) => Promise<void>;
}
