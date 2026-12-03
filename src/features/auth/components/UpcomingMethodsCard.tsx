import { Badge, Card } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { isTwoFactorAuthEnabled } from '../model/mfa';
import { isPasskeyAuthEnabled } from '../model/passkey';
import { MethodIcon, type AccessMethod } from './MethodIcon';

/** Lo que aún no está habilitado en este entorno: passkeys y verificación en dos pasos. Sin nada pendiente no se pinta. */
export const UpcomingMethodsCard = () => {
  const { t } = useTranslation();
  const items: { method: AccessMethod; title: string; description: string }[] = [];
  if (!isPasskeyAuthEnabled()) items.push({ method: 'passkey', title: t('auth.methods.upcoming.passkeys'), description: t('auth.methods.upcoming.passkeysDesc') });
  if (!isTwoFactorAuthEnabled()) items.push({ method: 'twoFactor', title: t('auth.methods.upcoming.twoFactor'), description: t('auth.methods.upcoming.twoFactorDesc') });
  if (items.length === 0) return null;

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
