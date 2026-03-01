import { useState } from 'react';
import { X, Loader2, CheckCircle, AlertTriangle, MessageSquare, ThumbsUp } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useClaimStore } from '@/store/claimStore';
import type { ClaimType, ClaimCategory } from '@/types';

const CLAIM_TYPES: { value: ClaimType; label: string; icon: typeof AlertTriangle; description: string }[] = [
  { value: 'PRODUCT_QUALITY', label: 'Product Issue', icon: AlertTriangle, description: 'Wrong item, quality, or missing' },
  { value: 'SERVICE', label: 'Service Issue', icon: MessageSquare, description: 'Speed, staff, or cleanliness' },
  { value: 'GENERAL_FEEDBACK', label: 'Feedback', icon: ThumbsUp, description: 'Compliments or suggestions' },
];

const CATEGORIES_BY_TYPE: Record<ClaimType, { value: ClaimCategory; label: string }[]> = {
  PRODUCT_QUALITY: [
    { value: 'FOOD_QUALITY', label: 'Food Quality' },
    { value: 'WRONG_ITEM', label: 'Wrong Item' },
    { value: 'MISSING_ITEM', label: 'Missing Item' },
  ],
  SERVICE: [
    { value: 'SLOW_SERVICE', label: 'Slow Service' },
    { value: 'RUDE_STAFF', label: 'Rude Staff' },
    { value: 'CLEANLINESS', label: 'Cleanliness' },
  ],
  GENERAL_FEEDBACK: [
    { value: 'COMPLIMENT', label: 'Compliment' },
    { value: 'SUGGESTION', label: 'Suggestion' },
    { value: 'OTHER', label: 'Other' },
  ],
};

interface CustomerClaimFormProps {
  restaurantId: string;
  orderId?: string;
  onClose: () => void;
}

export function CustomerClaimForm({ restaurantId, orderId, onClose }: CustomerClaimFormProps) {
  const submitClaim = useClaimStore((s) => s.submitClaim);

  const [claimType, setClaimType] = useState<ClaimType>('PRODUCT_QUALITY');
  const [category, setCategory] = useState<ClaimCategory>('FOOD_QUALITY');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');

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
      setError('Title is required');
      return;
    }
    if (!description.trim() || description.trim().length < 20) {
      setError('Description must be at least 20 characters');
      return;
    }

    setSubmitting(true);
    try {
      await submitClaim({
        restaurantId,
        orderId,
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
      setError((err as Error).message || 'Failed to submit. Please try again.');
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
          <h2 className="text-xl font-bold text-gray-900 mb-2">Thank you!</h2>
          <p className="text-sm text-gray-500 mb-6">
            We&apos;ve received your feedback and will review it soon.
          </p>
          <Button onClick={onClose} className="w-full !py-3 !rounded-xl">
            Back to Menu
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
            <h2 className="text-lg font-bold text-gray-900">Give Feedback</h2>
            <p className="text-sm text-gray-500">We value your input</p>
          </div>
          <button onClick={onClose} className="p-2 text-gray-400 hover:text-gray-600 rounded-full hover:bg-gray-100">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 space-y-5">
          {/* Claim Type - visual cards */}
          <div>
            <label className="block text-sm font-semibold text-gray-800 mb-2.5">
              What is this about?
            </label>
            <div className="space-y-2">
              {CLAIM_TYPES.map((t) => {
                const Icon = t.icon;
                const isActive = claimType === t.value;
                return (
                  <button
                    key={t.value}
                    type="button"
                    onClick={() => handleTypeChange(t.value)}
                    className={`w-full flex items-center gap-3 p-3.5 rounded-xl border-2 text-left transition-all ${
                      isActive
                        ? 'border-amber-500 bg-amber-50'
                        : 'border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    <div className={`h-9 w-9 rounded-lg flex items-center justify-center flex-shrink-0 ${
                      isActive ? 'bg-amber-500 text-white' : 'bg-gray-100 text-gray-500'
                    }`}>
                      <Icon className="h-4.5 w-4.5" />
                    </div>
                    <div>
                      <span className={`text-sm font-medium ${isActive ? 'text-amber-800' : 'text-gray-700'}`}>
                        {t.label}
                      </span>
                      <p className="text-xs text-gray-500">{t.description}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Category */}
          <div>
            <label className="block text-sm font-semibold text-gray-800 mb-1.5">Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as ClaimCategory)}
              className="w-full px-3 py-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-amber-500 focus:border-amber-500 bg-white"
            >
              {CATEGORIES_BY_TYPE[claimType].map((cat) => (
                <option key={cat.value} value={cat.value}>
                  {cat.label}
                </option>
              ))}
            </select>
          </div>

          {/* Title */}
          <div>
            <label className="block text-sm font-semibold text-gray-800 mb-1.5">
              Title <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Brief summary of your feedback"
              maxLength={255}
              className="w-full px-3 py-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-amber-500 focus:border-amber-500"
            />
          </div>

          {/* Description */}
          <div>
            <label className="block text-sm font-semibold text-gray-800 mb-1.5">
              Description <span className="text-red-500">*</span>
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Please describe in detail what happened..."
              rows={4}
              className="w-full px-3 py-2.5 border border-gray-300 rounded-xl text-sm resize-none focus:ring-2 focus:ring-amber-500 focus:border-amber-500"
            />
            <p className={`text-xs mt-1 ${description.length >= 20 ? 'text-green-600' : 'text-gray-400'}`}>
              {description.length}/20 characters minimum
            </p>
          </div>

          {/* Contact Info (optional) - collapsible feel */}
          <div className="bg-gray-50 rounded-xl p-4">
            <p className="text-sm font-semibold text-gray-800 mb-3">
              Contact info <span className="text-xs font-normal text-gray-500">(optional)</span>
            </p>
            <div className="space-y-2.5">
              <input
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Your name"
                className="w-full px-3 py-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-amber-500 focus:border-amber-500 bg-white"
              />
              <input
                type="email"
                value={customerEmail}
                onChange={(e) => setCustomerEmail(e.target.value)}
                placeholder="Email address"
                className="w-full px-3 py-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-amber-500 focus:border-amber-500 bg-white"
              />
              <input
                type="tel"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="Phone number"
                className="w-full px-3 py-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-amber-500 focus:border-amber-500 bg-white"
              />
            </div>
          </div>

          {/* Error */}
          {error && (
            <p className="text-sm text-red-600 bg-red-50 rounded-xl px-4 py-3">{error}</p>
          )}

          {/* Actions */}
          <div className="flex gap-2 pt-1 pb-2">
            <Button type="button" variant="ghost" onClick={onClose} className="flex-1 !rounded-xl">
              Cancel
            </Button>
            <Button type="submit" disabled={submitting} className="flex-1 !rounded-xl">
              {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
              Submit
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
