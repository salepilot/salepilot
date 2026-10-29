import React, { useState, useEffect, useRef } from 'react';
import { useSearchSuggestions } from '../../../commerce/hooks';
import { Input } from '../../atoms/Input';

interface SearchBoxProps {
  onSearch: (query: string) => void;
  placeholder?: string;
}

import { useTranslation } from '@/shared/i18n';

export const SearchBox: React.FC<SearchBoxProps> = ({ onSearch, placeholder }) => {
  const { t } = useTranslation();
  const [query, setQuery] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);
  
  const { data: suggestions } = useSearchSuggestions(query);

  const allSuggestions = [
    ...(suggestions?.categories.map(c => ({ type: 'category', ...c })) || []),
    ...(suggestions?.products.map(p => ({ type: 'product', ...p })) || [])
  ];

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      setSelectedIndex(prev => Math.min(prev + 1, allSuggestions.length - 1));
    } else if (e.key === 'ArrowUp') {
      setSelectedIndex(prev => Math.max(prev - 1, -1));
    } else if (e.key === 'Enter') {
      if (selectedIndex >= 0) {
        const selected = allSuggestions[selectedIndex];
        onSearch(selected.name);
        setShowSuggestions(false);
      } else {
        onSearch(query);
        setShowSuggestions(false);
      }
    } else if (e.key === 'Escape') {
      setShowSuggestions(false);
    }
  };

  return (
    <div ref={containerRef} className="relative w-full max-w-md">
      <Input
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setShowSuggestions(true);
          setSelectedIndex(-1);
        }}
        onKeyDown={handleKeyDown}
        onFocus={() => setShowSuggestions(true)}
        placeholder={placeholder || t('storefront.header.searchPlaceholder')}
        aria-label={placeholder || t('storefront.header.searchPlaceholder')}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={showSuggestions && allSuggestions.length > 0}
        aria-haspopup="listbox"
        aria-controls="search-results"
        aria-activedescendant={selectedIndex >= 0 ? `suggestion-${selectedIndex}` : undefined}
      />
      
      {showSuggestions && allSuggestions.length > 0 && (
        <ul
          id="search-results"
          role="listbox"
          className="absolute z-50 w-full bg-white border mt-1 rounded-lg shadow-lg max-h-80 overflow-y-auto"
        >
          {allSuggestions.map((item, index) => (
            <li
              key={`${item.type}-${item.id}`}
              id={`suggestion-${index}`}
              role="option"
              aria-selected={selectedIndex === index}
              onClick={() => {
                onSearch(item.name);
                setShowSuggestions(false);
              }}
              className={`p-3 cursor-pointer flex items-center justify-between transition-colors ${
                selectedIndex === index ? 'bg-blue-50 text-blue-700' : 'hover:bg-gray-50'
              }`}
            >
              <div className="flex items-center gap-3">
                <span className="text-lg">{item.type === 'category' ? '📁' : '📦'}</span>
                <div>
                  <span className="block font-medium text-sm">{item.name}</span>
                  {item.type === 'category' && <span className="text-xs text-gray-400">{t('catalog.category')}</span>}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
