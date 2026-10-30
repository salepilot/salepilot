import { Link } from 'react-router-dom';
import type { TranslationKey } from '@/shared/i18n/types';
import { useTranslation } from '@/shared/i18n';
import type { UserRole } from '@/shared/entitlements';
import { authPath, panelPath } from '@/shared/navigation';
import { Card, Icon, IconTile, SectionHeader, type IconName } from '@/shared/ui';
import { RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';
import { canAccessHelpLink } from './helpCatalog.constants';

const SUPPORT_STEP_KEYS: readonly TranslationKey[] = [
  'help.support.step1',
  'help.support.step2',
  'help.support.step3',
];

interface SupportLinkProps {
  to: string;
  icon: IconName;
  titleKey: TranslationKey;
  descriptionKey: TranslationKey;
  linkKey: TranslationKey;
}

const SupportLink = ({ to, icon, titleKey, descriptionKey, linkKey }: SupportLinkProps) => {
  const { t } = useTranslation();

  return (
    <Link
      to={to}
      className="flex items-start gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-3 transition-colors hover:border-[var(--color-border-strong)] hover:bg-[var(--color-surface-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]"
    >
      <IconTile name={icon} size="sm" tone="neutral" />
      <span className="min-w-0 space-y-1">
        <span className="block text-sm font-semibold text-[var(--color-text)]">{t(titleKey)}</span>
        <span className="block text-xs leading-relaxed text-[var(--color-text-muted)]">
          {t(descriptionKey)}
        </span>
        <span className="inline-flex items-center gap-1 pt-1 text-xs font-semibold text-[var(--color-primary)]">
          {t(linkKey)}
          <Icon name="ArrowRight" size={14} />
        </span>
      </span>
    </Link>
  );
};

interface HelpSupportProps {
  role: UserRole | null;
}

export const HelpSupport = ({ role }: HelpSupportProps) => {
  const { t } = useTranslation();

  return (
    <section aria-labelledby="help-support-heading" className="space-y-4">
      <SectionHeader
        id="help-support-heading"
        title={t('help.support.title')}
        description={t('help.support.description')}
      />

      <div className={RESPONSIVE_GRID.form}>
        <Card className="space-y-4">
          <div className="flex items-center gap-2">
            <Icon name="LifeBuoy" size={20} className="text-[var(--color-primary)]" />
            <h3 className="text-base font-semibold text-[var(--color-text)]">{t('help.support.stepsTitle')}</h3>
          </div>
          <ol className="space-y-3">
            {SUPPORT_STEP_KEYS.map((stepKey, index) => (
              <li key={stepKey} className="flex items-start gap-3">
                <span
                  aria-hidden="true"
                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--color-surface-subtle)] text-xs font-bold text-[var(--color-text-muted)]"
                >
                  {index + 1}
                </span>
                <p className="pt-0.5 text-sm leading-relaxed text-[var(--color-text-muted)]">{t(stepKey)}</p>
              </li>
            ))}
          </ol>
        </Card>

        <Card className="space-y-3">
          <div className="flex items-center gap-2">
            <Icon name="FileText" size={20} className="text-[var(--color-primary)]" />
            <h3 className="text-base font-semibold text-[var(--color-text)]">{t('help.support.resourcesTitle')}</h3>
          </div>

          {canAccessHelpLink('admin', role) && (
            <SupportLink
              to={panelPath.health()}
              icon="Activity"
              titleKey="help.support.statusTitle"
              descriptionKey="help.support.statusDescription"
              linkKey="help.support.statusLink"
            />
          )}
          <SupportLink
            to={panelPath.accessMethods()}
            icon="KeyRound"
            titleKey="help.support.accessTitle"
            descriptionKey="help.support.accessDescription"
            linkKey="help.support.accessLink"
          />
          <SupportLink
            to={authPath.terms()}
            icon="FileText"
            titleKey="help.support.legalTitle"
            descriptionKey="help.support.legalDescription"
            linkKey="help.support.termsLink"
          />
          <SupportLink
            to={authPath.privacy()}
            icon="ShieldCheck"
            titleKey="help.support.privacyTitle"
            descriptionKey="help.support.privacyDescription"
            linkKey="help.support.privacyLink"
          />

          <p className="pt-1 text-xs leading-relaxed text-[var(--color-text-subtle)]">
            {t('help.support.roleDescription')}
          </p>
        </Card>
      </div>
    </section>
  );
};
