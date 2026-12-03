import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { components } from '@/shared/api';
import {
  Button,
  Card,
  Dialog,
  ErrorState,
  FormField,
  Icon,
  IconButton,
  Input,
  Skeleton,
  useToast,
} from '@/shared/ui';
import { ApiError } from '@/shared/api';
import { useOnlineStatus } from '@/shared/hooks';
import { formatDate, useTranslation } from '@/shared/i18n';
import {
  useCreatePasskeyMutation,
  useDeletePasskeyMutation,
  usePasskeys,
  useRenamePasskeyMutation,
} from '../api/useAuthApi';
import { describeAccessError } from '../model/accessErrors';
import { isPasskeySupported, PasskeyError } from '../model/passkey';
import { createPasskeyNameSchema, type PasskeyNameValues } from '../model/validation';
import { MethodIcon } from './MethodIcon';
import { ReauthDialog } from './ReauthDialog';

type Passkey = components['schemas']['Passkey'];

const REAUTH_REQUIRED = 'reauth_required';
const LAST_METHOD_HINT_ID = 'passkeys-last-method-hint';

interface PasskeyNameDialogProps {
  title: string;
  description: string;
  submitLabel: string;
  initialName: string;
  isSubmitting: boolean;
  error: string | null;
  onClose: () => void;
  onSubmit: (name: string) => void;
}

/** Diálogo compartido para crear y renombrar: solo cambia el nombre visible. */
const PasskeyNameDialog = ({
  title,
  description,
  submitLabel,
  initialName,
  isSubmitting,
  error,
  onClose,
  onSubmit,
}: PasskeyNameDialogProps) => {
  const { t } = useTranslation();
  const schema = useMemo(() => createPasskeyNameSchema(t), [t]);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<PasskeyNameValues>({ resolver: zodResolver(schema), defaultValues: { name: initialName } });

  return (
    <Dialog
      isOpen
      onClose={onClose}
      maxWidth="sm"
      title={title}
      description={description}
      dismissible={!isSubmitting}
    >
      <form onSubmit={handleSubmit(({ name }) => onSubmit(name.trim()))} className="space-y-4" noValidate>
        {error && (
          <div role="alert" className="p-3 bg-[var(--color-danger-bg)] text-[var(--color-danger-text)] rounded-xl text-xs font-semibold">
            {error}
          </div>
        )}
        <FormField label={t('auth.methods.passkeys.nameLabel')} error={errors.name?.message} required>
          <Input
            {...register('name')}
            autoComplete="off"
            maxLength={60}
            placeholder={t('auth.methods.passkeys.namePlaceholder')}
            disabled={isSubmitting}
          />
        </FormField>
        <div className="flex justify-end gap-3 pt-2">
          <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting}>
            <Icon name="X" size={16} />
            <span>{t('common.cancel')}</span>
          </Button>
          <Button type="submit" variant="primary" isLoading={isSubmitting}>
            <Icon name="Fingerprint" size={16} />
            <span>{submitLabel}</span>
          </Button>
        </div>
      </form>
    </Dialog>
  );
};

/** Seguridad → Métodos de acceso: passkeys registradas, alta, renombrado y eliminación. */
interface PasskeysCardProps {
  hasPassword: boolean;
  hasGoogle: boolean;
  email: string;
  /** Es el único método de acceso: no se ofrece eliminar (el servidor también lo rechaza con 409). */
  isLastMethod: boolean;
}

