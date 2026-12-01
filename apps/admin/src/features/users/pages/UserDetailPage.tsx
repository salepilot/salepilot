import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { z } from 'zod';
import { Button, EmptyState, Icon, PAGE_WIDTH_CLASSES, RESPONSIVE_GRID, Skeleton } from '@salepilot/ui';
import { CP_PATHS } from '@/app/router/routes.constants';
import { useSession } from '@/features/auth';
import { classifyError } from '@/shared/api';
import { useDynamicPageTitle, useOnlineStatus, useResource } from '@/shared/hooks';
import { formatDateTime, t } from '@/shared/i18n';
import { DetailHeader, ErrorState, Fact, LoadingRegion } from '@/shared/ui';
import { fetchUser } from '../api/usersApi';
import { ImpersonateDialog, ResetAccessDialog, RoleDialog } from '../components/UserDialogs';
import { UserStatusBadge } from '../components/UserStatusBadge';
import { notifyImpersonationChanged } from '../lib/impersonationEvents';

/** El retorno solo acepta una dirección interna del listado (con su búsqueda, filtros y página); cualquier otra cosa vuelve a `/usuarios`. */
const originSchema = z.object({ from: z.string().startsWith(CP_PATHS.users).max(300) });

type Action = 'role' | 'reset' | 'impersonate' | null;

/**
 * Ficha de una persona (patrón 1F «ficha con acciones»): datos y pertenencias, y tres acciones críticas con motivo:
 * cambiar rol, restablecer acceso y suplantar. Cada una se oculta sin su permiso (UX) y el servidor la rechaza de todos
 * modos (403). El correo va enmascarado: no hay revelar ni copiar.
 */
