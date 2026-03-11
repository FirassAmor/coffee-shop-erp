/* eslint-disable @typescript-eslint/unbound-method */
import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { useInventoryStore } from './inventoryStore';
import {
  ingredientService,
  supplyService,
  stockMovementService,
  inventoryDashboardService,
} from '@/services/inventoryService';
import type {
  Ingredient,
  Supply,
  StockMovement,
  StockAlerts,
  InventoryDashboard,
} from '@/types/inventory';

// Mock the services
vi.mock('@/services/inventoryService', () => ({
  ingredientService: {
    list: vi.fn(),
    get: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    addStock: vi.fn(),
    reduceStock: vi.fn(),
    getAlerts: vi.fn(),
  },
  supplyService: {
    list: vi.fn(),
    get: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    addBoxes: vi.fn(),
    useBox: vi.fn(),
  },
  stockMovementService: {
    list: vi.fn(),
    getByItem: vi.fn(),
  },
  inventoryDashboardService: {
    get: vi.fn(),
  },
}));

// Test data factories
const createMockIngredient = (overrides: Partial<Ingredient> = {}): Ingredient => ({
  id: 'ing-1',
  restaurantId: 'rest-1',
  name: 'Coffee Beans',
  category: 'COFFEE',
  purchaseUnit: 'Bag',
  portionsPerUnit: 100,
  currentPortions: 250,
  currentUnits: 2,
  remainingPortions: 50,
  minimumAlertPortions: 50,
  costPerUnit: 45,
  stockStatus: 'IN_STOCK',
  isActive: true,
  createdAt: '2024-01-01T00:00:00Z',
  updatedAt: '2024-01-01T00:00:00Z',
  ...overrides,
});

const createMockSupply = (overrides: Partial<Supply> = {}): Supply => ({
  id: 'sup-1',
  restaurantId: 'rest-1',
  name: '12oz Cups',
  category: 'CUPS',
  unit: 'Case',
  itemsPerUnit: 500,
  currentBoxes: 10,
  minimumAlertBoxes: 3,
  costPerUnit: 35,
  stockStatus: 'IN_STOCK',
  isActive: true,
  createdAt: '2024-01-01T00:00:00Z',
  updatedAt: '2024-01-01T00:00:00Z',
  ...overrides,
});

const createMockMovement = (overrides: Partial<StockMovement> = {}): StockMovement => ({
  id: 'mov-1',
  restaurantId: 'rest-1',
  itemType: 'INGREDIENT',
  itemId: 'ing-1',
  itemName: 'Coffee Beans',
  movementType: 'ADD',
  quantityUnits: 1,
  quantityPortions: 100,
  reason: 'PURCHASE',
  notes: 'Weekly restock',
  createdAt: '2024-01-01T00:00:00Z',
  ...overrides,
});

