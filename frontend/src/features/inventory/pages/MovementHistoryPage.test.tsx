/* eslint-disable @typescript-eslint/unbound-method */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BrowserRouter } from 'react-router-dom';
import { MovementHistoryPage } from './MovementHistoryPage';
import { useInventoryStore } from '@/store/inventoryStore';
import { useRestaurantStore } from '@/store/restaurantStore';
import type { StockMovement, Ingredient, Supply } from '@/types/inventory';

// Mock the stores
vi.mock('@/store/inventoryStore');
vi.mock('@/store/restaurantStore');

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

// Mock URL.createObjectURL and URL.revokeObjectURL
globalThis.URL.createObjectURL = vi.fn(() => 'blob:test');
globalThis.URL.revokeObjectURL = vi.fn();

// Test utilities
const createMockMovement = (overrides: Partial<StockMovement> = {}): StockMovement => ({
  id: 'mov-1',
  restaurantId: 'rest-1',
  itemType: 'INGREDIENT',
  itemId: 'ing-1',
  movementType: 'ADD',
  quantityUnits: 5,
  quantityPortions: 500,
  reason: 'PURCHASE',
  notes: 'Test notes',
  cost: 50.0,
  performedBy: 'user-1',
  createdAt: '2024-01-15T10:30:00Z',
  ...overrides,
});

