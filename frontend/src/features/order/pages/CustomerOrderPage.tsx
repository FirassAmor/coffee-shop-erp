import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Loader2, AlertCircle, Coffee, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { publicService } from '@/services/publicService';
import { useCustomerOrderStore } from '../store/customerOrderStore';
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
  const [billRequest, setBillRequest] = useState<WaiterRequest | null>(null);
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

  const handleRequestWaiter = async () => {
    if (!tableInfo) {
      return;
    }
    setIsRequestingWaiter(true);
    try {
      const result = await publicService.requestWaiter(tableInfo.id, { type: 'assistance' });
      setWaiterRequest(result.request);
    } catch {
      // Silently fail — user can retry
    } finally {
      setIsRequestingWaiter(false);
    }
  };

  const handleRequestBill = async () => {
    if (!tableInfo) {
      return;
    }
    setIsRequestingWaiter(true);
    try {
      const result = await publicService.requestWaiter(tableInfo.id, { type: 'bill' });
      setBillRequest(result.request);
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
      setBillRequest(null);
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

  // Derive request states
  const waiterPending = waiterRequest?.status === 'pending';
  const waiterAcknowledged = waiterRequest?.status === 'acknowledged';
  const billPending = billRequest?.status === 'pending';
  const billAcknowledged = billRequest?.status === 'acknowledged';
  const hasActiveRequest = waiterPending || waiterAcknowledged || billPending || billAcknowledged;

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

  const restaurantName = slug?.replace(/-/g, ' ') ?? 'Restaurant';

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Clean sticky header */}
      <header className="sticky top-0 z-50 bg-white border-b shadow-sm">
        <div className="max-w-lg mx-auto px-4 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="h-9 w-9 rounded-full bg-amber-100 flex items-center justify-center">
                <Coffee className="h-5 w-5 text-amber-600" />
              </div>
              <div>
                <h1 className="font-bold text-gray-900 text-base leading-tight capitalize">
                  {restaurantName}
                </h1>
                {tableInfo && (
                  <span className="text-xs text-amber-600 font-medium">
                    Table {tableInfo.tableNumber}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Category Tabs */}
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

      {/* Notification banners */}
      {hasActiveRequest && (
        <div className="max-w-lg mx-auto px-4 pt-3 space-y-2">
          {(billPending || billAcknowledged) && (
            <div className={`rounded-xl px-4 py-3 text-sm flex items-center justify-between ${
              billAcknowledged
                ? 'bg-green-50 border border-green-200 text-green-800'
                : 'bg-amber-50 border border-amber-200 text-amber-800'
            }`}>
              <span className="font-medium">
                {billAcknowledged
                  ? 'Your bill is being prepared!'
                  : 'Bill requested — staff has been notified'}
              </span>
              {billPending && (
                <button onClick={() => { void handleCancelWaiterRequest(); }}>
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          )}
          {(waiterPending || waiterAcknowledged) && (
            <div className={`rounded-xl px-4 py-3 text-sm flex items-center justify-between ${
              waiterAcknowledged
                ? 'bg-green-50 border border-green-200 text-green-800'
                : 'bg-blue-50 border border-blue-200 text-blue-800'
            }`}>
              <span className="font-medium">
                {waiterAcknowledged
                  ? 'Waiter is on the way!'
                  : 'Waiter has been notified'}
              </span>
              {waiterPending && (
                <button onClick={() => { void handleCancelWaiterRequest(); }}>
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Main Content */}
      <div className="max-w-lg mx-auto px-4 py-4 pb-36 space-y-3">
        {/* Menu Items */}
        {activeItems.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <p className="text-sm text-gray-500">No items in this category</p>
          </div>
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

      {/* Persistent Bottom Action Bar */}
      <PlaceOrderButton
        cartCount={cartCount}
        total={cartTotal}
        onViewCart={() => {
          setCartOpen(true);
        }}
        onRequestBill={() => { void handleRequestBill(); }}
        onCallWaiter={() => { void handleRequestWaiter(); }}
        onFeedback={() => { setShowClaimForm(true); }}
        billPending={billPending}
        billAcknowledged={billAcknowledged}
        waiterPending={waiterPending}
        waiterAcknowledged={waiterAcknowledged}
        isRequesting={isRequestingWaiter}
      />

      {/* Claim/Feedback Form */}
      {showClaimForm && tableInfo && (
        <CustomerClaimForm
          restaurantId={tableInfo.restaurantId}
          restaurantSlug={slug}
          onClose={() => { setShowClaimForm(false); }}
        />
      )}
    </div>
  );
}
