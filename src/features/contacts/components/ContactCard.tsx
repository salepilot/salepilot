import React from 'react';
import { Card, Button, Badge } from '@/shared/ui';
import { MaskedValue } from '@/shared/ui/molecules';
import { ContactViewModel } from '../api/mappers';
import { ChevronRight, MessageSquare, Tag } from 'lucide-react';
import { Link } from 'react-router-dom';

interface ContactCardProps {
  contact: ContactViewModel;
  onSelect?: (contact: ContactViewModel) => void;
}

export const ContactCard: React.FC<ContactCardProps> = ({ contact, onSelect }) => {
  return (
    <Card className="p-4 flex flex-col justify-between space-y-3 hover:shadow-md transition-shadow">
      <div className="flex justify-between items-start gap-2">
        <div>
          <h3 className="font-semibold text-[var(--color-text)] text-sm">{contact.name}</h3>
          <span className="text-xs text-[var(--color-text-subtle)] capitalize">{contact.channel || 'WhatsApp'}</span>
        </div>
        <Badge variant="neutral" className="text-xs font-mono">
          {contact.totalOrders} {contact.totalOrders === 1 ? 'pedido' : 'pedidos'}
        </Badge>
      </div>

      <div className="space-y-1 text-xs">
        <div className="flex items-center gap-2">
          <span className="text-[var(--color-text-subtle)] w-16">Teléfono:</span>
          <MaskedValue value={contact.phone || ''} type="phone" />
        </div>
        {contact.email && (
          <div className="flex items-center gap-2">
            <span className="text-[var(--color-text-subtle)] w-16">Correo:</span>
            <MaskedValue value={contact.email} type="email" />
          </div>
        )}
      </div>

      {contact.tags && contact.tags.length > 0 && (
        <div className="flex flex-wrap gap-1 items-center pt-1">
          <Tag size={12} className="text-[var(--color-text-subtle)]" />
          {contact.tags.map((t) => (
            <span key={t} className="text-[10px] bg-[var(--color-surface-subtle)] text-[var(--color-text-muted)] px-1.5 py-0.5 rounded-md">
              {t}
            </span>
          ))}
        </div>
      )}

      <div className="flex justify-between items-center pt-2 border-t border-[var(--color-border)]">
        <div>
          <span className="text-xs text-[var(--color-text-subtle)] block">Total consumido</span>
          <span className="font-bold text-sm text-[var(--color-text)]">{contact.totalSpent.formatted}</span>
        </div>

        <div className="flex items-center gap-2">
          <Link
            to={`/conversations?q=${encodeURIComponent(contact.phone || contact.name)}`}
            className="p-2 text-[var(--color-text-muted)] hover:text-primary rounded-lg bg-[var(--color-surface-subtle)] hover:bg-[var(--color-surface-subtle)] transition-colors"
            title="Ir a chat con el contacto"
            aria-label={`Ver chat con ${contact.name}`}
          >
            <MessageSquare size={16} />
          </Link>

          <Button
            variant="outline"
            size="sm"
            onClick={() => onSelect?.(contact)}
            className="flex items-center gap-1 text-xs"
            aria-label={`Ver detalle de contacto ${contact.name}`}
          >
            <span>Detalle</span>
            <ChevronRight size={14} />
          </Button>
        </div>
      </div>
    </Card>
  );
};
