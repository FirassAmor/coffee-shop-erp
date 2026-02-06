import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { UseBoxModal } from './UseBoxModal';
import { useInventoryStore } from '@/store/inventoryStore';
import type { Supply } from '@/types/inventory';

// Mock the store
vi.mock('@/store/inventoryStore');

// Test utilities
const createMockSupply = (overrides: Partial<Supply> = {}): Supply => ({
  id: 'sup-1',
  restaurantId: 'rest-1',
  name: '12oz Paper Cups',
  category: 'CUPS',
  unit: 'Box',
  itemsPerUnit: 50,
  currentBoxes: 10,
  minimumAlertBoxes: 5,
  costPerUnit: 15.99,
  stockStatus: 'IN_STOCK',
  isActive: true,
  createdAt: '2024-01-01T00:00:00Z',
  updatedAt: '2024-01-01T00:00:00Z',
  ...overrides,
});

const createMockStore = (overrides = {}) => ({
  useBox: vi.fn().mockResolvedValue(undefined),
  ...overrides,
});

describe('UseBoxModal', () => {
  const mockOnClose = vi.fn();
  const mockOnSuccess = vi.fn();
  const mockSupply = createMockSupply();

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useInventoryStore).mockReturnValue(
      createMockStore() as ReturnType<typeof useInventoryStore>
    );
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('rendering', () => {
    it('renders modal with supply name', () => {
      render(
        <UseBoxModal
          supply={mockSupply}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      expect(screen.getByText('12oz Paper Cups')).toBeInTheDocument();
      expect(screen.getByText(/use boxs/i)).toBeInTheDocument();
    });

    it('displays current stock', () => {
      render(
        <UseBoxModal
          supply={mockSupply}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      // Should display current stock with items count
      expect(screen.getByText('~500 items')).toBeInTheDocument();
      expect(screen.getByText('Boxs')).toBeInTheDocument();
    });

    it('shows quick select buttons', () => {
      render(
        <UseBoxModal
          supply={mockSupply}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      expect(screen.getByRole('button', { name: '1' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: '2' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: '5' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: '10' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /all/i })).toBeInTheDocument();
    });

    it('shows reason dropdown', () => {
      render(
        <UseBoxModal
          supply={mockSupply}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      const reasonSelect = screen.getByLabelText(/reason/i);
      expect(reasonSelect).toBeInTheDocument();
      expect(reasonSelect).toContainHTML('Waste');
      expect(reasonSelect).toContainHTML('Damaged');
      expect(reasonSelect).toContainHTML('Theft');
      expect(reasonSelect).toContainHTML('Correction');
    });
  });

  describe('stock preview', () => {
    it('updates preview when quantity changes', async () => {
      const user = userEvent.setup();
      render(
        <UseBoxModal
          supply={mockSupply}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      // Default is 1, so new stock should be 9
      expect(screen.getByText('9 Boxs')).toBeInTheDocument();

      // Change to 5
      await user.click(screen.getByRole('button', { name: '5' }));

      await waitFor(() => {
        expect(screen.getByText('5 Boxs')).toBeInTheDocument();
      });
    });

    it('shows warning when stock will be empty', async () => {
      const user = userEvent.setup();
      render(
        <UseBoxModal
          supply={mockSupply}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      await user.click(screen.getByRole('button', { name: /all/i }));

      await waitFor(() => {
        expect(screen.getByText(/this will empty your stock/i)).toBeInTheDocument();
      });
    });

    it('shows warning when stock will be below minimum', async () => {
      const user = userEvent.setup();
      const supply = createMockSupply({
        currentBoxes: 10,
        minimumAlertBoxes: 5,
      });

      render(
        <UseBoxModal
          supply={supply}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      // Use 6 boxes: 10 - 6 = 4 (below 5 minimum)
      const input = screen.getByLabelText(/quantity/i);
      await user.clear(input);
      await user.type(input, '6');

      await waitFor(() => {
        expect(screen.getByText(/stock will be below minimum/i)).toBeInTheDocument();
      });
    });
  });

  describe('validation', () => {
    it('shows error when quantity exceeds current stock', async () => {
      const user = userEvent.setup();
      render(
        <UseBoxModal
          supply={mockSupply}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      const input = screen.getByLabelText(/quantity/i);
      await user.clear(input);
      await user.type(input, '15');

      await waitFor(() => {
        expect(screen.getByText(/cannot exceed current stock/i)).toBeInTheDocument();
      });
    });

    it('disables submit when quantity exceeds stock', async () => {
      const user = userEvent.setup();
      render(
        <UseBoxModal
          supply={mockSupply}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      const input = screen.getByLabelText(/quantity/i);
      await user.clear(input);
      await user.type(input, '15');

      await waitFor(() => {
        const submitButton = screen.getByRole('button', { name: /use 15 box/i });
        expect(submitButton).toBeDisabled();
      });
    });

    it('disables submit when quantity is 0', async () => {
      const user = userEvent.setup();
      render(
        <UseBoxModal
          supply={mockSupply}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      const input = screen.getByLabelText(/quantity/i);
      await user.clear(input);
      await user.type(input, '0');

      await waitFor(() => {
        const submitButton = screen.getByRole('button', { name: /use 0 box/i });
        expect(submitButton).toBeDisabled();
      });
    });

    it('disables quick select buttons exceeding current stock', () => {
      const supply = createMockSupply({ currentBoxes: 3 });

      render(
        <UseBoxModal
          supply={supply}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      expect(screen.getByRole('button', { name: '1' })).not.toBeDisabled();
      expect(screen.getByRole('button', { name: '2' })).not.toBeDisabled();
      expect(screen.getByRole('button', { name: '5' })).toBeDisabled();
      expect(screen.getByRole('button', { name: '10' })).toBeDisabled();
    });
  });

  describe('quick select', () => {
    it('updates quantity when quick select clicked', async () => {
      const user = userEvent.setup();
      render(
        <UseBoxModal
          supply={mockSupply}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      await user.click(screen.getByRole('button', { name: '5' }));

      await waitFor(() => {
        const input = screen.getByLabelText(/quantity/i);
        expect(input).toHaveValue(5);
      });
    });

    it('caps quantity at current stock', async () => {
      const user = userEvent.setup();
      const supply = createMockSupply({ currentBoxes: 3 });

      render(
        <UseBoxModal
          supply={supply}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      await user.click(screen.getByRole('button', { name: /all/i }));

      await waitFor(() => {
        const input = screen.getByLabelText(/quantity/i);
        expect(input).toHaveValue(3);
      });
    });

    it('highlights selected quick button', async () => {
      const user = userEvent.setup();
      render(
        <UseBoxModal
          supply={mockSupply}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      const button2 = screen.getByRole('button', { name: '2' });
      await user.click(button2);

      await waitFor(() => {
        expect(button2).toHaveClass('bg-primary-600');
      });
    });
  });

  describe('form submission', () => {
    it('calls useBox with form data', async () => {
      const user = userEvent.setup();
      const mockUseBox = vi.fn().mockResolvedValue(undefined);

      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({ useBox: mockUseBox }) as ReturnType<typeof useInventoryStore>
      );

      render(
        <UseBoxModal
          supply={mockSupply}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      // Set quantity
      await user.click(screen.getByRole('button', { name: '2' }));

      // Select reason
      await user.selectOptions(screen.getByLabelText(/reason/i), 'DAMAGED');

      // Add notes
      await user.type(screen.getByLabelText(/notes/i), 'Dropped during unloading');

      // Submit
      await user.click(screen.getByRole('button', { name: /use 2 box/i }));

      await waitFor(() => {
        expect(mockUseBox).toHaveBeenCalledWith('sup-1', {
          boxes: 2,
          reason: 'DAMAGED',
          notes: 'Dropped during unloading',
        });
      });
    });

    it('calls onSuccess after successful submission', async () => {
      const user = userEvent.setup();
      render(
        <UseBoxModal
          supply={mockSupply}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      await user.click(screen.getByRole('button', { name: /use 1 box$/i }));

      await waitFor(() => {
        expect(mockOnSuccess).toHaveBeenCalled();
      });
    });

    it('shows loading state during submission', async () => {
      const user = userEvent.setup();
      const mockUseBox = vi.fn().mockImplementation(
        () => new Promise((resolve) => setTimeout(resolve, 100))
      );

      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({ useBox: mockUseBox }) as ReturnType<typeof useInventoryStore>
      );

      render(
        <UseBoxModal
          supply={mockSupply}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      await user.click(screen.getByRole('button', { name: /use 1 box$/i }));

      expect(screen.getByText(/processing/i)).toBeInTheDocument();
    });

    it('shows error on submission failure', async () => {
      const user = userEvent.setup();
      const mockUseBox = vi.fn().mockRejectedValue(new Error('Failed to use box'));

      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({ useBox: mockUseBox }) as ReturnType<typeof useInventoryStore>
      );

      render(
        <UseBoxModal
          supply={mockSupply}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      await user.click(screen.getByRole('button', { name: /use 1 box$/i }));

      await waitFor(() => {
        expect(screen.getByText('Failed to use box')).toBeInTheDocument();
      });
    });
  });

  describe('modal controls', () => {
    it('calls onClose when cancel clicked', async () => {
      const user = userEvent.setup();
      render(
        <UseBoxModal
          supply={mockSupply}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      await user.click(screen.getByRole('button', { name: /cancel/i }));

      expect(mockOnClose).toHaveBeenCalled();
    });

    it('calls onClose when X button clicked', async () => {
      const user = userEvent.setup();
      render(
        <UseBoxModal
          supply={mockSupply}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      const closeButton = document.querySelector('button svg.lucide-x')?.closest('button');
      if (closeButton) {
        await user.click(closeButton);
        expect(mockOnClose).toHaveBeenCalled();
      }
    });
  });

  describe('items calculation', () => {
    it('shows estimated items when itemsPerUnit is set', () => {
      render(
        <UseBoxModal
          supply={mockSupply}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      expect(screen.getByText('~500 items')).toBeInTheDocument();
    });

    it('does not show items when itemsPerUnit is not set', () => {
      const supply = createMockSupply({ itemsPerUnit: undefined });

      render(
        <UseBoxModal
          supply={supply}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      expect(screen.queryByText(/items$/)).not.toBeInTheDocument();
    });

    it('updates estimated items in preview', async () => {
      const user = userEvent.setup();
      render(
        <UseBoxModal
          supply={mockSupply}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      await user.click(screen.getByRole('button', { name: '5' }));

      await waitFor(() => {
        // New stock: 10 - 5 = 5 boxes = 250 items
        expect(screen.getByText('~250 items')).toBeInTheDocument();
      });
    });
  });
});
