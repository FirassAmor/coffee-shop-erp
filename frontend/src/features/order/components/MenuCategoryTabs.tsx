import { useRef, useEffect } from 'react';

interface MenuCategoryTabsProps {
  categories: { id: string; name: string }[];
  activeId: string;
  onChange: (id: string) => void;
}

export function MenuCategoryTabs({ categories, activeId, onChange }: MenuCategoryTabsProps) {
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
      <div className="flex gap-1.5 pb-0.5 pt-0.5">
        {categories.map((cat) => (
          <button
            key={cat.id}
            ref={cat.id === activeId ? activeRef : undefined}
            onClick={() => {
              onChange(cat.id);
            }}
            className={`px-4 py-1.5 rounded-full text-sm font-semibold whitespace-nowrap transition-all ${
              cat.id === activeId
                ? 'bg-amber-500 text-white shadow-sm shadow-amber-500/30 scale-[1.04]'
                : 'bg-gray-100 text-gray-500 hover:bg-amber-50 hover:text-amber-700'
            }`}
          >
            {cat.name}
          </button>
        ))}
      </div>
    </div>
  );
}
