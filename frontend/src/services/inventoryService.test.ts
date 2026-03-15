/* eslint-disable @typescript-eslint/unbound-method */
import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import {
  ingredientService,
  supplyService,
  stockMovementService,
  inventoryDashboardService,
} from './inventoryService';
import api from './api';
import type {
  Ingredient,
  Supply,
  StockMovement,
  StockAlerts,
  InventoryDashboard,
} from '@/types/inventory';

// Mock the api module
vi.mock('./api', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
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

describe('ingredientService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('list', () => {
    it('should fetch ingredients with filters', async () => {
      const mockIngredients = [createMockIngredient()];
      vi.mocked(api.get).mockResolvedValue({
        data: { data: { ingredients: mockIngredients } },
      });

      const result = await ingredientService.list('rest-1', {
        category: 'COFFEE',
        search: 'beans',
      });

      expect(api.get).toHaveBeenCalledWith(
        expect.stringContaining('/inventory/ingredients')
      );
      expect(api.get).toHaveBeenCalledWith(
        expect.stringContaining('restaurantId=rest-1')
      );
      expect(api.get).toHaveBeenCalledWith(
        expect.stringContaining('category=COFFEE')
      );
      expect(api.get).toHaveBeenCalledWith(
        expect.stringContaining('search=beans')
      );
      expect(result.ingredients).toEqual(mockIngredients);
    });

    it('should fetch ingredients without filters', async () => {
      const mockIngredients = [createMockIngredient()];
      vi.mocked(api.get).mockResolvedValue({
        data: { data: { ingredients: mockIngredients } },
      });

      const result = await ingredientService.list('rest-1');

      expect(api.get).toHaveBeenCalledWith(
        expect.stringContaining('/inventory/ingredients')
      );
      expect(result.ingredients).toEqual(mockIngredients);
    });

    it('should handle lowStock filter', async () => {
      vi.mocked(api.get).mockResolvedValue({
        data: { data: { ingredients: [] } },
      });

      await ingredientService.list('rest-1', { lowStock: true });

      expect(api.get).toHaveBeenCalledWith(
        expect.stringContaining('lowStock=true')
      );
    });
  });

  describe('get', () => {
    it('should fetch a single ingredient', async () => {
      const mockIngredient = createMockIngredient();
      vi.mocked(api.get).mockResolvedValue({
        data: { data: mockIngredient },
      });

      const result = await ingredientService.get('ing-1');

      expect(api.get).toHaveBeenCalledWith('/inventory/ingredients/ing-1');
      expect(result).toEqual(mockIngredient);
    });
  });

  describe('create', () => {
    it('should create a new ingredient', async () => {
      const mockIngredient = createMockIngredient();
      vi.mocked(api.post).mockResolvedValue({
        data: { data: mockIngredient },
      });

      const result = await ingredientService.create({
        name: 'Coffee Beans',
        category: 'COFFEE',
        purchaseUnit: 'Bag',
        portionsPerUnit: 100,
      });

      expect(api.post).toHaveBeenCalledWith('/inventory/ingredients', {
        name: 'Coffee Beans',
        category: 'COFFEE',
        purchaseUnit: 'Bag',
        portionsPerUnit: 100,
      });
      expect(result).toEqual(mockIngredient);
    });
  });

  describe('update', () => {
    it('should update an ingredient', async () => {
      const mockIngredient = createMockIngredient({ name: 'Updated Beans' });
      vi.mocked(api.put).mockResolvedValue({
        data: { data: mockIngredient },
      });

      const result = await ingredientService.update('ing-1', {
        name: 'Updated Beans',
      });

      expect(api.put).toHaveBeenCalledWith('/inventory/ingredients/ing-1', {
        name: 'Updated Beans',
      });
      expect(result.name).toBe('Updated Beans');
    });
  });

  describe('delete', () => {
    it('should delete an ingredient', async () => {
      vi.mocked(api.delete).mockResolvedValue({ data: {} });

      await ingredientService.delete('ing-1');

      expect(api.delete).toHaveBeenCalledWith('/inventory/ingredients/ing-1');
    });
  });

  describe('addStock', () => {
    it('should add stock to an ingredient', async () => {
      const mockIngredient = createMockIngredient({ currentPortions: 350 });
      vi.mocked(api.post).mockResolvedValue({
        data: { data: mockIngredient },
      });

      const result = await ingredientService.addStock('ing-1', {
        units: 1,
        reason: 'PURCHASE',
        notes: 'Weekly restock',
        cost: 45,
      });

      expect(api.post).toHaveBeenCalledWith('/inventory/ingredients/ing-1/add-stock', {
        units: 1,
        reason: 'PURCHASE',
        notes: 'Weekly restock',
        cost: 45,
      });
      expect(result.currentPortions).toBe(350);
    });
  });

  describe('reduceStock', () => {
    it('should reduce stock from an ingredient', async () => {
      const mockIngredient = createMockIngredient({ currentPortions: 200 });
      vi.mocked(api.post).mockResolvedValue({
        data: { data: mockIngredient },
      });

      const result = await ingredientService.reduceStock('ing-1', {
        portions: 50,
        reason: 'WASTE',
        notes: 'Expired',
      });

      expect(api.post).toHaveBeenCalledWith(
        '/inventory/ingredients/ing-1/reduce-stock',
        {
          portions: 50,
          reason: 'WASTE',
          notes: 'Expired',
        }
      );
      expect(result.currentPortions).toBe(200);
    });
  });

  describe('getAlerts', () => {
    it('should fetch stock alerts', async () => {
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
        low: [],
        summary: { totalCritical: 1, totalLow: 0 },
      };
      vi.mocked(api.get).mockResolvedValue({
        data: { data: mockAlerts },
      });

      const result = await ingredientService.getAlerts('rest-1');

      expect(api.get).toHaveBeenCalledWith(
        '/inventory/ingredients/alerts?restaurantId=rest-1'
      );
      expect(result).toEqual(mockAlerts);
    });
  });
});

