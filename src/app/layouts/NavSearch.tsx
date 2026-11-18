import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Icon, Input } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import type { NavItem } from './navigation';

interface NavSearchProps {
  /** Pantallas que la persona puede abrir (las mismas del menú: respetan rol y plan). */
  items: readonly NavItem[];
  className?: string;
}

/** Atajo que enfoca el buscador (valor de `aria-keyshortcuts`). */
const SHORTCUTS = 'Control+K Meta+K';
const COMBINING_MARKS = /[̀-ͯ]/g;

/** Sin tildes ni mayúsculas, para que «catalogo» encuentre «Catálogo». */
const normalize = (value: string): string => value.normalize('NFD').replace(COMBINING_MARKS, '').toLowerCase().trim();

/**
 * Campo de búsqueda de pantallas en la cabecera del panel (el `Input` con lupa de los listados). Al escribir, un
 * desplegable bajo el campo ofrece solo las pantallas que el menú ya ofrece a esa persona; no cambia permisos ni
 * acceso. Combobox accesible: flechas para moverse, Enter para abrir, Escape para limpiar. Ctrl o Cmd + K lo enfoca.
 */
export const NavSearch = ({ items, className = '' }: NavSearchProps) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const listId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [isFocused, setIsFocused] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  const needle = normalize(query);
  const results = useMemo(() => (needle === '' ? [] : items.filter((item) => normalize(t(item.labelKey)).includes(needle))), [items, needle, t]);
  const isOpen = isFocused && needle !== '';

  useEffect(() => {
    const handleShortcut = (event: globalThis.KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        inputRef.current?.focus();
      }
    };
    document.addEventListener('keydown', handleShortcut);
    return () => document.removeEventListener('keydown', handleShortcut);
  }, []);

  const open = (item: NavItem) => {
    setQuery('');
    setActiveIndex(0);
    inputRef.current?.blur();
    navigate(item.path);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') {
      setQuery('');
      return;
    }
    if (!isOpen || results.length === 0) return;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((index) => (index + 1) % results.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((index) => (index - 1 + results.length) % results.length);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const target = results[activeIndex];
      if (target) open(target);
    }
  };

  const optionId = (index: number) => `${listId}-option-${index}`;

  return (
    <div className={`relative ${className}`}>
      <Input
        ref={inputRef}
        type="search"
        role="combobox"
        aria-label={t('layout.navSearch.label')}
        aria-expanded={isOpen}
        aria-controls={listId}
        aria-activedescendant={isOpen && results.length > 0 ? optionId(activeIndex) : undefined}
        aria-autocomplete="list"
        aria-keyshortcuts={SHORTCUTS}
        autoComplete="off"
        startIcon={<Icon name="Search" size={18} />}
        placeholder={t('layout.navSearch.placeholder')}
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
          setActiveIndex(0);
        }}
        onFocus={() => setIsFocused(true)}
        onBlur={() => setIsFocused(false)}
        onKeyDown={handleKeyDown}
      />

      {isOpen && (
        <div className="absolute left-0 right-0 top-full z-40 mt-1 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-1 shadow-xl">
          {results.length === 0 ? (
            <p role="status" className="px-3 py-3 text-sm text-[var(--color-text-muted)]">
              {t('layout.navSearch.empty', { query: query.trim() })}
            </p>
          ) : (
            <ul id={listId} role="listbox" aria-label={t('layout.navSearch.results')} className="max-h-72 space-y-0.5 overflow-y-auto">
              {results.map((item, index) => (
                <li
                  key={item.path}
                  id={optionId(index)}
                  role="option"
                  aria-selected={index === activeIndex}
                  // `mousedown` (no `click`): el campo pierde el foco antes del clic y cerraría la lista.
                  onMouseDown={(event) => {
                    event.preventDefault();
                    open(item);
                  }}
                  onMouseEnter={() => setActiveIndex(index)}
                  className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-3 text-sm font-medium text-[var(--color-text)] ${
                    index === activeIndex ? 'bg-[var(--color-primary-light)]' : ''
                  }`}
                >
                  <Icon name={item.icon} size={18} variant="muted" />
                  <span className="min-w-0 truncate">{t(item.labelKey)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
};
