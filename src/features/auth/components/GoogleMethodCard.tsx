import { useState } from 'react';
import { Button, Card, Dialog, Icon, useToast } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { MethodIcon } from './MethodIcon';
import { useLinkGoogleMutation, useUnlinkIdentityMutation } from '../api/useAuthApi';
import { describeAccessError } from '../model/accessErrors';
import { redirectToProvider } from '../model/google';

interface GoogleMethodCardProps {
  /** Id de la identidad de Google si ya está vinculada. */
  identityId: string | undefined;
}

/** Vincular lleva a Google y vuelve a /acceso/retorno; desconectar pide confirmación y respeta «el último método». */
export const GoogleMethodCard = ({ identityId }: GoogleMethodCardProps) => {
  const { t } = useTranslation();
  const { showSuccess } = useToast();
  const [error, setError] = useState<string | null>(null);
  const [isConfirming, setIsConfirming] = useState(false);
  const linkGoogle = useLinkGoogleMutation();
  const unlink = useUnlinkIdentityMutation();

  const handleLink = async () => {
    setError(null);
    try {
      redirectToProvider(await linkGoogle.mutateAsync());
    } catch (err: unknown) {
      setError(describeAccessError(err, t, 'auth.accessError.providerFailed').message);
    }
  };

  const handleUnlink = async () => {
    if (!identityId) return;
    setError(null);
    try {
      await unlink.mutateAsync(identityId);
      showSuccess(t('auth.methods.google.unlinkedToast'));
    } catch (err: unknown) {
      setError(describeAccessError(err, t, 'auth.methods.saveError').message);
    } finally {
      setIsConfirming(false);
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
        <Button type="button" variant="outline" onClick={() => setIsConfirming(true)}>
          <Icon name="Unlink" size={16} />
          <span>{t('auth.methods.google.unlink')}</span>
        </Button>
      ) : (
        <Button type="button" variant="primary" onClick={() => void handleLink()} isLoading={linkGoogle.isPending}>
          <Icon name="Link" size={16} />
          <span>{t('auth.methods.google.link')}</span>
        </Button>
      )}

      <Dialog
        isOpen={isConfirming}
        onClose={() => setIsConfirming(false)}
        maxWidth="sm"
        title={t('auth.methods.google.unlinkTitle')}
        description={t('auth.methods.google.unlinkBody')}
        dismissible={false}
      >
        <div className="flex flex-col gap-2 pt-2 sm:flex-row sm:items-center sm:justify-end">
          <Button type="button" variant="outline" onClick={() => setIsConfirming(false)}>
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
