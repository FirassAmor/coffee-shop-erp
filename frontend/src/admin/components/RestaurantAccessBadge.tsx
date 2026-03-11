import { formatDistanceToNow } from 'date-fns';

interface Props {
  status: string;
  activeFrom?: string;
  activeUntil?: string;
}

interface BadgeVariant {
  label: string;
  bg: string;
  text: string;
  tooltip?: string;
}

function getBadge(status: string, activeFrom?: string, activeUntil?: string): BadgeVariant {
  if (status === 'suspended') {
    return { label: 'Suspended', bg: 'bg-red-100', text: 'text-red-700' };
  }

  const now = new Date();

  if (activeFrom) {
    const from = new Date(activeFrom);
    if (now < from) {
      return {
        label: 'Not yet active',
        bg: 'bg-yellow-100',
        text: 'text-yellow-700',
        tooltip: `Starts ${formatDistanceToNow(from, { addSuffix: true })}`,
      };
    }
  }

  if (activeUntil) {
    const until = new Date(activeUntil);
    if (now > until) {
      return {
        label: 'Expired',
        bg: 'bg-red-100',
        text: 'text-red-700',
        tooltip: `Expired ${formatDistanceToNow(until, { addSuffix: true })}`,
      };
    }

    const daysLeft = Math.ceil((until.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    if (daysLeft <= 7) {
      return {
        label: `Expires in ${daysLeft}d`,
        bg: 'bg-orange-100',
        text: 'text-orange-700',
        tooltip: `Expires ${formatDistanceToNow(until, { addSuffix: true })}`,
      };
    }
  }

  return { label: 'Active', bg: 'bg-green-100', text: 'text-green-700' };
}

export function RestaurantAccessBadge({ status, activeFrom, activeUntil }: Props) {
  const badge = getBadge(status, activeFrom, activeUntil);

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${badge.bg} ${badge.text}`}
      title={badge.tooltip}
    >
      {badge.label}
    </span>
  );
}

export default RestaurantAccessBadge;
