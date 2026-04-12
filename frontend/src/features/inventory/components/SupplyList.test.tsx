import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BrowserRouter } from 'react-router-dom';
import { SupplyList } from './SupplyList';
import { useInventoryStore } from '@/store/inventoryStore';
import type { Supply } from '@/types/inventory';
import type * as SelectModule from '@/components/ui/Select';

// Mock the store
vi.mock('@/store/inventoryStore');

// Mock custom Select for testability; keep real MultiSelectFilter
vi.mock('@/components/ui/Select', async (importOriginal) => {
  const actual = await importOriginal<typeof SelectModule>();
  return {
    ...actual,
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
  };
});

// Mock navigate
const mockNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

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
  supplies: [],
  suppliesLoading: false,
  deleteSupply: vi.fn().mockResolvedValue(undefined),
  ...overrides,
});

const renderWithRouter = (component: React.ReactNode) => {
  return render(<BrowserRouter>{component}</BrowserRouter>);
};

describe('SupplyList', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('loading state', () => {
    it('renders skeleton while loading with no supplies', () => {
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({
          suppliesLoading: true,
          supplies: [],
        }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<SupplyList />);

      const skeletonElements = document.querySelectorAll('.animate-pulse');
      expect(skeletonElements.length).toBeGreaterThan(0);
    });

    it('shows loading overlay when refreshing with existing data', () => {
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({
          suppliesLoading: true,
          supplies: [createMockSupply()],
        }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<SupplyList />);

      expect(screen.getByText('12oz Paper Cups')).toBeInTheDocument();
    });
  });

  describe('empty state', () => {
    it('renders empty state when no supplies', () => {
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({
          supplies: [],
        }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<SupplyList />);

      expect(screen.getByText('No supplies found')).toBeInTheDocument();
      expect(screen.getByText('Get started by adding your first supply')).toBeInTheDocument();
    });
  });

  describe('table display', () => {
    it('displays supplies in table', () => {
      const supplies = [
        createMockSupply({ id: 'sup-1', name: '12oz Paper Cups' }),
        createMockSupply({ id: 'sup-2', name: 'Cup Lids', category: 'LIDS' }),
      ];

      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({ supplies }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<SupplyList />);

      expect(screen.getByText('12oz Paper Cups')).toBeInTheDocument();
      expect(screen.getByText('Cup Lids')).toBeInTheDocument();
    });

    it('displays supply count', () => {
      const supplies = [
        createMockSupply({ id: 'sup-1' }),
        createMockSupply({ id: 'sup-2' }),
        createMockSupply({ id: 'sup-3' }),
      ];

      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({ supplies }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<SupplyList />);

      expect(screen.getByText('3 supply items')).toBeInTheDocument();
    });

    it('displays stock status badges', () => {
      const supplies = [
        createMockSupply({ id: 'sup-1', name: 'Item One', stockStatus: 'IN_STOCK' }),
        createMockSupply({ id: 'sup-2', name: 'Item Two', stockStatus: 'LOW_STOCK' }),
        createMockSupply({ id: 'sup-3', name: 'Item Three', stockStatus: 'OUT_OF_STOCK' }),
      ];

      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({ supplies }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<SupplyList />);

      // StockStatusBadge renders these - check all 3 rows exist
      const rows = screen.getAllByRole('row');
      expect(rows.length).toBe(4); // header + 3 data rows

      // Each row should have a StockStatusBadge
      const badges = document.querySelectorAll('[class*="rounded-full"][class*="border"]');
      expect(badges.length).toBeGreaterThanOrEqual(3);
    });

    it('displays current boxes with items calculation', () => {
      const supply = createMockSupply({
        currentBoxes: 10,
        itemsPerUnit: 50,
      });

      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({ supplies: [supply] }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<SupplyList />);

      expect(screen.getByText('10')).toBeInTheDocument();
      expect(screen.getByText('~500 items')).toBeInTheDocument();
    });
  });

  describe('search functionality', () => {
    it('filters supplies by name search', async () => {
      const user = userEvent.setup();
      const supplies = [
        createMockSupply({ id: 'sup-1', name: '12oz Paper Cups' }),
        createMockSupply({ id: 'sup-2', name: 'Napkins', category: 'NAPKINS' }),
        createMockSupply({ id: 'sup-3', name: '16oz Cups' }),
      ];

      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({ supplies }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<SupplyList />);

      const searchInput = screen.getByPlaceholderText(/search supplies/i);
      await user.type(searchInput, 'Cups');

      await waitFor(() => {
        expect(screen.getByText('12oz Paper Cups')).toBeInTheDocument();
        expect(screen.getByText('16oz Cups')).toBeInTheDocument();
        // The Napkins row should be filtered out
        const rows = screen.getAllByRole('row');
        expect(rows.length).toBe(3); // header + 2 cup rows
      });
    });

    it('shows empty state when search has no results', async () => {
      const user = userEvent.setup();
      const supplies = [createMockSupply({ id: 'sup-1', name: 'Paper Cups' })];

      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({ supplies }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<SupplyList />);

      const searchInput = screen.getByPlaceholderText(/search supplies/i);
      await user.type(searchInput, 'xyz123');

      await waitFor(() => {
        expect(screen.getByText('No supplies found')).toBeInTheDocument();
      });
    });
  });

  describe('category filter', () => {
    it('filters supplies by category', async () => {
      const user = userEvent.setup();
      const supplies = [
        createMockSupply({ id: 'sup-1', name: 'Paper Cups', category: 'CUPS' }),
        createMockSupply({ id: 'sup-2', name: 'Napkins', category: 'NAPKINS' }),
        createMockSupply({ id: 'sup-3', name: 'More Cups', category: 'CUPS' }),
      ];

      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({ supplies }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<SupplyList />);

      // Open category filter
      const categoryButton = screen.getByRole('button', { name: /category/i });
      await user.click(categoryButton);

      // Select Cups category
      const cupsOption = screen.getByRole('button', { name: /^cups$/i });
      await user.click(cupsOption);

      // Close dropdown before asserting (prevent "Napkins" option matching supply name)
      await user.click(categoryButton);

      await waitFor(() => {
        expect(screen.getByText('Paper Cups')).toBeInTheDocument();
        expect(screen.getByText('More Cups')).toBeInTheDocument();
        expect(screen.queryByText('Napkins')).not.toBeInTheDocument();
      });
    });
  });

  describe('status filter', () => {
    it('filters supplies by status', async () => {
      const user = userEvent.setup();
      const supplies = [
        createMockSupply({ id: 'sup-1', name: 'In Stock Supply', stockStatus: 'IN_STOCK' }),
        createMockSupply({ id: 'sup-2', name: 'Low Stock Supply', stockStatus: 'LOW_STOCK' }),
      ];

      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({ supplies }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<SupplyList />);

      // Open status filter
      const statusButton = screen.getByRole('button', { name: /status/i });
      await user.click(statusButton);

      // Select Low Stock
      const lowStockOption = screen.getByRole('button', { name: /low stock/i });
      await user.click(lowStockOption);

      await waitFor(() => {
        expect(screen.getByText('Low Stock Supply')).toBeInTheDocument();
        expect(screen.queryByText('In Stock Supply')).not.toBeInTheDocument();
      });
    });
  });

  describe('sorting', () => {
    it('sorts by stock when clicking Current Stock header', async () => {
      const user = userEvent.setup();
      const supplies = [
        createMockSupply({ id: 'sup-1', name: 'Low Stock', currentBoxes: 2 }),
        createMockSupply({ id: 'sup-2', name: 'High Stock', currentBoxes: 20 }),
        createMockSupply({ id: 'sup-3', name: 'Medium Stock', currentBoxes: 10 }),
      ];

      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({ supplies }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<SupplyList />);

      // Click Current Stock header to sort
      const stockHeader = screen.getByText('Current Stock');
      await user.click(stockHeader);

      await waitFor(() => {
        const rows = screen.getAllByRole('row').slice(1); // Skip header
        expect(rows[0]).toHaveTextContent('Low Stock');
      });
    });

    it('reverses sort on second click', async () => {
      const user = userEvent.setup();
      const supplies = [
        createMockSupply({ id: 'sup-1', name: 'Low Stock', currentBoxes: 2 }),
        createMockSupply({ id: 'sup-2', name: 'High Stock', currentBoxes: 20 }),
      ];

      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({ supplies }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<SupplyList />);

      const stockHeader = screen.getByText('Current Stock');

      // First click - ascending
      await user.click(stockHeader);
      // Second click - descending
      await user.click(stockHeader);

      await waitFor(() => {
        const rows = screen.getAllByRole('row').slice(1);
        expect(rows[0]).toHaveTextContent('High Stock');
      });
    });
  });

  describe('pagination', () => {
    it('displays pagination when more than page size', () => {
      const supplies = Array.from({ length: 15 }, (_, i) =>
        createMockSupply({ id: `sup-${i}`, name: `Supply ${i}` })
      );

      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({ supplies }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<SupplyList />);

      expect(screen.getByText(/showing/i)).toBeInTheDocument();
    });

    it('changes page when clicking pagination buttons', async () => {
      const user = userEvent.setup();
      const supplies = Array.from({ length: 25 }, (_, i) =>
        createMockSupply({ id: `sup-${i}`, name: `Supply ${i}` })
      );

      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({ supplies }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<SupplyList />);

      // Click page 2
      const page2Button = screen.getByRole('button', { name: '2' });
      await user.click(page2Button);

      await waitFor(() => {
        expect(screen.getByText(/showing/i)).toHaveTextContent('11');
      });
    });
  });

  describe('selection', () => {
    it('selects individual supplies', async () => {
      const user = userEvent.setup();
      const supplies = [
        createMockSupply({ id: 'sup-1', name: 'Supply 1' }),
        createMockSupply({ id: 'sup-2', name: 'Supply 2' }),
      ];

      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({ supplies }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<SupplyList />);

      const checkboxes = screen.getAllByRole('checkbox');
      await user.click(checkboxes[1]!); // First supply checkbox

      await waitFor(() => {
        expect(screen.getByText('1 selected')).toBeInTheDocument();
      });
    });

    it('selects all supplies with header checkbox', async () => {
      const user = userEvent.setup();
      const supplies = [
        createMockSupply({ id: 'sup-1', name: 'Supply 1' }),
        createMockSupply({ id: 'sup-2', name: 'Supply 2' }),
      ];

      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({ supplies }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<SupplyList />);

      const headerCheckbox = screen.getAllByRole('checkbox')[0]!;
      await user.click(headerCheckbox);

      await waitFor(() => {
        expect(screen.getByText('2 selected')).toBeInTheDocument();
      });
    });
  });

  describe('actions', () => {
    it('calls onAddBoxes when add boxes button clicked', async () => {
      const user = userEvent.setup();
      const mockOnAddBoxes = vi.fn();
      const supply = createMockSupply();

      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({ supplies: [supply] }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<SupplyList onAddBoxes={mockOnAddBoxes} />);

      const addButton = screen.getByTitle('Add Boxes');
      await user.click(addButton);

      expect(mockOnAddBoxes).toHaveBeenCalledWith(supply);
    });

    it('calls onUseBox when use box button clicked', async () => {
      const user = userEvent.setup();
      const mockOnUseBox = vi.fn();
      const supply = createMockSupply();

      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({ supplies: [supply] }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<SupplyList onUseBox={mockOnUseBox} />);

      const useButton = screen.getByTitle('Use Box');
      await user.click(useButton);

      expect(mockOnUseBox).toHaveBeenCalledWith(supply);
    });

    it('disables use box button when out of stock', () => {
      const supply = createMockSupply({
        currentBoxes: 0,
        stockStatus: 'OUT_OF_STOCK',
      });

      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({ supplies: [supply] }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<SupplyList />);

      const useButton = screen.getByTitle('Use Box');
      expect(useButton).toBeDisabled();
    });

    it('navigates to edit page when edit clicked', async () => {
      const user = userEvent.setup();
      const supply = createMockSupply();

      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({ supplies: [supply] }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<SupplyList />);

      // Open menu
      const menuButton = screen.getByRole('button', { name: '' });
      await user.click(menuButton);

      // Click edit
      const editButton = screen.getByText('Edit');
      await user.click(editButton);

      expect(mockNavigate).toHaveBeenCalledWith('/inventory/supplies/sup-1/edit');
    });

    it('calls deleteSupply when delete confirmed', async () => {
      const user = userEvent.setup();
      const mockDeleteSupply = vi.fn().mockResolvedValue(undefined);
      const supply = createMockSupply();

      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({
          supplies: [supply],
          deleteSupply: mockDeleteSupply,
        }) as ReturnType<typeof useInventoryStore>
      );

      // Note: component uses ConfirmDialog, not window.confirm

      renderWithRouter(<SupplyList />);

      // Open menu
      const menuButton = screen.getByRole('button', { name: '' });
      await user.click(menuButton);

      // Click delete from dropdown menu (opens ConfirmDialog)
      const deleteButton = screen.getByText('Delete');
      await user.click(deleteButton);

      // Click confirm in the ConfirmDialog
      const confirmDeleteButtons = screen.getAllByRole('button', { name: /delete/i });
      await user.click(confirmDeleteButtons[confirmDeleteButtons.length - 1]!);

      await waitFor(() => {
        expect(mockDeleteSupply).toHaveBeenCalledWith('sup-1');
      });
    });
  });

  describe('clear filters', () => {
    it('clears all filters when clear button clicked', async () => {
      const user = userEvent.setup();
      const supplies = [
        createMockSupply({ id: 'sup-1', name: 'Paper Cups', category: 'CUPS' }),
        createMockSupply({ id: 'sup-2', name: 'Napkins', category: 'NAPKINS' }),
      ];

      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({ supplies }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<SupplyList />);

      // Apply search filter
      const searchInput = screen.getByPlaceholderText(/search supplies/i);
      await user.type(searchInput, 'Paper');

      await waitFor(() => {
        expect(screen.queryByText('Napkins')).not.toBeInTheDocument();
      });

      // Click clear
      const clearButton = screen.getByRole('button', { name: /clear/i });
      await user.click(clearButton);

      await waitFor(() => {
        expect(screen.getByText('Napkins')).toBeInTheDocument();
      });
    });
  });
});
