import { useState } from 'react';
import { Button, Card, Dialog, Icon, useToast } from '@/shared/ui';
import { ApiError } from '@/shared/api';
import { useOnlineStatus } from '@/shared/hooks';
import { useTranslation } from '@/shared/i18n';
import { MethodIcon } from './MethodIcon';
import { ReauthDialog } from './ReauthDialog';
import { useLinkGoogleMutation, useUnlinkIdentityMutation } from '../api/useAuthApi';
import { describeAccessError } from '../model/accessErrors';
import { redirectToProvider } from '../model/google';

interface GoogleMethodCardProps {
  /** Id de la identidad de Google si ya está vinculada. */
  identityId: string | undefined;
  hasPassword: boolean;
  email: string;
  /** Es el único método de acceso: no se ofrece desconectar (el servidor también lo rechaza con 409). */
  isLastMethod: boolean;
}

const REAUTH_REQUIRED = 'reauth_required';
const LAST_METHOD_HINT_ID = 'google-last-method-hint';

/** Vincular y desconectar piden confirmar la identidad; desconectar además pide confirmación y respeta «el último método». */
export const GoogleMethodCard = ({ identityId, hasPassword, email, isLastMethod }: GoogleMethodCardProps) => {
  const { t } = useTranslation();
  const { showSuccess } = useToast();
  const isOnline = useOnlineStatus();
  const [error, setError] = useState<string | null>(null);
  // Confirmar la identidad va antes de desconectar: el token (5 min) vive solo en memoria de esta tarjeta.
  const [unlinkToken, setUnlinkToken] = useState<string | null>(null);
  const isConfirming = unlinkToken !== null;
  const [reauthFor, setReauthFor] = useState<'link' | 'unlink' | null>(null);
  const linkGoogle = useLinkGoogleMutation();
  const unlink = useUnlinkIdentityMutation();

  /** Con la identidad ya confirmada (token de 5 minutos) pide la dirección de Google y navega. */
  const handleLink = async (reauthToken: string) => {
    setError(null);
    setReauthFor(null);
    try {
      redirectToProvider(await linkGoogle.mutateAsync(reauthToken));
    } catch (err: unknown) {
      setError(describeAccessError(err, t, 'auth.accessError.providerFailed').message);
    }
  };

  const handleUnlink = async () => {
    if (!identityId || unlinkToken === null) return;
    setError(null);
    try {
      await unlink.mutateAsync({ identityId, reauthToken: unlinkToken });
      showSuccess(t('auth.methods.google.unlinkedToast'));
      setUnlinkToken(null);
    } catch (err: unknown) {
      // La confirmación venció: se pide de nuevo en vez de dejar a la persona con un error.
      if (err instanceof ApiError && err.code === REAUTH_REQUIRED) {
        setUnlinkToken(null);
        setReauthFor('unlink');
        setError(t('auth.reauth.expired'));
        return;
      }
      setUnlinkToken(null);
      setError(describeAccessError(err, t, 'auth.methods.saveError').message);
    }
  };

  return (
    <Card className="p-5 space-y-4">
      <div className="space-y-1">
        <h2 className="flex items-center gap-2 text-base font-bold text-[var(--color-text)]">
          <MethodIcon method="google" />
          {t('auth.methods.google.title')}
        </h2>
        <p className="text-sm text-[var(--color-text-muted)]">
          {identityId ? t('auth.methods.google.linked') : t('auth.methods.google.notLinked')}
        </p>
      </div>

      {error && (
        <div role="alert" className="p-3 bg-[var(--color-danger-bg)] text-[var(--color-danger-text)] rounded-xl text-xs font-semibold">
          {error}
        </div>
      )}

      {identityId ? (
        <div className="space-y-2">
          <Button
            type="button"
            variant="outline"
            disabled={isLastMethod || !isOnline}
            aria-describedby={isLastMethod ? LAST_METHOD_HINT_ID : undefined}
            onClick={() => {
              setError(null);
              setReauthFor('unlink');
            }}
          >
            <Icon name="Unlink" size={16} />
            <span>{t('auth.methods.google.unlink')}</span>
          </Button>
          {isLastMethod && (
            <p id={LAST_METHOD_HINT_ID} className="text-xs text-[var(--color-text-muted)]">
              {t('auth.methods.lastMethod')}
            </p>
          )}
        </div>
      ) : (
        <Button type="button" variant="primary" disabled={!isOnline} onClick={() => setReauthFor('link')} isLoading={linkGoogle.isPending}>
          <Icon name="Link" size={16} />
          <span>{t('auth.methods.google.link')}</span>
        </Button>
      )}

      <ReauthDialog
        isOpen={reauthFor !== null}
        hasPassword={hasPassword}
        email={email}
        onClose={() => setReauthFor(null)}
        onConfirmed={(token) => {
          if (reauthFor === 'unlink') {
            setUnlinkToken(token);
            setReauthFor(null);
            return;
          }
          return handleLink(token);
        }}
      />

      <Dialog
        isOpen={isConfirming}
        onClose={() => setUnlinkToken(null)}
        maxWidth="sm"
        title={t('auth.methods.google.unlinkTitle')}
        description={t('auth.methods.google.unlinkBody')}
        dismissible={false}
      >
        <div className="flex flex-col gap-2 pt-2 sm:flex-row sm:items-center sm:justify-end">
          <Button type="button" variant="outline" onClick={() => setUnlinkToken(null)}>
            <Icon name="X" size={16} />
            <span>{t('common.cancel')}</span>
          </Button>
          <Button type="button" variant="danger" onClick={() => void handleUnlink()} isLoading={unlink.isPending}>
            <Icon name="Unlink" size={16} />
            <span>{t('auth.methods.google.unlinkConfirm')}</span>
          </Button>
        </div>
      </Dialog>
    </Card>
  );
};
