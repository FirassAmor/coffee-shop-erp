interface TableWelcomeBannerProps {
  tableNumber: number | null;
  restaurantName: string;
  loading: boolean;
}

export function TableWelcomeBanner({
  tableNumber,
  restaurantName,
  loading,
}: TableWelcomeBannerProps) {
  if (loading) {
    return (
      <div className="bg-gradient-to-r from-amber-500 to-amber-600 rounded-xl p-5 text-white">
        <div className="animate-pulse space-y-2">
          <div className="h-6 w-40 bg-white/30 rounded" />
          <div className="h-4 w-24 bg-white/20 rounded" />
        </div>
      </div>
    );
  }

  return (
    <div className="bg-gradient-to-r from-amber-500 to-amber-600 rounded-xl p-5 text-white">
      <h1 className="text-xl font-bold">{restaurantName}</h1>
      {tableNumber !== null && (
        <div className="mt-1 flex items-center gap-2">
          <span className="inline-flex items-center justify-center bg-white/20 rounded-full px-3 py-0.5 text-sm font-medium">
            Table {tableNumber}
          </span>
        </div>
      )}
    </div>
  );
}