export const PasskeysCard = ({ hasPassword, hasGoogle, email, isLastMethod }: PasskeysCardProps) => {
  const { t } = useTranslation();
  const { showSuccess } = useToast();
  const isOnline = useOnlineStatus();
  const { data: passkeys, isLoading, isError, error, refetch } = usePasskeys();
  const createPasskey = useCreatePasskeyMutation();
  const renamePasskey = useRenamePasskeyMutation();
  const deletePasskey = useDeletePasskeyMutation();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isAdding, setIsAdding] = useState(false);
  // Confirmar la identidad va antes de agregar o eliminar: el token (5 min) vive solo en memoria de esta tarjeta.
  const [reauthFor, setReauthFor] = useState<'add' | 'delete' | null>(null);
  const [reauthToken, setReauthToken] = useState<string | null>(null);
  const [editing, setEditing] = useState<Passkey | null>(null);
  const [deleting, setDeleting] = useState<Passkey | null>(null);

  const showFailure = (err: unknown) => {
    if (err instanceof PasskeyError) {
      setErrorMessage(
        err.reason === 'cancelled'
          ? t('auth.accessError.passkeyCancelled')
          : err.reason === 'unsupported'
            ? t('auth.methods.passkeys.unsupported')
            : t('auth.methods.passkeys.createFailed'),
      );
      return;
    }
    // La confirmación de identidad venció (5 minutos): se pide de nuevo en vez de dejar al usuario con un error.
    if (err instanceof ApiError && err.code === REAUTH_REQUIRED) {
      setReauthToken(null);
      setIsAdding(false);
      setReauthFor('add');
      setErrorMessage(t('auth.reauth.expired'));
      return;
    }
    setErrorMessage(describeAccessError(err, t, 'auth.methods.saveError').message);
  };

  const handleCreate = async (name: string) => {
    setErrorMessage(null);
    try {
      if (reauthToken === null) {
        setIsAdding(false);
        setReauthFor('add');
        return;
      }
      await createPasskey.mutateAsync({ name, reauthToken });
      setReauthToken(null);
      setIsAdding(false);
      showSuccess(t('auth.methods.passkeys.created'));
    } catch (err: unknown) {
      showFailure(err);
    }
  };

  const handleRename = async (name: string) => {
    if (!editing) return;
    setErrorMessage(null);
    try {
      await renamePasskey.mutateAsync({ id: editing.id, name });
      setEditing(null);
      showSuccess(t('auth.methods.passkeys.renamed'));
    } catch (err: unknown) {
      showFailure(err);
    }
  };

  const handleDelete = async () => {
    if (!deleting || reauthToken === null) return;
    setErrorMessage(null);
    try {
      await deletePasskey.mutateAsync({ id: deleting.id, reauthToken });
      setDeleting(null);
      setReauthToken(null);
      showSuccess(t('auth.methods.passkeys.deleted'));
    } catch (err: unknown) {
      // La confirmación venció: se pide de nuevo, conservando la passkey elegida.
      if (err instanceof ApiError && err.code === REAUTH_REQUIRED) {
        setReauthToken(null);
        setReauthFor('delete');
        setErrorMessage(t('auth.reauth.expired'));
        return;
      }
      showFailure(err);
    }
  };

  const closeDelete = () => {
    if (deletePasskey.isPending) return;
    setErrorMessage(null);
    setReauthToken(null);
    setDeleting(null);
  };

  /** Lo que queda para entrar si se elimina la última passkey (nunca está vacío: sin otro método no se ofrece eliminar). */
  const remainingMethods = hasPassword && hasGoogle ? t('auth.methods.remaining.both') : hasGoogle ? t('auth.methods.remaining.google') : t('auth.methods.remaining.password');

  const deviceLabel = (attachment: Passkey['authenticatorAttachment']) =>
    attachment === 'cross-platform'
      ? t('auth.methods.passkeys.deviceCrossPlatform')
      : attachment === 'platform'
        ? t('auth.methods.passkeys.devicePlatform')
        : t('auth.methods.passkeys.deviceUnknown');

  const isSupported = isPasskeySupported();
  const errorBox = errorMessage ? (
    <div role="alert" className="p-3 bg-[var(--color-danger-bg)] text-[var(--color-danger-text)] rounded-xl text-xs font-semibold">
      {errorMessage}
    </div>
  ) : null;

  return (
    <Card className="p-5 space-y-4">
      <div className="space-y-1">
        <h2 className="flex items-center gap-2 text-base font-bold text-[var(--color-text)]">
          <MethodIcon method="passkey" />
          {t('auth.methods.passkeys.title')}
        </h2>
        <p className="text-sm text-[var(--color-text-muted)]">{t('auth.methods.passkeys.subtitle')}</p>
      </div>

      {isLoading && (
        <div role="status" aria-busy="true" className="space-y-3">
          <span className="sr-only">{t('common.loading')}</span>
          <Skeleton height={64} className="w-full rounded-xl" />
          <Skeleton height={40} className="w-40 rounded-xl" />
        </div>
      )}

      {isError && <ErrorState error={error} onRetry={() => void refetch()} />}

      {passkeys && (
        <>
          {passkeys.length === 0 ? (
            <p className="text-sm text-[var(--color-text-muted)]">{t('auth.methods.passkeys.empty')}</p>
          ) : (
            <ul className="space-y-3">
              {passkeys.map((passkey) => (
                <li
                  key={passkey.id}
                  className="flex items-start justify-between gap-3 rounded-xl border border-[var(--color-border)] p-3"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <MethodIcon method="passkey" className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-text-muted)]" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[var(--color-text)]">{passkey.name}</p>
                      <p className="text-xs text-[var(--color-text-muted)]">
                        {t('auth.methods.passkeys.meta', {
                          device: deviceLabel(passkey.authenticatorAttachment),
                          date: formatDate(passkey.createdAt),
                        })}
                      </p>
                      <p className="text-xs text-[var(--color-text-muted)]">
                        {passkey.lastUsedAt ? t('auth.methods.passkeys.lastUsed', { date: formatDate(passkey.lastUsedAt) }) : t('auth.methods.passkeys.neverUsed')}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <IconButton
                      aria-label={`${t('auth.methods.passkeys.rename')}: ${passkey.name}`}
                      title={t('auth.methods.passkeys.rename')}
                      size="sm"
                      disabled={!isOnline}
                      onClick={() => {
                        setErrorMessage(null);
                        setEditing(passkey);
                      }}
                    >
                      <Icon name="Pencil" size={16} />
                    </IconButton>
                    <IconButton
                      aria-label={`${t('auth.methods.passkeys.delete')}: ${passkey.name}`}
                      title={t('auth.methods.passkeys.delete')}
                      size="sm"
                      disabled={isLastMethod || !isOnline}
                      aria-describedby={isLastMethod ? LAST_METHOD_HINT_ID : undefined}
                      onClick={() => {
                        setErrorMessage(null);
                        setDeleting(passkey);
                        setReauthFor('delete');
                      }}
                    >
                      <Icon name="Trash2" size={16} />
                    </IconButton>
                  </div>
                </li>
              ))}
            </ul>
          )}

          {isLastMethod && passkeys.length > 0 && (
            <p id={LAST_METHOD_HINT_ID} className="text-xs text-[var(--color-text-muted)]">
              {t('auth.methods.lastMethod')}
            </p>
          )}

          {passkeys.length === 1 && !isLastMethod && (
            <p className="text-xs text-[var(--color-text-muted)]">{t('auth.methods.passkeys.suggestion')}</p>
          )}

          <Button
            type="button"
            variant="primary"
            disabled={!isSupported || !isOnline}
            onClick={() => {
              setErrorMessage(null);
              setReauthFor('add');
            }}
          >
            <Icon name="Plus" size={16} />
            <span>
              {passkeys.length === 0 ? t('auth.methods.passkeys.emptyCta') : t('auth.methods.passkeys.add')}
            </span>
          </Button>

          {!isSupported && (
            <p className="text-xs text-[var(--color-text-muted)]">{t('auth.methods.passkeys.unsupported')}</p>
          )}

          {errorBox && !isAdding && !editing && !deleting ? errorBox : null}
        </>
      )}

      <ReauthDialog
        isOpen={reauthFor !== null}
        hasPassword={hasPassword}
        email={email}
        onClose={() => {
          if (reauthFor === 'delete') setDeleting(null);
          setReauthFor(null);
        }}
        onConfirmed={(token) => {
          setReauthToken(token);
          if (reauthFor === 'add') setIsAdding(true);
          setReauthFor(null);
        }}
      />

      {isAdding && (
        <PasskeyNameDialog
          key="add"
          title={t('auth.methods.passkeys.addTitle')}
          description={t('auth.methods.passkeys.addBody')}
          submitLabel={t('auth.methods.passkeys.create')}
          initialName=""
          isSubmitting={createPasskey.isPending}
          error={errorMessage}
          onClose={() => {
            if (createPasskey.isPending) return;
            setErrorMessage(null);
            setReauthToken(null);
            setIsAdding(false);
          }}
          onSubmit={(name) => void handleCreate(name)}
        />
      )}

      {editing && (
        <PasskeyNameDialog
          key={editing.id}
          title={t('auth.methods.passkeys.renameTitle')}
          description={t('auth.methods.passkeys.renameBody')}
          submitLabel={t('auth.methods.passkeys.renameSave')}
          initialName={editing.name}
          isSubmitting={renamePasskey.isPending}
          error={errorMessage}
          onClose={() => {
            if (renamePasskey.isPending) return;
            setErrorMessage(null);
            setEditing(null);
          }}
          onSubmit={(name) => void handleRename(name)}
        />
      )}

      <Dialog
        isOpen={deleting !== null && reauthFor === null && reauthToken !== null}
        onClose={closeDelete}
        maxWidth="sm"
        title={t('auth.methods.passkeys.deleteTitle')}
        description={passkeys?.length === 1 ? t('auth.methods.passkeys.deleteLastBody', { methods: remainingMethods }) : t('auth.methods.passkeys.deleteBody')}
        dismissible={!deletePasskey.isPending}
      >
        <div className="space-y-4">
          {errorBox}
          <div className="flex justify-end gap-3 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={closeDelete}
              disabled={deletePasskey.isPending}
            >
              <Icon name="X" size={16} />
              <span>{t('common.cancel')}</span>
            </Button>
            <Button type="button" variant="danger" isLoading={deletePasskey.isPending} onClick={() => void handleDelete()}>
              <Icon name="Trash2" size={16} />
              <span>{t('auth.methods.passkeys.deleteConfirm')}</span>
            </Button>
          </div>
        </div>
      </Dialog>
    </Card>
  );
};
