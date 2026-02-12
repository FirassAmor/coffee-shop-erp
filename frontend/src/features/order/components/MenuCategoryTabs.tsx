import { useRef, useEffect } from 'react';

interface MenuCategoryTabsProps {
  categories: { id: string; name: string }[];
  activeId: string;
  onChange: (id: string) => void;
}

export function MenuCategoryTabs({
  categories,
  activeId,
  onChange,
}: MenuCategoryTabsProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const activeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (activeRef.current && scrollRef.current) {
      activeRef.current.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
        inline: 'center',
      });
    }
  }, [activeId]);

  if (categories.length === 0) {
    return null;
  }

  return (
    <div
      ref={scrollRef}
      className="overflow-x-auto scrollbar-none"
      style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
    >
      <div className="flex gap-2 pb-1">
        {categories.map((cat) => (
          <button
            key={cat.id}
            ref={cat.id === activeId ? activeRef : undefined}
            onClick={() => {
              onChange(cat.id);
            }}
            className={`px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-colors ${
              cat.id === activeId
                ? 'bg-amber-500 text-white'
                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            }`}
          >
            {cat.name}
          </button>
        ))}
      </div>
    </div>
  );
}
