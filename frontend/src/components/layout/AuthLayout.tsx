import { Outlet } from 'react-router-dom';
import { Coffee } from 'lucide-react';

export function AuthLayout() {
  return (
    <div className="min-h-screen flex">
      {/* Left side - Form */}
      <div className="flex-1 flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-20 xl:px-24">
        <div className="mx-auto w-full max-w-sm lg:w-96">
          <div className="flex items-center gap-2 mb-8">
            <div className="p-2 bg-primary-100 rounded-lg">
              <Coffee className="h-8 w-8 text-primary-600" />
            </div>
            <span className="text-2xl font-bold text-gray-900">Coffee Shop ERP</span>
          </div>
          <Outlet />
        </div>
      </div>

      {/* Right side - Image/Branding */}
      <div className="hidden lg:block relative w-0 flex-1">
        <div className="absolute inset-0 bg-gradient-to-br from-primary-600 to-primary-800">
          <div className="absolute inset-0 bg-black/20" />
          <div className="absolute inset-0 flex flex-col items-center justify-center p-12 text-white">
            <Coffee className="h-24 w-24 mb-8 opacity-90" />
            <h2 className="text-4xl font-bold text-center mb-4">
              Manage Your Coffee Shop with Ease
            </h2>
            <p className="text-xl text-center text-white/80 max-w-md">
              Streamline orders, manage your menu, and grow your business with our comprehensive ERP
              system.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
