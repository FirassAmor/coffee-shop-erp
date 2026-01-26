import { DollarSign, ShoppingCart, Users, TrendingUp } from 'lucide-react';
import { Card, CardHeader, CardContent } from '@/components/ui/Card';

const stats = [
  { name: "Today's Revenue", value: '$1,234.56', change: '+12%', icon: DollarSign },
  { name: 'Active Orders', value: '12', change: '+3', icon: ShoppingCart },
  { name: 'Tables Occupied', value: '8/15', change: '53%', icon: Users },
  { name: 'Avg Order Value', value: '$32.50', change: '+8%', icon: TrendingUp },
];

export default function DashboardPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
        <p className="mt-1 text-gray-500">Welcome back! Here&apos;s what&apos;s happening today.</p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => (
          <Card key={stat.name} padding="md">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-500">{stat.name}</p>
                <p className="mt-1 text-2xl font-semibold text-gray-900">{stat.value}</p>
                <p className="mt-1 text-sm text-green-600">{stat.change}</p>
              </div>
              <div className="p-3 bg-primary-100 rounded-lg">
                <stat.icon className="h-6 w-6 text-primary-600" />
              </div>
            </div>
          </Card>
        ))}
      </div>

      {/* Recent Orders */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader
            title="Recent Orders"
            description="Latest orders from customers"
          />
          <CardContent>
            <div className="text-center py-8 text-gray-500">
              <ShoppingCart className="h-12 w-12 mx-auto mb-3 text-gray-300" />
              <p>No recent orders</p>
              <p className="text-sm">Orders will appear here when customers place them</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader
            title="Popular Items"
            description="Best selling items today"
          />
          <CardContent>
            <div className="text-center py-8 text-gray-500">
              <TrendingUp className="h-12 w-12 mx-auto mb-3 text-gray-300" />
              <p>No data available</p>
              <p className="text-sm">Popular items will be displayed here</p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
