import React, { useState } from 'react';
import type { UseFormRegister, FieldErrors, Control } from 'react-hook-form';
import { Controller } from 'react-hook-form';
import type { BotConfigFormValues } from '../../model/validation';
import { FormField, Input, Textarea, Button, Badge, Card } from '@/shared/ui';
import { Plus, Trash2, CheckCircle2, Clock, XCircle, FileText } from 'lucide-react';

interface QuickRepliesSectionProps {
  register: UseFormRegister<BotConfigFormValues>;
  errors: FieldErrors<BotConfigFormValues>;
  control: Control<BotConfigFormValues>;
  readOnly?: boolean;
}

export const QuickRepliesSection: React.FC<QuickRepliesSectionProps> = ({
  errors,
  control,
  readOnly = false,
}) => {
  const [newShortcut, setNewShortcut] = useState('');
  const [newText, setNewText] = useState('');

  const renderStatusBadge = (status: 'approved' | 'pending' | 'rejected') => {
    switch (status) {
      case 'approved':
        return (
          <Badge variant="success" className="gap-1 text-xs">
            <CheckCircle2 size={12} /> Aprobada
          </Badge>
        );
      case 'pending':
        return (
          <Badge variant="warning" className="gap-1 text-xs">
            <Clock size={12} /> En Revisión
          </Badge>
        );
      case 'rejected':
        return (
          <Badge variant="danger" className="gap-1 text-xs">
            <XCircle size={12} /> Rechazada
          </Badge>
        );
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-base font-bold text-gray-900">Respuestas Rápidas y Plantillas</h3>
        <p className="text-xs text-gray-500">Gestiona accesos directos de teclado e imita plantillas oficiales de Meta / WhatsApp.</p>
      </div>

      {/* Quick Replies Section */}
      <Controller
        name="quickReplies"
        control={control}
        render={({ field: { value = [], onChange } }) => (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold text-gray-800">Biblioteca de Respuestas Rápidas</h4>
              <span className="text-xs text-gray-400 font-mono">{value.length} guardadas</span>
            </div>

            {!readOnly && (
              <Card className="p-3.5 bg-gray-50 border border-gray-200 space-y-3">
                <span className="text-xs font-semibold text-gray-700">Agregar Nueva Respuesta Rápida</span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <Input
                    value={newShortcut}
                    onChange={(e) => setNewShortcut(e.target.value)}
                    placeholder="/atajo (ej: /envio)"
                    className="text-xs font-mono"
                  />
                  <Input
                    value={newText}
                    onChange={(e) => setNewText(e.target.value)}
                    placeholder="Texto de la respuesta..."
                    className="text-xs sm:col-span-2"
                  />
                </div>
                <div className="flex justify-end">
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    disabled={!newShortcut.trim() || !newText.trim()}
                    onClick={() => {
                      const shortcut = newShortcut.startsWith('/') ? newShortcut : `/${newShortcut}`;
                      onChange([...value, { id: `qr_${Date.now()}`, shortcut, text: newText }]);
                      setNewShortcut('');
                      setNewText('');
                    }}
                    className="text-xs gap-1"
                  >
                    <Plus size={14} />
                    <span>Agregar Respuesta</span>
                  </Button>
                </div>
              </Card>
            )}

            <div className="space-y-2">
              {value.map((qr, index) => (
                <div
                  key={qr.id || index}
                  className="p-3 bg-white border border-gray-200 rounded-xl flex items-center justify-between gap-3 text-xs"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <span className="font-mono font-bold text-indigo-700 bg-indigo-50 px-2.5 py-1 rounded-lg shrink-0">
                      {qr.shortcut}
                    </span>
                    <span className="text-gray-800 truncate">{qr.text}</span>
                  </div>
                  {!readOnly && (
                    <button
                      type="button"
                      onClick={() => {
                        onChange(value.filter((_, i) => i !== index));
                      }}
                      className="text-gray-400 hover:text-red-600 p-1 shrink-0"
                      aria-label={`Eliminar respuesta rápida ${qr.shortcut}`}
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              ))}
              {value.length === 0 && (
                <p className="text-xs text-gray-400 italic py-2">No hay respuestas rápidas creadas.</p>
              )}
            </div>
          </div>
        )}
      />

      {/* WhatsApp Templates Section */}
      <Controller
        name="whatsappTemplates"
        control={control}
        render={({ field: { value = [] } }) => (
          <div className="space-y-3 pt-4 border-t border-gray-100">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-sm font-bold text-gray-800 flex items-center gap-2">
                  <FileText size={16} className="text-green-600" />
                  <span>Plantillas de WhatsApp Business</span>
                </h4>
                <p className="text-xs text-gray-500">Estado de aprobación sincronizado con Meta Business Manager.</p>
              </div>
            </div>

            <div className="space-y-2">
              {value.map((tmpl) => (
                <div
                  key={tmpl.id}
                  className="p-3.5 bg-gray-50 border border-gray-200 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-xs text-gray-900">{tmpl.name}</span>
                      <Badge variant="info" className="text-[10px] py-0 px-1.5 uppercase">
                        {tmpl.category}
                      </Badge>
                    </div>
                    <p className="text-xs text-gray-600 line-clamp-2">{tmpl.content}</p>
                  </div>
                  <div className="shrink-0">{renderStatusBadge(tmpl.status)}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      />
    </div>
  );
};