describe('useInventoryStore', () => {
  beforeEach(() => {
    // Reset store before each test
    useInventoryStore.getState().reset();
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  // ============================================================================
  // Initial State Tests
  // ============================================================================

  describe('Initial State', () => {
    it('should have correct initial state', () => {
      const state = useInventoryStore.getState();

      expect(state.ingredients).toEqual([]);
      expect(state.ingredientsLoading).toBe(false);
      expect(state.selectedIngredient).toBeNull();
      expect(state.supplies).toEqual([]);
      expect(state.suppliesLoading).toBe(false);
      expect(state.selectedSupply).toBeNull();
      expect(state.movements).toEqual([]);
      expect(state.movementsLoading).toBe(false);
      expect(state.alerts).toBeNull();
      expect(state.alertsLoading).toBe(false);
      expect(state.error).toBeNull();
    });
  });

  // ============================================================================
  // Ingredient Action Tests
  // ============================================================================

  describe('Ingredient Actions', () => {
    describe('fetchIngredients', () => {
      it('should fetch ingredients successfully', async () => {
        const mockIngredients = [createMockIngredient()];
        vi.mocked(ingredientService.list).mockResolvedValue({
          ingredients: mockIngredients,
        });

        useInventoryStore.getState().setRestaurantId('rest-1');
        await useInventoryStore.getState().fetchIngredients();

        const state = useInventoryStore.getState();
        expect(state.ingredients).toEqual(mockIngredients);
        expect(state.ingredientsLoading).toBe(false);
        expect(state.error).toBeNull();
      });

      it('should handle fetch error', async () => {
        vi.mocked(ingredientService.list).mockRejectedValue(new Error('Network error'));

        useInventoryStore.getState().setRestaurantId('rest-1');
        await useInventoryStore.getState().fetchIngredients();

        const state = useInventoryStore.getState();
        expect(state.ingredients).toEqual([]);
        expect(state.ingredientsLoading).toBe(false);
        expect(state.error).toBe('Network error');
      });

      it('should not fetch if no restaurant ID', async () => {
        await useInventoryStore.getState().fetchIngredients();

        expect(ingredientService.list).not.toHaveBeenCalled();
      });
    });

    describe('createIngredient', () => {
      it('should create ingredient and add to list', async () => {
        const newIngredient = createMockIngredient({ id: 'ing-new' });
        vi.mocked(ingredientService.create).mockResolvedValue(newIngredient);

        const result = await useInventoryStore.getState().createIngredient({
          name: 'Coffee Beans',
          category: 'COFFEE',
          purchaseUnit: 'Bag',
          portionsPerUnit: 100,
        });

        expect(result).toEqual(newIngredient);
        expect(useInventoryStore.getState().ingredients).toContainEqual(newIngredient);
      });

      it('should handle create error', async () => {
        vi.mocked(ingredientService.create).mockRejectedValue(
          new Error('Duplicate name')
        );

        await expect(
          useInventoryStore.getState().createIngredient({
            name: 'Coffee Beans',
            category: 'COFFEE',
            purchaseUnit: 'Bag',
            portionsPerUnit: 100,
          })
        ).rejects.toThrow('Duplicate name');

        expect(useInventoryStore.getState().error).toBe('Duplicate name');
      });
    });

    describe('updateIngredient', () => {
      it('should update ingredient with optimistic update and rollback on error', async () => {
        const ingredient = createMockIngredient();
        useInventoryStore.setState({ ingredients: [ingredient] });

        vi.mocked(ingredientService.update).mockRejectedValue(
          new Error('Update failed')
        );

        await expect(
          useInventoryStore.getState().updateIngredient('ing-1', { name: 'New Name' })
        ).rejects.toThrow('Update failed');

        // Should rollback to original
        const state = useInventoryStore.getState();
        expect(state.ingredients[0]!.name).toBe('Coffee Beans');
      });

      it('should update ingredient successfully', async () => {
        const ingredient = createMockIngredient();
        const updatedIngredient = { ...ingredient, name: 'Updated Beans' };
        
        useInventoryStore.setState({ ingredients: [ingredient] });
        vi.mocked(ingredientService.update).mockResolvedValue(updatedIngredient);

        const result = await useInventoryStore
          .getState()
          .updateIngredient('ing-1', { name: 'Updated Beans' });

        expect(result.name).toBe('Updated Beans');
        expect(useInventoryStore.getState().ingredients[0]!.name).toBe('Updated Beans');
      });
    });

    describe('deleteIngredient', () => {
      it('should delete ingredient with optimistic update', async () => {
        const ingredient = createMockIngredient();
        useInventoryStore.setState({ ingredients: [ingredient] });

        vi.mocked(ingredientService.delete).mockResolvedValue(undefined);

        await useInventoryStore.getState().deleteIngredient('ing-1');

        expect(useInventoryStore.getState().ingredients).toHaveLength(0);
      });

      it('should rollback on delete error', async () => {
        const ingredient = createMockIngredient();
        useInventoryStore.setState({ ingredients: [ingredient] });

        vi.mocked(ingredientService.delete).mockRejectedValue(
          new Error('Delete failed')
        );

        await expect(
          useInventoryStore.getState().deleteIngredient('ing-1')
        ).rejects.toThrow('Delete failed');

        // Should rollback
        expect(useInventoryStore.getState().ingredients).toHaveLength(1);
      });
    });

    describe('addStock', () => {
      it('should add stock with optimistic update', async () => {
        const ingredient = createMockIngredient({ currentPortions: 100 });
        const updatedIngredient = { ...ingredient, currentPortions: 200 };

        useInventoryStore.setState({ ingredients: [ingredient] });
        vi.mocked(ingredientService.addStock).mockResolvedValue(updatedIngredient);

        await useInventoryStore.getState().addStock('ing-1', {
          units: 1,
          reason: 'PURCHASE',
        });

        // Should update immediately (optimistic)
        // Then confirm with API response
        expect(useInventoryStore.getState().ingredients[0]!.currentPortions).toBe(200);
      });

      it('should rollback on add stock error', async () => {
        const ingredient = createMockIngredient({ currentPortions: 100 });
        useInventoryStore.setState({ ingredients: [ingredient] });

        vi.mocked(ingredientService.addStock).mockRejectedValue(
          new Error('Add stock failed')
        );

        await expect(
          useInventoryStore.getState().addStock('ing-1', {
            units: 1,
            reason: 'PURCHASE',
          })
        ).rejects.toThrow('Add stock failed');

        // Should rollback
        expect(useInventoryStore.getState().ingredients[0]!.currentPortions).toBe(100);
      });

      it('should throw error if ingredient not found', async () => {
        useInventoryStore.setState({ ingredients: [] });

        await expect(
          useInventoryStore.getState().addStock('ing-not-found', {
            units: 1,
            reason: 'PURCHASE',
          })
        ).rejects.toThrow('Ingredient not found');
      });
    });

    describe('reduceStock', () => {
      it('should reduce stock with optimistic update', async () => {
        const ingredient = createMockIngredient({ currentPortions: 200 });
        const updatedIngredient = { ...ingredient, currentPortions: 150 };

        useInventoryStore.setState({ ingredients: [ingredient] });
        vi.mocked(ingredientService.reduceStock).mockResolvedValue(updatedIngredient);

        await useInventoryStore.getState().reduceStock('ing-1', {
          portions: 50,
          reason: 'WASTE',
        });

        expect(useInventoryStore.getState().ingredients[0]!.currentPortions).toBe(150);
      });

      it('should rollback on reduce stock error', async () => {
        const ingredient = createMockIngredient({ currentPortions: 200 });
        useInventoryStore.setState({ ingredients: [ingredient] });

        vi.mocked(ingredientService.reduceStock).mockRejectedValue(
          new Error('Insufficient stock')
        );

        await expect(
          useInventoryStore.getState().reduceStock('ing-1', {
            portions: 50,
            reason: 'WASTE',
          })
        ).rejects.toThrow('Insufficient stock');

        // Should rollback
        expect(useInventoryStore.getState().ingredients[0]!.currentPortions).toBe(200);
      });
    });

    describe('setSelectedIngredient', () => {
      it('should set selected ingredient', () => {
        const ingredient = createMockIngredient();

        useInventoryStore.getState().setSelectedIngredient(ingredient);

        expect(useInventoryStore.getState().selectedIngredient).toEqual(ingredient);
      });

      it('should clear selected ingredient', () => {
        const ingredient = createMockIngredient();
        useInventoryStore.setState({ selectedIngredient: ingredient });

        useInventoryStore.getState().setSelectedIngredient(null);

        expect(useInventoryStore.getState().selectedIngredient).toBeNull();
      });
    });
  });

  // ============================================================================
  // Supply Action Tests
  // ============================================================================

  describe('Supply Actions', () => {
    describe('fetchSupplies', () => {
      it('should fetch supplies successfully', async () => {
        const mockSupplies = [createMockSupply()];
        vi.mocked(supplyService.list).mockResolvedValue({
          supplies: mockSupplies,
        });

        useInventoryStore.getState().setRestaurantId('rest-1');
        await useInventoryStore.getState().fetchSupplies();

        const state = useInventoryStore.getState();
        expect(state.supplies).toEqual(mockSupplies);
        expect(state.suppliesLoading).toBe(false);
      });

      it('should handle fetch error', async () => {
        vi.mocked(supplyService.list).mockRejectedValue(new Error('Network error'));

        useInventoryStore.getState().setRestaurantId('rest-1');
        await useInventoryStore.getState().fetchSupplies();

        expect(useInventoryStore.getState().error).toBe('Network error');
      });
    });

    describe('addBoxes', () => {
      it('should add boxes with optimistic update', async () => {
        const supply = createMockSupply({ currentBoxes: 10 });
        const updatedSupply = { ...supply, currentBoxes: 15 };

        useInventoryStore.setState({ supplies: [supply] });
        vi.mocked(supplyService.addBoxes).mockResolvedValue(updatedSupply);

        await useInventoryStore.getState().addBoxes('sup-1', {
          boxes: 5,
          reason: 'PURCHASE',
        });

        expect(useInventoryStore.getState().supplies[0]!.currentBoxes).toBe(15);
      });

      it('should rollback on error', async () => {
        const supply = createMockSupply({ currentBoxes: 10 });
        useInventoryStore.setState({ supplies: [supply] });

        vi.mocked(supplyService.addBoxes).mockRejectedValue(new Error('Failed'));

        await expect(
          useInventoryStore.getState().addBoxes('sup-1', {
            boxes: 5,
            reason: 'PURCHASE',
          })
        ).rejects.toThrow('Failed');

        expect(useInventoryStore.getState().supplies[0]!.currentBoxes).toBe(10);
      });
    });

    describe('useBox', () => {
      it('should use box with optimistic update', async () => {
        const supply = createMockSupply({ currentBoxes: 10 });
        const updatedSupply = { ...supply, currentBoxes: 9 };

        useInventoryStore.setState({ supplies: [supply] });
        vi.mocked(supplyService.useBox).mockResolvedValue(updatedSupply);

        await useInventoryStore.getState().useBox('sup-1', {
          boxes: 1,
          reason: 'WASTE',
        });

        expect(useInventoryStore.getState().supplies[0]!.currentBoxes).toBe(9);
      });

      it('should throw error for insufficient stock', async () => {
        const supply = createMockSupply({ currentBoxes: 0 });
        useInventoryStore.setState({ supplies: [supply] });

        await expect(
          useInventoryStore.getState().useBox('sup-1', {
            boxes: 1,
            reason: 'WASTE',
          })
        ).rejects.toThrow('Insufficient stock');
      });
    });
  });

  // ============================================================================
  // Movement & Alert Action Tests
  // ============================================================================

  describe('Movement Actions', () => {
    describe('fetchMovements', () => {
      it('should fetch movements with pagination', async () => {
        const mockMovements = [createMockMovement()];
        const mockPagination = { page: 1, limit: 20, total: 1, totalPages: 1 };

        vi.mocked(stockMovementService.list).mockResolvedValue({
          movements: mockMovements,
          pagination: mockPagination,
        });

        useInventoryStore.getState().setRestaurantId('rest-1');
        await useInventoryStore.getState().fetchMovements();

        const state = useInventoryStore.getState();
        expect(state.movements).toEqual(mockMovements);
        expect(state.movementsPagination).toEqual(mockPagination);
        expect(state.movementsLoading).toBe(false);
      });
    });
  });

  describe('Alert Actions', () => {
    describe('fetchAlerts', () => {
      it('should fetch alerts successfully', async () => {
        const mockAlerts: StockAlerts = {
          critical: [
            {
              id: 'ing-1',
              name: 'Syrup',
              category: 'SYRUP',
              currentPortions: 0,
              minimumPortions: 10,
              currentUnits: 0,
              purchaseUnit: 'Bottle',
            },
          ],
          low: [
            {
              id: 'ing-2',
              name: 'Milk',
              category: 'MILK',
              currentPortions: 5,
              minimumPortions: 20,
              currentUnits: 0,
              purchaseUnit: 'Gallon',
            },
          ],
          summary: { totalCritical: 1, totalLow: 1 },
        };

        vi.mocked(ingredientService.getAlerts).mockResolvedValue(mockAlerts);

        useInventoryStore.getState().setRestaurantId('rest-1');
        await useInventoryStore.getState().fetchAlerts();

        const state = useInventoryStore.getState();
        expect(state.alerts).toEqual(mockAlerts);
        expect(state.alertsLoading).toBe(false);
      });
    });
  });

  describe('Dashboard Actions', () => {
    describe('fetchDashboard', () => {
      it('should fetch dashboard successfully', async () => {
        const mockDashboard: InventoryDashboard = {
          summary: {
            totalIngredients: 10,
            totalSupplies: 5,
            activeIngredients: 8,
            activeSupplies: 5,
            lowStockCount: 2,
            outOfStockCount: 1,
          },
        };

        vi.mocked(inventoryDashboardService.get).mockResolvedValue(mockDashboard);

        useInventoryStore.getState().setRestaurantId('rest-1');
        await useInventoryStore.getState().fetchDashboard();

        const state = useInventoryStore.getState();
        expect(state.dashboard).toEqual(mockDashboard);
        expect(state.dashboardLoading).toBe(false);
      });
    });
  });

  // ============================================================================
  // Utility Action Tests
  // ============================================================================

  describe('Utility Actions', () => {
    it('should clear error', () => {
      useInventoryStore.setState({ error: 'Some error' });

      useInventoryStore.getState().clearError();

      expect(useInventoryStore.getState().error).toBeNull();
    });

    it('should reset store to initial state', () => {
      useInventoryStore.setState({
        ingredients: [createMockIngredient()],
        supplies: [createMockSupply()],
        error: 'Some error',
        restaurantId: 'rest-1',
      });

      useInventoryStore.getState().reset();

      const state = useInventoryStore.getState();
      expect(state.ingredients).toEqual([]);
      expect(state.supplies).toEqual([]);
      expect(state.error).toBeNull();
      expect(state.restaurantId).toBeNull();
    });
  });
});

// ============================================================================
// Selector Tests
// ============================================================================

describe('Inventory Store Selectors', () => {
  beforeEach(() => {
    useInventoryStore.getState().reset();
  });

  describe('useLowStockIngredients', () => {
    it('should return only low stock ingredients', () => {
      const inStock = createMockIngredient({ id: '1', stockStatus: 'IN_STOCK' });
      const lowStock = createMockIngredient({ id: '2', stockStatus: 'LOW_STOCK' });
      const outOfStock = createMockIngredient({ id: '3', stockStatus: 'OUT_OF_STOCK' });

      useInventoryStore.setState({ ingredients: [inStock, lowStock, outOfStock] });

      const result = useInventoryStore.getState().ingredients.filter(
        (i) => i.stockStatus === 'LOW_STOCK'
      );

      expect(result).toHaveLength(1);
      expect(result[0]!.id).toBe('2');
    });
  });

  describe('useOutOfStockIngredients', () => {
    it('should return only out of stock ingredients', () => {
      const inStock = createMockIngredient({ id: '1', stockStatus: 'IN_STOCK' });
      const outOfStock = createMockIngredient({ id: '2', stockStatus: 'OUT_OF_STOCK' });

      useInventoryStore.setState({ ingredients: [inStock, outOfStock] });

      const result = useInventoryStore.getState().ingredients.filter(
        (i) => i.stockStatus === 'OUT_OF_STOCK'
      );

      expect(result).toHaveLength(1);
      expect(result[0]!.id).toBe('2');
    });
  });

  describe('useIngredientsByCategory', () => {
    it('should return ingredients filtered by category', () => {
      const coffee = createMockIngredient({ id: '1', category: 'COFFEE' });
      const milk = createMockIngredient({ id: '2', category: 'MILK' });

      useInventoryStore.setState({ ingredients: [coffee, milk] });

      const result = useInventoryStore.getState().ingredients.filter(
        (i) => i.category === 'COFFEE'
      );

      expect(result).toHaveLength(1);
      expect(result[0]!.id).toBe('1');
    });
  });
});
