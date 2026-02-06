// Pages
export { InventoryDashboardPage } from './pages/InventoryDashboardPage';
export { IngredientsPage } from './pages/IngredientsPage';
export { SuppliesPage } from './pages/SuppliesPage';
export { IngredientListPage } from './pages/IngredientListPage';
export { IngredientCreatePage } from './pages/IngredientCreatePage';
export { IngredientEditPage } from './pages/IngredientEditPage';
export { IngredientDetailPage } from './pages/IngredientDetailPage';
export { SupplyListPage } from './pages/SupplyListPage';
export { SupplyCreatePage } from './pages/SupplyCreatePage';
export { SupplyEditPage } from './pages/SupplyEditPage';
export { SupplyDetailPage } from './pages/SupplyDetailPage';
export { MovementHistoryPage } from './pages/MovementHistoryPage';

// Components - Ingredients
export { IngredientList } from './components/IngredientList';
export { IngredientForm } from './components/IngredientForm';
export { IngredientDetail } from './components/IngredientDetail';
export { StockStatusBadge } from './components/StockStatusBadge';
export { AddStockModal } from './components/AddStockModal';
export { ReduceStockModal } from './components/ReduceStockModal';
export { IngredientStockGauge, CompactStockGauge } from './components/IngredientStockGauge';

// Components - Dashboard
export { DashboardSkeleton } from './components/DashboardSkeleton';

// Components - Supplies
export { SupplyList } from './components/SupplyList';
export { SupplyForm } from './components/SupplyForm';
export { SupplyDetail } from './components/SupplyDetail';
export { AddBoxesModal } from './components/AddBoxesModal';
export { UseBoxModal } from './components/UseBoxModal';

// Re-export types
export type {
  Ingredient,
  Supply,
  StockMovement,
  StockAlerts,
  InventoryDashboard,
  IngredientCategory,
  PurchaseUnit,
  SupplyCategory,
  StockStatus,
  ItemType,
  MovementType,
  MovementReason,
} from '@/types/inventory';
