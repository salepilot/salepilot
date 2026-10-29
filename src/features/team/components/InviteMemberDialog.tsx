import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { UserPlus } from 'lucide-react';
import { Button, Input, Select } from '@/shared/ui';

const inviteSchema = z.object({
  email: z.string().email('Correo electrónico inválido'),
  role: z.enum(['admin', 'agent', 'viewer']),
});

type InviteFormData = z.infer<typeof inviteSchema>;

interface InviteMemberDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onInvite: (data: InviteFormData) => void;
  isLoading?: boolean;
}

export const InviteMemberDialog: React.FC<InviteMemberDialogProps> = ({
  isOpen,
  onClose,
  onInvite,
  isLoading,
}) => {
  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
  } = useForm<InviteFormData>({
    resolver: zodResolver(inviteSchema),
    defaultValues: {
      role: 'agent',
    },
  });

  if (!isOpen) return null;

  const onSubmit = (data: InviteFormData) => {
    onInvite(data);
    reset();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
      <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-6 space-y-5 animate-in fade-in zoom-in-95 duration-200">
        <div className="flex items-center justify-between border-b border-gray-100 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-indigo-50 text-indigo-600 rounded-xl">
              <UserPlus size={20} />
            </div>
            <div>
              <h2 className="text-lg font-bold text-gray-900">Invitar Colaborador</h2>
              <p className="text-xs text-gray-500">Envía una invitación por correo a tu nuevo compañero</p>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-gray-700">Correo Electrónico</label>
            <Input
              {...register('email')}
              placeholder="colaborador@ejemplo.co"
              type="email"
              error={Boolean(errors.email)}
            />
            {errors.email && (
              <span className="text-xs text-red-500">{errors.email.message}</span>
            )}
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-gray-700">Rol en la Cuenta</label>
            <Select
              {...register('role')}
              error={Boolean(errors.role)}
            >
              <option value="admin">Administrador (Control total salvo propietario)</option>
              <option value="agent">Asesor / Ventas (Chats, pedidos y contactos)</option>
              <option value="viewer">Solo Lectura (Visualización sin edición)</option>
            </Select>
            {errors.role && (
              <span className="text-xs text-red-500">{errors.role.message}</span>
            )}
            <p className="text-[11px] text-gray-500 mt-1">
              Los asesores pueden atender conversaciones y gestionar clientes asignados.
            </p>
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-gray-100">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={isLoading}
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={isLoading}
            >
              {isLoading ? 'Enviando...' : 'Enviar Invitación'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};
