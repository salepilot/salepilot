import { Accordion } from '@/shared/ui/organisms/Accordion';
import { useTranslation } from '@/shared/i18n';
import { LANDING_SECTION_IDS } from './landingSections.constants';
import { LandingSectionIntro } from './LandingSectionIntro';

export const FaqSection = () => {
  const { t } = useTranslation();

  const faqs = [
    { q: t('marketing.faqQ1'), a: t('marketing.faqA1') },
    { q: t('marketing.faqQ2'), a: t('marketing.faqA2') },
    { q: t('marketing.faqQ3'), a: t('marketing.faqA3') },
    { q: t('marketing.faqQ4'), a: t('marketing.faqA4') },
    { q: t('marketing.faqQ5'), a: t('marketing.faqA5') },
  ];

  return (
    <section
      id={LANDING_SECTION_IDS.faq}
      aria-labelledby="faq-title"
      className="scroll-mt-12 py-16 sm:py-24 bg-[var(--color-surface-subtle)]"
    >
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
        <LandingSectionIntro
          id="faq-title"
          icon="CircleQuestionMark"
          eyebrow={t('marketing.faqEyebrow')}
          title={t('marketing.faqTitle')}
        />

        <Accordion
          defaultOpenId="0"
          headingLevel="h3"
          items={faqs.map((faq, index) => ({ id: String(index), title: faq.q, content: faq.a }))}
        />
      </div>
    </section>
  );
};
