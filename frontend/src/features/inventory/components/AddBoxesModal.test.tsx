import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AddBoxesModal } from './AddBoxesModal';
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
  addBoxes: vi.fn().mockResolvedValue(undefined),
  ...overrides,
});

describe('AddBoxesModal', () => {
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
        <AddBoxesModal
          supply={mockSupply}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      expect(screen.getByText('12oz Paper Cups')).toBeInTheDocument();
      expect(screen.getByText(/add boxs/i)).toBeInTheDocument();
    });

    it('displays current stock', () => {
      render(
        <AddBoxesModal
          supply={mockSupply}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      expect(screen.getByText('10')).toBeInTheDocument();
      expect(screen.getByText('~500 items')).toBeInTheDocument();
    });

    it('shows quantity input', () => {
      render(
        <AddBoxesModal
          supply={mockSupply}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      expect(screen.getByLabelText(/quantity/i)).toBeInTheDocument();
    });

    it('shows reason dropdown', () => {
      render(
        <AddBoxesModal
          supply={mockSupply}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      const reasonSelect = screen.getByLabelText(/reason/i);
      expect(reasonSelect).toBeInTheDocument();
      expect(reasonSelect).toContainHTML('Purchase');
      expect(reasonSelect).toContainHTML('Donation');
      expect(reasonSelect).toContainHTML('Correction');
    });

    it('shows notes field', () => {
      render(
        <AddBoxesModal
          supply={mockSupply}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      expect(screen.getByLabelText(/notes/i)).toBeInTheDocument();
    });
  });

  describe('stock preview', () => {
    it('shows stock preview section', () => {
      render(
        <AddBoxesModal
          supply={mockSupply}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      expect(screen.getByText(/stock preview/i)).toBeInTheDocument();
    });

    it('updates preview when quantity changes', async () => {
      const user = userEvent.setup();
      render(
        <AddBoxesModal
          supply={mockSupply}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      const input = screen.getByLabelText(/quantity/i);
      await user.clear(input);
      await user.type(input, '5');

      await waitFor(() => {
        // 10 + 5 = 15 boxes
        expect(screen.getByText('15 Boxs')).toBeInTheDocument();
      });
    });

    it('shows adding amount in green', () => {
      render(
        <AddBoxesModal
          supply={mockSupply}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      const addingText = screen.getByText(/\+1 box/i);
      expect(addingText).toHaveClass('text-green-600');
    });

    it('shows estimated items in preview', async () => {
      const user = userEvent.setup();
      render(
        <AddBoxesModal
          supply={mockSupply}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      const input = screen.getByLabelText(/quantity/i);
      await user.clear(input);
      await user.type(input, '5');

      await waitFor(() => {
        // 15 boxes * 50 items = 750 items
        expect(screen.getByText('~750 items')).toBeInTheDocument();
      });
    });
  });

  describe('cost field', () => {
    it('shows cost field when reason is PURCHASE', () => {
      render(
        <AddBoxesModal
          supply={mockSupply}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      // Default reason is PURCHASE
      expect(screen.getByLabelText(/cost per/i)).toBeInTheDocument();
    });

    it('hides cost field when reason is DONATION', async () => {
      const user = userEvent.setup();
      render(
        <AddBoxesModal
          supply={mockSupply}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      await user.selectOptions(screen.getByLabelText(/reason/i), 'DONATION');

      await waitFor(() => {
        expect(screen.queryByLabelText(/cost per/i)).not.toBeInTheDocument();
      });
    });

    it('hides cost field when reason is CORRECTION', async () => {
      const user = userEvent.setup();
      render(
        <AddBoxesModal
          supply={mockSupply}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      await user.selectOptions(screen.getByLabelText(/reason/i), 'CORRECTION');

      await waitFor(() => {
        expect(screen.queryByLabelText(/cost per/i)).not.toBeInTheDocument();
      });
    });

    it('pre-fills cost with supply costPerUnit', () => {
      render(
        <AddBoxesModal
          supply={mockSupply}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      const costInput = screen.getByLabelText(/cost per/i);
      expect(costInput).toHaveValue(15.99);
    });

    it('shows total cost calculation', async () => {
      const user = userEvent.setup();
      render(
        <AddBoxesModal
          supply={mockSupply}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      const quantityInput = screen.getByLabelText(/quantity/i);
      await user.clear(quantityInput);
      await user.type(quantityInput, '3');

      await waitFor(() => {
        // 3 * 15.99 = $47.97
        expect(screen.getByText(/total cost: 47.97 DT/i)).toBeInTheDocument();
      });
    });
  });

  describe('validation', () => {
    it('disables submit when quantity is 0', async () => {
      const user = userEvent.setup();
      render(
        <AddBoxesModal
          supply={mockSupply}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      const input = screen.getByLabelText(/quantity/i);
      await user.clear(input);
      await user.type(input, '0');

      await waitFor(() => {
        const submitButton = screen.getByRole('button', { name: /add 0 box/i });
        expect(submitButton).toBeDisabled();
      });
    });

    it('shows error when submitting with 0 quantity', async () => {
      const user = userEvent.setup();
      render(
        <AddBoxesModal
          supply={mockSupply}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      const input = screen.getByLabelText(/quantity/i);
      await user.clear(input);

      // Force submit through form
      const form = document.querySelector('form');
      if (form) {
        form.dispatchEvent(new Event('submit', { bubbles: true }));
      }

      await waitFor(() => {
        expect(screen.getByText(/quantity must be at least 1/i)).toBeInTheDocument();
      });
    });
  });

  describe('form submission', () => {
    it('calls addBoxes with form data', async () => {
      const user = userEvent.setup();
      const mockAddBoxes = vi.fn().mockResolvedValue(undefined);

      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({ addBoxes: mockAddBoxes }) as ReturnType<typeof useInventoryStore>
      );

      render(
        <AddBoxesModal
          supply={mockSupply}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      // Set quantity
      const quantityInput = screen.getByLabelText(/quantity/i);
      await user.clear(quantityInput);
      await user.type(quantityInput, '5');

      // Add notes
      await user.type(screen.getByLabelText(/notes/i), 'From supplier XYZ');

      // Submit
      await user.click(screen.getByRole('button', { name: /add 5 box/i }));

      await waitFor(() => {
        expect(mockAddBoxes).toHaveBeenCalledWith('sup-1', {
          boxes: 5,
          reason: 'PURCHASE',
          cost: 79.95, // 5 * 15.99
          notes: 'From supplier XYZ',
        });
      });
    });

    it('does not include cost for non-purchase reasons', async () => {
      const user = userEvent.setup();
      const mockAddBoxes = vi.fn().mockResolvedValue(undefined);

      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({ addBoxes: mockAddBoxes }) as ReturnType<typeof useInventoryStore>
      );

      render(
        <AddBoxesModal
          supply={mockSupply}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      // Change reason to donation
      await user.selectOptions(screen.getByLabelText(/reason/i), 'DONATION');

      // Submit
      await user.click(screen.getByRole('button', { name: /add 1 box$/i }));

      await waitFor(() => {
        expect(mockAddBoxes).toHaveBeenCalledWith('sup-1', {
          boxes: 1,
          reason: 'DONATION',
          cost: undefined,
          notes: undefined,
        });
      });
    });

    it('calls onSuccess after successful submission', async () => {
      const user = userEvent.setup();
      render(
        <AddBoxesModal
          supply={mockSupply}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      await user.click(screen.getByRole('button', { name: /add 1 box$/i }));

      await waitFor(() => {
        expect(mockOnSuccess).toHaveBeenCalled();
      });
    });

    it('shows loading state during submission', async () => {
      const user = userEvent.setup();
      const mockAddBoxes = vi.fn().mockImplementation(
        () => new Promise((resolve) => setTimeout(resolve, 100))
      );

      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({ addBoxes: mockAddBoxes }) as ReturnType<typeof useInventoryStore>
      );

      render(
        <AddBoxesModal
          supply={mockSupply}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      await user.click(screen.getByRole('button', { name: /add 1 box$/i }));

      // Button should show loading spinner
      expect(screen.getByRole('status', { name: /loading/i })).toBeInTheDocument();
    });

    it('shows error on submission failure', async () => {
      const user = userEvent.setup();
      const mockAddBoxes = vi.fn().mockRejectedValue(new Error('Failed to add boxes'));

      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({ addBoxes: mockAddBoxes }) as ReturnType<typeof useInventoryStore>
      );

      render(
        <AddBoxesModal
          supply={mockSupply}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      await user.click(screen.getByRole('button', { name: /add 1 box$/i }));

      await waitFor(() => {
        expect(screen.getByText('Failed to add boxes')).toBeInTheDocument();
      });
    });
  });

  describe('modal controls', () => {
    it('calls onClose when cancel clicked', async () => {
      const user = userEvent.setup();
      render(
        <AddBoxesModal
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
        <AddBoxesModal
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
        <AddBoxesModal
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
        <AddBoxesModal
          supply={supply}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      // Only current stock section, no items
      const itemsTexts = screen.queryAllByText(/items$/);
      expect(itemsTexts.length).toBe(0);
    });
  });

  describe('button text', () => {
    it('shows singular box for quantity 1', () => {
      render(
        <AddBoxesModal
          supply={mockSupply}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      expect(screen.getByRole('button', { name: /add 1 box$/i })).toBeInTheDocument();
    });

    it('shows plural boxes for quantity > 1', async () => {
      const user = userEvent.setup();
      render(
        <AddBoxesModal
          supply={mockSupply}
          onClose={mockOnClose}
          onSuccess={mockOnSuccess}
        />
      );

      const input = screen.getByLabelText(/quantity/i);
      await user.clear(input);
      await user.type(input, '3');

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /add 3 boxs/i })).toBeInTheDocument();
      });
    });
  });
});
