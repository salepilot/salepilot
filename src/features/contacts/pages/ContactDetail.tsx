import React, { useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useContact } from '../api/useContacts';
import { useAuth } from '@/features/auth/model/AuthContext';
import { Card, Button, Badge } from '@/shared/ui';
import { MaskedValue } from '@/shared/ui/molecules';
import {
  TagEditor,
  NotesEditor,
  ConsentStatus,
  DeleteContactDataDialog,
} from '../components';
import {
  ArrowLeft,
  MessageSquare,
  User,
  ShoppingBag,
  Trash2,
  Phone,
  Mail,
  MapPin,
  Calendar,
} from 'lucide-react';

export const ContactDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user, can } = useAuth();
  const { data: contact, isLoading, error } = useContact(id);

  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);

  if (isLoading) {
    return (
      <div className="space-y-6 max-w-4xl mx-auto p-4 animate-pulse">
        <div className="h-8 bg-[var(--color-border)] rounded-xl w-48" />
        <div className="h-64 bg-[var(--color-border)] rounded-2xl w-full" />
      </div>
    );
  }

  if (error || !contact) {
    return (
      <div className="max-w-4xl mx-auto p-4 text-center space-y-4">
        <Card className="p-8 text-center space-y-4">
          <h2 className="text-xl font-bold text-[var(--color-text)]">Contacto no encontrado</h2>
          <p className="text-sm text-[var(--color-text-muted)]">
            No se pudo encontrar la información del contacto especificado.
          </p>
          <Button variant="outline" onClick={() => navigate('/contacts')}>
            Volver a contactos
          </Button>
        </Card>
      </div>
    );
  }

  // Right to erasure (delete contact data) is strictly for owner and admin
  const isOwnerOrAdmin = user?.role === 'owner' || user?.role === 'admin';
  const canEditContact = can('contacts:write');

  return (
    <div className="space-y-6 max-w-4xl mx-auto pb-20">
      {/* Header & Navigation */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate('/contacts')}
            className="p-2 rounded-xl"
            aria-label="Volver a la lista de contactos"
          >
            <ArrowLeft size={18} />
          </Button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold text-[var(--color-text)]">{contact.name}</h1>
              <Badge variant="neutral" className="capitalize text-xs font-normal">
                {contact.channel || 'WhatsApp'}
              </Badge>
            </div>
            <p className="text-xs text-[var(--color-text-muted)]">
              Registrado el {new Date(contact.createdAt).toLocaleDateString('es-CO')}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <Link
            to={`/conversations?q=${encodeURIComponent(contact.phone || contact.name)}`}
            className="inline-flex items-center gap-2 px-3 py-2 text-sm font-medium text-primary bg-indigo-50 hover:bg-indigo-100 rounded-xl transition-colors"
          >
            <MessageSquare size={16} />
            <span>Ir a conversación</span>
          </Link>

          {isOwnerOrAdmin && (
            <Button
              variant="danger"
              size="sm"
              onClick={() => setIsDeleteModalOpen(true)}
              className="flex items-center gap-1.5 text-xs"
              aria-label="Eliminar datos personales del contacto"
            >
              <Trash2 size={14} />
              <span>Eliminar datos de contacto</span>
            </Button>
          )}
        </div>
      </div>

      {/* Main Contact Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Left Column: Personal Data, Tags & Notes */}
        <div className="md:col-span-2 space-y-6">
          {/* Personal Info Card */}
          <Card className="p-5 space-y-4">
            <h2 className="font-semibold text-base text-[var(--color-text)] flex items-center gap-2 border-b border-[var(--color-border)] pb-2">
              <User size={18} className="text-primary" />
              <span>Información Personal</span>
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div className="space-y-1">
                <span className="text-xs font-medium text-[var(--color-text-subtle)] flex items-center gap-1">
                  <Phone size={12} />
                  <span>Teléfono</span>
                </span>
                <MaskedValue value={contact.phone || ''} type="phone" />
              </div>

              <div className="space-y-1">
                <span className="text-xs font-medium text-[var(--color-text-subtle)] flex items-center gap-1">
                  <Mail size={12} />
                  <span>Correo Electrónico</span>
                </span>
                {contact.email ? (
                  <MaskedValue value={contact.email} type="email" />
                ) : (
                  <span className="text-xs text-[var(--color-text-subtle)] italic">No registrado</span>
                )}
              </div>

              <div className="space-y-1">
                <span className="text-xs font-medium text-[var(--color-text-subtle)] flex items-center gap-1">
                  <MapPin size={12} />
                  <span>Ciudad</span>
                </span>
                <span className="text-[var(--color-text)] font-medium">{contact.city || 'No registrada'}</span>
              </div>

              <div className="space-y-1">
                <span className="text-xs font-medium text-[var(--color-text-subtle)] flex items-center gap-1">
                  <Calendar size={12} />
                  <span>Último Contacto</span>
                </span>
                <span className="text-[var(--color-text)] font-medium">
                  {contact.lastContactAt
                    ? new Date(contact.lastContactAt).toLocaleDateString('es-CO')
                    : 'Sin registro reciente'}
                </span>
              </div>
            </div>
          </Card>

          {/* Tags & Notes */}
          <Card className="p-5 space-y-6">
            <TagEditor contact={contact} canEdit={canEditContact} />
            <div className="border-t border-[var(--color-border)] pt-4">
              <NotesEditor contact={contact} canEdit={canEditContact} />
            </div>
          </Card>

          {/* Habeas Data & Consent Status */}
          <ConsentStatus isOptedOut={false} consentDate={contact.createdAt} />
        </div>

        {/* Right Column: Order History Summary */}
        <div className="space-y-6">
          <Card className="p-5 space-y-4">
            <h2 className="font-semibold text-base text-[var(--color-text)] flex items-center gap-2 border-b border-[var(--color-border)] pb-2">
              <ShoppingBag size={18} className="text-primary" />
              <span>Historial de Compras</span>
            </h2>

            <div className="space-y-3">
              <div className="bg-[var(--color-surface-subtle)] p-3 rounded-xl border border-[var(--color-border)] flex justify-between items-center">
                <div>
                  <span className="text-xs text-[var(--color-text-subtle)] block font-medium">Pedidos realizados</span>
                  <span className="text-lg font-bold text-[var(--color-text)]">{contact.totalOrders}</span>
                </div>
                <div>
                  <span className="text-xs text-[var(--color-text-subtle)] block font-medium">Total consumido</span>
                  <span className="text-lg font-bold text-primary">{contact.totalSpent.formatted}</span>
                </div>
              </div>

              <Link
                to={`/orders?q=${encodeURIComponent(contact.name)}`}
                className="w-full inline-flex items-center justify-center gap-1 py-2 text-xs font-medium text-primary bg-indigo-50 hover:bg-indigo-100 rounded-xl transition-colors"
              >
                <span>Ver pedidos de este cliente</span>
              </Link>
            </div>
          </Card>
        </div>
      </div>

      {/* Erasure Dialog */}
      <DeleteContactDataDialog
        contact={contact}
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        onDeleted={() => navigate('/contacts')}
      />
    </div>
  );
};
