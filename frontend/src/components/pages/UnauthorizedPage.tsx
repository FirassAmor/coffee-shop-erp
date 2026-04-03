import { Link, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/Button';

export function UnauthorizedPage() {
  const navigate = useNavigate();

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gray-50 px-4">
      <div className="text-center">
        {/* Lock icon */}
        <div className="mx-auto mb-6 flex h-24 w-24 items-center justify-center rounded-full bg-red-100">
          <svg
            className="h-12 w-12 text-red-600"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
            />
          </svg>
        </div>

        {/* Title */}
        <h1 className="text-4xl font-bold text-gray-900">Access Denied</h1>

        {/* Description */}
        <p className="mt-4 text-lg text-gray-600">
          You don&apos;t have permission to access this page.
        </p>
        <p className="mt-2 text-gray-500">
          If you believe this is an error, please contact your administrator.
        </p>

        {/* Actions */}
        <div className="mt-8 flex flex-col items-center gap-4 sm:flex-row sm:justify-center">
          <Button
            onClick={() => {
              navigate(-1);
            }}
            variant="outline"
          >
            Go Back
          </Button>
          <Link to="/dashboard">
            <Button>Go to Dashboard</Button>
          </Link>
        </div>

        {/* Help link */}
        <p className="mt-8 text-sm text-gray-500">
          Need help?{' '}
          <Link to="/support" className="font-medium text-primary-600 hover:text-primary-500">
            Contact Support
          </Link>
        </p>
      </div>
    </div>
  );
}

export default UnauthorizedPage;
