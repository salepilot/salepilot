import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button, FormField, Icon, Select } from '@salepilot/ui';
import type { ReasonActionState } from '@/shared/hooks';
import { t } from '@/shared/i18n';
import { Dialog, MutationNotice, ReasonField, reasonSchema } from '@/shared/ui';
import type { CpUser } from '../api/userSchema';
import type { RoleChange } from '../api/usersApi';
import { GRANT_ROLES, TENANT_ROLES } from '../lib/users.constants';

const ROLE = 'role';

const roleFormSchema = (user: CpUser) =>
  z
    .object({ tenantId: z.string().min(1), role: z.enum(TENANT_ROLES), reason: reasonSchema })
    .superRefine((value, ctx) => {
      const current = user.memberships.find((membership) => membership.tenantId === value.tenantId)?.role;
      if (current === value.role) ctx.addIssue({ code: 'custom', path: [ROLE], message: t('users.roleDialog.sameRole') });
    });
type RoleFormValues = z.infer<ReturnType<typeof roleFormSchema>>;

interface RoleFormProps {
  user: CpUser;
  state: ReasonActionState<CpUser, RoleChange>;
  canGrantAdmin: boolean;
}

const RoleForm = ({ user, state, canGrantAdmin }: RoleFormProps) => {
  const first = user.memberships[0];
  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isValid },
  } = useForm<RoleFormValues>({
    resolver: zodResolver(roleFormSchema(user)),
    mode: 'onChange',
    defaultValues: { tenantId: first?.tenantId ?? '', role: first?.role ?? 'viewer', reason: '' },
  });
  const reasonLength = useWatch({ control, name: 'reason' }).length;
  const onSubmit = handleSubmit((values) => state.submit(values.reason, { tenantId: values.tenantId, role: values.role }));

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <FormField label={t('users.roleDialog.membership')}>
        <Select {...register('tenantId')} disabled={state.isPending || user.memberships.length < 2}>
          {user.memberships.map((membership) => (
            <option key={membership.tenantId} value={membership.tenantId}>
              {t('users.membershipOption', { tenant: membership.tenantName, role: t(`users.tenant.${membership.role}`) })}
            </option>
          ))}
        </Select>
      </FormField>
      <FormField label={t('users.roleDialog.role')} error={errors.role?.message} hint={canGrantAdmin ? undefined : t('users.roleDialog.needsGrant')}>
        <Select {...register('role')} disabled={state.isPending} error={Boolean(errors.role)}>
          {TENANT_ROLES.map((role) => (
            <option key={role} value={role} disabled={!canGrantAdmin && GRANT_ROLES.includes(role)}>
              {t(`users.tenant.${role}`)}
            </option>
          ))}
        </Select>
      </FormField>
      <ReasonField registration={register('reason')} error={errors.reason?.message} length={reasonLength} disabled={state.isPending} />
      <MutationNotice
        error={state.error}
        isInvalid={state.isInvalid}
        conflict={{ active: state.isConflict, title: t('users.roleDialog.lastOwnerTitle'), body: t('users.roleDialog.lastOwner') }}
        onRetry={() => void onSubmit()}
      />
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" onClick={state.close} disabled={state.isPending}>
          <Icon name="X" size="sm" />
          {t('common.cancel')}
        </Button>
        <Button type="submit" variant="primary" disabled={!isValid || state.isPending} isLoading={state.isPending}>
          <Icon name="Check" size="sm" />
          {state.isPending ? t('users.roleDialog.submitting') : t('users.roleDialog.submit')}
        </Button>
      </div>
    </form>
  );
};

export interface RoleDialogProps {
  state: ReasonActionState<CpUser, RoleChange>;
  canGrantAdmin: boolean;
}

/** Cambio de rol con motivo obligatorio. Otorgar propietario o administrador exige `user:role_grant_admin` (UX; decide el servidor). */
export const RoleDialog = ({ state, canGrantAdmin }: RoleDialogProps) => (
  <Dialog open={state.target !== null} onClose={state.close} dismissible={false} title={t('users.roleDialog.title')} description={state.target ? t('users.roleDialog.description', { name: state.target.fullName }) : undefined}>
    {state.target !== null ? <RoleForm key={state.target.id} user={state.target} state={state} canGrantAdmin={canGrantAdmin} /> : null}
  </Dialog>
);

const resetFormSchema = z.object({ reason: reasonSchema });
type ResetFormValues = z.infer<typeof resetFormSchema>;

const ResetForm = ({ state }: { state: ReasonActionState<CpUser, null> }) => {
  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isValid },
  } = useForm<ResetFormValues>({ resolver: zodResolver(resetFormSchema), mode: 'onChange', defaultValues: { reason: '' } });
  const reasonLength = useWatch({ control, name: 'reason' }).length;
  const onSubmit = handleSubmit((values) => state.submit(values.reason, null));
  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <ReasonField registration={register('reason')} error={errors.reason?.message} length={reasonLength} disabled={state.isPending} />
      <MutationNotice error={state.error} isInvalid={state.isInvalid} onRetry={() => void onSubmit()} />
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" onClick={state.close} disabled={state.isPending}>
          <Icon name="X" size="sm" />
          {t('common.cancel')}
        </Button>
        <Button type="submit" variant="danger" disabled={!isValid || state.isPending} isLoading={state.isPending}>
          <Icon name="KeyRound" size="sm" />
          {state.isPending ? t('users.resetDialog.submitting') : t('users.resetDialog.submit')}
        </Button>
      </div>
    </form>
  );
};

/** Restablecer el acceso es crítico: icono + texto + confirmación con motivo, sin cierre por Escape ni clic fuera. */
export const ResetDialog = ({ state }: { state: ReasonActionState<CpUser, null> }) => (
  <Dialog open={state.target !== null} onClose={state.close} dismissible={false} title={t('users.resetDialog.title')} description={state.target ? t('users.resetDialog.description', { name: state.target.fullName }) : undefined}>
    {state.target !== null ? <ResetForm key={state.target.id} state={state} /> : null}
  </Dialog>
);
