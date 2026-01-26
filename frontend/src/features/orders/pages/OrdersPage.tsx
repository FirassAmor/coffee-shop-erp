import { Clock, CheckCircle, AlertCircle } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';

const mockOrders = [
  { id: '1', number: '20240126-0001', table: 3, status: 'preparing', total: 1250, items: 3 },
  { id: '2', number: '20240126-0002', table: 7, status: 'ready', total: 895, items: 2 },
  { id: '3', number: '20240126-0003', table: 1, status: 'pending', total: 1645, items: 4 },
];

const statusConfig = {
  pending: { label: 'Pending', color: 'bg-yellow-100 text-yellow-800', icon: Clock },
  preparing: { label: 'Preparing', color: 'bg-blue-100 text-blue-800', icon: Clock },
  ready: { label: 'Ready', color: 'bg-green-100 text-green-800', icon: CheckCircle },
  cancelled: { label: 'Cancelled', color: 'bg-red-100 text-red-800', icon: AlertCircle },
};

export default function OrdersPage() {
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Orders</h1>
          <p className="mt-1 text-gray-500">Manage and track customer orders</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline">All Orders</Button>
          <Button variant="outline">Active (3)</Button>
          <Button variant="outline">Completed</Button>
        </div>
      </div>

      {/* Orders Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {mockOrders.map((order) => {
          const status = statusConfig[order.status as keyof typeof statusConfig];
          const StatusIcon = status.icon;

          return (
            <Card key={order.id} className="hover:shadow-md transition-shadow">
              <div className="flex items-start justify-between mb-4">
                <div>
                  <p className="font-mono font-bold text-gray-900">#{order.number}</p>
                  <p className="text-sm text-gray-500">Table {order.table}</p>
                </div>
                <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium ${status.color}`}>
                  <StatusIcon className="h-3 w-3" />
                  {status.label}
                </span>
              </div>
              <div className="space-y-2 text-sm text-gray-600">
                <p>{order.items} items</p>
                <p className="text-lg font-bold text-gray-900">${(order.total / 100).toFixed(2)}</p>
              </div>
              <div className="mt-4 flex gap-2">
                <Button size="sm" className="flex-1">View</Button>
                {order.status === 'pending' && (
                  <Button size="sm" variant="secondary" className="flex-1">
                    Confirm
                  </Button>
                )}
                {order.status === 'ready' && (
                  <Button size="sm" variant="secondary" className="flex-1">
                    Serve
                  </Button>
                )}
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