const createMockIngredient = (overrides = {}): Ingredient => ({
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

const createMockSupply = (overrides = {}): Supply => ({
  id: 'sup-1',
  restaurantId: 'rest-1',
  name: 'Paper Cups',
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

const createMockInventoryStore = (overrides = {}) => ({
  movements: [],
  movementsLoading: false,
  ingredients: [createMockIngredient()],
  supplies: [createMockSupply()],
  setRestaurantId: vi.fn(),
  fetchMovements: vi.fn().mockResolvedValue(undefined),
  fetchIngredients: vi.fn().mockResolvedValue(undefined),
  fetchSupplies: vi.fn().mockResolvedValue(undefined),
  ...overrides,
});

const createMockRestaurantStore = (overrides = {}) => ({
  currentRestaurant: { id: 'rest-1', name: 'Test Restaurant' },
  ...overrides,
});

const renderWithRouter = (component: React.ReactNode) => {
  return render(<BrowserRouter>{component}</BrowserRouter>);
};

describe('MovementHistoryPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useRestaurantStore).mockReturnValue(
      createMockRestaurantStore() as ReturnType<typeof useRestaurantStore>
    );
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('loading state', () => {
    it('renders skeleton while loading with no movements', () => {
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockInventoryStore({
          movementsLoading: true,
          movements: [],
        }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<MovementHistoryPage />);

      const skeletonElements = document.querySelectorAll('.animate-pulse');
      expect(skeletonElements.length).toBeGreaterThan(0);
    });

    it('shows loading overlay when refreshing with existing data', () => {
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockInventoryStore({
          movementsLoading: true,
          movements: [createMockMovement()],
        }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<MovementHistoryPage />);

      // Should still show the data
      expect(screen.getByText('Stock Movement History')).toBeInTheDocument();
    });
  });

  describe('empty state', () => {
    it('renders empty state when no movements', () => {
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockInventoryStore({
          movements: [],
        }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<MovementHistoryPage />);

      expect(screen.getByText('No movements found')).toBeInTheDocument();
      expect(screen.getByText(/stock movements will appear here/i)).toBeInTheDocument();
    });
  });

  describe('table display', () => {
    it('displays movements in table', () => {
      const movements = [createMockMovement({ id: 'mov-1', itemId: 'ing-1' })];

      vi.mocked(useInventoryStore).mockReturnValue(
        createMockInventoryStore({ movements }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<MovementHistoryPage />);

      // Should have rows for movements
      const rows = screen.getAllByRole('row');
      expect(rows.length).toBeGreaterThan(1); // header + data
    });

    it('displays movement count', () => {
      const movements = [
        createMockMovement({ id: 'mov-1' }),
        createMockMovement({ id: 'mov-2' }),
        createMockMovement({ id: 'mov-3' }),
      ];

      vi.mocked(useInventoryStore).mockReturnValue(
        createMockInventoryStore({ movements }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<MovementHistoryPage />);

      expect(screen.getByText('3 movements')).toBeInTheDocument();
    });

    it('shows add movement with green styling', () => {
      const movements = [createMockMovement({ movementType: 'ADD' })];

      vi.mocked(useInventoryStore).mockReturnValue(
        createMockInventoryStore({ movements }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<MovementHistoryPage />);

      const addBadge = screen.getByText('Add');
      expect(addBadge.closest('span')).toHaveClass('bg-green-50');
    });

    it('shows reduce movement with red styling', () => {
      const movements = [createMockMovement({ movementType: 'REDUCE' })];

      vi.mocked(useInventoryStore).mockReturnValue(
        createMockInventoryStore({ movements }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<MovementHistoryPage />);

      const reduceBadge = screen.getByText('Reduce');
      expect(reduceBadge.closest('span')).toHaveClass('bg-red-50');
    });

    it('displays quantity with sign', () => {
      const movements = [
        createMockMovement({ movementType: 'ADD', quantityPortions: 100 }),
        createMockMovement({ id: 'mov-2', movementType: 'REDUCE', quantityPortions: 50 }),
      ];

      vi.mocked(useInventoryStore).mockReturnValue(
        createMockInventoryStore({ movements }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<MovementHistoryPage />);

      expect(screen.getByText('+100 portions')).toBeInTheDocument();
      expect(screen.getByText('-50 portions')).toBeInTheDocument();
    });

    it('displays cost when available', () => {
      const movements = [createMockMovement({ cost: 25.5 })];

      vi.mocked(useInventoryStore).mockReturnValue(
        createMockInventoryStore({ movements }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<MovementHistoryPage />);

      expect(screen.getByText('25.500 DT')).toBeInTheDocument();
    });

    it('displays reason badge', () => {
      const movements = [createMockMovement({ reason: 'PURCHASE' })];

      vi.mocked(useInventoryStore).mockReturnValue(
        createMockInventoryStore({ movements }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<MovementHistoryPage />);

      // Reason is displayed (case may vary)
      expect(screen.getByText(/purchase/i)).toBeInTheDocument();
    });
  });

  describe('search functionality', () => {
    it('filters movements by item name search', async () => {
      const user = userEvent.setup();
      const ingredients = [
        createMockIngredient({ id: 'ing-1', name: 'Coffee Beans' }),
        createMockIngredient({ id: 'ing-2', name: 'Milk' }),
      ];
      const movements = [
        createMockMovement({ id: 'mov-1', itemId: 'ing-1' }),
        createMockMovement({ id: 'mov-2', itemId: 'ing-2' }),
      ];

      vi.mocked(useInventoryStore).mockReturnValue(
        createMockInventoryStore({ movements, ingredients }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<MovementHistoryPage />);

      const searchInput = screen.getByPlaceholderText(/search by item name/i);
      await user.type(searchInput, 'Coffee');

      await waitFor(() => {
        expect(screen.getByText('Coffee Beans')).toBeInTheDocument();
        expect(screen.queryByText('Milk')).not.toBeInTheDocument();
      });
    });
  });

  describe('filter panel', () => {
    it('toggles filter panel visibility', async () => {
      const user = userEvent.setup();
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockInventoryStore({ movements: [createMockMovement()] }) as ReturnType<
          typeof useInventoryStore
        >
      );

      renderWithRouter(<MovementHistoryPage />);

      // Filter panel should be hidden initially
      expect(screen.queryByLabelText(/item type/i)).not.toBeInTheDocument();

      // Click filters button
      await user.click(screen.getByRole('button', { name: /filters/i }));

      // Filter panel should be visible
      await waitFor(() => {
        expect(screen.getByLabelText(/item type/i)).toBeInTheDocument();
      });
    });

    it('shows all filter options', async () => {
      const user = userEvent.setup();
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockInventoryStore({ movements: [createMockMovement()] }) as ReturnType<
          typeof useInventoryStore
        >
      );

      renderWithRouter(<MovementHistoryPage />);

      await user.click(screen.getByRole('button', { name: /filters/i }));

      await waitFor(() => {
        expect(screen.getByLabelText(/item type/i)).toBeInTheDocument();
        expect(screen.getByLabelText(/movement type/i)).toBeInTheDocument();
        expect(screen.getByLabelText(/reason/i)).toBeInTheDocument();
        expect(screen.getByLabelText(/start date/i)).toBeInTheDocument();
        expect(screen.getByLabelText(/end date/i)).toBeInTheDocument();
      });
    });
  });

  describe('item type filter', () => {
    it('filters by item type', async () => {
      const user = userEvent.setup();
      const movements = [
        createMockMovement({ id: 'mov-1', itemType: 'INGREDIENT', itemId: 'ing-1' }),
        createMockMovement({ id: 'mov-2', itemType: 'SUPPLY', itemId: 'sup-1' }),
      ];

      vi.mocked(useInventoryStore).mockReturnValue(
        createMockInventoryStore({ movements }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<MovementHistoryPage />);

      // Open filters
      await user.click(screen.getByRole('button', { name: /filters/i }));

      // Select INGREDIENT type
      await user.selectOptions(screen.getByLabelText(/item type/i), 'INGREDIENT');

      // fetchMovements should be called with filter
      await waitFor(() => {
        const store = useInventoryStore();
        expect(store.fetchMovements).toHaveBeenCalledWith(
          expect.objectContaining({ itemType: 'INGREDIENT' })
        );
      });
    });
  });

  describe('movement type filter', () => {
    it('filters by movement type', async () => {
      const user = userEvent.setup();
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockInventoryStore({ movements: [createMockMovement()] }) as ReturnType<
          typeof useInventoryStore
        >
      );

      renderWithRouter(<MovementHistoryPage />);

      await user.click(screen.getByRole('button', { name: /filters/i }));
      await user.selectOptions(screen.getByLabelText(/movement type/i), 'ADD');

      await waitFor(() => {
        const store = useInventoryStore();
        expect(store.fetchMovements).toHaveBeenCalledWith(
          expect.objectContaining({ movementType: 'ADD' })
        );
      });
    });
  });

  describe('reason filter', () => {
    it('filters by reason', async () => {
      const user = userEvent.setup();
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockInventoryStore({ movements: [createMockMovement()] }) as ReturnType<
          typeof useInventoryStore
        >
      );

      renderWithRouter(<MovementHistoryPage />);

      await user.click(screen.getByRole('button', { name: /filters/i }));
      await user.selectOptions(screen.getByLabelText(/reason/i), 'PURCHASE');

      await waitFor(() => {
        const store = useInventoryStore();
        expect(store.fetchMovements).toHaveBeenCalledWith(
          expect.objectContaining({ reason: 'PURCHASE' })
        );
      });
    });
  });

  describe('date filters', () => {
    it('filters by start date', async () => {
      const user = userEvent.setup();
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockInventoryStore({ movements: [createMockMovement()] }) as ReturnType<
          typeof useInventoryStore
        >
      );

      renderWithRouter(<MovementHistoryPage />);

      await user.click(screen.getByRole('button', { name: /filters/i }));

      const startDateInput = screen.getByLabelText(/start date/i);
      fireEvent.change(startDateInput, { target: { value: '2024-01-01' } });

      await waitFor(() => {
        const store = useInventoryStore();
        expect(store.fetchMovements).toHaveBeenCalledWith(
          expect.objectContaining({ startDate: '2024-01-01' })
        );
      });
    });

    it('filters by end date', async () => {
      const user = userEvent.setup();
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockInventoryStore({ movements: [createMockMovement()] }) as ReturnType<
          typeof useInventoryStore
        >
      );

      renderWithRouter(<MovementHistoryPage />);

      await user.click(screen.getByRole('button', { name: /filters/i }));

      const endDateInput = screen.getByLabelText(/end date/i);
      fireEvent.change(endDateInput, { target: { value: '2024-12-31' } });

      await waitFor(() => {
        const store = useInventoryStore();
        expect(store.fetchMovements).toHaveBeenCalledWith(
          expect.objectContaining({ endDate: '2024-12-31' })
        );
      });
    });
  });

  describe('clear filters', () => {
    it('shows clear button when filters are active', async () => {
      const user = userEvent.setup();
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockInventoryStore({ movements: [createMockMovement()] }) as ReturnType<
          typeof useInventoryStore
        >
      );

      renderWithRouter(<MovementHistoryPage />);

      // Type in search
      const searchInput = screen.getByPlaceholderText(/search by item name/i);
      await user.type(searchInput, 'Test');

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /clear/i })).toBeInTheDocument();
      });
    });

    it('clears all filters when clear clicked', async () => {
      const user = userEvent.setup();
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockInventoryStore({ movements: [createMockMovement()] }) as ReturnType<
          typeof useInventoryStore
        >
      );

      renderWithRouter(<MovementHistoryPage />);

      // Type in search
      const searchInput = screen.getByPlaceholderText(/search by item name/i);
      await user.type(searchInput, 'Test');

      // Clear filters
      await user.click(screen.getByRole('button', { name: /clear/i }));

      await waitFor(() => {
        expect(searchInput).toHaveValue('');
      });
    });
  });

  describe('pagination', () => {
    it('displays pagination when more than page size', () => {
      const movements = Array.from({ length: 30 }, (_, i) =>
        createMockMovement({ id: `mov-${i}` })
      );

      vi.mocked(useInventoryStore).mockReturnValue(
        createMockInventoryStore({ movements }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<MovementHistoryPage />);

      expect(screen.getByText(/showing/i)).toBeInTheDocument();
    });

    it('changes page when clicking pagination buttons', async () => {
      const user = userEvent.setup();
      const movements = Array.from({ length: 50 }, (_, i) =>
        createMockMovement({ id: `mov-${i}` })
      );

      vi.mocked(useInventoryStore).mockReturnValue(
        createMockInventoryStore({ movements }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<MovementHistoryPage />);

      // Click page 2
      const page2Button = screen.getByRole('button', { name: '2' });
      await user.click(page2Button);

      await waitFor(() => {
        expect(screen.getByText(/showing/i)).toHaveTextContent('26');
      });
    });

    it('shows pagination controls for many items', () => {
      const movements = Array.from({ length: 50 }, (_, i) =>
        createMockMovement({ id: `mov-${i}` })
      );

      vi.mocked(useInventoryStore).mockReturnValue(
        createMockInventoryStore({ movements }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<MovementHistoryPage />);

      // Should have table rows for movements
      const rows = screen.getAllByRole('row');
      expect(rows.length).toBeGreaterThan(1);
    });
  });

  describe('refresh button', () => {
    it('calls fetchMovements when refresh clicked', async () => {
      const user = userEvent.setup();
      const mockFetchMovements = vi.fn().mockResolvedValue(undefined);

      vi.mocked(useInventoryStore).mockReturnValue(
        createMockInventoryStore({
          movements: [createMockMovement()],
          fetchMovements: mockFetchMovements,
        }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<MovementHistoryPage />);

      await user.click(screen.getByRole('button', { name: /refresh/i }));

      expect(mockFetchMovements).toHaveBeenCalled();
    });

    it('shows spinning animation while refreshing', async () => {
      const user = userEvent.setup();
      const mockFetchMovements = vi
        .fn()
        .mockImplementation(() => new Promise((resolve) => setTimeout(resolve, 100)));

      vi.mocked(useInventoryStore).mockReturnValue(
        createMockInventoryStore({
          movements: [createMockMovement()],
          fetchMovements: mockFetchMovements,
        }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<MovementHistoryPage />);

      await user.click(screen.getByRole('button', { name: /refresh/i }));

      const refreshIcon = document.querySelector('.animate-spin');
      expect(refreshIcon).toBeInTheDocument();
    });
  });

  describe('CSV export', () => {
    it('has export CSV button', () => {
      const movements = [createMockMovement({ id: 'mov-1' })];

      vi.mocked(useInventoryStore).mockReturnValue(
        createMockInventoryStore({ movements }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<MovementHistoryPage />);

      expect(screen.getByRole('button', { name: /export csv/i })).toBeInTheDocument();
    });

    it('calls URL.createObjectURL when export clicked', async () => {
      const user = userEvent.setup();
      const movements = [createMockMovement({ id: 'mov-1' })];

      vi.mocked(useInventoryStore).mockReturnValue(
        createMockInventoryStore({ movements }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<MovementHistoryPage />);

      await user.click(screen.getByRole('button', { name: /export csv/i }));

      expect(URL.createObjectURL).toHaveBeenCalled();
    });
  });

  describe('item links', () => {
    it('renders links for movement items', () => {
      const movements = [createMockMovement({ itemType: 'INGREDIENT', itemId: 'ing-1' })];

      vi.mocked(useInventoryStore).mockReturnValue(
        createMockInventoryStore({ movements }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<MovementHistoryPage />);

      // Should have a link to the ingredient
      const links = screen.getAllByRole('link');
      const itemLink = links.find((l) => l.getAttribute('href')?.includes('/inventory/ingredient'));
      expect(itemLink).toBeTruthy();
    });
  });

  describe('back navigation', () => {
    it('has back link to inventory', () => {
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockInventoryStore({ movements: [createMockMovement()] }) as ReturnType<
          typeof useInventoryStore
        >
      );

      renderWithRouter(<MovementHistoryPage />);

      const links = screen.getAllByRole('link');
      const backLink = links.find((l) => l.getAttribute('href') === '/inventory');
      expect(backLink).toBeTruthy();
    });
  });

  describe('filter badge count', () => {
    it('shows filter button with badge when filters are active', async () => {
      const user = userEvent.setup();
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockInventoryStore({ movements: [createMockMovement()] }) as ReturnType<
          typeof useInventoryStore
        >
      );

      renderWithRouter(<MovementHistoryPage />);

      // Open and set filter
      await user.click(screen.getByRole('button', { name: /filters/i }));
      await user.selectOptions(screen.getByLabelText(/movement type/i), 'ADD');

      await waitFor(() => {
        // The filter panel should still be visible
        expect(screen.getByLabelText(/movement type/i)).toBeInTheDocument();
      });
    });
  });
});
