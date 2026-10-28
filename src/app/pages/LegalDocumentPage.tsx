import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Card } from '@/shared/ui';
import { AUTH_PATHS } from '@/app/router/paths';

type LegalDocumentKey = 'terms' | 'privacy';

const SECTION_KEYS: Record<LegalDocumentKey, readonly string[]> = {
  terms: ['scope', 'account', 'plans', 'liability', 'changes'],
  privacy: ['controller', 'purposes', 'rights', 'retention', 'queries'],
};

interface LegalDocumentPageProps {
  document: LegalDocumentKey;
}

/**
 * Documento legal público. El contenido es provisional (solo desarrollo) y
 * debe ser aportado y revisado por el equipo legal antes de producción.
 */
export const LegalDocumentPage = ({ document }: LegalDocumentPageProps) => {
  const { t } = useTranslation();
  const base = `legalDocs.${document}`;

  return (
    <article className="space-y-4 pb-8">
      <header className="space-y-1">
        <h1 tabIndex={-1} className="text-2xl font-extrabold text-[var(--color-text)] tracking-tight outline-none">
          {t(`${base}.title`)}
        </h1>
        <p className="text-sm text-[var(--color-text-muted)]">{t(`${base}.description`)}</p>
        <p className="text-xs text-[var(--color-text-muted)]">{t('legalDocs.lastUpdate')}</p>
      </header>

      <div role="note" className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
        <p className="font-bold">{t('legalDocs.devNoticeTitle')}</p>
        <p>{t('legalDocs.devNotice')}</p>
      </div>

      <Card className="space-y-4 p-4 sm:p-6">
        {SECTION_KEYS[document].map((key) => (
          <section key={key} className="space-y-1">
            <h2 className="text-base font-bold text-[var(--color-text)]">{t(`${base}.sections.${key}.title`)}</h2>
            <p className="text-sm leading-relaxed text-[var(--color-text-muted)]">{t(`${base}.sections.${key}.body`)}</p>
          </section>
        ))}
      </Card>

      <Link to={AUTH_PATHS.signup} className="text-sm font-semibold text-[var(--color-primary)] hover:underline">
        {t('legalDocs.backToSignup')}
      </Link>
    </article>
  );
};

export const TermsPage = () => <LegalDocumentPage document="terms" />;
export const PrivacyPage = () => <LegalDocumentPage document="privacy" />;
