import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BrowserRouter } from 'react-router-dom';
import { InventoryDashboardPage } from './InventoryDashboardPage';
import { useInventoryStore } from '@/store/inventoryStore';
import { useRestaurantStore } from '@/store/restaurantStore';
import type { Ingredient, Supply, StockMovement, StockAlerts } from '@/types/inventory';

// Mock the stores
vi.mock('@/store/inventoryStore');
vi.mock('@/store/restaurantStore');

// Test utilities
const mockIngredient = (overrides: Partial<Ingredient> = {}): Ingredient => ({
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
  costPerUnit: 0,
  createdAt: '2024-01-01T00:00:00Z',
  updatedAt: '2024-01-01T00:00:00Z',
  ...overrides,
});

const mockSupply = (overrides: Partial<Supply> = {}): Supply => ({
  id: 'sup-1',
  restaurantId: 'rest-1',
  name: 'Paper Cups',
  category: 'CUPS',
  unit: 'box',
  itemsPerUnit: 100,
  currentBoxes: 10,
  minimumAlertBoxes: 5,
  stockStatus: 'IN_STOCK',
  isActive: true,
  costPerUnit: 0,
  createdAt: '2024-01-01T00:00:00Z',
  updatedAt: '2024-01-01T00:00:00Z',
  ...overrides,
});

const mockMovement = (overrides: Partial<StockMovement> = {}): StockMovement => ({
  id: 'mov-1',
  restaurantId: 'rest-1',
  itemType: 'INGREDIENT',
  itemId: 'ing-1',
  itemName: 'Coffee Beans',
  movementType: 'ADD',
  quantityPortions: 100,
  reason: 'PURCHASE',
  notes: '',
  createdAt: '2024-01-15T10:00:00Z',
  ...overrides,
});

const createMockStore = (overrides = {}) => ({
  ingredients: [],
  ingredientsLoading: false,
  supplies: [],
  suppliesLoading: false,
  alerts: null,
  alertsLoading: false,
  movements: [],
  movementsLoading: false,
  dashboard: null,
  dashboardLoading: false,
  error: null,
  setRestaurantId: vi.fn(),
  fetchIngredients: vi.fn().mockResolvedValue(undefined),
  fetchSupplies: vi.fn().mockResolvedValue(undefined),
  fetchAlerts: vi.fn().mockResolvedValue(undefined),
  fetchMovements: vi.fn().mockResolvedValue(undefined),
  fetchDashboard: vi.fn().mockResolvedValue(undefined),
  clearError: vi.fn(),
  ...overrides,
});

const renderWithRouter = (component: React.ReactNode) => {
  return render(<BrowserRouter>{component}</BrowserRouter>);
};

