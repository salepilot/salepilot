import { Badge, Card } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { isPasskeyAuthEnabled } from '../model/passkey';
import { MethodIcon, type AccessMethod } from './MethodIcon';

/** Verificación en dos pasos y, si las passkeys no están habilitadas, también passkeys: fase 2. */
export const UpcomingMethodsCard = () => {
  const { t } = useTranslation();
  const items: { method: AccessMethod; title: string; description: string }[] = isPasskeyAuthEnabled()
    ? [{ method: 'twoFactor', title: t('auth.methods.upcoming.twoFactor'), description: t('auth.methods.upcoming.twoFactorDesc') }]
    : [
        { method: 'passkey', title: t('auth.methods.upcoming.passkeys'), description: t('auth.methods.upcoming.passkeysDesc') },
        { method: 'twoFactor', title: t('auth.methods.upcoming.twoFactor'), description: t('auth.methods.upcoming.twoFactorDesc') },
      ];

  return (
    <Card className="p-5 space-y-4">
      <h2 className="text-base font-bold text-[var(--color-text)]">{t('auth.methods.upcoming.title')}</h2>
      <ul className="space-y-3">
        {items.map((item) => (
          <li key={item.title} className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-start gap-3">
              <MethodIcon method={item.method} className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-text-muted)]" />
              <div className="min-w-0">
              <p className="text-sm font-semibold text-[var(--color-text)]">{item.title}</p>
              <p className="text-xs text-[var(--color-text-muted)]">{item.description}</p>
              </div>
            </div>
            <Badge variant="info" className="shrink-0">{t('auth.methods.upcoming.soon')}</Badge>
          </li>
        ))}
      </ul>
    </Card>
  );
};
