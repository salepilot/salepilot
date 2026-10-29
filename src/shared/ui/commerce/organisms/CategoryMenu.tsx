import React from 'react';

interface Category {
  id: string;
  name: string;
  slug: string;
}

interface CategoryMenuProps {
  categories: Category[];
  activeCategory?: string;
  onSelect: (slug: string) => void;
}

export const CategoryMenu: React.FC<CategoryMenuProps> = ({
  categories,
  activeCategory,
  onSelect,
}) => {
  return (
    <nav className="flex items-center gap-6 overflow-x-auto pb-4 scrollbar-hide border-b">
      <button
        onClick={() => onSelect('')}
        className={`whitespace-nowrap pb-2 text-sm font-medium transition-colors border-b-2 ${
          !activeCategory ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-900'
        }`}
      >
        Todos
      </button>
      {categories.map((cat) => (
        <button
          key={cat.id}
          onClick={() => onSelect(cat.slug)}
          className={`whitespace-nowrap pb-2 text-sm font-medium transition-colors border-b-2 ${
            activeCategory === cat.slug ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-900'
          }`}
        >
          {cat.name}
        </button>
      ))}
    </nav>
  );
};
