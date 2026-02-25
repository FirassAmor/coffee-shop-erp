const roleColors: Record<string, string> = {
  OWNER: 'bg-purple-100 text-purple-800',
  MANAGER: 'bg-blue-100 text-blue-800',
  STAFF: 'bg-green-100 text-green-800',
  KITCHEN: 'bg-orange-100 text-orange-800',
  CASHIER: 'bg-yellow-100 text-yellow-800',
  super_admin: 'bg-red-100 text-red-800',
  owner: 'bg-purple-100 text-purple-800',
  manager: 'bg-blue-100 text-blue-800',
  staff: 'bg-green-100 text-green-800',
  kitchen: 'bg-orange-100 text-orange-800',
  cashier: 'bg-yellow-100 text-yellow-800',
};

interface Props {
  role: string;
}

export function RoleBadge({ role }: Props) {
  const color = roleColors[role] || 'bg-gray-100 text-gray-800';
  const label = role.toUpperCase().replace('_', ' ');

  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${color}`}>
      {label}
    </span>
  );
}

export default RoleBadge;
