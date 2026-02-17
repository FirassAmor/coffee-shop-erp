import clsx from 'clsx';

interface Props {
  status: string;
}

const statusStyles: Record<string, string> = {
  active: 'bg-green-100 text-green-800',
  suspended: 'bg-red-100 text-red-800',
  pending: 'bg-yellow-100 text-yellow-800',
  deleted: 'bg-gray-100 text-gray-800',
};

export function RestaurantStatusBadge({ status }: Props) {
  const normalized = status?.toLowerCase() || 'unknown';
  return (
    <span
      className={clsx(
        'inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium capitalize',
        statusStyles[normalized] || 'bg-gray-100 text-gray-600'
      )}
    >
      {normalized}
    </span>
  );
}

export default RestaurantStatusBadge;
