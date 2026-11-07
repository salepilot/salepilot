import React, { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { z } from 'zod';
import { Badge, Button, Card, FormField, Icon, Select } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { panelPath, redirectToProvider } from '@/shared/navigation';
import { useDeleteChannel, useToggleChannel } from '../api/useChannels';
import {
  CHANNEL_OPTIONS,
  CHANNEL_TYPES,
  CONNECT_RESULT_PARAMS,
  CONNECT_NAME_MAX,
  connectErrorCodeSchema,
} from '../channels.constants';
import type { TranslationKey } from '@/shared/i18n/types';

/** Parámetros con los que el mock manda al usuario a este proveedor simulado. */
export const DEV_PROVIDER_PARAMS = {
  channel: 'channel',
  type: 'type',
  name: 'name',
  mode: 'mode',
} as const;

const paramsSchema = z.object({
  channel: z.string().min(1),
  type: z.enum([CHANNEL_TYPES.whatsapp, CHANNEL_TYPES.instagram, CHANNEL_TYPES.messenger, CHANNEL_TYPES.webchat]),
  name: z.string().trim().min(1).max(CONNECT_NAME_MAX),
  mode: z.enum(['connect', 'reconnect']),
});

const ERROR_LABELS: Record<z.infer<typeof connectErrorCodeSchema>, TranslationKey> = {
  access_denied: 'settings.devProvider.errors.access_denied',
  provider_unavailable: 'settings.devProvider.errors.provider_unavailable',
  state_mismatch: 'settings.devProvider.errors.state_mismatch',
  session_expired: 'settings.devProvider.errors.session_expired',
  plan_limit_reached: 'settings.devProvider.errors.plan_limit_reached',
};

/**
 * Solo desarrollo. Hace de página del proveedor (Meta u otro) para probar el viaje completo de la
 * conexión sin backend: pide permiso, y al volver deja el canal conectado o muestra el error elegido.
 * Con un servidor real esta pantalla no existe: la dirección de autorización apunta al proveedor.
 */
export const DevProviderPage: React.FC = () => {
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const toggleChannel = useToggleChannel();
  const deleteChannel = useDeleteChannel();
  const [errorCode, setErrorCode] = useState<z.infer<typeof connectErrorCodeSchema>>('access_denied');
  const [failed, setFailed] = useState(false);

  const parsed = paramsSchema.safeParse({
    channel: searchParams.get(DEV_PROVIDER_PARAMS.channel),
    type: searchParams.get(DEV_PROVIDER_PARAMS.type),
    name: searchParams.get(DEV_PROVIDER_PARAMS.name),
    mode: searchParams.get(DEV_PROVIDER_PARAMS.mode),
  });
  const isBusy = toggleChannel.isPending || deleteChannel.isPending;

  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
    document.title = `${t('settings.devProvider.title')} · ${t('common.appName')}`;
  }, [t]);

  const backToChannels = (query: string) => redirectToProvider(`${panelPath.channels()}?${query}`);

  if (!parsed.success) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[var(--color-background)] p-4">
        <Card className="w-full max-w-md space-y-4 p-6">
          <h1 ref={headingRef} tabIndex={-1} className="text-xl font-bold text-[var(--color-text)] outline-none">
            {t('settings.devProvider.invalidTitle')}
          </h1>
          <p className="text-sm text-[var(--color-text-muted)]">{t('settings.devProvider.invalidMessage')}</p>
          <Button type="button" variant="outline" onClick={() => backToChannels('')}>
            <Icon name="ArrowLeft" size={14} />
            <span>{t('settings.devProvider.backToChannels')}</span>
          </Button>
        </Card>
      </main>
    );
  }

  const { channel: channelId, type, name, mode } = parsed.data;
  const typeLabel = CHANNEL_OPTIONS.find((option) => option.id === type)?.label;

  /** Autorizar deja el canal conectado (y limpia el aviso de atención al reconectar) y vuelve con el id. */
  const authorize = async () => {
    setFailed(false);
    try {
      await toggleChannel.mutateAsync({ id: channelId, newStatus: 'active' });
      backToChannels(`${CONNECT_RESULT_PARAMS.connected}=${encodeURIComponent(channelId)}`);
    } catch {
      setFailed(true);
    }
  };

  /** Rechazar o fallar: un canal nuevo no debe quedar a medias; uno que se reconecta se conserva. */
  const returnWithError = async (code: z.infer<typeof connectErrorCodeSchema>) => {
    setFailed(false);
    try {
      if (mode === 'connect') await deleteChannel.mutateAsync(channelId);
      backToChannels(`${CONNECT_RESULT_PARAMS.error}=${code}`);
    } catch {
      setFailed(true);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-[var(--color-background)] p-4">
      <Card className="w-full max-w-md space-y-5 p-6">
        <div className="space-y-2">
          <Badge variant="warning" className="gap-1 text-xs">
            <Icon name="FlaskConical" size={12} /> {t('settings.devProvider.devOnly')}
          </Badge>
          <h1 ref={headingRef} tabIndex={-1} className="text-xl font-bold text-[var(--color-text)] outline-none">
            {t('settings.devProvider.title')}
          </h1>
          <p className="text-sm text-[var(--color-text-muted)]">
            {t('settings.devProvider.intro', { name, type: typeLabel ? t(typeLabel) : type })}
          </p>
        </div>

        <section aria-labelledby="dev-provider-permissions" className="space-y-2 rounded-xl bg-[var(--color-surface-subtle)] p-3">
          <h2 id="dev-provider-permissions" className="text-sm font-semibold text-[var(--color-text)]">
            {t('settings.devProvider.permissionsTitle')}
          </h2>
          <ul className="list-disc space-y-1 pl-5 text-xs text-[var(--color-text-muted)]">
            <li>{t('settings.devProvider.permissionRead')}</li>
            <li>{t('settings.devProvider.permissionReply')}</li>
          </ul>
        </section>

        {failed && (
          <p role="alert" className="text-xs text-[var(--color-danger-text)]">
            {t('settings.devProvider.failed')}
          </p>
        )}

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" disabled={isBusy} onClick={() => void returnWithError('access_denied')}>
            <Icon name="X" size={14} />
            <span>{t('settings.devProvider.cancel')}</span>
          </Button>
          <Button type="button" variant="primary" isLoading={toggleChannel.isPending} disabled={isBusy} onClick={() => void authorize()}>
            <Icon name="Check" size={14} />
            <span>{t('settings.devProvider.authorize')}</span>
          </Button>
        </div>

        <div className="space-y-3 border-t border-[var(--color-border)] pt-4">
          <FormField label={t('settings.devProvider.simulateError')} hint={t('settings.devProvider.simulateErrorHint')}>
            <Select
              value={errorCode}
              onChange={(event) => {
                const next = connectErrorCodeSchema.safeParse(event.target.value);
                if (next.success) setErrorCode(next.data);
              }}
            >
              {connectErrorCodeSchema.options.map((code) => (
                <option key={code} value={code}>
                  {t(ERROR_LABELS[code])}
                </option>
              ))}
            </Select>
          </FormField>
          <Button type="button" variant="outline" disabled={isBusy} isLoading={deleteChannel.isPending} onClick={() => void returnWithError(errorCode)}>
            <Icon name="Undo2" size={14} />
            <span>{t('settings.devProvider.returnWithError')}</span>
          </Button>
        </div>
      </Card>
    </main>
  );
};

