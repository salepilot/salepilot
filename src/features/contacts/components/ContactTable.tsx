import React from 'react';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell, Button, Badge } from '@/shared/ui';
import { MaskedValue } from '@/shared/ui/molecules';
import { ContactViewModel } from '../api/mappers';
import { ChevronRight, MessageSquare } from 'lucide-react';
import { Link } from 'react-router-dom';

interface ContactTableProps {
  contacts: ContactViewModel[];
  onSelectContact?: (contact: ContactViewModel) => void;
}

export const ContactTable: React.FC<ContactTableProps> = ({ contacts, onSelectContact }) => {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead scope="col">Nombre</TableHead>
          <TableHead scope="col">Teléfono</TableHead>
          <TableHead scope="col">Correo</TableHead>
          <TableHead scope="col">Etiquetas</TableHead>
          <TableHead scope="col">Pedidos</TableHead>
          <TableHead scope="col">Total Consumido</TableHead>
          <TableHead scope="col" className="text-right">
            Acciones
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {contacts.map((contact) => (
          <TableRow key={contact.id} className="hover:bg-[var(--color-surface-subtle)]/80 transition-colors">
            <TableCell className="font-semibold text-[var(--color-text)]">{contact.name}</TableCell>
            <TableCell>
              <MaskedValue value={contact.phone || ''} type="phone" />
            </TableCell>
            <TableCell>
              <MaskedValue value={contact.email || ''} type="email" />
            </TableCell>
            <TableCell>
              <div className="flex flex-wrap gap-1 max-w-[180px]">
                {contact.tags && contact.tags.length > 0 ? (
                  contact.tags.map((t) => (
                    <Badge key={t} variant="neutral" className="text-[10px] py-0 px-1.5 font-normal">
                      {t}
                    </Badge>
                  ))
                ) : (
                  <span className="text-xs text-[var(--color-text-subtle)] italic">Sin etiquetas</span>
                )}
              </div>
            </TableCell>
            <TableCell className="font-mono text-xs">{contact.totalOrders}</TableCell>
            <TableCell className="font-bold text-[var(--color-text)]">{contact.totalSpent.formatted}</TableCell>
            <TableCell className="text-right">
              <div className="flex items-center justify-end gap-2">
                <Link
                  to={`/conversations?q=${encodeURIComponent(contact.phone || contact.name)}`}
                  className="p-1.5 text-[var(--color-text-subtle)] hover:text-primary rounded-lg hover:bg-[var(--color-surface-subtle)] transition-colors"
                  title="Ver conversación"
                  aria-label={`Ver conversación con ${contact.name}`}
                >
                  <MessageSquare size={16} />
                </Link>

                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onSelectContact?.(contact)}
                  className="flex items-center gap-1 text-xs"
                  aria-label={`Ver detalle del contacto ${contact.name}`}
                >
                  <span>Ver detalle</span>
                  <ChevronRight size={14} />
                </Button>
              </div>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
};
