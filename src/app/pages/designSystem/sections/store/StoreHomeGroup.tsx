import React from 'react';
import { Icon, useToast } from '@/shared/ui';
import { CategoryCard, PolicyHighlight } from '@/shared/ui/commerce/molecules';
import { ContactBlock } from '@/shared/ui/commerce/organisms/ContactBlock';
import { HeroBanner } from '@/shared/ui/commerce/organisms/HeroBanner';
import { FaqBlock } from '@/shared/ui/commerce/organisms/FaqBlock';
import { PartnersBlock } from '@/shared/ui/commerce/organisms/PartnersBlock';
import { TestimonialsBlock } from '@/shared/ui/commerce/organisms/TestimonialsBlock';
import { HowItWorks } from '@/shared/ui/commerce/organisms/HowItWorks';
import { StoryBlock } from '@/shared/ui/commerce/organisms/StoryBlock';
import { useTranslation } from '@/shared/i18n';
import { DS_COMPONENT_TITLES, DS_CATEGORY_NAMES, DS_LAYERS } from '../../../designSystemShowcase.constants';
import { DS_SAMPLE_ACCENT, DS_SAMPLE_HOME_CONTACT, DS_SAMPLE_PARTNER_LOGO } from '../../homeTemplateSamples.constants';
import { DesignSystemHomeTemplateSamples } from '../../DesignSystemHomeTemplateSamples';
import { DsBlock, DsGroup, DsSample } from '../../DsBlock';

/** El inicio de la tienda: plantillas y las piezas con las que se componen. */
export const StoreHomeGroup: React.FC = () => {
  const { t } = useTranslation();
  const { showInfo } = useToast();
  const steps = [
    { title: t('designSystem.samples.commerce.step1Title'), description: t('designSystem.samples.commerce.step1Description') },
    { title: t('designSystem.samples.commerce.step2Title'), description: t('designSystem.samples.commerce.step2Description') },
    { title: t('designSystem.samples.commerce.step3Title'), description: t('designSystem.samples.commerce.step3Description') },
  ];

  return (
    <DsGroup id="store-home" title={t('designSystem.store.home.title')} description={t('designSystem.store.home.description')}>
      <DesignSystemHomeTemplateSamples />

      <DsBlock title={t('designSystem.store.home.hero')} description={t('designSystem.store.home.heroDescription')} layers={[DS_LAYERS.organism]}>
        <HeroBanner
          headingLevel="h2"
          title={t('designSystem.organismSamples.heroTitle')}
          description={t('designSystem.organismSamples.heroDescription')}
          ctaLabel={t('designSystem.organismSamples.heroCta')}
          onCta={() => undefined}
        />
      </DsBlock>

      <DsBlock title={t('designSystem.store.home.sections')} description={t('designSystem.store.home.sectionsDescription')} layers={[DS_LAYERS.organism]}>
        <DsSample title={t('designSystem.samples.commerce.storyBlock')}>
          <StoryBlock title={t('designSystem.samples.commerce.storyTitle')} body={t('designSystem.samples.commerce.storyBody')} />
        </DsSample>
        <DsSample title={t('designSystem.samples.commerce.storyBlockAccent')}>
          <div className="force-light-theme" ref={(node) => node?.style.setProperty('--store-accent', DS_SAMPLE_ACCENT)}>
            <StoryBlock hasAccent title={t('designSystem.samples.commerce.storyTitle')} body={t('designSystem.samples.commerce.storyBody')} />
          </div>
        </DsSample>
        <DsSample title={t('designSystem.samples.commerce.howItWorks')}>
          <HowItWorks title={t('designSystem.samples.commerce.howTitle')} steps={steps} />
        </DsSample>
        <DsSample title={t('designSystem.samples.commerce.partnersBlock')}>
          <PartnersBlock
            title={t('storefront.home.partnersTitle')}
            items={[
              { name: t('designSystem.samples.commerce.partnerName1'), url: DS_SAMPLE_PARTNER_LOGO, width: 240, height: 80 },
              { name: t('designSystem.samples.commerce.partnerName2'), url: DS_SAMPLE_PARTNER_LOGO, width: 240, height: 80 },
            ]}
          />
        </DsSample>
        <DsSample title={t('designSystem.samples.commerce.testimonialsBlock')}>
          <TestimonialsBlock
            title={t('storefront.home.testimonialsTitle')}
            items={[
              { quote: t('designSystem.samples.commerce.testimonialQuote1'), author: t('designSystem.samples.commerce.testimonialAuthor1') },
              { quote: t('designSystem.samples.commerce.testimonialQuote2'), author: t('designSystem.samples.commerce.testimonialAuthor2') },
            ]}
          />
        </DsSample>
        <DsSample title={t('designSystem.samples.commerce.faqBlock')}>
          <FaqBlock
            title={t('storefront.home.faqTitle')}
            items={[
              { question: t('designSystem.samples.commerce.faqQuestion1'), answer: t('designSystem.samples.commerce.faqAnswer1') },
              { question: t('designSystem.samples.commerce.faqQuestion2'), answer: t('designSystem.samples.commerce.faqAnswer2') },
            ]}
          />
        </DsSample>
        <DsSample title={t('designSystem.samples.commerce.contactBlock')}>
          <ContactBlock {...DS_SAMPLE_HOME_CONTACT} />
        </DsSample>
      </DsBlock>

      <DsBlock title={t('designSystem.store.home.highlights')} description={t('designSystem.store.home.highlightsDescription')} layers={[DS_LAYERS.molecule]}>
        <DsSample title={DS_COMPONENT_TITLES.categoryOnly}>
          <div className="grid max-w-md grid-cols-2 gap-3">
            <CategoryCard name={DS_CATEGORY_NAMES.toys} count={12} onClick={() => showInfo(t('designSystem.commerce.categorySelected'))} />
            <CategoryCard name={DS_CATEGORY_NAMES.construction} count={8} onClick={() => showInfo(t('designSystem.commerce.categorySelected'))} />
          </div>
        </DsSample>
        <DsSample title={DS_COMPONENT_TITLES.policy}>
          <div className="space-y-3">
            <PolicyHighlight
              icon={<Icon name="Package" className="h-6 w-6" />}
              title={t('designSystem.commerce.policyShippingTitle')}
              text={t('designSystem.commerce.policyShippingText')}
            />
            <PolicyHighlight
              variant="inline"
              icon={<Icon name="RefreshCw" className="h-5 w-5" />}
              title={t('designSystem.commerce.policyReturnsTitle')}
              text={t('designSystem.commerce.policyReturnsText')}
            />
          </div>
        </DsSample>
      </DsBlock>
    </DsGroup>
  );
};
