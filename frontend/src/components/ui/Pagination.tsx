import { ChevronLeft, ChevronRight } from 'lucide-react';

interface PaginationProps {
  readonly page: number;
  readonly pageSize: number;
  readonly total: number;
  readonly onPageChange: (page: number) => void;
  readonly className?: string;
}

export function Pagination({ page, pageSize, total, onPageChange, className }: PaginationProps) {
  const totalPages = Math.ceil(total / pageSize);
  if (totalPages <= 1) {
    return null;
  }

  const from = (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);

  // Build visible page numbers with ellipsis
  const pages: (number | 'ellipsis-start' | 'ellipsis-end')[] = [];
  if (totalPages <= 7) {
    for (let i = 1; i <= totalPages; i++) {
      pages.push(i);
    }
  } else {
    pages.push(1);
    if (page > 3) {
      pages.push('ellipsis-start');
    }
    const start = Math.max(2, page - 1);
    const end = Math.min(totalPages - 1, page + 1);
    for (let i = start; i <= end; i++) {
      pages.push(i);
    }
    if (page < totalPages - 2) {
      pages.push('ellipsis-end');
    }
    pages.push(totalPages);
  }

  return (
    <nav
      className={`flex items-center justify-between gap-2 ${className ?? ''}`}
      aria-label="Pagination navigation"
    >
      <p className="text-sm text-gray-500">
        Showing <span className="font-medium">{from}</span>–
        <span className="font-medium">{to}</span> of <span className="font-medium">{total}</span>
      </p>

      <div className="flex items-center gap-1">
        <button
          onClick={() => {
            onPageChange(page - 1);
          }}
          disabled={page === 1}
          aria-label="Go to previous page"
          className="p-1.5 rounded-md text-gray-500 hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>

        {pages.map((p) => {
          if (p === 'ellipsis-start' || p === 'ellipsis-end') {
            return (
              <span key={p} className="px-2 text-gray-400 select-none">
                …
              </span>
            );
          }
          return (
            <button
              key={p}
              onClick={() => {
                onPageChange(p);
              }}
              aria-label={`Go to page ${p}`}
              aria-current={p === page ? 'page' : undefined}
              className={`min-w-[2rem] h-8 px-2 rounded-md text-sm font-medium transition-colors ${
                p === page ? 'bg-primary-600 text-white' : 'text-gray-700 hover:bg-gray-100'
              }`}
            >
              {p}
            </button>
          );
        })}

        <button
          onClick={() => {
            onPageChange(page + 1);
          }}
          disabled={page === totalPages}
          aria-label="Go to next page"
          className="p-1.5 rounded-md text-gray-500 hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </nav>
  );
}
