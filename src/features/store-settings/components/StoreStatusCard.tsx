import React, { useEffect, useState } from 'react';
import { Badge, Button, Card, Icon, IconButton, TextLink } from '@/shared/ui';
import { safeExternalUrl } from '@/shared/commerce/policies';
import { useTranslation } from '@/shared/i18n';
import { PUBLISH_BLOCKED_ID, PUBLISH_DIRTY_ID } from '../api/storeSettings.constants';
import type { StoreSettings } from '../api/useStoreSettings';
import { getReadinessHref, READINESS_LABEL_KEYS } from '../model/readinessNavigation';

const COPIED_FEEDBACK_MS = 2000;

const toDisplayUrl = (url: string): string => {
  try {
    const { origin, pathname } = new URL(url);
    return pathname === '/' ? origin : `${origin}${pathname}`;
  } catch {
    return url;
  }
};

interface StoreStatusCardProps {
  settings: StoreSettings;
  canEdit: boolean;
  /** Hay cambios sin guardar: publicar no los incluiría, así que se bloquea. */
  isFormDirty: boolean;
  isPublishing: boolean;
  isUnpublishing: boolean;
  onPublish: () => void;
  onUnpublish: () => void;
}

/** Estado de publicación, dirección pública y acciones principales; siempre visible sobre las pestañas. */
export const StoreStatusCard: React.FC<StoreStatusCardProps> = ({
  settings,
  canEdit,
  isFormDirty,
  isPublishing,
  isUnpublishing,
  onPublish,
  onUnpublish,
}) => {
  const { t } = useTranslation();
  const [isCopied, setIsCopied] = useState(false);

  useEffect(() => {
    if (!isCopied) return;
    const timer = window.setTimeout(() => setIsCopied(false), COPIED_FEEDBACK_MS);
    return () => window.clearTimeout(timer);
  }, [isCopied]);

  const isPublished = settings.status === 'published';
  const isSuspended = settings.status === 'suspended';
  const publicUrl = safeExternalUrl(settings.publicUrl);
  const statusLabel = isPublished
    ? t('storeSettings.status.published')
    : isSuspended
      ? t('storeSettings.status.suspended')
      : t('storeSettings.status.draft');
  const showPublishHints = canEdit && !isPublished && !isSuspended;
  const nextRequirement = settings.readiness.items.find((item) => !item.isMet);
  const nextRequirementHref = nextRequirement ? getReadinessHref(nextRequirement.key) : undefined;
  const urlLabel = t('storeSettings.publicUrlLabel');
  // Se muestra solo la dirección (sin parámetros); el enlace y «copiar» usan la dirección completa.
  const displayUrl = publicUrl ? toDisplayUrl(publicUrl) : '';

  const copyUrl = () => {
    if (!publicUrl) return;
    void navigator.clipboard?.writeText(publicUrl)?.then(
      () => setIsCopied(true),
      () => undefined,
    );
  };

  return (
    <Card className="p-6 space-y-3">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="space-y-1 min-w-0">
          <p className="text-xs font-bold text-[var(--color-text-muted)] uppercase tracking-wider">
            {t('storeSettings.publicationState')}
          </p>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-extrabold text-lg text-[var(--color-text)]">{settings.legalData.companyName}</span>
            <Badge variant={isPublished ? 'success' : 'warning'}>{statusLabel}</Badge>
          </div>
          {isSuspended && settings.suspendedReason && (
            <p className="text-sm text-[var(--color-danger)]">{settings.suspendedReason}</p>
          )}
          {publicUrl && (
            <div className="flex items-center gap-1 text-xs text-[var(--color-text-muted)] min-w-0">
              <span className="shrink-0">{t(isPublished ? 'storeSettings.publicUrl' : 'storeSettings.publicUrlAssigned')}</span>
              {isPublished ? (
                <TextLink href={publicUrl} external underline="always" className="break-all">
                  {displayUrl}
                </TextLink>
              ) : (
                <span className="break-all">{displayUrl}</span>
              )}
              <IconButton
                size="sm"
                aria-label={t('common.copyValueOf', { label: urlLabel })}
                onClick={copyUrl}
                icon={<Icon name={isCopied ? 'Check' : 'Copy'} size={16} />}
              />
              <span role="status" className="sr-only">
                {isCopied ? t('common.copiedOf', { label: urlLabel }) : ''}
              </span>
            </div>
          )}
          {publicUrl && !isPublished && (
            <p className="text-xs text-[var(--color-text-muted)]">
              {t(isSuspended ? 'storeSettings.publicUrlSuspendedHint' : 'storeSettings.publicUrlDraftHint')}
            </p>
          )}
        </div>

        <div className="flex flex-wrap gap-2 w-full sm:w-auto">
          {publicUrl && isPublished && (
            <TextLink
              href={publicUrl}
              external
              standalone
              trailingIcon="ExternalLink"
              className="flex-1 justify-center border border-[var(--color-border)] rounded-xl px-4 text-sm font-semibold no-underline sm:flex-none"
            >
              {t('storeSettings.viewStore')}
            </TextLink>
          )}
          {canEdit && !isSuspended && (isPublished ? (
            <Button variant="outline" onClick={onUnpublish} isLoading={isUnpublishing} className="flex-1 sm:flex-none">
              <Icon name="EyeOff" size={16} />
              <span>{t('storeSettings.unpublish')}</span>
            </Button>
          ) : (
            <Button
              variant="primary"
              onClick={onPublish}
              isLoading={isPublishing}
              disabled={!settings.readiness.isReady || isFormDirty}
              aria-describedby={
                [settings.readiness.isReady ? null : PUBLISH_BLOCKED_ID, isFormDirty ? PUBLISH_DIRTY_ID : null]
                  .filter(Boolean)
                  .join(' ') || undefined
              }
              className="flex-1 sm:flex-none"
            >
              <Icon name="Upload" size={16} />
              <span>{t('storeSettings.publish')}</span>
            </Button>
          ))}
        </div>
      </div>

      {showPublishHints && !settings.readiness.isReady && (
        <div id={PUBLISH_BLOCKED_ID} className="space-y-1 text-sm text-[var(--color-text-muted)]">
          <p>{t('storeSettings.publishBlocked')}</p>
          {nextRequirement && (
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
              <span className="font-medium text-[var(--color-text)]">{t(READINESS_LABEL_KEYS[nextRequirement.key])}</span>
              {nextRequirementHref ? (
                <TextLink to={nextRequirementHref}>{t('storeSettings.resolveRequirement')}</TextLink>
              ) : (
                <span>{t('storeSettings.readiness.serverManaged')}</span>
              )}
            </div>
          )}
        </div>
      )}
      {showPublishHints && isFormDirty && (
        <p id={PUBLISH_DIRTY_ID} className="text-sm text-[var(--color-warning-text)]">
          {t('storeSettings.saveBeforePublish')}
        </p>
      )}
    </Card>
  );
};
