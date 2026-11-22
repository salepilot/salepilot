import { panelPath } from '@/shared/navigation';
import { BackButton, Card, TextLink } from '@/shared/ui';
import { useTranslation, type TranslationKey } from '@/shared/i18n';
import { RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';
import { env } from '@/shared/config/env';

/** Datos del Responsable que completan los textos legales (`{{address}}`, `{{phone}}`); vienen del entorno. */
const LEGAL_TEXT_PARAMS = { address: env.VITE_LEGAL_ADDRESS, phone: env.VITE_LEGAL_PHONE } as const;

type LegalDocumentKey = 'terms' | 'privacy';

interface LegalDocumentContent {
  title: TranslationKey;
  description: TranslationKey;
  /** Resumen informativo opcional; el texto completo de las secciones prevalece. */
  summary?: {
    title: TranslationKey;
    note: TranslationKey;
    items: ReadonlyArray<{ id: string; title: TranslationKey; body: TranslationKey }>;
  };
  sections: ReadonlyArray<{ id: string; title: TranslationKey; body: TranslationKey }>;
}

const DOCUMENTS: Record<LegalDocumentKey, LegalDocumentContent> = {
  terms: {
    title: 'legalDocs.terms.title',
    description: 'legalDocs.terms.description',
    summary: {
      title: 'legalDocs.terms.summaryTitle',
      note: 'legalDocs.terms.summaryNote',
      items: [
        { id: 'data', title: 'legalDocs.terms.summaryDataTitle', body: 'legalDocs.terms.summaryDataBody' },
        { id: 'ai', title: 'legalDocs.terms.summaryAiTitle', body: 'legalDocs.terms.summaryAiBody' },
        { id: 'billing', title: 'legalDocs.terms.summaryBillingTitle', body: 'legalDocs.terms.summaryBillingBody' },
        { id: 'law', title: 'legalDocs.terms.summaryLawTitle', body: 'legalDocs.terms.summaryLawBody' },
      ],
    },
    sections: [
      { id: 'provider', title: 'legalDocs.terms.providerTitle', body: 'legalDocs.terms.providerBody' },
      { id: 'scope', title: 'legalDocs.terms.scopeTitle', body: 'legalDocs.terms.scopeBody' },
      { id: 'account', title: 'legalDocs.terms.accountTitle', body: 'legalDocs.terms.accountBody' },
      { id: 'plans', title: 'legalDocs.terms.plansTitle', body: 'legalDocs.terms.plansBody' },
      { id: 'usage', title: 'legalDocs.terms.usageTitle', body: 'legalDocs.terms.usageBody' },
      { id: 'ai', title: 'legalDocs.terms.aiTitle', body: 'legalDocs.terms.aiBody' },
      { id: 'roles', title: 'legalDocs.terms.rolesTitle', body: 'legalDocs.terms.rolesBody' },
      { id: 'data', title: 'legalDocs.terms.dataTitle', body: 'legalDocs.terms.dataBody' },
      { id: 'availability', title: 'legalDocs.terms.availabilityTitle', body: 'legalDocs.terms.availabilityBody' },
      { id: 'liability', title: 'legalDocs.terms.liabilityTitle', body: 'legalDocs.terms.liabilityBody' },
      { id: 'termination', title: 'legalDocs.terms.terminationTitle', body: 'legalDocs.terms.terminationBody' },
      { id: 'changes', title: 'legalDocs.terms.changesTitle', body: 'legalDocs.terms.changesBody' },
      { id: 'law', title: 'legalDocs.terms.lawTitle', body: 'legalDocs.terms.lawBody' },
      { id: 'countries', title: 'legalDocs.terms.countriesTitle', body: 'legalDocs.terms.countriesBody' },
    ],
  },
  privacy: {
    title: 'legalDocs.privacy.title',
    description: 'legalDocs.privacy.description',
    sections: [
      { id: 'controller', title: 'legalDocs.privacy.controllerTitle', body: 'legalDocs.privacy.controllerBody' },
      // Los ids describen el contenido de cada sección (las claves i18n conservan su nombre histórico).
      { id: 'roles', title: 'legalDocs.privacy.purposesTitle', body: 'legalDocs.privacy.purposesBody' },
      { id: 'purposes', title: 'legalDocs.privacy.rightsTitle', body: 'legalDocs.privacy.rightsBody' },
      { id: 'rights', title: 'legalDocs.privacy.retentionTitle', body: 'legalDocs.privacy.retentionBody' },
      { id: 'security', title: 'legalDocs.privacy.queriesTitle', body: 'legalDocs.privacy.queriesBody' },
      { id: 'retention', title: 'legalDocs.privacy.conservationTitle', body: 'legalDocs.privacy.conservationBody' },
    ],
  },
};

interface LegalDocumentPageProps {
  document: LegalDocumentKey;
}

/**
 * Documento legal público de la app (conjunto A, ver docs/legal/README.md). El texto vive en el
 * catálogo `legalDocs` (shared/i18n) y se muestra tal cual, sin marcas de verificación.
 */
export const LegalDocumentPage = ({ document }: LegalDocumentPageProps) => {
  const { t } = useTranslation();
  const content = DOCUMENTS[document];

  return (
    <article className="space-y-4 pb-8">
      <div className="flex items-center gap-3">
        <BackButton fallback={panelPath.root()} label={t('legalDocs.backAria')} />
        <span className="text-xs font-medium text-[var(--color-text-muted)]">{t('legalDocs.publicDocument')}</span>
      </div>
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

      {content.summary && (
        <aside
          aria-labelledby="legal-summary-title"
          className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-4 space-y-3"
        >
          <h2 id="legal-summary-title" className="text-sm font-bold text-[var(--color-text)]">
            {t(content.summary.title)}
          </h2>
          <dl className={RESPONSIVE_GRID.form}>
            {content.summary.items.map((item) => (
              <div key={item.id} className="min-w-0 space-y-0.5">
                <dt className="text-xs font-bold text-[var(--color-text)]">{t(item.title)}</dt>
                <dd className="text-xs leading-relaxed text-[var(--color-text-muted)]">{t(item.body)}</dd>
              </div>
            ))}
          </dl>
          <p className="text-xs text-[var(--color-text-muted)]">{t(content.summary.note)}</p>
        </aside>
      )}

      <div className={RESPONSIVE_GRID.documentIndex}>
        {/* Índice fijo desde lg; el desplazamiento y el ancla comparten el mismo margen superior (6rem). */}
        <nav
          aria-label={t('legalDocs.contents')}
          className="min-w-0 self-start rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-4 lg:sticky lg:top-24 lg:max-h-[calc(100dvh-8rem)] lg:overflow-y-auto"
        >
          <h2 className="text-sm font-bold text-[var(--color-text)]">{t('legalDocs.contents')}</h2>
          {/* Los títulos ya llevan su número («1. …»): sin viñeta de lista para no duplicarlo. */}
          <ol role="list" className="mt-2 list-none space-y-1 text-sm">
            {content.sections.map((section) => (
              <li key={section.id}>
                <TextLink href={`#legal-${section.id}`}>{t(section.title)}</TextLink>
              </li>
            ))}
          </ol>
        </nav>

        <Card className="min-w-0 space-y-4 p-4 sm:p-6">
          {content.sections.map((section) => (
            <section
              key={section.id}
              id={`legal-${section.id}`}
              aria-labelledby={`legal-${section.id}-title`}
              className="scroll-mt-24 space-y-1"
            >
              <h2 id={`legal-${section.id}-title`} className="text-base font-bold text-[var(--color-text)]">
                {t(section.title)}
              </h2>
              {t(section.body, LEGAL_TEXT_PARAMS)
                .split('\n')
                .map((paragraph) => (
                  <p key={paragraph} className="text-sm leading-relaxed text-[var(--color-text-muted)]">
                    {paragraph}
                  </p>
                ))}
            </section>
          ))}
        </Card>
      </div>
    </article>
  );
};

export const TermsPage = () => <LegalDocumentPage document="terms" />;
export const PrivacyPage = () => <LegalDocumentPage document="privacy" />;
