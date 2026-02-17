import clsx from 'clsx';

interface Props {
  planName: string;
}

const planStyles: Record<string, string> = {
  free: 'bg-gray-100 text-gray-700',
  basic: 'bg-blue-100 text-blue-800',
  premium: 'bg-purple-100 text-purple-800',
  enterprise: 'bg-amber-100 text-amber-800',
};

export function SubscriptionBadge({ planName }: Props) {
  const normalized = planName?.toLowerCase() || 'free';
  return (
    <span
      className={clsx(
        'inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium capitalize',
        planStyles[normalized] || 'bg-gray-100 text-gray-600'
      )}
    >
      {normalized}
    </span>
  );
}

export default SubscriptionBadge;
