import React from 'react';
import { useSearchParams } from 'react-router-dom';
import { Input, Select, Button } from '@/shared/ui';
import { Search, FilterX } from 'lucide-react';

export const ContactFilters: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();

  const setFilter = (key: string, value: string) => {
    const newParams = new URLSearchParams(searchParams);
    if (value) {
      newParams.set(key, value);
    } else {
      newParams.delete(key);
    }
    newParams.delete('cursor'); // Reset cursor on filter change
    setSearchParams(newParams);
  };

  const clearFilters = () => {
    setSearchParams(new URLSearchParams());
  };

  const currentQ = searchParams.get('q') || '';
  const currentChannel = searchParams.get('channel') || '';
  const currentTag = searchParams.get('tag') || '';

  const hasActiveFilters = Boolean(currentQ || currentChannel || currentTag);

  return (
    <div className="bg-[var(--color-surface)] p-4 rounded-2xl border border-[var(--color-border)] shadow-xs space-y-3">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="relative">
          <Input
            placeholder="Buscar por nombre, tel o email..."
            value={currentQ}
            onChange={(e) => setFilter('q', e.target.value)}
            className="w-full pl-9"
            aria-label="Buscar contactos por nombre, teléfono o correo"
          />
          <Search size={16} className="absolute left-3 top-3 text-[var(--color-text-subtle)] pointer-events-none" />
        </div>

        <Select
          value={currentChannel}
          onChange={(e) => setFilter('channel', e.target.value)}
          aria-label="Filtrar por canal de contacto"
          options={[
            { label: 'Todos los canales', value: '' },
            { label: 'WhatsApp', value: 'whatsapp' },
            { label: 'Instagram', value: 'instagram' },
            { label: 'Messenger', value: 'messenger' },
            { label: 'Web Chat', value: 'web_chat' },
          ]}
        />

        <Input
          placeholder="Filtrar por etiqueta..."
          value={currentTag}
          onChange={(e) => setFilter('tag', e.target.value)}
          aria-label="Filtrar por etiqueta de contacto"
        />
      </div>

      {hasActiveFilters && (
        <div className="flex justify-end pt-2 border-t border-[var(--color-border)]">
          <Button
            variant="ghost"
            size="sm"
            onClick={clearFilters}
            className="text-xs text-[var(--color-text-muted)] hover:text-[var(--color-danger)] flex items-center gap-1"
          >
            <FilterX size={14} />
            <span>Limpiar filtros</span>
          </Button>
        </div>
      )}
    </div>
  );
};
