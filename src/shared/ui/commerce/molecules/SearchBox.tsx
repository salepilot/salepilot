import { RESULTS_ID, SUGGESTION_DELAY_MS, SUGGESTION_TYPE } from './searchBox.constants';
import { Icon } from '../../atoms/Icon';
import React, { useState, useEffect, useRef } from 'react';
import { useSearchSuggestions } from '../../../commerce/hooks';
import { Input } from '../../atoms/Input';
import { useDebounce } from '@/shared/hooks';

interface SearchBoxProps {
  onSearch: (query: string) => void;
  placeholder?: string;
  /** Texto con el que arranca el campo (por ejemplo, la búsqueda actual en la dirección). */
  initialValue?: string;
}

import { useTranslation } from '@/shared/i18n';

export const SearchBox: React.FC<SearchBoxProps> = ({ onSearch, placeholder, initialValue = '' }) => {
  const { t } = useTranslation();
  const [query, setQuery] = useState(initialValue);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);
  
  // Las sugerencias esperan a que la persona deje de escribir: una petición por pausa, no por tecla.
  const debouncedQuery = useDebounce(query.trim(), SUGGESTION_DELAY_MS);
  const { data: suggestions } = useSearchSuggestions(debouncedQuery);

  const allSuggestions = [
    ...(suggestions?.categories.map(c => ({ type: SUGGESTION_TYPE.category, ...c })) || []),
    ...(suggestions?.products.map(p => ({ type: SUGGESTION_TYPE.product, ...p })) || [])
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
        onSearch(query.trim());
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
        aria-controls={RESULTS_ID}
        aria-activedescendant={selectedIndex >= 0 ? `suggestion-${selectedIndex}` : undefined}
      />
      
      {showSuggestions && allSuggestions.length > 0 && (
        <ul
          id="search-results"
          role="listbox"
          className="absolute z-50 w-full bg-[var(--color-surface)] border mt-1 rounded-lg shadow-lg max-h-80 overflow-y-auto scroll-thin"
        >
          {allSuggestions.map((item, index) => (
            // eslint-disable-next-line jsx-a11y/click-events-have-key-events -- patrón combobox: el teclado actúa desde el campo (aria-activedescendant + Enter)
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
                selectedIndex === index ? 'bg-[var(--color-primary-light)] text-[var(--color-primary)]' : 'hover:bg-[var(--color-surface-subtle)]'
              }`}
            >
              <div className="flex items-center gap-3">
                {item.type === SUGGESTION_TYPE.category ? <Icon name="Folder" size={20} /> : <Icon name="Package" size={20} />}
                <div>
                  <span className="block font-medium text-sm">{item.name}</span>
                  {item.type === SUGGESTION_TYPE.category && <span className="text-xs text-[var(--color-text-subtle)]">{t('catalog.category')}</span>}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