describe('supplyService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('list', () => {
    it('should fetch supplies with filters', async () => {
      const mockSupplies = [createMockSupply()];
      vi.mocked(api.get).mockResolvedValue({
        data: { data: { supplies: mockSupplies } },
      });

      const result = await supplyService.list('rest-1', {
        category: 'CUPS',
        search: 'cups',
      });

      expect(api.get).toHaveBeenCalledWith(
        expect.stringContaining('/inventory/supplies')
      );
      expect(api.get).toHaveBeenCalledWith(
        expect.stringContaining('category=CUPS')
      );
      expect(result.supplies).toEqual(mockSupplies);
    });
  });

  describe('get', () => {
    it('should fetch a single supply', async () => {
      const mockSupply = createMockSupply();
      vi.mocked(api.get).mockResolvedValue({
        data: { data: mockSupply },
      });

      const result = await supplyService.get('sup-1');

      expect(api.get).toHaveBeenCalledWith('/inventory/supplies/sup-1');
      expect(result).toEqual(mockSupply);
    });
  });

  describe('create', () => {
    it('should create a new supply', async () => {
      const mockSupply = createMockSupply();
      vi.mocked(api.post).mockResolvedValue({
        data: { data: mockSupply },
      });

      const result = await supplyService.create({
        name: '12oz Cups',
        category: 'CUPS',
        unit: 'Case',
      });

      expect(api.post).toHaveBeenCalledWith('/inventory/supplies', {
        name: '12oz Cups',
        category: 'CUPS',
        unit: 'Case',
      });
      expect(result).toEqual(mockSupply);
    });
  });

  describe('update', () => {
    it('should update a supply', async () => {
      const mockSupply = createMockSupply({ name: 'Updated Cups' });
      vi.mocked(api.put).mockResolvedValue({
        data: { data: mockSupply },
      });

      const result = await supplyService.update('sup-1', {
        name: 'Updated Cups',
      });

      expect(api.put).toHaveBeenCalledWith('/inventory/supplies/sup-1', {
        name: 'Updated Cups',
      });
      expect(result.name).toBe('Updated Cups');
    });
  });

  describe('delete', () => {
    it('should delete a supply', async () => {
      vi.mocked(api.delete).mockResolvedValue({ data: {} });

      await supplyService.delete('sup-1');

      expect(api.delete).toHaveBeenCalledWith('/inventory/supplies/sup-1');
    });
  });

  describe('addBoxes', () => {
    it('should add boxes to a supply', async () => {
      const mockSupply = createMockSupply({ currentBoxes: 15 });
      vi.mocked(api.post).mockResolvedValue({
        data: { data: mockSupply },
      });

      const result = await supplyService.addBoxes('sup-1', {
        boxes: 5,
        reason: 'PURCHASE',
      });

      expect(api.post).toHaveBeenCalledWith('/inventory/supplies/sup-1/add-boxes', {
        boxes: 5,
        reason: 'PURCHASE',
      });
      expect(result.currentBoxes).toBe(15);
    });
  });

  describe('useBox', () => {
    it('should use boxes from a supply', async () => {
      const mockSupply = createMockSupply({ currentBoxes: 9 });
      vi.mocked(api.post).mockResolvedValue({
        data: { data: mockSupply },
      });

      const result = await supplyService.useBox('sup-1', {
        boxes: 1,
        reason: 'WASTE',
      });

      expect(api.post).toHaveBeenCalledWith('/inventory/supplies/sup-1/use-box', {
        boxes: 1,
        reason: 'WASTE',
      });
      expect(result.currentBoxes).toBe(9);
    });
  });
});

