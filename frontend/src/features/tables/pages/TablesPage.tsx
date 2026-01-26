import { QrCode, Users } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';

const mockTables = [
  { id: '1', number: 1, capacity: 2, status: 'available' },
  { id: '2', number: 2, capacity: 2, status: 'occupied' },
  { id: '3', number: 3, capacity: 4, status: 'occupied' },
  { id: '4', number: 4, capacity: 4, status: 'available' },
  { id: '5', number: 5, capacity: 4, status: 'reserved' },
  { id: '6', number: 6, capacity: 6, status: 'available' },
  { id: '7', number: 7, capacity: 2, status: 'occupied' },
  { id: '8', number: 8, capacity: 4, status: 'cleaning' },
];

const statusConfig = {
  available: { label: 'Available', color: 'bg-green-100 text-green-800 border-green-200' },
  occupied: { label: 'Occupied', color: 'bg-red-100 text-red-800 border-red-200' },
  reserved: { label: 'Reserved', color: 'bg-yellow-100 text-yellow-800 border-yellow-200' },
  cleaning: { label: 'Cleaning', color: 'bg-gray-100 text-gray-800 border-gray-200' },
};

export default function TablesPage() {
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Tables</h1>
          <p className="mt-1 text-gray-500">Manage restaurant tables and QR codes</p>
        </div>
        <Button>
          <QrCode className="h-4 w-4" />
          Add Table
        </Button>
      </div>

      {/* Status Summary */}
      <div className="flex flex-wrap gap-4">
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded-full bg-green-500" />
          <span className="text-sm text-gray-600">Available (4)</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded-full bg-red-500" />
          <span className="text-sm text-gray-600">Occupied (3)</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded-full bg-yellow-500" />
          <span className="text-sm text-gray-600">Reserved (1)</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded-full bg-gray-400" />
          <span className="text-sm text-gray-600">Cleaning (1)</span>
        </div>
      </div>

      {/* Tables Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
        {mockTables.map((table) => {
          const status = statusConfig[table.status as keyof typeof statusConfig];

          return (
            <Card
              key={table.id}
              className={`text-center cursor-pointer hover:shadow-md transition-shadow border-2 ${status.color}`}
              padding="sm"
            >
              <div className="aspect-square flex flex-col items-center justify-center">
                <span className="text-3xl font-bold text-gray-900">{table.number}</span>
                <div className="flex items-center gap-1 mt-2 text-gray-500">
                  <Users className="h-4 w-4" />
                  <span className="text-sm">{table.capacity}</span>
                </div>
                <span className="mt-2 text-xs font-medium">{status.label}</span>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Quick Actions */}
      <Card>
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-semibold text-gray-900">QR Codes</h3>
            <p className="text-sm text-gray-500">Download QR codes for all tables</p>
          </div>
          <Button variant="outline">
            <QrCode className="h-4 w-4" />
            Download All QR Codes
          </Button>
        </div>
      </Card>
    </div>
  );
}
