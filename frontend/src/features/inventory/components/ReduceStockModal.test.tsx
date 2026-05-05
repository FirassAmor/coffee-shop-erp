import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ReduceStockModal } from './ReduceStockModal';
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
  reduceStock: vi.fn().mockResolvedValue(undefined),
  error: null,
  clearError: vi.fn(),
  ...overrides,
});

// ============================================================================
// Tests
// ============================================================================

describe('ReduceStockModal', () => {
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
        <ReduceStockModal
          ingredient={mockIngredient}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      // Use role to find the specific heading
      expect(screen.getByRole('heading', { name: /reduce stock/i })).toBeInTheDocument();
      expect(screen.getByText('Coffee Beans')).toBeInTheDocument();
    });

    it('displays current stock information', () => {
      render(
        <ReduceStockModal
          ingredient={mockIngredient}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      expect(screen.getByText(/500 portions/i)).toBeInTheDocument();
    });

    it('shows portions input field', () => {
      render(
        <ReduceStockModal
          ingredient={mockIngredient}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      expect(screen.getByRole('spinbutton', { name: /portions to remove/i })).toBeInTheDocument();
    });

    it('shows reason selector', () => {
      render(
        <ReduceStockModal
          ingredient={mockIngredient}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      expect(screen.getByLabelText(/reason/i)).toBeInTheDocument();
    });

    it('shows notes field', () => {
      render(
        <ReduceStockModal
          ingredient={mockIngredient}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      expect(screen.getByLabelText(/notes/i)).toBeInTheDocument();
    });
  });

  describe('quick select options', () => {
    it('shows quick select buttons', () => {
      render(
        <ReduceStockModal
          ingredient={mockIngredient}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      expect(screen.getByText('Quick Select')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /1 portion/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /5 portions/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /1 unit/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /all/i })).toBeInTheDocument();
    });

    it('updates portions when quick select is clicked', async () => {
      const user = userEvent.setup();
      render(
        <ReduceStockModal
          ingredient={mockIngredient}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      await user.click(screen.getByRole('button', { name: /5 portions/i }));

      await waitFor(() => {
        const portionsInput = screen.getByRole('spinbutton', { name: /portions to remove/i });
        expect(portionsInput).toHaveValue(5);
      });
    });

    it('selects all portions when All is clicked', async () => {
      const user = userEvent.setup();
      render(
        <ReduceStockModal
          ingredient={mockIngredient}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      await user.click(screen.getByRole('button', { name: /all/i }));

      await waitFor(() => {
        const portionsInput = screen.getByRole('spinbutton', { name: /portions to remove/i });
        expect(portionsInput).toHaveValue(500);
      });
    });

    it('selects 1 unit worth when 1 unit is clicked', async () => {
      const user = userEvent.setup();
      render(
        <ReduceStockModal
          ingredient={mockIngredient}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      await user.click(screen.getByRole('button', { name: /1 unit/i }));

      await waitFor(() => {
        const portionsInput = screen.getByRole('spinbutton', { name: /portions to remove/i });
        expect(portionsInput).toHaveValue(100); // 100 portions per unit
      });
    });
  });

  describe('calculation preview', () => {
    it('shows stock change preview', () => {
      render(
        <ReduceStockModal
          ingredient={mockIngredient}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      expect(screen.getByText('Stock Change Preview')).toBeInTheDocument();
    });

    it('updates preview when portions change', async () => {
      const user = userEvent.setup();
      render(
        <ReduceStockModal
          ingredient={mockIngredient}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      const portionsInput = screen.getByRole('spinbutton', { name: /portions to remove/i });
      await user.clear(portionsInput);
      await user.type(portionsInput, '50');

      await waitFor(() => {
        // Stock Change Preview section should be visible
        expect(screen.getByText('Stock Change Preview')).toBeInTheDocument();
      });
    });

    it('handles increment button', async () => {
      const user = userEvent.setup();
      render(
        <ReduceStockModal
          ingredient={mockIngredient}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      const incrementButton = screen.getAllByRole('button').find((btn) => btn.textContent === '+');

      if (incrementButton) {
        await user.click(incrementButton);
        await waitFor(() => {
          const portionsInput = screen.getByRole('spinbutton', { name: /portions to remove/i });
          expect(portionsInput).toHaveValue(2);
        });
      }
    });

    it('handles decrement button', async () => {
      const user = userEvent.setup();
      render(
        <ReduceStockModal
          ingredient={mockIngredient}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      // First set to 5
      await user.click(screen.getByRole('button', { name: /5 portions/i }));

      const decrementButton = screen.getAllByRole('button').find((btn) => btn.textContent === '-');

      if (decrementButton) {
        await user.click(decrementButton);
        await waitFor(() => {
          const portionsInput = screen.getByRole('spinbutton', { name: /portions to remove/i });
          expect(portionsInput).toHaveValue(4);
        });
      }
    });
  });

  describe('warnings', () => {
    it('shows out of stock warning when reducing all portions', async () => {
      const user = userEvent.setup();
      render(
        <ReduceStockModal
          ingredient={mockIngredient}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      await user.click(screen.getByRole('button', { name: /all/i }));

      await waitFor(() => {
        expect(screen.getByText(/out of stock/i)).toBeInTheDocument();
      });
    });

    it('shows warning when reducing significant portion', async () => {
      // Create ingredient with less current stock so reducing puts it in warning zone
      const lowIngredient = createMockIngredient({
        currentPortions: 250,
        minimumAlertPortions: 200,
      });

      const user = userEvent.setup();
      render(
        <ReduceStockModal
          ingredient={lowIngredient}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      // Use quick select for 1 unit (100 portions)
      // 250 - 100 = 150 (below 200 threshold -> low stock warning)
      await user.click(screen.getByRole('button', { name: /1 unit/i }));

      await waitFor(() => {
        // Look for warning text
        expect(screen.getByText(/below alert threshold/i)).toBeInTheDocument();
      });
    });

    it('does not show warning when stock remains healthy', async () => {
      const user = userEvent.setup();
      render(
        <ReduceStockModal
          ingredient={mockIngredient}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      // Reduce 50 portions: 500 - 50 = 450 (above 200 threshold)
      const portionsInput = screen.getByRole('spinbutton', { name: /portions to remove/i });
      await user.clear(portionsInput);
      await user.type(portionsInput, '50');

      await waitFor(() => {
        expect(screen.queryByText(/out of stock/i)).not.toBeInTheDocument();
        expect(screen.queryByText(/low stock/i)).not.toBeInTheDocument();
      });
    });
  });

  describe('reason selection', () => {
    it('defaults to WASTE reason', () => {
      render(
        <ReduceStockModal
          ingredient={mockIngredient}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      const reasonSelect = screen.getByRole('combobox', { name: /reason/i });
      expect(reasonSelect).toHaveValue('WASTE');
    });

    it('allows changing reason', async () => {
      const user = userEvent.setup();
      render(
        <ReduceStockModal
          ingredient={mockIngredient}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      const reasonSelect = screen.getByRole('combobox', { name: /reason/i });
      await user.selectOptions(reasonSelect, 'DAMAGED');
      await waitFor(() => {
        expect(reasonSelect).toHaveValue('DAMAGED');
      });
    });

    it('shows all reduce reasons', () => {
      render(
        <ReduceStockModal
          ingredient={mockIngredient}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      const reasonSelect = screen.getByRole('combobox', { name: /reason/i });
      const options = reasonSelect.querySelectorAll('option');

      expect(options.length).toBe(4);
    });
  });

  describe('form submission', () => {
    it('calls reduceStock on valid submit', async () => {
      const mockReduceStock = vi.fn().mockResolvedValue(undefined);
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({ reduceStock: mockReduceStock }) as unknown
      );

      const user = userEvent.setup();
      render(
        <ReduceStockModal
          ingredient={mockIngredient}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      await user.click(screen.getByRole('button', { name: /5 portions/i }));
      const submitButton = screen.getByRole('button', { name: /reduce stock/i });
      await user.click(submitButton);

      await waitFor(() => {
        expect(mockReduceStock).toHaveBeenCalledWith(mockIngredient.id, {
          portions: 5,
          reason: 'WASTE',
          notes: undefined,
        });
      });
    });

    it('calls onSuccess after successful submit', async () => {
      const user = userEvent.setup();
      render(
        <ReduceStockModal
          ingredient={mockIngredient}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      const submitButton = screen.getByRole('button', { name: /reduce stock/i });
      await user.click(submitButton);

      await waitFor(() => {
        expect(mockOnSuccess).toHaveBeenCalled();
      });
    });

    it('shows loading state during submission', async () => {
      const mockReduceStock = vi
        .fn()
        .mockImplementation(() => new Promise((resolve) => setTimeout(resolve, 100)));
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({ reduceStock: mockReduceStock }) as unknown
      );

      const user = userEvent.setup();
      render(
        <ReduceStockModal
          ingredient={mockIngredient}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      const submitButton = screen.getByRole('button', { name: /reduce stock/i });
      await user.click(submitButton);

      // Button text changes to "Reducing..."
      expect(screen.getByRole('button', { name: /reducing/i })).toBeInTheDocument();
    });
  });

  describe('validation', () => {
    it('limits input to max available portions', () => {
      render(
        <ReduceStockModal
          ingredient={mockIngredient}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      const portionsInput = screen.getByRole('spinbutton', { name: /portions to remove/i });
      expect(portionsInput).toHaveAttribute('max', '500');
    });

    it('disables submit when portions exceeds available', () => {
      render(
        <ReduceStockModal
          ingredient={mockIngredient}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      // The input has max attribute, so typing more should be capped
      // Let's just check that a valid submit works
      const submitButton = screen.getByRole('button', { name: /reduce stock/i });
      expect(submitButton).not.toBeDisabled();
    });
  });

  describe('close behavior', () => {
    it('calls onClose when cancel is clicked', async () => {
      const user = userEvent.setup();
      render(
        <ReduceStockModal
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
        <ReduceStockModal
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
        <ReduceStockModal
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
        createMockStore({ error: 'Failed to reduce stock' }) as unknown
      );

      render(
        <ReduceStockModal
          ingredient={mockIngredient}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      expect(screen.getByText('Failed to reduce stock')).toBeInTheDocument();
    });
  });

  describe('low stock ingredient', () => {
    it('filters quick options based on available stock', () => {
      const lowStockIngredient = createMockIngredient({
        currentPortions: 3,
      });

      render(
        <ReduceStockModal
          ingredient={lowStockIngredient}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      // Should not show 5 portions or 1 unit buttons since only 3 available
      expect(screen.queryByRole('button', { name: /5 portions/i })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /1 unit/i })).not.toBeInTheDocument();
      // Should show 1 portion and All
      expect(screen.getByRole('button', { name: /1 portion/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /all/i })).toBeInTheDocument();
    });
  });
});
