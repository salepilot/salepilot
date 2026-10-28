import { Badge, Card } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';

/** Passkeys y verificación en dos pasos: fase 2 (necesitan dominio propio). Se muestran desactivadas. */
export const UpcomingMethodsCard = () => {
  const { t } = useTranslation();
  const items = [
    { title: t('auth.methods.upcoming.passkeys'), description: t('auth.methods.upcoming.passkeysDesc') },
    { title: t('auth.methods.upcoming.twoFactor'), description: t('auth.methods.upcoming.twoFactorDesc') },
  ];

  return (
    <Card className="p-5 space-y-4">
      <h2 className="text-base font-bold text-[var(--color-text)]">{t('auth.methods.upcoming.title')}</h2>
      <ul className="space-y-3">
        {items.map((item) => (
          <li key={item.title} className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[var(--color-text)]">{item.title}</p>
              <p className="text-xs text-[var(--color-text-muted)]">{item.description}</p>
            </div>
            <Badge variant="info" className="shrink-0">{t('auth.methods.upcoming.soon')}</Badge>
          </li>
        ))}
      </ul>
    </Card>
  );
};
