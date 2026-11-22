import { useCallback } from 'react';
import { useCpQuery, type CpQueryState } from '@/shared/api';
import { useReasonAction, type ReasonActionState } from '@/shared/hooks';
import { changeUserRole, fetchUsers, resetUserAccess, type RoleChange } from '../api/usersApi';
import type { CpUser, UserPage } from '../api/userSchema';
import { LAST_OWNER_CODE, NO_CONFLICT_CODE } from '../lib/users.constants';
import type { UsersParams } from '../lib/usersParams';

/** Consulta del listado sobre `useCpQuery`: UNA petición por cambio de búsqueda, filtro o página. */
export const useUsersList = (params: UsersParams, enabled: boolean): CpQueryState<UserPage> => {
  const { q, status, tenantId, page } = params;
  return useCpQuery(`${q}|${status ?? ''}|${tenantId}|${page}`, (signal) => fetchUsers({ q, status, tenantId, page }, signal), enabled);
};

/** Cambio de rol con confirmación y motivo. El conflicto 409 `last_owner` se explica en el diálogo. */
export const useRoleChange = (onDone: (user: CpUser) => void): ReasonActionState<CpUser, RoleChange> => {
  const run = useCallback((user: CpUser, change: RoleChange, reason: string, key: string) => changeUserRole(user.id, change, reason, key), []);
  return useReasonAction(run, onDone, LAST_OWNER_CODE);
};

/** Restablecer el acceso con confirmación y motivo (sin datos extra: el payload es `null`). */
export const useAccessReset = (onDone: (user: CpUser) => void): ReasonActionState<CpUser, null> => {
  const run = useCallback(async (user: CpUser, _payload: null, reason: string, key: string) => resetUserAccess(user.id, reason, key), []);
  const done = useCallback((_result: void, user: CpUser) => onDone(user), [onDone]);
  return useReasonAction(run, done, NO_CONFLICT_CODE);
};
