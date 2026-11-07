import React, { useCallback, useMemo } from 'react';
import type { components } from '@/shared/api';
import { useTranslation } from '@/shared/i18n';
import { AlertBanner, Button, Icon } from '@/shared/ui';
import {
  createProductTemplate,
  resolveTemplateDocument,
  SectionsPanel,
  STOREFRONT_LAYOUTS,
  type SchemaImagePickerRenderer,
  type TemplateDocument,
  type TemplatePage,
} from '@/shared/storefront-theme';
import { useAppearanceValue, type SettingsForm } from '../../../hooks/useAppearanceValue';
import { Os2ImagePicker } from './Os2ImagePicker';

type StoreAppearanceDocument = components['schemas']['StoreAppearanceDocument'];

interface Os2SectionsEditorProps {
  form: SettingsForm;
  canEdit: boolean;
  /** Página del documento que se edita. Hoy: inicio y ficha de producto. */
  page?: TemplatePage;
  focusTypes?: readonly string[];
  onShowAll?: () => void;
}

/**
 * Une el documento OS 2.0 del formulario con el panel genérico. El documento viaja en `appearance`, así que
 * el autoguardado, el historial, la vista previa y la publicación lo ven sin ningún estado paralelo.
 */
export const Os2SectionsEditor: React.FC<Os2SectionsEditorProps> = ({
  form,
  canEdit,
  page = 'home',
  focusTypes,
  onShowAll,
}) => {
  const { t } = useTranslation();
  const { appearance, update } = useAppearanceValue(form);
  const document = appearance.document;
  const template = useMemo(
    () => (document ? resolveTemplateDocument(document, page, { allowLocalImages: true }) : null),
    [document, page],
  );
  const renderImagePicker = useCallback<SchemaImagePickerRenderer>(
    (props) => <Os2ImagePicker {...props} />,
    [],
  );

  const changeTemplate = useCallback(
    (next: TemplateDocument) => {
      const current = form.getValues('appearance');
      if (!current.document) return;
      const nextDocument: StoreAppearanceDocument = {
        ...current.document,
        templates: { ...current.document.templates, [page]: next },
      };
      update({ ...current, document: nextDocument });
    },
    [form, page, update],
  );

  const createMissingTemplate = useCallback(() => {
    const current = form.getValues('appearance');
    if (!current.document) return;
    const nextDocument: StoreAppearanceDocument = {
      ...current.document,
      templates: { ...current.document.templates, product: createProductTemplate() },
    };
    update({ ...current, document: nextDocument });
  }, [form, update]);

  if (!document) {
    return <AlertBanner variant="warning" title={t('storeSettings.os2.errDocument')} />;
  }

  if (!template && page === 'product') {
    return (
      <div className="space-y-3">
        <AlertBanner
          variant="info"
          title={t('storeSettings.os2.productMissingTitle')}
          description={t('storeSettings.os2.productMissingBody')}
        />
        <Button type="button" size="sm" variant="outline" disabled={!canEdit} onClick={createMissingTemplate}>
          <Icon name="Plus" size={14} />
          <span>{t('storeSettings.os2.productCreate')}</span>
        </Button>
      </div>
    );
  }

  if (!template) {
    return <AlertBanner variant="warning" title={t('storeSettings.os2.errDocument')} />;
  }

  const layout = appearance.layoutId ? STOREFRONT_LAYOUTS[appearance.layoutId] : undefined;
  const layoutName = appearance.layoutId
    ? t(`storeSettings.appearanceTemplate.${appearance.layoutId}Name`)
    : t(`storeSettings.appearanceTemplate.${appearance.templateId}Name`);

  return (
    <div className="space-y-4">
      {page === 'home' && layout?.dedicatedTemplate === true && (
        <AlertBanner
          variant="info"
          title={t('storeSettings.os2.dedicatedTitle')}
          description={t('storeSettings.os2.dedicatedBody', { name: layoutName })}
        />
      )}
      <SectionsPanel
        template={template}
        onChange={changeTemplate}
        disabled={!canEdit}
        imagePicker={renderImagePicker}
        {...(focusTypes ? { focusTypes } : {})}
        {...(onShowAll ? { onShowAll } : {})}
      />
    </div>
  );
};
