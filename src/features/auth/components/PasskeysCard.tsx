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
  email: string;
}

export const PasskeysCard = ({ hasPassword, email }: PasskeysCardProps) => {
  const { t } = useTranslation();
  const { showSuccess } = useToast();
  const { data: passkeys, isLoading, isError, error, refetch } = usePasskeys();
  const createPasskey = useCreatePasskeyMutation();
  const renamePasskey = useRenamePasskeyMutation();
  const deletePasskey = useDeletePasskeyMutation();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isAdding, setIsAdding] = useState(false);
  // Confirmar la identidad va antes de agregar: el token (5 min) vive solo en memoria de esta tarjeta.
  const [isConfirming, setIsConfirming] = useState(false);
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
      setIsConfirming(true);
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
        setIsConfirming(true);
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
    if (!deleting) return;
    setErrorMessage(null);
    try {
      await deletePasskey.mutateAsync(deleting.id);
      setDeleting(null);
      showSuccess(t('auth.methods.passkeys.deleted'));
    } catch (err: unknown) {
      showFailure(err);
    }
  };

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
        <div role="status" className="space-y-3">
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
                    </div>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <IconButton
                      aria-label={`${t('auth.methods.passkeys.rename')}: ${passkey.name}`}
                      title={t('auth.methods.passkeys.rename')}
                      size="sm"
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
                      onClick={() => {
                        setErrorMessage(null);
                        setDeleting(passkey);
                      }}
                    >
                      <Icon name="Trash2" size={16} />
                    </IconButton>
                  </div>
                </li>
              ))}
            </ul>
          )}

          {passkeys.length === 1 && (
            <p className="text-xs text-[var(--color-text-muted)]">{t('auth.methods.passkeys.suggestion')}</p>
          )}

          <Button
            type="button"
            variant="primary"
            disabled={!isSupported}
            onClick={() => {
              setErrorMessage(null);
              setIsConfirming(true);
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
        isOpen={isConfirming}
        hasPassword={hasPassword}
        email={email}
        onClose={() => setIsConfirming(false)}
        onConfirmed={(token) => {
          setReauthToken(token);
          setIsConfirming(false);
          setIsAdding(true);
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
        isOpen={deleting !== null}
        onClose={() => {
          if (!deletePasskey.isPending) {
            setErrorMessage(null);
            setDeleting(null);
          }
        }}
        maxWidth="sm"
        title={t('auth.methods.passkeys.deleteTitle')}
        description={t('auth.methods.passkeys.deleteBody')}
        dismissible={!deletePasskey.isPending}
      >
        <div className="space-y-4">
          {errorBox}
          <div className="flex justify-end gap-3 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setErrorMessage(null);
                setDeleting(null);
              }}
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
