import React, { useRef } from 'react';
import { useRouteFocusAndTitle } from '@/app/hooks/useRouteFocusAndTitle';
import { useTranslation } from '@/shared/i18n';
import { storePath } from '@/shared/navigation';
import { SECTION_TYPES, TemplateRenderer } from '@/shared/storefront-theme';
import { Card, Icon, LinkButton } from '@/shared/ui';
import { useStorefrontRenderContext } from '../hooks/useStorefrontRenderContext';
import { useStorePageTemplate } from '../hooks/useStorePageTemplate';

/**
 * 404 de la tienda pública: sus salidas llevan al inicio y a la búsqueda de la tienda, nunca al panel.
 * Con `templates.not_found` el negocio puede añadir secciones; el mensaje es del sistema y siempre se muestra.
 */
export const StoreNotFoundPage: React.FC = () => {
  const { t } = useTranslation();
  const h1Ref = useRef<HTMLHeadingElement>(null);
  const template = useStorePageTemplate('not_found');
  const renderBase = useStorefrontRenderContext();
  useRouteFocusAndTitle(t('storefrontNotFound.title'), h1Ref);

  const message = (
    <Card className="mx-auto w-full max-w-md space-y-6 p-8 text-center">
      <Icon name="FileQuestionMark" size={40} className="mx-auto text-[var(--color-primary)]" />
      <div className="space-y-2">
        <p className="text-xs font-bold text-[var(--color-primary)]">{t('storefrontNotFound.badge')}</p>
        <h1 ref={h1Ref} tabIndex={-1} className="text-2xl font-bold tracking-tight text-[var(--color-text)] outline-none">
          {t('storefrontNotFound.title')}
        </h1>
        <p className="text-sm leading-relaxed text-[var(--color-text-muted)]">{t('storefrontNotFound.body')}</p>
      </div>
      <div className="flex flex-col gap-3 pt-2 sm:flex-row">
        <LinkButton to={storePath.search()} variant="outline" fullWidth>
          <Icon name="Search" size={16} />
          <span>{t('storefrontNotFound.search')}</span>
        </LinkButton>
        <LinkButton to={storePath.home()} variant="primary" fullWidth>
          <Icon name="House" size={16} />
          <span>{t('storefrontNotFound.home')}</span>
        </LinkButton>
      </div>
    </Card>
  );

  if (!template) return <div className="flex min-h-[50vh] items-center justify-center py-8">{message}</div>;

  return (
    <div className="space-y-10 py-8">
      <TemplateRenderer
        document={template}
        data={{ products: [], categories: renderBase.categories }}
        context={{ ...renderBase.context, notFoundPage: { content: message } }}
        primarySectionType={SECTION_TYPES.notFoundMessage}
        fallbackHeading={t('storefrontNotFound.title')}
      />
    </div>
  );
};
