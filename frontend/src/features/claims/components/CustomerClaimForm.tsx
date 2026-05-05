import { useState, useEffect, useMemo } from 'react';
import {
  X,
  Loader2,
  CheckCircle,
  AlertTriangle,
  MessageSquare,
  ThumbsUp,
  Search,
  Coffee,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Select } from '@/components/ui/Select';
import { Button } from '@/components/ui/Button';
import { useClaimStore } from '@/store/claimStore';
import { publicService } from '@/services/publicService';
import type { ClaimType, ClaimCategory, MenuItem } from '@/types';

const CLAIM_TYPES: {
  value: ClaimType;
  labelKey: string;
  icon: typeof AlertTriangle;
  descKey: string;
}[] = [
  {
    value: 'PRODUCT_QUALITY',
    labelKey: 'claims.form.typeProductIssue',
    icon: AlertTriangle,
    descKey: 'claims.form.typeProductIssueDesc',
  },
  {
    value: 'SERVICE',
    labelKey: 'claims.form.typeServiceIssue',
    icon: MessageSquare,
    descKey: 'claims.form.typeServiceIssueDesc',
  },
  {
    value: 'GENERAL_FEEDBACK',
    labelKey: 'claims.form.typeFeedback',
    icon: ThumbsUp,
    descKey: 'claims.form.typeFeedbackDesc',
  },
];

const CATEGORIES_BY_TYPE: Record<ClaimType, { value: ClaimCategory; labelKey: string }[]> = {
  PRODUCT_QUALITY: [
    { value: 'FOOD_QUALITY', labelKey: 'claims.foodQuality' },
    { value: 'WRONG_ITEM', labelKey: 'claims.wrongItem' },
    { value: 'MISSING_ITEM', labelKey: 'claims.missingItem' },
  ],
  SERVICE: [
    { value: 'SLOW_SERVICE', labelKey: 'claims.slowService' },
    { value: 'RUDE_STAFF', labelKey: 'claims.rudeStaff' },
    { value: 'CLEANLINESS', labelKey: 'claims.cleanliness' },
  ],
  GENERAL_FEEDBACK: [
    { value: 'COMPLIMENT', labelKey: 'claims.compliment' },
    { value: 'SUGGESTION', labelKey: 'claims.suggestion' },
    { value: 'OTHER', labelKey: 'claims.other' },
  ],
};

interface CustomerClaimFormProps {
  restaurantId: string;
  orderId?: string;
  restaurantSlug?: string;
  onClose: () => void;
}

