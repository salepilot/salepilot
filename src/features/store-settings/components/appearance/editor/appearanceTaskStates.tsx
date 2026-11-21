import type React from 'react';
import type { useTranslation } from '@/shared/i18n';
import type { useAppearanceValue } from '../../../hooks/useAppearanceValue';
import type { Os2TemplateStats } from '../../../model/os2TemplateStats';
import type { TaskId } from '../../../model/appearanceTasks.constants';
import { DENSITY_LABELS, RADIUS_LABELS } from '../FontAndShapeFields';
import type { AppearanceTaskState } from './AppearanceTaskList';

/** Separa los valores resumidos de una fila (no es texto de la interfaz). */
const SUMMARY_SEPARATOR = ' · ';
const SWATCH = 'h-4 w-4 shrink-0 rounded-full border border-[var(--color-border)]';
const SORT_SUMMARY_KEYS = {
  popular: 'storefront.sort.popular',
  newest: 'storefront.sort.newest',
  price_asc: 'storefront.sort.priceAsc',
  price_desc: 'storefront.sort.priceDesc',
} as const;

type AppearanceValueState = ReturnType<typeof useAppearanceValue>;

interface BuildAppearanceTaskStatesInput {
  t: ReturnType<typeof useTranslation>['t'];
  appearance: AppearanceValueState['appearance'];
  errors: AppearanceValueState['errors'];
  visited: ReadonlySet<TaskId>;
  stats: Os2TemplateStats;
  banners: AppearanceValueState['appearance']['sections'][number] | undefined;
}

