import React, { useState } from 'react';
import { Textarea, Button } from '@/shared/ui';
import { useUpdateContact } from '../api/useContactMutations';
import { ContactViewModel } from '../api/mappers';
import { FileText, Save, CheckCircle2 } from 'lucide-react';

interface NotesEditorProps {
  contact: ContactViewModel;
  canEdit?: boolean;
}

export const NotesEditor: React.FC<NotesEditorProps> = ({ contact, canEdit = true }) => {
  const updateMutation = useUpdateContact();
  const [notes, setNotes] = useState(contact.notes || '');
  const [isEditing, setIsEditing] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handleSaveNotes = async () => {
    const previousNotes = contact.notes || '';
    setStatusMsg(null);

    try {
      await updateMutation.mutateAsync({
        id: contact.id,
        notes,
      });
      setIsEditing(false);
      setStatusMsg({ type: 'success', text: 'Notas guardadas correctamente.' });
      setTimeout(() => setStatusMsg(null), 3000);
    } catch {
      // Rollback
      setNotes(previousNotes);
      setStatusMsg({
        type: 'error',
        text: 'Error al guardar las notas. Se han restaurado las notas anteriores.',
      });
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-[var(--color-text-muted)] flex items-center gap-1">
          <FileText size={14} />
          <span>Notas Internas</span>
        </span>
        {canEdit && !isEditing && (
          <button
            onClick={() => setIsEditing(true)}
            className="text-xs text-primary hover:underline"
            aria-label="Editar notas internas"
          >
            Editar
          </button>
        )}
      </div>

      {statusMsg && (
        <p
          className={`text-xs p-2 rounded-lg flex items-center gap-1 ${
            statusMsg.type === 'success'
              ? 'bg-[var(--color-success-bg)] text-[var(--color-success-text)]'
              : 'bg-[var(--color-danger-bg)] text-red-700'
          }`}
        >
          {statusMsg.type === 'success' && <CheckCircle2 size={12} />}
          <span>{statusMsg.text}</span>
        </p>
      )}

      {isEditing ? (
        <div className="space-y-2">
          <Textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Escribe notas sobre las preferencias del cliente, detalles de pedidos, etc."
            className="text-xs min-h-[80px]"
            rows={3}
          />
          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setNotes(contact.notes || '');
                setIsEditing(false);
              }}
              className="text-xs"
            >
              Cancelar
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => void handleSaveNotes()}
              isLoading={updateMutation.isPending}
              className="text-xs flex items-center gap-1"
            >
              <Save size={12} />
              <span>Guardar</span>
            </Button>
          </div>
        </div>
      ) : (
        <p className="text-xs text-[var(--color-text)] bg-[var(--color-surface-subtle)] p-2.5 rounded-xl border border-[var(--color-border)] whitespace-pre-wrap">
          {notes || <span className="text-[var(--color-text-subtle)] italic">Sin notas registradas.</span>}
        </p>
      )}
    </div>
  );
};