describe('InventoryDashboardPage', () => {
  beforeEach(() => {
    vi.mocked(useRestaurantStore).mockReturnValue({
      currentRestaurant: { id: 'rest-1', name: 'Test Restaurant' },
    } as ReturnType<typeof useRestaurantStore>);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('loading state', () => {
    it('renders skeleton while loading', () => {
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({
          dashboardLoading: true,
          ingredientsLoading: true,
        }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<InventoryDashboardPage />);

      expect(screen.getByTestId('dashboard-skeleton')).toBeInTheDocument();
    });

    it('does not show skeleton when data is loaded', () => {
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({
          dashboard: { summary: {} },
          ingredients: [mockIngredient()],
        }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<InventoryDashboardPage />);

      expect(screen.queryByTestId('dashboard-skeleton')).not.toBeInTheDocument();
    });
  });

  describe('header', () => {
    it('renders page title and description', () => {
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({
          dashboard: { summary: {} },
        }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<InventoryDashboardPage />);

      expect(screen.getByText('Inventory Dashboard')).toBeInTheDocument();
      expect(
        screen.getByText('Monitor stock levels and manage your inventory')
      ).toBeInTheDocument();
    });

    it('renders refresh button', () => {
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({
          dashboard: { summary: {} },
        }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<InventoryDashboardPage />);

      expect(screen.getByRole('button', { name: /refresh/i })).toBeInTheDocument();
    });

    it('calls refresh functions when refresh button is clicked', async () => {
      const mockFetchIngredients = vi.fn().mockResolvedValue(undefined);
      const mockFetchSupplies = vi.fn().mockResolvedValue(undefined);
      const mockFetchAlerts = vi.fn().mockResolvedValue(undefined);
      const mockFetchMovements = vi.fn().mockResolvedValue(undefined);
      const mockFetchDashboard = vi.fn().mockResolvedValue(undefined);
      const mockClearError = vi.fn();

      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({
          dashboard: { summary: {} },
          fetchIngredients: mockFetchIngredients,
          fetchSupplies: mockFetchSupplies,
          fetchAlerts: mockFetchAlerts,
          fetchMovements: mockFetchMovements,
          fetchDashboard: mockFetchDashboard,
          clearError: mockClearError,
        }) as ReturnType<typeof useInventoryStore>
      );

      const user = userEvent.setup();
      renderWithRouter(<InventoryDashboardPage />);

      await user.click(screen.getByRole('button', { name: /refresh/i }));

      await waitFor(() => {
        expect(mockClearError).toHaveBeenCalled();
        expect(mockFetchDashboard).toHaveBeenCalled();
        expect(mockFetchIngredients).toHaveBeenCalled();
        expect(mockFetchSupplies).toHaveBeenCalled();
        expect(mockFetchAlerts).toHaveBeenCalled();
        expect(mockFetchMovements).toHaveBeenCalledWith({ limit: 10 });
      });
    });
  });

  describe('statistics cards', () => {
    it('displays total ingredients count', () => {
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({
          dashboard: { summary: { totalIngredients: 15 } },
          ingredients: Array(15).fill(mockIngredient()),
        }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<InventoryDashboardPage />);

      expect(screen.getByText('Total Ingredients')).toBeInTheDocument();
      expect(screen.getByText('15')).toBeInTheDocument();
    });

    it('displays total supplies count', () => {
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({
          dashboard: { summary: { totalSupplies: 8 } },
          supplies: Array(8).fill(mockSupply()),
        }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<InventoryDashboardPage />);

      expect(screen.getByText('Total Supplies')).toBeInTheDocument();
      expect(screen.getByText('8')).toBeInTheDocument();
    });

    it('displays low stock count', () => {
      const lowStockIngredient = mockIngredient({ stockStatus: 'LOW_STOCK' });
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({
          dashboard: { summary: { lowStockCount: 3 } },
          ingredients: [lowStockIngredient, lowStockIngredient, lowStockIngredient],
        }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<InventoryDashboardPage />);

      expect(screen.getByText('Low Stock Items')).toBeInTheDocument();
    });

    it('displays out of stock count', () => {
      const outOfStockIngredient = mockIngredient({ stockStatus: 'OUT_OF_STOCK' });
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({
          dashboard: { summary: { outOfStockCount: 2 } },
          ingredients: [outOfStockIngredient, outOfStockIngredient],
        }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<InventoryDashboardPage />);

      expect(screen.getByText('Out of Stock')).toBeInTheDocument();
    });
  });

  describe('alerts section', () => {
    it('displays critical alerts when present', () => {
      const alerts: StockAlerts = {
        critical: [
          {
            id: 'ing-1',
            name: 'Coffee Beans',
            category: 'COFFEE',
            currentPortions: 0,
            minimumPortions: 200,
            currentUnits: 0,
            purchaseUnit: 'Bag',
            affectedItems: ['Espresso', 'Latte'],
          },
        ],
        low: [],
        summary: { totalCritical: 1, totalLow: 0 },
      };

      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({
          dashboard: { summary: {} },
          ingredients: [mockIngredient({ stockStatus: 'OUT_OF_STOCK' })],
          alerts,
        }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<InventoryDashboardPage />);

      // Check for the alert section header (contains count)
      expect(screen.getByText(/out of stock.*\(1\)/i)).toBeInTheDocument();
      expect(screen.getByText('Coffee Beans')).toBeInTheDocument();
    });

    it('displays low stock warnings when present', () => {
      const alerts: StockAlerts = {
        critical: [],
        low: [
          {
            id: 'ing-2',
            name: 'Whole Milk',
            category: 'MILK',
            currentPortions: 50,
            minimumPortions: 100,
            currentUnits: 0,
            purchaseUnit: 'Gallon',
            affectedItems: [],
          },
        ],
        summary: { totalCritical: 0, totalLow: 1 },
      };

      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({
          dashboard: { summary: {} },
          ingredients: [mockIngredient({ name: 'Whole Milk', stockStatus: 'LOW_STOCK' })],
          alerts,
        }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<InventoryDashboardPage />);

      // Check for the alert section header (contains count)
      expect(screen.getByText(/low stock.*\(1\)/i)).toBeInTheDocument();
      expect(screen.getByText('Whole Milk')).toBeInTheDocument();
    });

    it('displays "All Stock Levels OK" when no alerts', () => {
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({
          dashboard: { summary: {} },
          ingredients: [mockIngredient()],
          alerts: { critical: [], low: [] },
        }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<InventoryDashboardPage />);

      expect(screen.getByText('All Stock Levels OK')).toBeInTheDocument();
    });
  });

  describe('quick actions', () => {
    it('renders all quick action buttons', () => {
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({
          dashboard: { summary: {} },
        }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<InventoryDashboardPage />);

      expect(screen.getByText('Quick Actions')).toBeInTheDocument();
      expect(screen.getByText('Add Ingredient')).toBeInTheDocument();
      expect(screen.getByText('Add Supply')).toBeInTheDocument();
      expect(screen.getByText('Receive Stock')).toBeInTheDocument();
      expect(screen.getByText('View History')).toBeInTheDocument();
    });

    it('quick action links have correct hrefs', () => {
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({
          dashboard: { summary: {} },
        }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<InventoryDashboardPage />);

      expect(screen.getByText('Add Ingredient').closest('a')).toHaveAttribute(
        'href',
        '/inventory/ingredients/new'
      );
      expect(screen.getByText('Add Supply').closest('a')).toHaveAttribute(
        'href',
        '/inventory/supplies/new'
      );
    });
  });

  describe('recent movements', () => {
    it('displays recent stock movements', () => {
      const movements = [
        mockMovement({ itemName: 'Coffee Beans', movementType: 'ADD' }),
        mockMovement({
          id: 'mov-2',
          itemName: 'Whole Milk',
          movementType: 'REDUCE',
          reason: 'WASTE',
        }),
      ];

      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({
          dashboard: { summary: {} },
          movements,
        }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<InventoryDashboardPage />);

      expect(screen.getByText('Recent Stock Movements')).toBeInTheDocument();
      expect(screen.getByText('Coffee Beans')).toBeInTheDocument();
      expect(screen.getByText('Whole Milk')).toBeInTheDocument();
    });

    it('displays empty state when no movements', () => {
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({
          dashboard: { summary: {} },
          movements: [],
        }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<InventoryDashboardPage />);

      expect(screen.getByText('No recent stock movements')).toBeInTheDocument();
    });

    it('displays "View All" link', () => {
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({
          dashboard: { summary: {} },
          movements: [mockMovement()],
        }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<InventoryDashboardPage />);

      const viewAllLinks = screen.getAllByRole('link', { name: /view all/i });
      const viewAllLink = viewAllLinks.find(
        (l) => l.getAttribute('href') === '/inventory/movements'
      );
      expect(viewAllLink).toBeInTheDocument();
      expect(viewAllLink).toHaveAttribute('href', '/inventory/movements');
    });

    it('shows loading spinner while movements are loading', () => {
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({
          dashboard: { summary: {} },
          movementsLoading: true,
        }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<InventoryDashboardPage />);

      // Movements section should show loading state
      expect(screen.getByText('Recent Stock Movements')).toBeInTheDocument();
    });
  });

  describe('category overview', () => {
    it('displays ingredient categories', () => {
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({
          dashboard: { summary: {} },
          ingredients: [
            mockIngredient({ category: 'COFFEE' }),
            mockIngredient({ id: 'ing-2', category: 'MILK' }),
          ],
        }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<InventoryDashboardPage />);

      expect(screen.getByText('Ingredients by Category')).toBeInTheDocument();
      expect(screen.getByText('COFFEE')).toBeInTheDocument();
      expect(screen.getByText('MILK')).toBeInTheDocument();
    });

    it('shows items needing attention in category', () => {
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({
          dashboard: { summary: {} },
          ingredients: [mockIngredient({ category: 'COFFEE', stockStatus: 'LOW_STOCK' })],
        }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<InventoryDashboardPage />);

      expect(screen.getByText(/need attention/i)).toBeInTheDocument();
    });

    it('shows "All stocked" for healthy categories', () => {
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({
          dashboard: { summary: {} },
          ingredients: [mockIngredient({ category: 'COFFEE', stockStatus: 'IN_STOCK' })],
        }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<InventoryDashboardPage />);

      expect(screen.getByText('All stocked')).toBeInTheDocument();
    });
  });

  describe('error handling', () => {
    it('displays error alert when error exists', () => {
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({
          dashboard: { summary: {} },
          error: 'Failed to load inventory data',
        }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<InventoryDashboardPage />);

      expect(screen.getByText('Failed to load inventory data')).toBeInTheDocument();
    });

    it('does not display error alert when no error', () => {
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({
          dashboard: { summary: {} },
          error: null,
        }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<InventoryDashboardPage />);

      expect(screen.queryByText('Failed to load inventory data')).not.toBeInTheDocument();
    });
  });

  describe('data fetching', () => {
    it('fetches data on mount when restaurant is set', () => {
      const mockFetchDashboard = vi.fn().mockResolvedValue(undefined);
      const mockFetchIngredients = vi.fn().mockResolvedValue(undefined);
      const mockFetchSupplies = vi.fn().mockResolvedValue(undefined);
      const mockFetchAlerts = vi.fn().mockResolvedValue(undefined);
      const mockFetchMovements = vi.fn().mockResolvedValue(undefined);
      const mockSetRestaurantId = vi.fn();

      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({
          dashboard: { summary: {} },
          setRestaurantId: mockSetRestaurantId,
          fetchDashboard: mockFetchDashboard,
          fetchIngredients: mockFetchIngredients,
          fetchSupplies: mockFetchSupplies,
          fetchAlerts: mockFetchAlerts,
          fetchMovements: mockFetchMovements,
        }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<InventoryDashboardPage />);

      expect(mockSetRestaurantId).toHaveBeenCalledWith('rest-1');
      expect(mockFetchDashboard).toHaveBeenCalled();
      expect(mockFetchIngredients).toHaveBeenCalled();
      expect(mockFetchSupplies).toHaveBeenCalled();
      expect(mockFetchAlerts).toHaveBeenCalled();
      expect(mockFetchMovements).toHaveBeenCalledWith({ limit: 10 });
    });

    it('does not fetch data when no restaurant is set', () => {
      vi.mocked(useRestaurantStore).mockReturnValue({
        currentRestaurant: null,
      } as ReturnType<typeof useRestaurantStore>);

      const mockFetchDashboard = vi.fn();
      vi.mocked(useInventoryStore).mockReturnValue(
        createMockStore({
          fetchDashboard: mockFetchDashboard,
        }) as ReturnType<typeof useInventoryStore>
      );

      renderWithRouter(<InventoryDashboardPage />);

      expect(mockFetchDashboard).not.toHaveBeenCalled();
    });
  });
});
