import { useState, useEffect, useRef } from 'react';
import { useParams } from 'react-router-dom';
import {
  Loader2,
  AlertCircle,
  Coffee,
  X,
  Bell,
  ShoppingCart,
  ClipboardList,
  MessageSquare,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { LanguageSwitcher } from '@/components/ui/LanguageSwitcher';
import { Button } from '@/components/ui/Button';
import { publicService } from '@/services/publicService';
import { useCustomerOrderStore } from '../store/customerOrderStore';
import { MenuCategoryTabs } from '../components/MenuCategoryTabs';
import { MenuItemCard } from '../components/MenuItemCard';
import { ModifierSelector } from '../components/ModifierSelector';
import { CartDrawer } from '../components/CartDrawer';
import { MyOrdersTab } from '../components/MyOrdersTab';
import { CustomerClaimForm } from '@/features/claims/components/CustomerClaimForm';
import { useFetchOrderStatus } from '../hooks/useOrderTracking';
import type { MenuItem } from '@/types';
import toast from 'react-hot-toast';
import { formatPrice } from '@/utils/format';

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

type ActiveTab = 'menu' | 'orders';

export default function CustomerOrderPage() {
  const { slug, tableId } = useParams<{ slug: string; tableId: string }>();
  const { t } = useTranslation();

  const [activeTab, setActiveTab] = useState<ActiveTab>('menu');
  const [selectedItem, setSelectedItem] = useState<MenuItem | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [showClaimForm, setShowClaimForm] = useState(false);
  const [showCartHint, setShowCartHint] = useState(false);
  const prevCartCount = useRef(0);

  // Waiter request state (table-level, not per-order)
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
  const placedOrders = useCustomerOrderStore((s) => s.placedOrders);
  const loadTable = useCustomerOrderStore((s) => s.loadTable);
  const loadMenu = useCustomerOrderStore((s) => s.loadMenu);
  const visitSessionExpired = useCustomerOrderStore((s) => s.visitSessionExpired);
  const dismissSessionExpired = useCustomerOrderStore((s) => s.dismissSessionExpired);
  const fetchOrderStatus = useFetchOrderStatus();
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Derive cart totals directly from cart (reactive)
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

  // Show a one-time hint (ever) when the first item is added to the cart
  useEffect(() => {
    if (prevCartCount.current === 0 && cartCount === 1) {
      const alreadySeen = sessionStorage.getItem('cart_hint_seen');
      if (!alreadySeen) {
        setShowCartHint(true);
        sessionStorage.setItem('cart_hint_seen', '1');
        const timer = setTimeout(() => {
          setShowCartHint(false);
        }, 3000);
        prevCartCount.current = cartCount;
        return () => {
          clearTimeout(timer);
        };
      }
    }
    prevCartCount.current = cartCount;
    return undefined;
  }, [cartCount]);

  const activeOrderCount = placedOrders.filter(
    (o) =>
      o.status === 'pending' ||
      o.status === 'confirmed' ||
      o.status === 'preparing' ||
      o.status === 'ready' ||
      o.status === 'served'
  ).length;

  // Stable string of active order IDs — only re-triggers polling when the SET of active orders changes
  const activeOrderIds = placedOrders
    .filter((o) => ['pending', 'confirmed', 'preparing', 'ready', 'served'].includes(o.status))
    .map((o) => o.id)
    .join(',');

  useEffect(() => {
    if (!tableId || !slug) {
      return;
    }
    void loadTable(tableId);
    void loadMenu(slug);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tableId, slug]);

  // Poll active orders every 5s regardless of which tab is visible
  useEffect(() => {
    if (!activeOrderIds) {
      if (pollRef.current) {
        clearInterval(pollRef.current);
        pollRef.current = null;
      }
      return;
    }
    const ids = activeOrderIds.split(',');
    const poll = async () => {
      for (const id of ids) {
        await fetchOrderStatus(id);
      }
    };
    void poll();
    pollRef.current = setInterval(() => {
      void poll();
    }, 5000);
    return () => {
      if (pollRef.current) {
        clearInterval(pollRef.current);
        pollRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeOrderIds]);

  const handleRequestWaiter = async () => {
    if (!tableInfo) {
      return;
    }
    setIsRequestingWaiter(true);
    try {
      const result = await publicService.requestWaiter(tableInfo.id, { type: 'assistance' });
      setWaiterRequest(result.request);
      toast.success(t('customerOrder.banner.waiterNotified'));
    } catch {
      // silently fail — user can retry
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
      // ignore
    }
  };

  const handleAddItem = (item: MenuItem) => {
    const hasModifiers = (item.options?.length ?? 0) > 0 || (item.variants?.length ?? 0) > 1;
    if (hasModifiers) {
      setSelectedItem(item);
    } else {
      addToCart(item, 1);
      toast.success(t('customerOrder.itemAdded'), { duration: 1200 });
    }
  };

  const handleOrderPlaced = (_orderId: string) => {
    setCartOpen(false);
    toast.success(t('customerOrder.orderPlacedSuccess'), { icon: '🎉' });
    setActiveTab('orders');
  };

  const restaurantName = slug?.replace(/-/g, ' ') ?? 'Restaurant';
  const activeItems = categories.find((c) => c.id === activeCategory)?.items ?? [];
  const waiterPending = waiterRequest?.status === 'pending';
  const waiterAcknowledged = waiterRequest?.status === 'acknowledged';

  // ── Loading ──
  if (tableLoading || (menuLoading && categories.length === 0)) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin text-amber-500 mx-auto" />
          <p className="mt-2 text-gray-600">{t('customerOrder.loadingMenu')}</p>
        </div>
      </div>
    );
  }

  // ── Error ──
  if (tableError) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="text-center">
          <AlertCircle className="h-12 w-12 text-red-500 mx-auto" />
          <h2 className="mt-4 text-lg font-semibold text-gray-900">
            {t('customerOrder.unableToLoadMenu')}
          </h2>
          <p className="mt-2 text-gray-600">{tableError}</p>
          <Button
            className="mt-4"
            onClick={() => {
              window.location.reload();
            }}
          >
            {t('customerOrder.tryAgain')}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FFF9F3]">
      {/* ── Visit-session expired overlay ── */}
      {visitSessionExpired && (
        <div className="fixed inset-0 z-[100] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-xl max-w-sm w-full p-6 text-center">
            <div className="h-16 w-16 rounded-full bg-amber-100 flex items-center justify-center mx-auto mb-4">
              <AlertCircle className="h-8 w-8 text-amber-500" />
            </div>
            <h2 className="text-lg font-bold text-gray-900 mb-2">
              {t('customerOrder.sessionExpired.title', 'Session Expired')}
            </h2>
            <p className="text-sm text-gray-600 mb-6">
              {t(
                'customerOrder.sessionExpired.message',
                'Your ordering session has timed out. Please scan the QR code on your table to start a new session.'
              )}
            </p>
            <Button
              className="w-full"
              onClick={() => {
                dismissSessionExpired();
                // Reload the page so loadTable is called again and a fresh session is created
                window.location.reload();
              }}
            >
              {t('customerOrder.sessionExpired.reload', 'Scan QR / Reload')}
            </Button>
          </div>
        </div>
      )}

      {/* ── Sticky header ── */}
      <header className="sticky top-0 z-50">
        {/* Gradient brand bar */}
        <div className="bg-gradient-to-r from-stone-900 to-amber-900 shadow-lg shadow-stone-900/30">
          <div className="max-w-lg mx-auto px-4 pt-3 pb-2">
            {/* Row 1: Restaurant info + language switcher on the right */}
            <div className="flex items-center gap-3 mb-2">
              <div className="h-10 w-10 rounded-2xl bg-white/20 backdrop-blur-sm flex-shrink-0 flex items-center justify-center">
                <Coffee className="h-5 w-5 text-white" />
              </div>
              <div className="min-w-0 flex-1">
                <h1 className="font-bold text-white text-base leading-tight capitalize truncate">
                  {restaurantName}
                </h1>
                {tableInfo && (
                  <span className="text-xs text-amber-300 font-medium">
                    {t('customerOrder.table', { number: tableInfo.tableNumber })}
                  </span>
                )}
              </div>
              <LanguageSwitcher theme="light" iconOnly />
            </div>

            {/* Row 2: Action buttons */}
            <div className="flex items-center justify-end gap-2">
              {/* Call waiter chip */}
              <button
                onClick={() => {
                  void handleRequestWaiter();
                }}
                disabled={isRequestingWaiter || waiterAcknowledged}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-all active:scale-95 shadow-sm ${
                  waiterAcknowledged
                    ? 'bg-green-500 text-white'
                    : waiterPending
                      ? 'bg-white/30 text-white border border-white/50'
                      : 'bg-white text-amber-700 hover:bg-amber-50'
                } disabled:opacity-60`}
              >
                {isRequestingWaiter ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Bell className="h-3.5 w-3.5" />
                )}
                <span>
                  {waiterAcknowledged
                    ? t('customerOrder.actions.onTheWay')
                    : waiterPending
                      ? t('customerOrder.actions.waiterCalled')
                      : t('customerOrder.actions.callWaiter')}
                </span>
                {waiterPending && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      void handleCancelWaiterRequest();
                    }}
                    className="ml-0.5 opacity-70 hover:opacity-100"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* ── Tab bar ── */}
        <div className="bg-white border-b border-gray-100 shadow-sm">
          <div className="max-w-lg mx-auto px-4">
            <div className="flex gap-1 py-1.5">
              <button
                onClick={() => {
                  setActiveTab('menu');
                }}
                className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-sm font-semibold transition-all ${
                  activeTab === 'menu'
                    ? 'bg-amber-500 text-white shadow-sm shadow-amber-500/30'
                    : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
                }`}
              >
                <ShoppingCart className="h-4 w-4" />
                <span>{t('customerOrder.tabs.menu')}</span>
                {cartCount > 0 && (
                  <span
                    className={`text-[10px] rounded-full min-w-[17px] h-[17px] flex items-center justify-center px-1 font-bold ${
                      activeTab === 'menu' ? 'bg-white/30' : 'bg-amber-500 text-white'
                    }`}
                  >
                    {cartCount}
                  </span>
                )}
              </button>

              <button
                onClick={() => {
                  setActiveTab('orders');
                }}
                className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-sm font-semibold transition-all ${
                  activeTab === 'orders'
                    ? 'bg-amber-500 text-white shadow-sm shadow-amber-500/30'
                    : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
                }`}
              >
                <ClipboardList className="h-4 w-4" />
                <span>{t('customerOrder.tabs.myOrders')}</span>
                {placedOrders.length > 0 && (
                  <span
                    className={`text-[10px] rounded-full min-w-[17px] h-[17px] flex items-center justify-center px-1 font-bold ${
                      activeTab === 'orders'
                        ? 'bg-white/30'
                        : activeOrderCount > 0
                          ? 'bg-amber-500 text-white'
                          : 'bg-gray-200 text-gray-600'
                    }`}
                  >
                    {placedOrders.length}
                  </span>
                )}
              </button>
            </div>
          </div>

          {/* Category scroll tabs — menu tab only */}
          {activeTab === 'menu' && categories.length > 0 && (
            <div className="max-w-lg mx-auto px-4 pb-2">
              <MenuCategoryTabs
                categories={categories.map((c) => ({ id: c.id, name: c.name }))}
                activeId={activeCategory}
                onChange={setActiveCategory}
              />
            </div>
          )}
        </div>
      </header>

      {/* ── Content ── */}
      <div className="max-w-lg mx-auto px-4 py-4 pb-28 space-y-3">
        {activeTab === 'menu' ? (
          activeItems.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <div className="h-14 w-14 rounded-full bg-amber-100 flex items-center justify-center mb-3">
                <Coffee className="h-7 w-7 text-amber-400" />
              </div>
              <p className="text-sm text-gray-500">{t('customerOrder.noItemsInCategory')}</p>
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
          )
        ) : (
          <MyOrdersTab
            onAddMoreItems={() => {
              setActiveTab('menu');
            }}
          />
        )}
      </div>

      {/* ── Cart button (menu tab, has items) ── */}
      {activeTab === 'menu' && cartCount > 0 && (
        <div className="fixed bottom-0 inset-x-0 z-40">
          {/* One-time hint tooltip */}
          {showCartHint && (
            <div className="mx-auto max-w-lg px-4 pb-1">
              <div className="bg-gray-900/80 text-white text-xs font-medium text-center py-1.5 rounded-xl animate-fade-in">
                {t('customerOrder.actions.tapToReview')}
              </div>
            </div>
          )}
          <div className="bg-white/80 backdrop-blur-md border-t border-amber-100 shadow-[0_-4px_24px_rgba(245,158,11,0.15)]">
            <div className="max-w-lg mx-auto px-4 py-3">
              <button
                onClick={() => {
                  setCartOpen(true);
                }}
                className={`w-full bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white font-bold py-3.5 px-5 rounded-2xl flex items-center justify-between transition-all active:scale-[0.97] shadow-lg shadow-amber-500/30 ${showCartHint ? 'animate-bounce' : ''}`}
              >
                <span className="flex items-center gap-2">
                  <span className="bg-white/25 rounded-full h-7 w-7 flex items-center justify-center text-sm font-black">
                    {cartCount}
                  </span>
                  <ShoppingCart className="h-4 w-4 opacity-90" />
                </span>
                <span className="text-[15px]">{t('customerOrder.actions.viewOrder')}</span>
                <span className="font-black text-[15px]">{formatPrice(cartTotal)}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Feedback floating button */}
      {!showCartHint && (
        <button
          onClick={() => {
            if (tableInfo) {
              setShowClaimForm(true);
            }
          }}
          title={t('customerOrder.actions.feedback')}
          className={`fixed z-40 flex items-center gap-2 bg-white border border-gray-200 shadow-lg rounded-full px-4 py-2.5 text-gray-500 hover:text-amber-600 hover:border-amber-300 hover:shadow-amber-100 transition-all active:scale-95 ${
            activeTab === 'menu' && cartCount > 0 ? 'bottom-24 right-4' : 'bottom-4 right-4'
          } ${!tableInfo ? 'opacity-50 cursor-not-allowed' : ''}`}
        >
          <MessageSquare className="h-4 w-4" />
          <span className="text-xs font-semibold">{t('customerOrder.actions.feedback')}</span>
        </button>
      )}

      {/* Modifier Selector */}
      {selectedItem && (
        <ModifierSelector
          item={selectedItem}
          onConfirm={(options, variant, notes) => {
            addToCart(selectedItem, 1, variant, options, notes.trim() || undefined);
            setSelectedItem(null);
            toast.success(t('customerOrder.itemAdded'), { duration: 1200 });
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

      {/* Claim/Feedback Form */}
      {showClaimForm && tableInfo && (
        <CustomerClaimForm
          restaurantId={tableInfo.restaurantId}
          restaurantSlug={slug}
          onClose={() => {
            setShowClaimForm(false);
          }}
        />
      )}
    </div>
  );
}