describe('stockMovementService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('list', () => {
    it('should fetch movements with pagination', async () => {
      const mockMovements = [createMockMovement()];
      const mockPagination = { page: 1, limit: 20, total: 1, totalPages: 1 };

      vi.mocked(api.get).mockResolvedValue({
        data: {
          data: { movements: mockMovements, pagination: mockPagination },
        },
      });

      const result = await stockMovementService.list('rest-1', {
        page: 1,
        limit: 20,
      });

      expect(api.get).toHaveBeenCalledWith(
        expect.stringContaining('/inventory/movements')
      );
      expect(result.movements).toEqual(mockMovements);
      expect(result.pagination).toEqual(mockPagination);
    });

    it('should filter by itemType and movementType', async () => {
      vi.mocked(api.get).mockResolvedValue({
        data: {
          data: {
            movements: [],
            pagination: { page: 1, limit: 20, total: 0, totalPages: 0 },
          },
        },
      });

      await stockMovementService.list('rest-1', {
        itemType: 'INGREDIENT',
        movementType: 'ADD',
      });

      expect(api.get).toHaveBeenCalledWith(
        expect.stringContaining('itemType=INGREDIENT')
      );
      expect(api.get).toHaveBeenCalledWith(
        expect.stringContaining('movementType=ADD')
      );
    });
  });

  describe('getByItem', () => {
    it('should fetch movements for a specific item', async () => {
      const mockMovements = [createMockMovement()];
      vi.mocked(api.get).mockResolvedValue({
        data: { data: { movements: mockMovements } },
      });

      const result = await stockMovementService.getByItem(
        'INGREDIENT',
        'ing-1',
        50
      );

      expect(api.get).toHaveBeenCalledWith(
        '/inventory/movements/item/INGREDIENT/ing-1?limit=50'
      );
      expect(result).toEqual(mockMovements);
    });

    it('should use default limit of 20', async () => {
      vi.mocked(api.get).mockResolvedValue({
        data: { data: { movements: [] } },
      });

      await stockMovementService.getByItem('SUPPLY', 'sup-1');

      expect(api.get).toHaveBeenCalledWith(
        '/inventory/movements/item/SUPPLY/sup-1?limit=20'
      );
    });
  });
});

describe('inventoryDashboardService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('get', () => {
    it('should fetch inventory dashboard', async () => {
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

      vi.mocked(api.get).mockResolvedValue({
        data: { data: mockDashboard },
      });

      const result = await inventoryDashboardService.get('rest-1');

      expect(api.get).toHaveBeenCalledWith(
        '/inventory/dashboard?restaurantId=rest-1'
      );
      expect(result).toEqual(mockDashboard);
    });
  });
});

// ============================================================================
// Error Handling Tests
// ============================================================================

describe('Service Error Handling', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should propagate API errors for ingredient list', async () => {
    vi.mocked(api.get).mockRejectedValue(new Error('Network error'));

    await expect(ingredientService.list('rest-1')).rejects.toThrow('Network error');
  });

  it('should propagate API errors for ingredient create', async () => {
    vi.mocked(api.post).mockRejectedValue(new Error('Validation error'));

    await expect(
      ingredientService.create({
        name: 'Test',
        category: 'COFFEE',
        purchaseUnit: 'Bag',
        portionsPerUnit: 100,
      })
    ).rejects.toThrow('Validation error');
  });

  it('should propagate API errors for supply operations', async () => {
    vi.mocked(api.post).mockRejectedValue(new Error('Insufficient stock'));

    await expect(
      supplyService.useBox('sup-1', { boxes: 100, reason: 'WASTE' })
    ).rejects.toThrow('Insufficient stock');
  });
});
