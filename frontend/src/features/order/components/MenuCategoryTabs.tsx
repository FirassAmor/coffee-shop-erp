import { ResponsiveActionBar } from '../../../components/ui/ResponsiveActionBar';

interface MenuCategoryTabsProps {
  categories: { id: string; name: string }[];
  activeId: string;
  onChange: (id: string) => void;
}

export function MenuCategoryTabs({ categories, activeId, onChange }: MenuCategoryTabsProps) {
  if (categories.length === 0) {
    return null;
  }

  return (
    <ResponsiveActionBar
      title="Categories"
      moreLabel="More"
      visibleCount={4}
      desktopClassName="hidden sm:flex sm:flex-wrap sm:gap-1.5"
      mobileClassName="flex flex-wrap gap-1.5 sm:hidden"
      activeClassName="bg-amber-600 text-white border-amber-600 shadow-sm shadow-amber-600/30"
      inactiveClassName="bg-gray-100 text-gray-600 border-gray-200 hover:bg-amber-50 hover:text-amber-700 hover:border-amber-200"
      items={categories.map((cat) => ({
        id: cat.id,
        label: cat.name,
        selected: cat.id === activeId,
        onSelect: () => {
          onChange(cat.id);
        },
      }))}
    />
  );
}
