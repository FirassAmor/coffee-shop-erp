import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Loader2, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useCustomerOrderStore } from '../store/customerOrderStore';
import { TableWelcomeBanner } from '../components/TableWelcomeBanner';
import { MenuCategoryTabs } from '../components/MenuCategoryTabs';
import { MenuItemCard } from '../components/MenuItemCard';
import { ModifierSelector } from '../components/ModifierSelector';
import { CartDrawer } from '../components/CartDrawer';
import { PlaceOrderButton } from '../components/PlaceOrderButton';
import type { MenuItem } from '@/types';

export default function CustomerOrderPage() {
  const { slug, tableId } = useParams<{ slug: string; tableId: string }>();
  const navigate = useNavigate();

  const [selectedItem, setSelectedItem] = useState<MenuItem | null>(null);
  const [cartOpen, setCartOpen] = useState(false);

  const tableInfo = useCustomerOrderStore((s) => s.tableInfo);
  const tableLoading = useCustomerOrderStore((s) => s.tableLoading);
  const tableError = useCustomerOrderStore((s) => s.tableError);
  const categories = useCustomerOrderStore((s) => s.categories);
  const menuLoading = useCustomerOrderStore((s) => s.menuLoading);
  const activeCategory = useCustomerOrderStore((s) => s.activeCategory);
  const setActiveCategory = useCustomerOrderStore((s) => s.setActiveCategory);
  const addToCart = useCustomerOrderStore((s) => s.addToCart);
  const getCartCount = useCustomerOrderStore((s) => s.getCartCount);
  const getCartTotal = useCustomerOrderStore((s) => s.getCartTotal);
  const loadTable = useCustomerOrderStore((s) => s.loadTable);
  const loadMenu = useCustomerOrderStore((s) => s.loadMenu);
  const resetOrder = useCustomerOrderStore((s) => s.resetOrder);

  const cartCount = getCartCount();
  const cartTotal = getCartTotal();

  useEffect(() => {
    if (!tableId || !slug) {
      return;
    }
    resetOrder();
    void loadTable(tableId);
    void loadMenu(slug);
  }, [tableId, slug, loadTable, loadMenu, resetOrder]);

  const handleAddItem = (item: MenuItem) => {
    const hasModifiers =
      (item.options && item.options.length > 0) ??
      (item.variants && item.variants.length > 1);

    if (hasModifiers) {
      setSelectedItem(item);
    } else {
      addToCart(item, 1);
    }
  };

  const handleOrderPlaced = (orderId: string) => {
    setCartOpen(false);
    navigate(`/order/${slug}/${tableId}/success?orderId=${orderId}`);
  };

  const activeItems =
    categories.find((c) => c.id === activeCategory)?.items ?? [];

  if (tableLoading || menuLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin text-amber-500 mx-auto" />
          <p className="mt-2 text-gray-600">Loading menu...</p>
        </div>
      </div>
    );
  }

  if (tableError) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="text-center">
          <AlertCircle className="h-12 w-12 text-red-500 mx-auto" />
          <h2 className="mt-4 text-lg font-semibold text-gray-900">
            Unable to load menu
          </h2>
          <p className="mt-2 text-gray-600">{tableError}</p>
          <Button className="mt-4" onClick={() => { window.location.reload(); }}>
            Try Again
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-lg mx-auto px-4 py-4 pb-28 space-y-4">
        {/* Welcome Banner */}
        <TableWelcomeBanner
          tableNumber={tableInfo?.tableNumber ?? null}
          restaurantName={slug ?? 'Restaurant'}
          loading={tableLoading}
        />

        {/* Category Tabs */}
        <MenuCategoryTabs
          categories={categories.map((c) => ({ id: c.id, name: c.name }))}
          activeId={activeCategory}
          onChange={setActiveCategory}
        />

        {/* Menu Items */}
        <div className="space-y-3">
          {activeItems.length === 0 ? (
            <p className="text-center text-gray-500 py-8">
              No items in this category
            </p>
          ) : (
            activeItems.map((item) => (
              <MenuItemCard
                key={item.id}
                item={item}
                onAdd={() => {
                  handleAddItem(item);
                }}
              />
            ))
          )}
        </div>
      </div>

      {/* Modifier Selector */}
      {selectedItem && (
        <ModifierSelector
          item={selectedItem}
          onConfirm={(options, variant, notes) => {
            addToCart(
              selectedItem,
              1,
              variant,
              options,
              notes.trim() || undefined
            );
            setSelectedItem(null);
          }}
          onClose={() => {
            setSelectedItem(null);
          }}
        />
      )}

      {/* Cart Drawer */}
      <CartDrawer
        open={cartOpen}
        onClose={() => {
          setCartOpen(false);
        }}
        onOrderPlaced={handleOrderPlaced}
      />

      {/* Fixed Bottom Bar */}
      <PlaceOrderButton
        cartCount={cartCount}
        total={cartTotal}
        onViewCart={() => {
          setCartOpen(true);
        }}
      />
    </div>
  );
}