const UserDetailPage = () => {
  const { userId = '' } = useParams<{ userId: string }>();
  const location = useLocation();
  const navigate = useNavigate();
  const { can, account } = useSession();
  const online = useOnlineStatus();
  const canRead = can('user:read');
  const { data, error, isLoading, isRefreshing, refresh, apply } = useResource(userId, (signal) => fetchUser(userId, signal), canRead);
  const [action, setAction] = useState<Action>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const origin = originSchema.safeParse(location.state);
  const backTo = origin.success ? origin.data.from : CP_PATHS.users;

  useDynamicPageTitle(data ? `${data.fullName === '' ? t('users.unnamed') : data.fullName} · ${t('routeTitles.users')}` : t('routeTitles.users'));
  const focusedFor = useRef<string | null>(null);
  useEffect(() => {
    if (data && focusedFor.current !== data.id) {
      focusedFor.current = data.id;
      headingRef.current?.focus({ preventScroll: true });
    }
  }, [data]);

  const kind = error === null ? null : classifyError(error, online);
  const forbidden = !canRead || kind === 'forbidden';
  const notFound = kind === 'not_found';
  const activeMemberships = data?.memberships ?? [];

  const actions = data ? (
    <div className="flex flex-wrap gap-2">
      {can('user:role_change') ? (
        <Button variant="outline" onClick={() => setAction('role')} disabled={activeMemberships.length === 0}>
          <Icon name="UserCog" size="sm" />
          {t('users.detail.actions.role')}
        </Button>
      ) : null}
      {can('user:reset_access') ? (
        <Button variant="outline" onClick={() => setAction('reset')}>
          <Icon name="KeyRound" size="sm" />
          {t('users.detail.actions.reset')}
        </Button>
      ) : null}
      {can('impersonation:start') ? (
        <Button variant="danger" onClick={() => setAction('impersonate')} disabled={activeMemberships.length === 0}>
          <Icon name="Eye" size="sm" />
          {t('users.detail.actions.impersonate')}
        </Button>
      ) : null}
    </div>
  ) : undefined;

  return (
    <div className={`${PAGE_WIDTH_CLASSES.detail} flex flex-col gap-6`}>
      <DetailHeader
        backTo={backTo}
        headingRef={headingRef}
        isLoading={isLoading}
        title={data ? (data.fullName === '' ? t('users.unnamed') : data.fullName) : t('routeTitles.users')}
        badges={data ? <UserStatusBadge status={data.status} /> : undefined}
        subtitle={data?.emailMasked}
        actions={actions}
      />
      <p role="status" aria-live="polite" className={notice ? 'flex items-start gap-2 rounded-xl border border-[var(--color-success-text)]/30 bg-[var(--color-success-bg)] p-3 text-sm text-[var(--color-success-text)]' : 'sr-only'}>
        {notice ? <Icon name="CircleCheck" size="sm" className="mt-0.5 shrink-0" /> : null}
        {notice}
      </p>

      {forbidden ? <EmptyState title={t('users.detail.forbiddenTitle')} description={t('forbidden.body')} icon={<Icon name="Lock" size="lg" />} /> : null}
      {!forbidden && notFound ? (
        <EmptyState
          title={t('users.detail.notFoundTitle')}
          description={t('users.detail.notFoundBody')}
          icon={<Icon name="Users" size="lg" />}
          actionLabel={t('users.detail.backToList')}
          actionIcon={<Icon name="ArrowLeft" size="sm" />}
          onAction={() => navigate(CP_PATHS.users)}
        />
      ) : null}
      {!forbidden && !notFound && error !== null && !isLoading && !isRefreshing ? (
        <ErrorState error={error} title={t('users.detail.loadErrorTitle')} onRetry={refresh} />
      ) : null}
      {isLoading ? (
        <LoadingRegion className="flex flex-col gap-4">
          <Skeleton className="h-[12rem] rounded-2xl" />
        </LoadingRegion>
      ) : null}

      {data ? (
        <div aria-busy={isRefreshing} className={`flex flex-col gap-6 ${isRefreshing ? 'opacity-60 transition-opacity' : 'transition-opacity'}`}>
          <section aria-labelledby="user-data-title" className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-card)] p-5">
            <h2 id="user-data-title" className="mb-4 text-base font-semibold">
              {t('users.detail.data.title')}
            </h2>
            <dl className={RESPONSIVE_GRID.form}>
              <Fact label={t('users.detail.data.email')}>{data.emailMasked}</Fact>
              <Fact label={t('users.detail.data.lastActive')}>{data.lastActiveAt ? formatDateTime(data.lastActiveAt) : t('users.neverActive')}</Fact>
            </dl>
          </section>
          <section aria-labelledby="user-memberships-title" className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-card)] p-5">
            <h2 id="user-memberships-title" className="mb-4 text-base font-semibold">
              {t('users.detail.memberships.title')}
            </h2>
            {data.memberships.length === 0 ? (
              <p className="text-sm text-[var(--color-text-muted)]">{t('users.detail.memberships.none')}</p>
            ) : (
              <ul className="flex flex-col divide-y divide-[var(--color-border)]">
                {data.memberships.map((membership) => (
                  <li key={membership.tenantId} className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0">
                    <span className="min-w-0 break-words text-sm font-medium text-[var(--color-text)]">{membership.tenantName}</span>
                    <span className="rounded-full bg-[var(--color-surface-hover)] px-2.5 py-1 text-xs font-medium text-[var(--color-text)]">{t(`users.roles.${membership.role}`)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      ) : null}

      {data ? (
        <>
          <RoleDialog
            user={data}
            open={action === 'role'}
            onClose={() => setAction(null)}
            onDone={(user) => {
              apply(user);
              setAction(null);
              setNotice(t('users.detail.role.success'));
            }}
          />
          <ResetAccessDialog
            user={data}
            open={action === 'reset'}
            onClose={() => setAction(null)}
            onDone={() => {
              setAction(null);
              setNotice(t('users.detail.reset.success'));
            }}
          />
          <ImpersonateDialog
            user={data}
            open={action === 'impersonate'}
            canWrite={account?.role === 'SUPER_ADMIN'}
            onClose={() => setAction(null)}
            onDone={() => {
              setAction(null);
              setNotice(t('users.detail.impersonate.success'));
              notifyImpersonationChanged();
            }}
          />
        </>
      ) : null}
    </div>
  );
};

export default UserDetailPage;
