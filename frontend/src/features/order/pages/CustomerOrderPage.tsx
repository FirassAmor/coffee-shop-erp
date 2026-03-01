import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Loader2, AlertCircle, Bell, X, Coffee, Receipt, MessageSquareWarning } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { publicService } from '@/services/publicService';
import { useCustomerOrderStore } from '../store/customerOrderStore';
import { TableWelcomeBanner } from '../components/TableWelcomeBanner';
import { MenuCategoryTabs } from '../components/MenuCategoryTabs';
import { MenuItemCard } from '../components/MenuItemCard';
import { ModifierSelector } from '../components/ModifierSelector';
import { CartDrawer } from '../components/CartDrawer';
import { PlaceOrderButton } from '../components/PlaceOrderButton';
import { CustomerClaimForm } from '@/features/claims/components/CustomerClaimForm';
import type { MenuItem } from '@/types';

interface WaiterRequest {
  id: string;
  tableId: string;
  restaurantId: string;
  type: string;
  status: string;
  notes?: string;
  requestedAt: string;
  acknowledgedAt?: string;
  completedAt?: string;
}

export default function CustomerOrderPage() {
  const { slug, tableId } = useParams<{ slug: string; tableId: string }>();
  const navigate = useNavigate();

  const [selectedItem, setSelectedItem] = useState<MenuItem | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [showClaimForm, setShowClaimForm] = useState(false);

  // Waiter request state
  const [waiterRequest, setWaiterRequest] = useState<WaiterRequest | null>(null);
  const [isRequestingWaiter, setIsRequestingWaiter] = useState(false);

  const tableInfo = useCustomerOrderStore((s) => s.tableInfo);
  const tableLoading = useCustomerOrderStore((s) => s.tableLoading);
  const tableError = useCustomerOrderStore((s) => s.tableError);
  const categories = useCustomerOrderStore((s) => s.categories);
  const menuLoading = useCustomerOrderStore((s) => s.menuLoading);
  const activeCategory = useCustomerOrderStore((s) => s.activeCategory);
  const setActiveCategory = useCustomerOrderStore((s) => s.setActiveCategory);
  const addToCart = useCustomerOrderStore((s) => s.addToCart);
  const cart = useCustomerOrderStore((s) => s.cart);
  const loadTable = useCustomerOrderStore((s) => s.loadTable);
  const loadMenu = useCustomerOrderStore((s) => s.loadMenu);
  const resetOrder = useCustomerOrderStore((s) => s.resetOrder);

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const cartTotal = cart.reduce((sum, item) => {
    let itemPrice = item.menuItem.price;
    if (item.variant) {
      itemPrice += item.variant.priceModifier;
    }
    const optionsPrice = item.selectedOptions.reduce(
      (optSum, so) => optSum + so.option.priceModifier * so.quantity,
      0
    );
    return sum + (itemPrice + optionsPrice) * item.quantity;
  }, 0);

  useEffect(() => {
    if (!tableId || !slug) {
      return;
    }
    resetOrder();
    void loadTable(tableId);
    void loadMenu(slug);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tableId, slug]);

  // --- Waiter request handlers ---

  const handleRequestWaiter = async (type: 'assistance' | 'bill') => {
    if (!tableInfo) {
      return;
    }
    setIsRequestingWaiter(true);
    try {
      const result = await publicService.requestWaiter(tableInfo.id, { type });
      setWaiterRequest(result.request);
    } catch {
      // Silently fail — user can retry
    } finally {
      setIsRequestingWaiter(false);
    }
  };

  const handleCancelWaiterRequest = async () => {
    if (!tableInfo) {
      return;
    }
    try {
      await publicService.cancelWaiterRequest(tableInfo.id);
      setWaiterRequest(null);
    } catch {
      // Ignore
    }
  };

  // --- Menu handlers ---

  const handleAddItem = (item: MenuItem) => {
    const hasOptions = item.options ? item.options.length > 0 : false;
    const hasVariants = item.variants ? item.variants.length > 1 : false;
    const hasModifiers = hasOptions || hasVariants;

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

  // --- Loading state ---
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

  // --- Error state ---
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

  const waiterStatus = waiterRequest ? waiterRequest.status : null;
  const waiterType = waiterRequest ? waiterRequest.type : null;
  const isPending = waiterStatus === 'pending';
  const isAcknowledged = waiterStatus === 'acknowledged';

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Sticky Header */}
      <header className="sticky top-0 z-50 bg-white border-b shadow-sm">
        <div className="max-w-lg mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Coffee className="h-6 w-6 text-amber-600" />
            <span className="font-bold text-gray-900">
              {slug?.replace(/-/g, ' ') ?? 'Restaurant'}
            </span>
          </div>
          <div className="flex items-center gap-1">
            {/* Report Issue / Feedback */}
            <button
              onClick={() => setShowClaimForm(true)}
              className="p-2 hover:bg-gray-100 rounded-full"
              title="Report Issue / Feedback"
            >
              <MessageSquareWarning className="h-5 w-5 text-gray-600" />
            </button>

            {/* Request Bill */}
            <button
              onClick={() => { void handleRequestWaiter('bill'); }}
              disabled={isRequestingWaiter || isPending || isAcknowledged}
              className="p-2 hover:bg-gray-100 rounded-full disabled:opacity-40"
              title="Request Bill"
            >
              <Receipt className="h-5 w-5 text-gray-600" />
            </button>

            {/* Call Waiter */}
            {isPending || isAcknowledged ? (
              <button
                onClick={() => { void handleCancelWaiterRequest(); }}
                className="p-2 bg-yellow-100 text-yellow-700 rounded-full animate-pulse"
                title="Waiter requested — tap to cancel"
              >
                <Bell className="h-5 w-5" />
              </button>
            ) : (
              <button
                onClick={() => { void handleRequestWaiter('assistance'); }}
                disabled={isRequestingWaiter}
                className="p-2 hover:bg-gray-100 rounded-full disabled:opacity-40"
                title="Call Waiter"
              >
                {isRequestingWaiter ? (
                  <Loader2 className="h-5 w-5 animate-spin text-gray-600" />
                ) : (
                  <Bell className="h-5 w-5 text-gray-600" />
                )}
              </button>
            )}
          </div>
        </div>

        {/* Category Tabs inside header */}
        {categories.length > 0 && (
          <div className="max-w-lg mx-auto px-4 pb-2">
            <MenuCategoryTabs
              categories={categories.map((c) => ({ id: c.id, name: c.name }))}
              activeId={activeCategory}
              onChange={setActiveCategory}
            />
          </div>
        )}
      </header>

      {/* Waiter request notification banner */}
      {isPending && (
        <div className="max-w-lg mx-auto px-4 pt-3">
          <div className="bg-yellow-50 border border-yellow-200 text-yellow-800 rounded-lg px-4 py-2 text-sm flex items-center justify-between">
            <span>
              {waiterType === 'bill'
                ? 'Bill requested — waiter has been notified'
                : 'Waiter has been notified'}
            </span>
            <button onClick={() => { void handleCancelWaiterRequest(); }}>
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {isAcknowledged && (
        <div className="max-w-lg mx-auto px-4 pt-3">
          <div className="bg-green-50 border border-green-200 text-green-800 rounded-lg px-4 py-2 text-sm">
            {waiterType === 'bill'
              ? 'Your bill is being prepared'
              : 'Waiter is on the way!'}
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="max-w-lg mx-auto px-4 py-4 pb-28 space-y-4">
        {/* Welcome Banner */}
        <TableWelcomeBanner
          tableNumber={tableInfo?.tableNumber ?? null}
          restaurantName={slug?.replace(/-/g, ' ') ?? 'Restaurant'}
          loading={tableLoading}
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

      {/* Claim/Feedback Form */}
      {showClaimForm && tableInfo && (
        <CustomerClaimForm
          restaurantId={tableInfo.restaurantId}
          onClose={() => setShowClaimForm(false)}
        />
      )}
    </div>
  );
}