export function CustomerClaimForm({
  restaurantId,
  orderId,
  restaurantSlug,
  onClose,
}: CustomerClaimFormProps) {
  const { t } = useTranslation();
  const submitClaim = useClaimStore((s) => s.submitClaim);

  const [claimType, setClaimType] = useState<ClaimType>('PRODUCT_QUALITY');
  const [category, setCategory] = useState<ClaimCategory>('FOOD_QUALITY');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [selectedMenuItemId, setSelectedMenuItemId] = useState('');
  const [selectedMenuItemName, setSelectedMenuItemName] = useState('');
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [menuItemSearch, setMenuItemSearch] = useState('');
  const [menuItemsLoading, setMenuItemsLoading] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');

  // Load menu items for product picker
  useEffect(() => {
    if (claimType !== 'PRODUCT_QUALITY' || !restaurantSlug) {
      return;
    }
    let cancelled = false;
    setMenuItemsLoading(true);
    publicService
      .getPublicMenu(restaurantSlug)
      .then((res) => {
        if (cancelled) {
          return;
        }
        const items: MenuItem[] = [];
        for (const cat of res.categories) {
          // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
          if (cat.items) {
            items.push(...cat.items);
          }
        }
        setMenuItems(items);
      })
      .catch(() => {
        // non-critical
      })
      .finally(() => {
        if (!cancelled) {
          setMenuItemsLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [claimType, restaurantSlug]);

  const filteredMenuItems = useMemo(() => {
    if (!menuItemSearch.trim()) {
      return menuItems;
    }
    const q = menuItemSearch.toLowerCase();
    return menuItems.filter((item) => item.name.toLowerCase().includes(q));
  }, [menuItems, menuItemSearch]);

  const handleTypeChange = (type: ClaimType) => {
    setClaimType(type);
    const cats = CATEGORIES_BY_TYPE[type];
    const first = cats[0];
    if (first) {
      setCategory(first.value);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!title.trim()) {
      setError(t('claims.form.titleRequired'));
      return;
    }
    if (!description.trim() || description.trim().length < 20) {
      setError(t('claims.form.descriptionRequired'));
      return;
    }

    setSubmitting(true);
    try {
      await submitClaim({
        restaurantId,
        orderId,
        menuItemId: selectedMenuItemId || undefined,
        menuItemName: selectedMenuItemName || undefined,
        claimType,
        category,
        title: title.trim(),
        description: description.trim(),
        customerName: customerName.trim() || undefined,
        customerEmail: customerEmail.trim() || undefined,
        customerPhone: customerPhone.trim() || undefined,
      });
      setSubmitted(true);
    } catch (err) {
      setError((err as Error).message || t('claims.form.submitError'));
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50">
        <div className="bg-white rounded-t-2xl sm:rounded-2xl shadow-xl w-full max-w-md sm:m-4 p-8 text-center">
          <div className="h-16 w-16 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-4">
            <CheckCircle className="h-8 w-8 text-green-500" />
          </div>
          <h2 className="text-xl font-bold text-gray-900 mb-2">{t('claims.form.successTitle')}</h2>
          <p className="text-sm text-gray-500 mb-6">{t('claims.form.successMessage')}</p>
          <Button onClick={onClose} className="w-full !py-3 !rounded-xl">
            {t('claims.form.backToMenu')}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50">
      <div className="bg-white rounded-t-2xl sm:rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto sm:m-4">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b sticky top-0 bg-white rounded-t-2xl z-10">
          <div>
            <h2 className="text-lg font-bold text-gray-900">{t('claims.form.title')}</h2>
            <p className="text-sm text-gray-500">{t('claims.form.subtitle')}</p>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-gray-400 hover:text-gray-600 rounded-full hover:bg-gray-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 space-y-5">
          {/* Claim Type - visual cards */}
          <div>
            <label className="block text-sm font-semibold text-gray-800 mb-2.5">
              {t('claims.form.whatIsAbout')}
            </label>
            <div className="space-y-2">
              {CLAIM_TYPES.map((ct) => {
                const Icon = ct.icon;
                const isActive = claimType === ct.value;
                return (
                  <button
                    key={ct.value}
                    type="button"
                    onClick={() => {
                      handleTypeChange(ct.value);
                    }}
                    className={`w-full flex items-center gap-3 p-3.5 rounded-xl border-2 text-left transition-all ${
                      isActive
                        ? 'border-amber-500 bg-amber-50'
                        : 'border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    <div
                      className={`h-9 w-9 rounded-lg flex items-center justify-center flex-shrink-0 ${
                        isActive ? 'bg-amber-500 text-white' : 'bg-gray-100 text-gray-500'
                      }`}
                    >
                      <Icon className="h-4.5 w-4.5" />
                    </div>
                    <div>
                      <span
                        className={`text-sm font-medium ${isActive ? 'text-amber-800' : 'text-gray-700'}`}
                      >
                        {t(ct.labelKey)}
                      </span>
                      <p className="text-xs text-gray-500">{t(ct.descKey)}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Category */}
          <div>
            <label className="block text-sm font-semibold text-gray-800 mb-1.5">
              {t('claims.form.category')}
            </label>
            <Select
              value={category}
              onChange={(e) => {
                setCategory(e.target.value as ClaimCategory);
              }}
            >
              {CATEGORIES_BY_TYPE[claimType].map((cat) => (
                <option key={cat.value} value={cat.value}>
                  {t(cat.labelKey)}
                </option>
              ))}
            </Select>
          </div>

          {/* Product Picker (only for Product Quality) */}
          {claimType === 'PRODUCT_QUALITY' && restaurantSlug && (
            <div>
              <label className="block text-sm font-semibold text-gray-800 mb-1.5">
                {t('claims.form.whichProduct')}{' '}
                <span className="text-xs font-normal text-gray-500">
                  {t('claims.form.whichProductOptional')}
                </span>
              </label>
              <p className="text-xs text-gray-500 mb-2">{t('claims.form.whichProductHint')}</p>
              {menuItemsLoading ? (
                <div className="flex items-center gap-2 text-sm text-gray-500 py-2">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {t('claims.form.loadingMenuItems')}
                </div>
              ) : menuItems.length > 0 ? (
                <div>
                  <div className="relative mb-2">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                    <input
                      type="text"
                      placeholder={t('claims.form.searchMenuItems')}
                      value={menuItemSearch}
                      onChange={(e) => {
                        setMenuItemSearch(e.target.value);
                      }}
                      className="w-full pl-9 pr-3 py-2 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-amber-500 focus:border-amber-500"
                    />
                  </div>
                  <div className="max-h-40 overflow-y-auto space-y-1 border border-gray-200 rounded-xl p-1.5">
                    {filteredMenuItems.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          if (selectedMenuItemId === item.id) {
                            setSelectedMenuItemId('');
                            setSelectedMenuItemName('');
                          } else {
                            setSelectedMenuItemId(item.id);
                            setSelectedMenuItemName(item.name);
                          }
                        }}
                        className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-left text-sm transition-colors ${
                          selectedMenuItemId === item.id
                            ? 'bg-amber-50 border border-amber-300'
                            : 'hover:bg-gray-50'
                        }`}
                      >
                        <Coffee className="h-4 w-4 text-gray-400 flex-shrink-0" />
                        <span
                          className={
                            selectedMenuItemId === item.id
                              ? 'font-medium text-amber-800'
                              : 'text-gray-700'
                          }
                        >
                          {item.name}
                        </span>
                      </button>
                    ))}
                    {filteredMenuItems.length === 0 && (
                      <p className="text-sm text-gray-400 text-center py-2">
                        {t('claims.form.noItemsFound')}
                      </p>
                    )}
                  </div>
                  {selectedMenuItemName && (
                    <p className="text-xs text-amber-700 mt-1.5">
                      {t('claims.form.selected', { name: selectedMenuItemName })}
                    </p>
                  )}
                </div>
              ) : null}
            </div>
          )}

          {/* Title */}
          <div>
            <label className="block text-sm font-semibold text-gray-800 mb-1.5">
              {t('claims.form.titleLabel')} <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
              }}
              placeholder={t('claims.form.titlePlaceholder')}
              maxLength={255}
              className="w-full px-3 py-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-amber-500 focus:border-amber-500"
            />
          </div>

          {/* Description */}
          <div>
            <label className="block text-sm font-semibold text-gray-800 mb-1.5">
              {t('claims.form.descriptionLabel')} <span className="text-red-500">*</span>
            </label>
            <textarea
              value={description}
              onChange={(e) => {
                setDescription(e.target.value);
              }}
              placeholder={t('claims.form.descriptionPlaceholder')}
              rows={4}
              className="w-full px-3 py-2.5 border border-gray-300 rounded-xl text-sm resize-none focus:ring-2 focus:ring-amber-500 focus:border-amber-500"
            />
            <p
              className={`text-xs mt-1 ${description.length >= 20 ? 'text-green-600' : 'text-gray-400'}`}
            >
              {t('claims.form.descriptionMinChars', { count: description.length })}
            </p>
          </div>

          {/* Contact Info (optional) - collapsible feel */}
          <div className="bg-gray-50 rounded-xl p-4">
            <p className="text-sm font-semibold text-gray-800 mb-3">
              {t('claims.form.contactInfo')}{' '}
              <span className="text-xs font-normal text-gray-500">
                {t('claims.form.contactInfoOptional')}
              </span>
            </p>
            <div className="space-y-2.5">
              <input
                type="text"
                value={customerName}
                onChange={(e) => {
                  setCustomerName(e.target.value);
                }}
                placeholder={t('claims.form.namePlaceholder')}
                className="w-full px-3 py-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-amber-500 focus:border-amber-500 bg-white"
              />
              <input
                type="email"
                value={customerEmail}
                onChange={(e) => {
                  setCustomerEmail(e.target.value);
                }}
                placeholder={t('claims.form.emailPlaceholder')}
                className="w-full px-3 py-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-amber-500 focus:border-amber-500 bg-white"
              />
              <input
                type="tel"
                value={customerPhone}
                onChange={(e) => {
                  setCustomerPhone(e.target.value);
                }}
                placeholder={t('claims.form.phonePlaceholder')}
                className="w-full px-3 py-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-amber-500 focus:border-amber-500 bg-white"
              />
            </div>
          </div>

          {/* Error */}
          {error && <p className="text-sm text-red-600 bg-red-50 rounded-xl px-4 py-3">{error}</p>}

          {/* Actions */}
          <div className="flex gap-2 pt-1 pb-2">
            <Button type="button" variant="ghost" onClick={onClose} className="flex-1 !rounded-xl">
              {t('claims.form.cancel')}
            </Button>
            <Button type="submit" disabled={submitting} className="flex-1 !rounded-xl">
              {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
              {t('claims.form.submit')}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
