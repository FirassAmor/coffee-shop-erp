import { Plus, Search } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Card, CardHeader, CardContent } from '@/components/ui/Card';

export default function MenuPage() {
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Menu Management</h1>
          <p className="mt-1 text-gray-500">Manage your menu categories and items</p>
        </div>
        <Button>
          <Plus className="h-4 w-4" />
          Add Item
        </Button>
      </div>

      <div className="flex gap-4">
        <div className="flex-1">
          <Input placeholder="Search menu items..." leftIcon={<Search className="h-5 w-5" />} />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Categories Sidebar */}
        <Card className="lg:col-span-1">
          <CardHeader title="Categories" />
          <CardContent>
            <div className="space-y-2">
              <button className="w-full text-left px-3 py-2 rounded-lg bg-primary-50 text-primary-700 font-medium">
                All Items
              </button>
              <button className="w-full text-left px-3 py-2 rounded-lg text-gray-600 hover:bg-gray-50">
                Hot Drinks
              </button>
              <button className="w-full text-left px-3 py-2 rounded-lg text-gray-600 hover:bg-gray-50">
                Cold Drinks
              </button>
              <button className="w-full text-left px-3 py-2 rounded-lg text-gray-600 hover:bg-gray-50">
                Pastries
              </button>
              <button className="w-full text-left px-3 py-2 rounded-lg text-gray-600 hover:bg-gray-50">
                Sandwiches
              </button>
            </div>
            <div className="mt-4 pt-4 border-t">
              <Button variant="outline" size="sm" className="w-full">
                <Plus className="h-4 w-4" />
                Add Category
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Menu Items Grid */}
        <div className="lg:col-span-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
            {/* Sample menu items */}
            {['Espresso', 'Cappuccino', 'Latte', 'Mocha', 'Americano', 'Cold Brew'].map((item) => (
              <Card key={item} className="hover:shadow-md transition-shadow cursor-pointer">
                <div className="aspect-video bg-gradient-to-br from-coffee-100 to-coffee-200 rounded-t-xl" />
                <div className="p-4">
                  <h3 className="font-semibold text-gray-900">{item}</h3>
                  <p className="text-sm text-gray-500 mt-1">Delicious {item.toLowerCase()}</p>
                  <div className="flex items-center justify-between mt-3">
                    <span className="font-bold text-primary-600">$4.50</span>
                    <span className="text-xs text-green-600 bg-green-50 px-2 py-1 rounded-full">
                      Available
                    </span>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
