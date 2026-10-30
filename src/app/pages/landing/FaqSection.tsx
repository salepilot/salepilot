import { Icon } from '@/shared/ui';
import { useState } from 'react';
import { useTranslation } from '@/shared/i18n';

export const FaqSection = () => {
  const { t } = useTranslation();
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  const faqs = [
    { q: t('marketing.faqQ1'), a: t('marketing.faqA1') },
    { q: t('marketing.faqQ2'), a: t('marketing.faqA2') },
    { q: t('marketing.faqQ3'), a: t('marketing.faqA3') },
    { q: t('marketing.faqQ4'), a: t('marketing.faqA4') },
    { q: t('marketing.faqQ5'), a: t('marketing.faqA5') },
  ];

  const toggleFaq = (idx: number) => {
    setOpenIndex(openIndex === idx ? null : idx);
  };

  return (
    <section id="faq" className="scroll-mt-12 py-16 sm:py-24 bg-[var(--color-surface-subtle)]">
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto mb-12 text-center">
          <p className="mb-2.5 inline-flex items-center gap-1.5 rounded-full bg-[var(--color-primary-light)] px-3 py-1 text-xs font-bold text-[var(--color-primary)]">
            <Icon size={14} name="CircleQuestionMark" className="h-3.5 w-3.5" />
            {t('marketing.faqEyebrow')}
          </p>
          <h2 className="text-3xl font-extrabold tracking-tight text-[var(--color-text)] sm:text-4xl">
            {t('marketing.faqTitle')}
          </h2>
        </div>

        <div className="space-y-3.5">
          {faqs.map((faq, idx) => {
            const isOpen = openIndex === idx;
            const panelId = `faq-panel-${idx}`;
            return (
              <div
                key={faq.q}
                className="overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-card)] transition-colors"
              >
                <button
                  type="button"
                  onClick={() => toggleFaq(idx)}
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  className="touch-target flex w-full items-center justify-between p-5 text-left text-sm sm:text-base font-bold text-[var(--color-text)] hover:bg-[var(--color-surface-subtle)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]"
                >
                  <span className="pr-4">{faq.q}</span>
                  <Icon name="ChevronDown"
                    className={`h-5 w-5 shrink-0 text-[var(--color-text-muted)] transition-transform duration-200 ${
                      isOpen ? 'rotate-180 text-[var(--color-primary)]' : ''
                    }`} />
                </button>
                <div
                  id={panelId}
                  hidden={!isOpen}
                  className="px-5 pb-5 pt-1 text-xs sm:text-sm leading-relaxed text-[var(--color-text-muted)] border-t border-[var(--color-border)]/50"
                >
                  {faq.a}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
