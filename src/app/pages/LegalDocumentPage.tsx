import { Link } from 'react-router-dom';
import { authPath } from '@/shared/navigation';
import { Card } from '@/shared/ui';
import { useTranslation, type TranslationKey } from '@/shared/i18n';

type LegalDocumentKey = 'terms' | 'privacy';

interface LegalDocumentContent {
  title: TranslationKey;
  description: TranslationKey;
  sections: ReadonlyArray<{ id: string; title: TranslationKey; body: TranslationKey }>;
}

const DOCUMENTS: Record<LegalDocumentKey, LegalDocumentContent> = {
  terms: {
    title: 'legalDocs.terms.title',
    description: 'legalDocs.terms.description',
    sections: [
      { id: 'scope', title: 'legalDocs.terms.scopeTitle', body: 'legalDocs.terms.scopeBody' },
      { id: 'account', title: 'legalDocs.terms.accountTitle', body: 'legalDocs.terms.accountBody' },
      { id: 'plans', title: 'legalDocs.terms.plansTitle', body: 'legalDocs.terms.plansBody' },
      { id: 'liability', title: 'legalDocs.terms.liabilityTitle', body: 'legalDocs.terms.liabilityBody' },
      { id: 'changes', title: 'legalDocs.terms.changesTitle', body: 'legalDocs.terms.changesBody' },
    ],
  },
  privacy: {
    title: 'legalDocs.privacy.title',
    description: 'legalDocs.privacy.description',
    sections: [
      { id: 'controller', title: 'legalDocs.privacy.controllerTitle', body: 'legalDocs.privacy.controllerBody' },
      { id: 'purposes', title: 'legalDocs.privacy.purposesTitle', body: 'legalDocs.privacy.purposesBody' },
      { id: 'rights', title: 'legalDocs.privacy.rightsTitle', body: 'legalDocs.privacy.rightsBody' },
      { id: 'retention', title: 'legalDocs.privacy.retentionTitle', body: 'legalDocs.privacy.retentionBody' },
      { id: 'queries', title: 'legalDocs.privacy.queriesTitle', body: 'legalDocs.privacy.queriesBody' },
    ],
  },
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
  const content = DOCUMENTS[document];

  return (
    <article className="space-y-4 pb-8">
      <header className="space-y-1">
        <h1 tabIndex={-1} className="text-2xl font-extrabold text-[var(--color-text)] tracking-tight outline-none">
          {t(content.title)}
        </h1>
        <p className="text-sm text-[var(--color-text-muted)]">{t(content.description)}</p>
        <p className="text-xs text-[var(--color-text-muted)]">{t('legalDocs.lastUpdate')}</p>
      </header>

      <div role="note" className="rounded-xl border border-[var(--color-primary)]/20 bg-[var(--color-primary)]/5 p-4 text-xs text-[var(--color-text)] space-y-1">
        <p className="font-bold text-[var(--color-primary)]">{t('legalDocs.devNoticeTitle')}</p>
        <p className="text-[var(--color-text-muted)] leading-relaxed">{t('legalDocs.devNotice')}</p>
      </div>

      <Card className="space-y-4 p-4 sm:p-6">
        {content.sections.map((section) => (
          <section key={section.id} className="space-y-1">
            <h2 className="text-base font-bold text-[var(--color-text)]">{t(section.title)}</h2>
            <p className="text-sm leading-relaxed text-[var(--color-text-muted)]">{t(section.body)}</p>
          </section>
        ))}
      </Card>

      <Link to={authPath.signup()} className="text-sm font-semibold text-[var(--color-primary)] hover:underline">
        {t('legalDocs.backToSignup')}
      </Link>
    </article>
  );
};

export const TermsPage = () => <LegalDocumentPage document="terms" />;
export const PrivacyPage = () => <LegalDocumentPage document="privacy" />;
