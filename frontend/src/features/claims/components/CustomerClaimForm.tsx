import { useState } from 'react';
import { X, Loader2, CheckCircle } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useClaimStore } from '@/store/claimStore';
import type { ClaimType, ClaimCategory } from '@/types';

const CLAIM_TYPES: { value: ClaimType; label: string }[] = [
  { value: 'PRODUCT_QUALITY', label: 'Product Quality' },
  { value: 'SERVICE', label: 'Service' },
  { value: 'GENERAL_FEEDBACK', label: 'General Feedback' },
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
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50">
        <div className="bg-white rounded-lg shadow-xl w-full max-w-md m-4 p-6 text-center">
          <CheckCircle className="h-12 w-12 text-green-500 mx-auto mb-4" />
          <h2 className="text-lg font-semibold mb-2">Thank you for your feedback!</h2>
          <p className="text-sm text-gray-600 mb-4">
            We&apos;ve received your submission and will review it soon.
          </p>
          <Button onClick={onClose}>Close</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto m-4">
        <div className="flex items-center justify-between p-4 border-b">
          <h2 className="text-lg font-semibold">Report an Issue / Give Feedback</h2>
          <button onClick={onClose} className="p-1 text-gray-400 hover:text-gray-600">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 space-y-4">
          {/* Claim Type */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              What is this about?
            </label>
            <div className="flex gap-2">
              {CLAIM_TYPES.map((t) => (
                <button
                  key={t.value}
                  type="button"
                  onClick={() => handleTypeChange(t.value)}
                  className={`flex-1 px-3 py-2 text-sm rounded-lg border transition-colors ${
                    claimType === t.value
                      ? 'border-primary-500 bg-primary-50 text-primary-700 font-medium'
                      : 'border-gray-300 text-gray-600 hover:bg-gray-50'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {/* Category */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as ClaimCategory)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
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
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Title <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Brief summary of your feedback"
              maxLength={255}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
            />
          </div>

          {/* Description */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Description <span className="text-red-500">*</span>
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Please describe in detail..."
              rows={4}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm resize-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
            />
            <p className="text-xs text-gray-400 mt-1">
              {description.length}/20 characters minimum
            </p>
          </div>

          {/* Contact Info (optional) */}
          <div className="border-t pt-4">
            <p className="text-sm font-medium text-gray-700 mb-2">
              Contact Information (optional)
            </p>
            <div className="space-y-3">
              <input
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Your name"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
              />
              <input
                type="email"
                value={customerEmail}
                onChange={(e) => setCustomerEmail(e.target.value)}
                placeholder="Email address"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
              />
              <input
                type="tel"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="Phone number"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
              />
            </div>
          </div>

          {/* Error */}
          {error && (
            <p className="text-sm text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>
          )}

          {/* Submit */}
          <div className="flex gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={onClose} className="flex-1">
              Cancel
            </Button>
            <Button type="submit" disabled={submitting} className="flex-1">
              {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
              Submit Feedback
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