/** Resumen de una línea, errores y visita de cada tarea de la lista del editor de apariencia. */
export function buildAppearanceTaskStates({
  t,
  appearance,
  errors,
  visited,
  stats,
  banners,
}: BuildAppearanceTaskStatesInput): Record<TaskId, AppearanceTaskState> {
  const {
    hasOs2Document,
    os2Template,
    os2ProductTemplate,
    os2CollectionTemplate,
    os2CartTemplate,
    os2NotFoundTemplate,
    os2SearchTemplate,
    countEnabled,
    hasErrorsIn,
    os2Invalid,
    os2HasErrors,
    os2ProductHasErrors,
    os2ActiveSections,
    os2HomeSections,
    os2ProductSections,
  } = stats;
  const announcement = appearance.content.announcement ?? '';
  const activeSections = os2Template ? os2ActiveSections : appearance.sections.filter((section) => section.enabled).length;
  const templateName = t(`storeSettings.appearanceTemplate.${appearance.layoutId ?? appearance.templateId}Name`);
  const fontName = t(`storeSettings.appearanceFonts.${appearance.fontPairId}Name`);
  const hasContentErrors = os2Template
    ? os2HasErrors
    : os2Invalid
      ? true
      : Boolean(
          errors?.sections ||
            errors?.partners ||
            (errors?.content && Object.keys(errors.content).some((key) => key !== 'announcement')) ||
            errors?.story,
        );

  return {
    template: { summary: <span className="truncate">{templateName}</span>, hasErrors: false, visited: visited.has('template') },
    colors: {
      summary: (
        <>
          <span aria-hidden="true" className="flex items-center gap-1">
            <span className={SWATCH} style={{ backgroundColor: appearance.colors.primary }} />
            {appearance.colors.accent && <span className={SWATCH} style={{ backgroundColor: appearance.colors.accent }} />}
          </span>
          <span className="truncate">{appearance.colors.primary}</span>
        </>
      ),
      hasErrors: Boolean(errors?.colors),
      visited: visited.has('colors'),
    },
    type: {
      summary: <span className="truncate">{[fontName, t(RADIUS_LABELS[appearance.radius]), t(DENSITY_LABELS[appearance.density])].join(SUMMARY_SEPARATOR)}</span>,
      hasErrors: false,
      visited: visited.has('type'),
    },
    logo: {
      summary: <span className="truncate">{t(appearance.logo ? 'storeSettings.appearanceImages.summarySet' : 'storeSettings.appearanceImages.summaryNone')}</span>,
      hasErrors: Boolean(errors?.logo),
      visited: visited.has('logo'),
    },
    home: {
      summary: (
        <span className="truncate">
          {os2Template
            ? t('storeSettings.appearanceTasks.sectionsActive', { count: os2HomeSections })
            : t(banners?.enabled ? 'storeSettings.appearanceTasks.bannersOn' : 'storeSettings.appearanceTasks.bannersOff')}
        </span>
      ),
      hasErrors: os2Invalid ? true : os2Template ? os2HasErrors : Boolean(errors?.hero || errors?.banners),
      visited: visited.has('home'),
    },
    announcement: {
      summary: (
        <span className="truncate">
          {announcement === '' ? t('storeSettings.appearanceTasks.announcementNone') : announcement}
        </span>
      ),
      hasErrors: Boolean(errors?.content?.announcement),
      visited: visited.has('announcement'),
    },
    sections: {
      summary: <span className="truncate">{t('storeSettings.appearanceTasks.sectionsActive', { count: activeSections })}</span>,
      hasErrors: hasContentErrors,
      visited: visited.has('sections'),
    },
    product: {
      summary: (
        <span className="truncate">
          {!hasOs2Document
            ? t('storeSettings.appearanceTasks.productLegacy')
            : os2ProductTemplate
              ? t('storeSettings.appearanceTasks.sectionsActive', { count: os2ProductSections })
              : t('storeSettings.appearanceTasks.productMissing')}
        </span>
      ),
      hasErrors: os2Invalid || os2ProductHasErrors,
      visited: visited.has('product'),
    },
    collection: {
      summary: (
        <span className="truncate">
          {!hasOs2Document
            ? t('storeSettings.appearanceTasks.productLegacy')
            : os2CollectionTemplate
              ? t('storeSettings.appearanceTasks.sectionsActive', { count: countEnabled(os2CollectionTemplate) })
              : t('storeSettings.appearanceTasks.collectionMissing')}
        </span>
      ),
      hasErrors: os2Invalid || hasErrorsIn(os2CollectionTemplate),
      visited: visited.has('collection'),
    },
    search: {
      summary: (
        <span className="truncate">
          {!hasOs2Document
            ? t('storeSettings.appearanceTasks.productLegacy')
            : os2SearchTemplate
              ? t('storeSettings.appearanceTasks.sectionsActive', { count: countEnabled(os2SearchTemplate) })
              : t('storeSettings.appearanceTasks.searchMissing')}
        </span>
      ),
      hasErrors: os2Invalid || hasErrorsIn(os2SearchTemplate),
      visited: visited.has('search'),
    },
    cart: {
      summary: (
        <span className="truncate">
          {!hasOs2Document
            ? t('storeSettings.appearanceTasks.productLegacy')
            : os2CartTemplate
              ? t('storeSettings.appearanceTasks.sectionsActive', { count: countEnabled(os2CartTemplate) })
              : t('storeSettings.appearanceTasks.cartMissing')}
        </span>
      ),
      hasErrors: os2Invalid || hasErrorsIn(os2CartTemplate),
      visited: visited.has('cart'),
    },
    not_found: {
      summary: (
        <span className="truncate">
          {!hasOs2Document
            ? t('storeSettings.appearanceTasks.productLegacy')
            : os2NotFoundTemplate
              ? t('storeSettings.appearanceTasks.sectionsActive', { count: countEnabled(os2NotFoundTemplate) })
              : t('storeSettings.appearanceTasks.notFoundMissing')}
        </span>
      ),
      hasErrors: os2Invalid || hasErrorsIn(os2NotFoundTemplate),
      visited: visited.has('not_found'),
    },
    purchase: {
      summary: (
        <span className="truncate">
          {t('storeSettings.appearanceTasks.purchaseSummary', {
            sort: t(SORT_SUMMARY_KEYS[appearance.listing.defaultSort]),
            suggestions: t(
              appearance.cart.showSuggestions
                ? 'storeSettings.appearanceTasks.purchaseSuggestionsOn'
                : 'storeSettings.appearanceTasks.purchaseSuggestionsOff',
            ),
          })}
        </span>
      ),
      hasErrors: false,
      visited: visited.has('purchase'),
    },
  };
}
