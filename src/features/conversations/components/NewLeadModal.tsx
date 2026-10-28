import { useEffect } from 'react';
import { Button } from '@/shared/ui';

interface NewLeadFormState {
  name: string;
  phone: string;
  channel: 'WhatsApp' | 'Instagram' | 'Web';
  notes: string;
}

interface NewLeadModalProps {
  isOpen: boolean;
  onClose: () => void;
  form: NewLeadFormState;
  onFormChange: (form: NewLeadFormState) => void;
  onSubmit: (e: React.FormEvent) => void;
  error: string | null;
}

export const NewLeadModal: React.FC<NewLeadModalProps> = ({
  isOpen,
  onClose,
  form,
  onFormChange,
  onSubmit,
  error,
}) => {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div 
      className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center z-50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
    >
      <div className="bg-[var(--color-surface)] rounded-2xl max-w-md w-full p-6 shadow-xl animate-fade-in">
        <h2 id="modal-title" className="text-lg font-bold text-[var(--color-text)] mb-1">Registrar Nuevo Lead</h2>
        <p className="text-xs text-[var(--color-text-muted)] mb-4">Ingresa los datos del cliente para iniciar conversación con bot.</p>

        {error && (
          <div className="mb-4 p-3 bg-[var(--color-danger-bg)] border border-red-200 text-red-700 text-xs rounded-xl" role="alert">
            {error}
          </div>
        )}

        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <label htmlFor="lead-name" className="block text-xs font-semibold text-[var(--color-text)] mb-1">Nombre Completo</label>
            <input 
              id="lead-name"
              type="text" 
              value={form.name}
              onChange={(e) => onFormChange({ ...form, name: e.target.value })}
              placeholder="Ej. María Gómez" 
              className="w-full p-2.5 text-sm rounded-xl border border-[var(--color-border)] focus:ring-2 focus:ring-primary outline-hidden" 
              required
            />
          </div>
          <div>
            <label htmlFor="lead-phone" className="block text-xs font-semibold text-[var(--color-text)] mb-1">WhatsApp / Teléfono</label>
            <input 
              id="lead-phone"
              type="text" 
              value={form.phone}
              onChange={(e) => onFormChange({ ...form, phone: e.target.value })}
              placeholder="+57 300 0000000" 
              className="w-full p-2.5 text-sm rounded-xl border border-[var(--color-border)] focus:ring-2 focus:ring-primary outline-hidden" 
              required
            />
          </div>
          <div>
            <label htmlFor="lead-channel" className="block text-xs font-semibold text-[var(--color-text)] mb-1">Canal de Origen</label>
            <select 
              id="lead-channel"
              value={form.channel}
              onChange={(e) => {
                const val = e.target.value;
                if (val === 'WhatsApp' || val === 'Instagram' || val === 'Web') {
                  onFormChange({ ...form, channel: val });
                }
              }}
              className="w-full p-2.5 text-sm rounded-xl border border-[var(--color-border)] focus:ring-2 focus:ring-primary outline-hidden bg-[var(--color-surface)]"
            >
              <option value="WhatsApp">WhatsApp</option>
              <option value="Instagram">Instagram</option>
              <option value="Web">Web</option>
            </select>
          </div>
          <div>
            <label htmlFor="lead-notes" className="block text-xs font-semibold text-[var(--color-text)] mb-1">Notas Iniciales</label>
            <textarea 
              id="lead-notes"
              value={form.notes}
              onChange={(e) => onFormChange({ ...form, notes: e.target.value })}
              placeholder="Interesado en..." 
              className="w-full p-2.5 text-sm rounded-xl border border-[var(--color-border)] focus:ring-2 focus:ring-primary outline-hidden h-20 resize-none" 
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" type="button" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit">
              Guardar y chatear
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};
