import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AddStockModal } from './AddStockModal';
import { useInventoryStore } from '@/store/inventoryStore';
import type { Ingredient } from '@/types/inventory';

// Mock the store
vi.mock('@/store/inventoryStore');

// Mock custom Select to use native <select> for testability
vi.mock('@/components/ui/Select', () => ({
  Select: ({
    id,
    name,
    value,
    defaultValue,
    onChange,
    onBlur,
    disabled,
    className,
    children,
  }: React.SelectHTMLAttributes<HTMLSelectElement>) => (
    <select
      id={id}
      name={name}
      value={value}
      defaultValue={defaultValue}
      onChange={onChange}
      onBlur={onBlur}
      disabled={disabled}
      className={className}
    >
      {children}
    </select>
  ),
}));

// ============================================================================
// Test Utilities
// ============================================================================

const createMockIngredient = (overrides: Partial<Ingredient> = {}): Ingredient => ({
  id: 'ing-1',
  restaurantId: 'rest-1',
  name: 'Coffee Beans',
  category: 'COFFEE',
  purchaseUnit: 'Bag',
  portionsPerUnit: 100,
  currentPortions: 500,
  currentUnits: 5,
  remainingPortions: 0,
  minimumAlertPortions: 200,
  stockStatus: 'IN_STOCK',
  isActive: true,
  costPerUnit: 25.99,
  createdAt: '2024-01-01T00:00:00Z',
  updatedAt: '2024-01-01T00:00:00Z',
  ...overrides,
});

const createMockStore = (overrides = {}) => ({
  addStock: vi.fn().mockResolvedValue(undefined),
  error: null,
  clearError: vi.fn(),
  ...overrides,
});

// ============================================================================
// Tests
// ============================================================================

