import { Clock, ChefHat, CheckCircle } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';

const mockKitchenOrders = [
  {
    id: '1',
    orderNumber: '20240126-0001',
    table: 3,
    createdAt: '2 min ago',
    items: [
      { id: '1', name: 'Cappuccino', quantity: 2, status: 'preparing' },
      { id: '2', name: 'Croissant', quantity: 1, status: 'ready' },
    ],
  },
  {
    id: '2',
    orderNumber: '20240126-0003',
    table: 1,
    createdAt: '5 min ago',
    items: [
      { id: '3', name: 'Latte', quantity: 1, status: 'pending' },
      { id: '4', name: 'Espresso', quantity: 2, status: 'pending' },
      { id: '5', name: 'Chocolate Muffin', quantity: 2, status: 'pending' },
    ],
  },
];

const itemStatusConfig = {
  pending: { label: 'Pending', color: 'bg-yellow-100 text-yellow-800', action: 'Start' },
  preparing: { label: 'Preparing', color: 'bg-blue-100 text-blue-800', action: 'Ready' },
  ready: { label: 'Ready', color: 'bg-green-100 text-green-800', action: 'Served' },
};

export default function KitchenPage() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-primary-100 rounded-lg">
            <ChefHat className="h-6 w-6 text-primary-600" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Kitchen Display</h1>
            <p className="text-gray-500">Real-time order management</p>
          </div>
        </div>
        <div className="flex items-center gap-2 text-sm text-gray-500">
          <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
          Live
        </div>
      </div>

      {/* Kitchen Orders */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {mockKitchenOrders.map((order) => (
          <Card key={order.id} className="border-l-4 border-l-primary-500">
            <div className="flex items-start justify-between mb-4">
              <div>
                <p className="font-mono font-bold text-lg text-gray-900">
                  #{order.orderNumber.slice(-4)}
                </p>
                <p className="text-sm text-gray-500">Table {order.table}</p>
              </div>
              <div className="flex items-center gap-1 text-sm text-gray-500">
                <Clock className="h-4 w-4" />
                {order.createdAt}
              </div>
            </div>

            <div className="space-y-3">
              {order.items.map((item) => {
                const status = itemStatusConfig[item.status as keyof typeof itemStatusConfig];

                return (
                  <div
                    key={item.id}
                    className="flex items-center justify-between p-3 bg-gray-50 rounded-lg"
                  >
                    <div className="flex items-center gap-3">
                      <span className="font-bold text-primary-600">{item.quantity}x</span>
                      <span className="font-medium text-gray-900">{item.name}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-2 py-1 rounded-full text-xs font-medium ${status.color}`}
                      >
                        {status.label}
                      </span>
                      <Button size="sm" variant="ghost">
                        {item.status === 'ready' ? (
                          <CheckCircle className="h-4 w-4 text-green-600" />
                        ) : (
                          status.action
                        )}
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-4 pt-4 border-t flex gap-2">
              <Button variant="secondary" className="flex-1">
                All Ready
              </Button>
              <Button className="flex-1">Complete Order</Button>
            </div>
          </Card>
        ))}
      </div>

      {mockKitchenOrders.length === 0 && (
        <Card className="py-12 text-center">
          <ChefHat className="h-16 w-16 mx-auto text-gray-300 mb-4" />
          <p className="text-xl font-medium text-gray-600">No active orders</p>
          <p className="text-gray-500 mt-1">New orders will appear here automatically</p>
        </Card>
      )}
    </div>
  );
}
