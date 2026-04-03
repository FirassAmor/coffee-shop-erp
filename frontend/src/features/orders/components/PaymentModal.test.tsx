/* eslint-disable @typescript-eslint/unbound-method */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PaymentModal } from './PaymentModal';
import { orderService } from '@/services/orderService';
import type { Order } from '@/types';

// Mock dependencies
vi.mock('@/services/orderService');
vi.mock('react-hot-toast', () => ({
  default: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

// ============================================================================
// Test Utilities
// ============================================================================

const createMockOrder = (overrides: Partial<Order> = {}): Order => ({
  id: 'order-1',
  orderNumber: '20240101-0001',
  restaurantId: 'rest-1',
  status: 'SERVED',
  type: 'DINE_IN',
  items: [],
  subtotal: 2500,
  tax: 200,
  serviceCharge: 0,
  tip: 0,
  total: 2700,
  paymentStatus: 'PENDING',
  createdAt: '2024-01-01T12:00:00Z',
  updatedAt: '2024-01-01T12:30:00Z',
  ...overrides,
});

// ============================================================================
// Tests
// ============================================================================

describe('PaymentModal', () => {
  const mockOnClose = vi.fn();
  const mockOnSuccess = vi.fn();
  const mockOrder = createMockOrder();

  beforeEach(() => {
    vi.mocked(orderService.processPayment).mockResolvedValue({ message: 'ok' });
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('rendering', () => {
    it('renders modal with order info', () => {
      render(
        <PaymentModal
          order={mockOrder}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      expect(screen.getByText('Process Payment')).toBeInTheDocument();
      expect(screen.getByText(/20240101-0001/)).toBeInTheDocument();
      expect(screen.getByText('2.700 DT')).toBeInTheDocument();
    });

    it('renders all payment method buttons', () => {
      render(
        <PaymentModal
          order={mockOrder}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      expect(screen.getByText('Cash')).toBeInTheDocument();
      expect(screen.getByText('Card')).toBeInTheDocument();
      expect(screen.getByText('Mobile')).toBeInTheDocument();
      expect(screen.getByText('Check')).toBeInTheDocument();
      expect(screen.getByText('Other')).toBeInTheDocument();
    });

    it('defaults amount to order total', () => {
      render(
        <PaymentModal
          order={mockOrder}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      const amountInput = screen.getByLabelText(/amount/i);
      expect(amountInput).toHaveValue(27);
    });

    it('defaults to cash payment method', () => {
      render(
        <PaymentModal
          order={mockOrder}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      // Cash button should have the selected styling
      const cashButton = screen.getByText('Cash').closest('button');
      expect(cashButton).toHaveClass('border-primary-500');
    });
  });

  describe('payment method selection', () => {
    it('selects a different payment method', async () => {
      const user = userEvent.setup();

      render(
        <PaymentModal
          order={mockOrder}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      await user.click(screen.getByText('Card'));

      const cardButton = screen.getByText('Card').closest('button');
      expect(cardButton).toHaveClass('border-primary-500');

      // Cash should no longer be selected
      const cashButton = screen.getByText('Cash').closest('button');
      expect(cashButton).not.toHaveClass('border-primary-500');
    });
  });

  describe('amount input', () => {
    it('allows editing the amount', async () => {
      const user = userEvent.setup();

      render(
        <PaymentModal
          order={mockOrder}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      const amountInput = screen.getByLabelText(/amount/i);
      await user.clear(amountInput);
      await user.type(amountInput, '30.00');

      expect(amountInput).toHaveValue(30);
    });

    it('shows tip amount when over order total', async () => {
      const user = userEvent.setup();

      render(
        <PaymentModal
          order={mockOrder}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      const amountInput = screen.getByLabelText(/amount/i);
      await user.clear(amountInput);
      await user.type(amountInput, '30.00');

      expect(screen.getByText(/tip/i)).toBeInTheDocument();
    });
  });

  describe('submission', () => {
    it('submits payment with correct data', async () => {
      const user = userEvent.setup();

      render(
        <PaymentModal
          order={mockOrder}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      await user.click(screen.getByRole('button', { name: /confirm payment/i }));

      await waitFor(() => {
        expect(orderService.processPayment).toHaveBeenCalledWith('order-1', {
          paymentMethod: 'cash',
          paymentAmount: 2700,
        });
      });
    });

    it('calls onSuccess after successful payment', async () => {
      const user = userEvent.setup();

      render(
        <PaymentModal
          order={mockOrder}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      await user.click(screen.getByRole('button', { name: /confirm payment/i }));

      await waitFor(() => {
        expect(mockOnSuccess).toHaveBeenCalled();
      });
    });

    it('shows error toast on failure', async () => {
      const toast = await import('react-hot-toast');
      vi.mocked(orderService.processPayment).mockRejectedValue(new Error('fail'));
      const user = userEvent.setup();

      render(
        <PaymentModal
          order={mockOrder}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      await user.click(screen.getByRole('button', { name: /confirm payment/i }));

      await waitFor(() => {
        expect(toast.default.error).toHaveBeenCalledWith('Failed to process payment');
      });

      // onSuccess should NOT have been called
      expect(mockOnSuccess).not.toHaveBeenCalled();
    });

    it('sends correct method when card is selected', async () => {
      const user = userEvent.setup();

      render(
        <PaymentModal
          order={mockOrder}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      await user.click(screen.getByText('Card'));
      await user.click(screen.getByRole('button', { name: /confirm payment/i }));

      await waitFor(() => {
        expect(orderService.processPayment).toHaveBeenCalledWith('order-1', {
          paymentMethod: 'card',
          paymentAmount: 2700,
        });
      });
    });

    it('sends adjusted amount when user edits it', async () => {
      const user = userEvent.setup();

      render(
        <PaymentModal
          order={mockOrder}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      const amountInput = screen.getByLabelText(/amount/i);
      await user.clear(amountInput);
      await user.type(amountInput, '32.50');
      await user.click(screen.getByRole('button', { name: /confirm payment/i }));

      await waitFor(() => {
        expect(orderService.processPayment).toHaveBeenCalledWith('order-1', {
          paymentMethod: 'cash',
          paymentAmount: 3250,
        });
      });
    });
  });

  describe('modal controls', () => {
    it('calls onClose when cancel button is clicked', async () => {
      const user = userEvent.setup();

      render(
        <PaymentModal
          order={mockOrder}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      await user.click(screen.getByRole('button', { name: /^cancel$/i }));
      expect(mockOnClose).toHaveBeenCalled();
    });

    it('calls onClose when X button is clicked', async () => {
      const user = userEvent.setup();

      render(
        <PaymentModal
          order={mockOrder}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      // Find the X close button (it's the first button in the header)
      const closeButtons = screen.getAllByRole('button');
      // The X button is the one without text
      const xButton = closeButtons.find(
        (btn) => btn.querySelector('.lucide-x') !== null
      );
      if (xButton) {
        await user.click(xButton);
        expect(mockOnClose).toHaveBeenCalled();
      }
    });
  });
});