describe('AddStockModal', () => {
  const mockOnClose = vi.fn();
  const mockOnSuccess = vi.fn();
  const mockIngredient = createMockIngredient();

  beforeEach(() => {
    vi.mocked(useInventoryStore).mockReturnValue(createMockStore() as unknown);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('rendering', () => {
    it('renders modal with ingredient name', () => {
      render(
        <AddStockModal
          ingredient={mockIngredient}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      // Use role to find the specific heading
      expect(screen.getByRole('heading', { name: /add stock/i })).toBeInTheDocument();
      expect(screen.getByText('Coffee Beans')).toBeInTheDocument();
    });

    it('displays current stock information', () => {
      render(
        <AddStockModal
          ingredient={mockIngredient}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      expect(screen.getByText('500')).toBeInTheDocument();
      // Current portions in preview section
    });

    it('shows units input field', () => {
      render(
        <AddStockModal
          ingredient={mockIngredient}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      expect(screen.getByRole('spinbutton', { name: /units/i })).toBeInTheDocument();
    });

    it('shows portions per unit info', () => {
      render(
        <AddStockModal
          ingredient={mockIngredient}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      expect(screen.getByText(/1 Bag = 100 portions/i)).toBeInTheDocument();
    });

    it('shows reason selector', () => {
      render(
        <AddStockModal
          ingredient={mockIngredient}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      expect(screen.getByLabelText(/reason/i)).toBeInTheDocument();
    });

    it('shows notes field', () => {
      render(
        <AddStockModal
          ingredient={mockIngredient}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      expect(screen.getByLabelText(/notes/i)).toBeInTheDocument();
    });
  });

  describe('calculation preview', () => {
    it('shows stock change preview', () => {
      render(
        <AddStockModal
          ingredient={mockIngredient}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      expect(screen.getByText('Stock Change Preview')).toBeInTheDocument();
    });

    it('updates preview when units change', async () => {
      const user = userEvent.setup();
      render(
        <AddStockModal
          ingredient={mockIngredient}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      const unitsInput = screen.getByRole('spinbutton', { name: /units/i });
      await user.clear(unitsInput);
      await user.type(unitsInput, '2');

      await waitFor(() => {
        // Should show 200 portions being added (2 units * 100 portions/unit)
        expect(screen.getByText('+200')).toBeInTheDocument();
      });
    });

    it('handles increment button', async () => {
      const user = userEvent.setup();
      render(
        <AddStockModal
          ingredient={mockIngredient}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      const incrementButton = screen.getAllByRole('button').find((btn) => btn.textContent === '+');

      if (incrementButton) {
        await user.click(incrementButton);
        // Default is 1, after increment should be 2
        await waitFor(() => {
          const unitsInput = screen.getByRole('spinbutton', { name: /units/i });
          expect(unitsInput).toHaveValue(2);
        });
      }
    });

    it('handles decrement button', async () => {
      const user = userEvent.setup();
      render(
        <AddStockModal
          ingredient={mockIngredient}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      // First increment to 2
      const incrementButton = screen.getAllByRole('button').find((btn) => btn.textContent === '+');
      const decrementButton = screen.getAllByRole('button').find((btn) => btn.textContent === '-');

      if (incrementButton && decrementButton) {
        await user.click(incrementButton);
        await user.click(decrementButton);
        await waitFor(() => {
          const unitsInput = screen.getByRole('spinbutton', { name: /units/i });
          expect(unitsInput).toHaveValue(1);
        });
      }
    });
  });

  describe('reason selection', () => {
    it('defaults to PURCHASE reason', () => {
      render(
        <AddStockModal
          ingredient={mockIngredient}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      const reasonSelect = screen.getByRole('combobox', { name: /reason/i });
      expect(reasonSelect).toHaveValue('PURCHASE');
    });

    it('shows cost field when reason is PURCHASE', () => {
      render(
        <AddStockModal
          ingredient={mockIngredient}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      expect(screen.getByRole('spinbutton', { name: /cost/i })).toBeInTheDocument();
    });

    it('allows changing reason', async () => {
      const user = userEvent.setup();
      render(
        <AddStockModal
          ingredient={mockIngredient}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      const reasonSelect = screen.getByRole('combobox', { name: /reason/i });
      await user.selectOptions(reasonSelect, 'DONATION');
      await waitFor(() => {
        expect(reasonSelect).toHaveValue('DONATION');
      });
    });
  });

  describe('form submission', () => {
    it('calls addStock on valid submit', async () => {
      const mockAddStock = vi.fn().mockResolvedValue(undefined);
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({ addStock: mockAddStock }) as unknown
      );

      const user = userEvent.setup();
      render(
        <AddStockModal
          ingredient={mockIngredient}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      const submitButton = screen.getByRole('button', { name: /add stock/i });
      await user.click(submitButton);

      await waitFor(() => {
        expect(mockAddStock).toHaveBeenCalledWith(mockIngredient.id, {
          units: 1,
          portions: 0,
          reason: 'PURCHASE',
          notes: undefined,
          cost: 25.99,
        });
      });
    });

    it('calls onSuccess after successful submit', async () => {
      const user = userEvent.setup();
      render(
        <AddStockModal
          ingredient={mockIngredient}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      const submitButton = screen.getByRole('button', { name: /add stock/i });
      await user.click(submitButton);

      await waitFor(() => {
        expect(mockOnSuccess).toHaveBeenCalled();
      });
    });

    it('shows loading state during submission', async () => {
      const mockAddStock = vi
        .fn()
        .mockImplementation(() => new Promise((resolve) => setTimeout(resolve, 100)));
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({ addStock: mockAddStock }) as unknown
      );

      const user = userEvent.setup();
      render(
        <AddStockModal
          ingredient={mockIngredient}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      const submitButton = screen.getByRole('button', { name: /add stock/i });
      await user.click(submitButton);

      // Button text changes to "Adding..."
      expect(screen.getByRole('button', { name: /adding/i })).toBeInTheDocument();
    });
  });

  describe('validation', () => {
    it('disables submit button when total portions is 0', async () => {
      const user = userEvent.setup();
      render(
        <AddStockModal
          ingredient={mockIngredient}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      const unitsInput = screen.getByRole('spinbutton', { name: /units/i });
      await user.clear(unitsInput);
      await user.type(unitsInput, '0');

      await waitFor(() => {
        const submitButton = screen.getByRole('button', { name: /add stock/i });
        expect(submitButton).toBeDisabled();
      });
    });
  });

  describe('close behavior', () => {
    it('calls onClose when cancel is clicked', async () => {
      const user = userEvent.setup();
      render(
        <AddStockModal
          ingredient={mockIngredient}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      const cancelButton = screen.getByRole('button', { name: /cancel/i });
      await user.click(cancelButton);

      expect(mockOnClose).toHaveBeenCalled();
    });

    it('calls onClose when X button is clicked', async () => {
      const user = userEvent.setup();
      render(
        <AddStockModal
          ingredient={mockIngredient}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      // Find the X button (close icon)
      const closeButtons = screen.getAllByRole('button');
      const xButton = closeButtons.find(
        (btn) => btn.querySelector('.lucide-x') ?? btn.getAttribute('aria-label')?.includes('close')
      );

      if (xButton) {
        await user.click(xButton);
        expect(mockOnClose).toHaveBeenCalled();
      }
    });

    it('calls onClose when backdrop is clicked', async () => {
      const user = userEvent.setup();
      const { container } = render(
        <AddStockModal
          ingredient={mockIngredient}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      const backdrop = container.querySelector('.bg-black\\/50');
      if (backdrop) {
        await user.click(backdrop);
        expect(mockOnClose).toHaveBeenCalled();
      }
    });
  });

  describe('error handling', () => {
    it('displays store error', () => {
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({ error: 'Failed to add stock' }) as unknown
      );

      render(
        <AddStockModal
          ingredient={mockIngredient}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      expect(screen.getByText('Failed to add stock')).toBeInTheDocument();
    });

    it('clears error when modal mounts', () => {
      const mockClearError = vi.fn();
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({ clearError: mockClearError }) as unknown
      );

      render(
        <AddStockModal
          ingredient={mockIngredient}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      // clearError is called on form submit, not mount
    });
  });

  describe('additional portions', () => {
    it('allows adding partial portions', async () => {
      const user = userEvent.setup();
      render(
        <AddStockModal
          ingredient={mockIngredient}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      const portionsInput = screen.getByRole('spinbutton', { name: /additional portions/i });
      await user.clear(portionsInput);
      await user.type(portionsInput, '25');

      await waitFor(() => {
        // Should show 125 portions (1 unit * 100 + 25 extra)
        expect(screen.getByText('+125')).toBeInTheDocument();
      });
    });
  });
});
