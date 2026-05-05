import { useState, useEffect, useCallback, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ShoppingCart,
  Plus,
  Minus,
  Coffee,
  Bell,
  Loader2,
  AlertCircle,
  Check,
  X,
  Clock,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { ResponsiveActionBar } from '@/components/ui/ResponsiveActionBar';
import { useCartStore } from '@/store/cartStore';
import { publicService } from '@/services/publicService';
import { resolveImageUrl } from '@/utils/imageUrl';
import type { MenuItem, MenuCategory, Table } from '@/types';

interface TableSession {
  id: string;
  tableId: string;
  customerName?: string;
  partySize: number;
  startedAt: string;
}

interface WaiterRequest {
  id: string;
  status: string;
  type: string;
}

const COOLDOWN_MS = 60000;

export default function PublicMenuPage() {
  const { t } = useTranslation();
  const { slug, qrCode } = useParams();
  const navigate = useNavigate();

  // State
  const [table, setTable] = useState<Table | null>(null);
  const [session, setSession] = useState<TableSession | null>(null);
  const [categories, setCategories] = useState<(MenuCategory & { items: MenuItem[] })[]>([]);
  const [activeCategory, setActiveCategory] = useState<string>('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [waiterRequest, setWaiterRequest] = useState<WaiterRequest | null>(null);
  const [isRequestingWaiter, setIsRequestingWaiter] = useState(false);
  const [showClaimModal, setShowClaimModal] = useState(false);
  const [claimName, setClaimName] = useState('');
  const [claimPartySize, setClaimPartySize] = useState(2);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);
  const cooldownEndRef = useRef<number>(0);

  // Cart
  const { addItem, setRestaurant, getItemCount, getSubtotal } = useCartStore();
  const cartItemCount = getItemCount();
  const cartSubtotal = getSubtotal();

  // Load table and menu data
  useEffect(() => {
    const loadData = async () => {
      if (!qrCode || !slug) {
        return;
      }

      setIsLoading(true);
      setError(null);

      try {
        // Get table info
        const tableResponse = await publicService.getTableByQRCode(qrCode);
        setTable(tableResponse.table);

        // Set restaurant in cart
        setRestaurant(tableResponse.table.restaurantId, tableResponse.table.id);

        // Get session
        const sessionResponse = await publicService.getTableSession(tableResponse.table.id);
        if (sessionResponse.session) {
          setSession(sessionResponse.session);
        } else {
          // Show claim modal if no active session
          setShowClaimModal(true);
        }

        // Get menu
        const menuResponse = await publicService.getPublicMenu(slug);
        setCategories(menuResponse.categories);
        if (menuResponse.categories.length > 0) {
          // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
          setActiveCategory(menuResponse.categories[0]!.id);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load menu');
      } finally {
        setIsLoading(false);
      }
    };

    void loadData();
  }, [qrCode, slug, setRestaurant]);

  // Cooldown timer
  useEffect(() => {
    if (cooldownSeconds <= 0) {
      return;
    }
    const timer = setInterval(() => {
      const remaining = Math.ceil((cooldownEndRef.current - Date.now()) / 1000);
      if (remaining <= 0) {
        setCooldownSeconds(0);
        clearInterval(timer);
      } else {
        setCooldownSeconds(remaining);
      }
    }, 1000);
    return () => {
      clearInterval(timer);
    };
  }, [cooldownSeconds > 0]); // eslint-disable-line react-hooks/exhaustive-deps

  // Poll for waiter request status when pending
  useEffect(() => {
    if (!table || waiterRequest?.status !== 'pending') {
      return;
    }
    const poll = setInterval(async () => {
      try {
        const result = await publicService.getWaiterRequestStatus(table.id);
        if (!result) {
          setWaiterRequest(null);
        } else if (result.request.status !== 'pending') {
          setWaiterRequest({
            id: result.request.id,
            status: result.request.status,
            type: result.request.type,
          });
        }
      } catch {
        // ignore polling errors
      }
    }, 5000);
    return () => {
      clearInterval(poll);
    };
  }, [table, waiterRequest]);

  // Claim table
  const handleClaimTable = async () => {
    if (!table) {
      return;
    }

    try {
      const result = await publicService.claimTable(table.id, {
        customerName: claimName || undefined,
        partySize: claimPartySize,
      });
      setSession(result.session);
      setShowClaimModal(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to claim table');
    }
  };

  // Request waiter
  const handleRequestWaiter = async (type: 'assistance' | 'bill' = 'assistance') => {
    if (!table || cooldownSeconds > 0) {
      return;
    }

    setIsRequestingWaiter(true);
    try {
      const result = await publicService.requestWaiter(table.id, { type });
      setWaiterRequest(result.request);
      cooldownEndRef.current = Date.now() + COOLDOWN_MS;
      setCooldownSeconds(Math.ceil(COOLDOWN_MS / 1000));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to request waiter');
    } finally {
      setIsRequestingWaiter(false);
    }
  };

  // Cancel waiter request
  const handleCancelWaiterRequest = async () => {
    if (!table) {
      return;
    }

    try {
      await publicService.cancelWaiterRequest(table.id);
      setWaiterRequest(null);
    } catch {
      // Ignore errors
    }
  };

  // Add to cart
  const handleAddToCart = useCallback(
    (item: MenuItem, quantity: number) => {
      if (quantity > 0) {
        addItem(item, quantity);
      }
    },
    [addItem]
  );

  // Format price
  const formatPrice = (cents: number) => `${(cents / 1000).toFixed(3)} DT`;

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin text-primary-600 mx-auto" />
          <p className="mt-2 text-gray-600">{t('customerOrder.loadingMenu')}</p>
        </div>
      </div>
    );
  }

  if (error && !table) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="text-center">
          <AlertCircle className="h-12 w-12 text-red-500 mx-auto" />
          <h2 className="mt-4 text-lg font-semibold text-gray-900">
            {t('customerOrder.unableToLoadMenu')}
          </h2>
          <p className="mt-2 text-gray-600">{error}</p>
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
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-white border-b shadow-sm">
        <div className="max-w-lg mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Coffee className="h-6 w-6 text-primary-600" />
            <span className="font-bold text-gray-900">{slug ?? 'Menu'}</span>
          </div>
          <div className="flex items-center gap-2">
            {/* Waiter Request Button */}
            {waiterRequest?.status === 'acknowledged' ? (
              <div className="flex items-center gap-1 px-3 py-1.5 bg-green-100 text-green-700 rounded-full text-xs font-medium">
                <Check className="h-4 w-4" />
                {t('customerOrder.banner.waiterOnTheWay')}
              </div>
            ) : waiterRequest?.status === 'pending' ? (
              <button
                onClick={handleCancelWaiterRequest}
                className="p-2 bg-yellow-100 text-yellow-700 rounded-full animate-pulse"
                title={t('customerOrder.waiterRequestTapCancel')}
              >
                <Bell className="h-5 w-5" />
              </button>
            ) : cooldownSeconds > 0 ? (
              <div className="flex items-center gap-1 px-2 py-1.5 text-gray-400 text-xs">
                <Clock className="h-4 w-4" />
                {cooldownSeconds}s
              </div>
            ) : (
              <button
                onClick={() => handleRequestWaiter('assistance')}
                disabled={isRequestingWaiter}
                className="p-2 hover:bg-gray-100 rounded-full"
                title={t('customerOrder.actions.callWaiter')}
              >
                {isRequestingWaiter ? (
                  <Loader2 className="h-5 w-5 animate-spin text-gray-600" />
                ) : (
                  <Bell className="h-5 w-5 text-gray-600" />
                )}
              </button>
            )}

            {/* Cart Button */}
            <button
              onClick={() => {
                navigate(`/checkout/${slug}/${qrCode}`);
              }}
              className="relative p-2"
            >
              <ShoppingCart className="h-6 w-6 text-gray-600" />
              {cartItemCount > 0 && (
                <span className="absolute -top-1 -right-1 h-5 w-5 bg-primary-600 text-white text-xs rounded-full flex items-center justify-center">
                  {cartItemCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Category tabs */}
        {categories.length > 0 && (
          <div className="max-w-lg mx-auto px-4 pb-2">
            <ResponsiveActionBar
              title={t('common.category')}
              moreLabel={t('common.more')}
              visibleCount={4}
              activeClassName="bg-primary-600 text-white border-primary-600 shadow-sm"
              inactiveClassName="bg-gray-100 text-gray-600 border-gray-200 hover:bg-gray-200 hover:border-gray-300"
              items={categories.map((category) => ({
                id: category.id,
                label: category.name,
                selected: activeCategory === category.id,
                onSelect: () => {
                  setActiveCategory(category.id);
                },
              }))}
            />
          </div>
        )}
      </header>

      {/* Table info banner */}
      {table && (
        <div className="max-w-lg mx-auto px-4 py-2">
          <div className="bg-primary-50 text-primary-800 rounded-lg px-4 py-2 text-sm flex items-center justify-between">
            <span>Table {table.tableNumber}</span>
            {session && (
              <span className="flex items-center gap-1">
                <Check className="h-4 w-4" />
                Checked in
              </span>
            )}
          </div>
        </div>
      )}

      {/* Waiter request notification */}
      {waiterRequest?.status === 'acknowledged' && (
        <div className="max-w-lg mx-auto px-4 py-2">
          <div className="bg-green-50 border border-green-200 text-green-800 rounded-lg px-4 py-2 text-sm flex items-center gap-2">
            <Check className="h-4 w-4 flex-shrink-0" />
            <span>{t('customerOrder.aWaiterOnWay')}</span>
          </div>
        </div>
      )}
      {waiterRequest?.status === 'pending' && (
        <div className="max-w-lg mx-auto px-4 py-2">
          <div className="bg-yellow-50 border border-yellow-200 text-yellow-800 rounded-lg px-4 py-2 text-sm flex items-center justify-between">
            <span>{t('customerOrder.banner.waiterNotified')}</span>
            <button onClick={handleCancelWaiterRequest}>
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Error notification */}
      {error && (
        <div className="max-w-lg mx-auto px-4 py-2">
          <div className="bg-red-50 border border-red-200 text-red-800 rounded-lg px-4 py-2 text-sm">
            {error}
          </div>
        </div>
      )}

      {/* Menu Items */}
      <main className="max-w-lg mx-auto px-4 py-4 pb-24">
        {categories.length === 0 ? (
          <div className="text-center py-12">
            <Coffee className="h-12 w-12 text-gray-400 mx-auto" />
            <p className="mt-4 text-gray-500">{t('customerOrder.menuBeingUpdated')}</p>
          </div>
        ) : (
          categories
            .filter((cat) => cat.id === activeCategory)
            .map((category) => (
              <div key={category.id} className="space-y-3">
                {category.items.map((item) => (
                  <MenuItemCard
                    key={item.id}
                    item={item}
                    formatPrice={formatPrice}
                    onAddToCart={handleAddToCart}
                  />
                ))}
                {category.items.length === 0 && (
                  <div className="flex flex-col items-center justify-center py-12 text-center">
                    <p className="text-sm text-gray-500">{t('customerOrder.noItemsInCategory')}</p>
                  </div>
                )}
              </div>
            ))
        )}
      </main>

      {/* Cart Footer */}
      {cartItemCount > 0 && (
        <div className="fixed bottom-0 inset-x-0 bg-white border-t shadow-lg">
          <div className="max-w-lg mx-auto px-4 py-3">
            <Button
              className="w-full"
              onClick={() => {
                navigate(`/checkout/${slug}/${qrCode}`);
              }}
            >
              <ShoppingCart className="h-4 w-4" />
              {t('customerOrder.viewCart', {
                count: cartItemCount,
                total: formatPrice(cartSubtotal),
              })}
            </Button>
          </div>
        </div>
      )}

      {/* Quick Actions */}
      <div className="fixed bottom-20 right-4 flex flex-col gap-2">
        <button
          onClick={() => handleRequestWaiter('bill')}
          disabled={
            isRequestingWaiter || waiterRequest?.status === 'pending' || cooldownSeconds > 0
          }
          className="bg-white shadow-lg rounded-full px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 border disabled:opacity-50"
        >
          {t('customerOrder.actions.getBill')}
        </button>
      </div>

      {/* Claim Table Modal */}
      {showClaimModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-sm p-6">
            <h2 className="text-xl font-bold text-gray-900 mb-4">{t('customerOrder.welcome')}</h2>
            <p className="text-gray-600 mb-4">
              {t('customerOrder.tableWelcomeDesc', { number: table?.tableNumber })}
            </p>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  {t('customerOrder.yourNameOptional')}
                </label>
                <input
                  type="text"
                  value={claimName}
                  onChange={(e) => {
                    setClaimName(e.target.value);
                  }}
                  placeholder={t('customerOrder.enterYourName')}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  {t('customerOrder.partySize')}
                </label>
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => {
                      setClaimPartySize(Math.max(1, claimPartySize - 1));
                    }}
                    className="p-2 rounded-full bg-gray-100 hover:bg-gray-200"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="w-8 text-center font-semibold">{claimPartySize}</span>
                  <button
                    onClick={() => {
                      setClaimPartySize(claimPartySize + 1);
                    }}
                    className="p-2 rounded-full bg-gray-100 hover:bg-gray-200"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>

            <div className="mt-6 flex gap-3">
              <Button
                variant="outline"
                onClick={() => {
                  setShowClaimModal(false);
                }}
                className="flex-1"
              >
                {t('customerOrder.skip')}
              </Button>
              <Button onClick={handleClaimTable} className="flex-1">
                {t('customerOrder.checkIn')}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

interface MenuItemCardProps {
  item: MenuItem;
  formatPrice: (cents: number) => string;
  onAddToCart: (item: MenuItem, quantity: number) => void;
}

function MenuItemCard({ item, formatPrice, onAddToCart }: MenuItemCardProps) {
  const cartItems = useCartStore((state) => state.items);
  const updateItemQuantity = useCartStore((state) => state.updateItemQuantity);

  const cartIndex = cartItems.findIndex((ci) => ci.menuItem.id === item.id);
  // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
  const cartQuantity = cartIndex >= 0 ? cartItems[cartIndex]!.quantity : 0;

  const handleAdd = () => {
    if (cartIndex >= 0) {
      updateItemQuantity(cartIndex, cartQuantity + 1);
    } else {
      onAddToCart(item, 1);
    }
  };

  const handleRemove = () => {
    if (cartIndex >= 0) {
      updateItemQuantity(cartIndex, cartQuantity - 1);
    }
  };

  return (
    <div className="bg-white rounded-xl p-4 shadow-soft border border-gray-100">
      <div className="flex gap-4">
        <div className="w-20 h-20 bg-gradient-to-br from-coffee-100 to-coffee-200 rounded-lg flex-shrink-0 flex items-center justify-center">
          {item.imageUrl ? (
            <img
              src={resolveImageUrl(item.imageUrl)}
              alt={item.name}
              className="w-full h-full object-cover rounded-lg"
            />
          ) : (
            <Coffee className="h-8 w-8 text-coffee-400" />
          )}
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="font-semibold text-gray-900">{item.name}</h3>
          {item.description && (
            <p className="text-sm text-gray-500 mt-0.5 line-clamp-2">{item.description}</p>
          )}
          <div className="flex items-center justify-between mt-2">
            <span className="font-bold text-primary-600">{formatPrice(item.price)}</span>
            {cartQuantity === 0 ? (
              <Button size="sm" onClick={handleAdd}>
                <Plus className="h-4 w-4" />
                Add
              </Button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  onClick={handleRemove}
                  className="p-1 rounded-full bg-gray-100 hover:bg-gray-200"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="w-6 text-center font-medium">{cartQuantity}</span>
                <button
                  onClick={handleAdd}
                  className="p-1 rounded-full bg-primary-100 hover:bg-primary-200 text-primary-600"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
