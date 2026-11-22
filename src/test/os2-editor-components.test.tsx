import React, { useState } from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import {
  SECTION_SCHEMAS,
  SchemaForm,
  SectionEditor,
  SectionsPanel,
  addBlock,
  addSection,
  createSectionInstance,
  type SchemaFormProps,
  type SectionInstance,
  type SettingField,
  type SettingRecord,
  type SettingValue,
  type StoreAppearanceImage,
  type TemplateDocument,
} from '@/shared/storefront-theme';
import { expectDefined } from './expectDefined';

const image = (patch: Partial<StoreAppearanceImage> = {}): StoreAppearanceImage => ({
  url: 'https://cdn.ejemplo.co/imagen.webp',
  alt: 'Imagen de prueba',
  width: 1200,
  height: 800,
  focalX: 0.5,
  focalY: 0.5,
  ...patch,
});

const documentWith = (sections: Record<string, SectionInstance>, order = Object.keys(sections)): TemplateDocument => ({
  schemaVersion: 1,
  page: 'home',
  order,
  sections,
});

const blankSection = (type: string, patch: Partial<SectionInstance> = {}): SectionInstance => ({
  type,
  enabled: true,
  settings: {},
  blocks: {},
  blockOrder: [],
  ...patch,
});

const FIELDS: readonly SettingField[] = [
  { type: 'header', labelKey: 'theme.sections.hero.name' },
  { type: 'paragraph', textKey: 'storeSettings.os2.blocksHint' },
  { type: 'text', id: 'title', labelKey: 'theme.sections.hero.title', maxLength: 80, default: '' },
  { type: 'textarea', id: 'subtitle', labelKey: 'theme.sections.hero.subtitle', maxLength: 160, default: '' },
  { type: 'richtext', id: 'body', labelKey: 'theme.sections.imageText.body', maxLength: 400, default: '' },
  { type: 'url', id: 'url', labelKey: 'theme.sections.socialMedia.url', default: '' },
  {
    type: 'select',
    id: 'layout',
    labelKey: 'theme.sections.socialMedia.layout',
    options: [
      { value: 'row', labelKey: 'theme.options.row' },
      { value: 'grid', labelKey: 'theme.options.grid' },
    ],
    default: 'row',
  },
  { type: 'checkbox', id: 'showLabels', labelKey: 'theme.sections.socialMedia.showLabels', default: false },
  { type: 'range', id: 'limit', labelKey: 'theme.sections.featuredProducts.limit', min: 2, max: 12, step: 1, default: 8 },
  { type: 'color', id: 'tone', labelKey: 'theme.sections.imageBanner.heading', default: '#1d4ed8' },
  { type: 'image_picker', id: 'image', labelKey: 'theme.sections.hero.image', default: null },
];

interface SchemaFormHarnessProps extends Omit<SchemaFormProps, 'values' | 'onChange'> {
  initial?: SettingRecord;
  onChange?: (id: string, value: SettingValue) => void;
}

const SchemaFormHarness: React.FC<SchemaFormHarnessProps> = ({ initial = {}, onChange, ...props }) => {
  const [values, setValues] = useState<SettingRecord>(initial);
  return (
    <SchemaForm
      {...props}
      values={values}
      onChange={(id, value) => {
        setValues((previous) => ({ ...previous, [id]: value }));
        onChange?.(id, value);
      }}
    />
  );
};

const socialDocument = (): { template: TemplateDocument; sectionId: string } => {
  const base = addSection(
    { schemaVersion: 1, page: 'home', order: [], sections: {} },
    expectDefined(SECTION_SCHEMAS.social_media),
  );
  const sectionId = base.order[0] ?? '';
  const definition = expectDefined(SECTION_SCHEMAS.social_media).blocks?.[0];
  const template = definition ? addBlock(base, sectionId, definition) : base;
  return { template, sectionId };
};

interface SectionEditorHarnessProps {
  initial: TemplateDocument;
  sectionId: string;
  section: SectionInstance;
}

const SectionEditorHarness: React.FC<SectionEditorHarnessProps> = ({ initial, sectionId, section }) => {
  const [template, setTemplate] = useState(initial);
  const [announcement, setAnnouncement] = useState('');
  const [removeRequested, setRemoveRequested] = useState('');
  const current = template.sections[sectionId] ?? section;
  return (
    <>
      <SectionEditor
        template={template}
        sectionId={sectionId}
        section={current}
        schema={expectDefined(SECTION_SCHEMAS.social_media)}
        issues={[]}
        disabled={false}
        onChange={setTemplate}
        onAnnounce={setAnnouncement}
        onRequestRemove={setRemoveRequested}
      />
      <p role="status">{announcement}</p>
      <p data-testid="remove-request">{removeRequested}</p>
    </>
  );
};

interface PanelHarnessProps {
  initial: TemplateDocument;
  focusTypes?: readonly string[];
  onShowAll?: () => void;
}

const PanelHarness: React.FC<PanelHarnessProps> = ({ initial, focusTypes, onShowAll }) => {
  const [template, setTemplate] = useState(initial);
  return (
    <>
      <SectionsPanel
        template={template}
        onChange={setTemplate}
        {...(focusTypes ? { focusTypes } : {})}
        {...(onShowAll ? { onShowAll } : {})}
      />
      <p data-testid="order">{template.order.join(',')}</p>
      <p data-testid="hero-enabled">{String(template.sections.hero_1?.enabled ?? 'missing')}</p>
    </>
  );
};

describe('SchemaForm: controles generados desde el schema', () => {
  it('pinta encabezado, párrafo y todos los tipos de valor', () => {
    const { container } = render(
      <SchemaFormHarness fields={FIELDS} idPrefix="demo" sectionType="hero" initial={{ title: 'Hola' }} />,
    );

    expect(screen.getByRole('heading', { level: 4, name: 'Portada' })).toBeInTheDocument();
    expect(screen.getByText('Agrega, ordena y edita los bloques de esta sección.')).toBeInTheDocument();
    expect(screen.getByLabelText('Título')).toHaveValue('Hola');
    expect(screen.getByLabelText('Subtítulo')).toBeInTheDocument();
    expect(screen.getByLabelText('Texto')).toHaveAttribute('rows', '4');
    expect(screen.getByLabelText('Enlace')).toHaveAttribute('type', 'url');
    expect(screen.getByRole('combobox', { name: 'Disposición' })).toBeInTheDocument();
    expect(screen.getByRole('switch', { name: 'Mostrar nombres' })).not.toBeChecked();
    expect(screen.getByRole('slider', { name: 'Cantidad de productos' })).toHaveValue('8');
    expect(screen.getByRole('spinbutton', { name: 'Cantidad de productos' })).toHaveValue(8);
    expect(screen.getByLabelText('Título de la sección', { selector: 'input:not([type="color"])' })).toHaveValue('#1d4ed8');
    expect(container.querySelector('input[type="color"]')).toHaveAttribute('aria-label', 'Título de la sección');
    expect(screen.getByRole('group', { name: 'Imagen de portada' })).toBeInTheDocument();
    expect(screen.getByText('La biblioteca de imágenes no está disponible en este momento.')).toBeInTheDocument();
  });

  it('propaga los cambios de texto, textarea, richtext, url, select, casilla, rango y color', () => {
    const onChange = vi.fn();
    render(<SchemaFormHarness fields={FIELDS} idPrefix="demo" sectionType="hero" onChange={onChange} />);

    fireEvent.change(screen.getByLabelText('Título'), { target: { value: 'Nuevo título' } });
    fireEvent.change(screen.getByLabelText('Subtítulo'), { target: { value: 'Bajada' } });
    fireEvent.change(screen.getByLabelText('Texto'), { target: { value: 'Texto plano' } });
    fireEvent.change(screen.getByLabelText('Enlace'), { target: { value: 'https://ejemplo.co' } });
    fireEvent.change(screen.getByRole('combobox', { name: 'Disposición' }), { target: { value: 'grid' } });
    fireEvent.click(screen.getByRole('switch', { name: 'Mostrar nombres' }));
    fireEvent.change(screen.getByRole('slider', { name: 'Cantidad de productos' }), { target: { value: '10' } });
    fireEvent.change(screen.getByLabelText('Título de la sección', { selector: 'input:not([type="color"])' }), {
      target: { value: '#be123c' },
    });

    expect(onChange).toHaveBeenCalledWith('title', 'Nuevo título');
    expect(onChange).toHaveBeenCalledWith('subtitle', 'Bajada');
    expect(onChange).toHaveBeenCalledWith('body', 'Texto plano');
    expect(onChange).toHaveBeenCalledWith('url', 'https://ejemplo.co');
    expect(onChange).toHaveBeenCalledWith('layout', 'grid');
    expect(onChange).toHaveBeenCalledWith('showLabels', true);
    expect(onChange).toHaveBeenCalledWith('limit', 10);
    expect(onChange).toHaveBeenCalledWith('tone', '#be123c');

    // Vaciar el campo numérico vuelve al mínimo en lugar de dejar NaN.
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Cantidad de productos' }), { target: { value: '' } });
    expect(onChange).toHaveBeenCalledWith('limit', 2);
  });

  it('usa el puerto de imagen, exige alt y pinta los errores del campo', () => {
    const onChange = vi.fn();
    render(
      <SchemaFormHarness
        fields={FIELDS}
        idPrefix="demo"
        sectionType="hero"
        initial={{ image: image() }}
        errors={{ title: 'Título inválido', 'image.alt': 'Escribe el texto alternativo' }}
        imagePicker={(props) => (
          <button
            type="button"
            onClick={() => props.onChange(image({ url: 'https://cdn.ejemplo.co/nueva.webp', alt: '' }))}
          >
            Elegir {props.label} ({props.sectionType})
          </button>
        )}
        onChange={onChange}
      />,
    );

    expect(screen.getByRole('button', { name: 'Elegir Imagen de portada (hero)' })).toBeInTheDocument();
    const alt = screen.getByLabelText('Texto alternativo de Imagen de portada');
    expect(alt).toHaveValue('Imagen de prueba');
    expect(screen.getByText('Escribe el texto alternativo')).toBeInTheDocument();
    expect(screen.getByText('Título inválido')).toBeInTheDocument();

    fireEvent.change(alt, { target: { value: 'Nueva descripción' } });
    expect(onChange).toHaveBeenCalledWith('image', image({ alt: 'Nueva descripción' }));

    fireEvent.click(screen.getByRole('button', { name: 'Elegir Imagen de portada (hero)' }));
    expect(onChange).toHaveBeenCalledWith('image', image({ url: 'https://cdn.ejemplo.co/nueva.webp', alt: '' }));
  });

  it('deshabilita todos los controles cuando el editor es de solo lectura', () => {
    render(<SchemaFormHarness fields={FIELDS} idPrefix="demo" sectionType="hero" disabled />);

    expect(screen.getByLabelText('Título')).toBeDisabled();
    expect(screen.getByLabelText('Subtítulo')).toBeDisabled();
    expect(screen.getByLabelText('Enlace')).toBeDisabled();
    expect(screen.getByRole('combobox', { name: 'Disposición' })).toBeDisabled();
    expect(screen.getByRole('switch', { name: 'Mostrar nombres' })).toBeDisabled();
    expect(screen.getByRole('slider', { name: 'Cantidad de productos' })).toBeDisabled();
    expect(screen.getByLabelText('Título de la sección', { selector: 'input:not([type="color"])' })).toBeDisabled();
  });
});

describe('SectionEditor: redes sociales, bloques y JSON', () => {
  it('edita los ajustes de social_media y los campos de un bloque', () => {
    const { template, sectionId } = socialDocument();
    render(<SectionEditorHarness initial={template} sectionId={sectionId} section={expectDefined(template.sections[sectionId])} />);

    expect(screen.getByRole('heading', { level: 4, name: 'Redes sociales' })).toBeInTheDocument();
    expect(screen.getByLabelText('Título de la sección')).toHaveValue('');
    expect(screen.getByRole('combobox', { name: 'Disposición' })).toHaveValue('row');
    expect(screen.getByRole('combobox', { name: 'Alineación' })).toHaveValue('center');
    expect(screen.getByRole('combobox', { name: 'Tamaño' })).toHaveValue('medium');
    expect(screen.getByRole('switch', { name: 'Mostrar nombres' })).not.toBeChecked();

    fireEvent.change(screen.getByLabelText('Título de la sección'), { target: { value: 'Síguenos' } });
    expect(screen.getByLabelText('Título de la sección')).toHaveValue('Síguenos');

    // El primer bloque del preset se abre con sus campos de red, enlace y etiqueta.
    fireEvent.click(screen.getByRole('button', { name: /^editar bloque 1: red social$/i }));
    expect(screen.getByRole('combobox', { name: 'Red social' })).toHaveValue('instagram');
    const url = screen.getByLabelText('Enlace');
    expect(url).toHaveValue('');
    fireEvent.change(url, { target: { value: 'https://instagram.com/tienda' } });
    expect(screen.getByLabelText('Enlace')).toHaveValue('https://instagram.com/tienda');
    expect(screen.getByLabelText('Etiqueta accesible (opcional)')).toBeInTheDocument();
  });

  it('agrega, oculta, reordena y quita bloques con anuncios para lectores de pantalla', () => {
    const { template, sectionId } = socialDocument();
    render(<SectionEditorHarness initial={template} sectionId={sectionId} section={expectDefined(template.sections[sectionId])} />);

    expect(screen.getByText('Bloque 1: Red social')).toBeInTheDocument();
    expect(screen.getByText('Bloque 2: Red social')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Agregar Red social' }));
    expect(screen.getByText('Se agregó el bloque Red social.')).toBeInTheDocument();
    expect(screen.getByText('Bloque 3: Red social')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /^mover bloque 3: red social hacia arriba$/i }));
    expect(screen.getByText('Red social ahora está en la posición 2 de 3.')).toBeInTheDocument();
    expect(screen.getByText('Bloque 2: Red social')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('switch', { name: 'Mostrar Bloque 2: Red social' }));
    expect(screen.getByRole('switch', { name: 'Mostrar Bloque 2: Red social' })).not.toBeChecked();

    fireEvent.click(screen.getByRole('button', { name: /^editar bloque 2: red social$/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Quitar bloque' }));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText(/¿quitar el bloque bloque 2: red social\?/i)).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Quitar bloque' }));

    expect(screen.getByText('Se quitó el bloque Red social.')).toBeInTheDocument();
    expect(screen.queryByText('Bloque 3: Red social')).not.toBeInTheDocument();
  });

  it('valida el JSON de la instancia, conserva lo desconocido y permite descartar', () => {
    const { template, sectionId } = socialDocument();
    render(<SectionEditorHarness initial={template} sectionId={sectionId} section={expectDefined(template.sections[sectionId])} />);

    fireEvent.click(screen.getByRole('button', { name: 'Ver JSON' }));
    const textarea = screen.getByLabelText<HTMLTextAreaElement>('JSON de Redes sociales');
    expect(textarea.value).toContain('"type": "social_media"');

    fireEvent.change(textarea, { target: { value: '{}' } });
    fireEvent.click(screen.getByRole('button', { name: 'Aplicar JSON' }));
    expect(screen.getByText(/el json no tiene la forma de una sección/i)).toBeInTheDocument();
    expect(screen.getByLabelText('JSON de Redes sociales')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Descartar' }));
    expect(screen.getByLabelText<HTMLTextAreaElement>('JSON de Redes sociales').value).toContain('"type": "social_media"');

    const next = JSON.stringify({
      type: 'social_media',
      enabled: true,
      settings: { heading: 'Desde JSON', layout: 'row', alignment: 'center', size: 'medium', showLabels: false, future: 'se conserva' },
      blocks: {
        future_1: { type: 'future_block', enabled: true, settings: { custom: true } },
      },
      blockOrder: ['future_1'],
      futureSectionField: 'también se conserva',
    });
    fireEvent.change(screen.getByLabelText('JSON de Redes sociales'), { target: { value: next } });
    fireEvent.click(screen.getByRole('button', { name: 'Aplicar JSON' }));

    expect(screen.getByText('Se actualizó el JSON de Redes sociales.')).toBeInTheDocument();
    expect(screen.queryByLabelText('JSON de Redes sociales')).not.toBeInTheDocument();
    expect(screen.getByText('Bloque no disponible: future_block')).toBeInTheDocument();
  });
});

describe('SectionsPanel: estructura, teclado y aria-live', () => {
  const template = (): TemplateDocument =>
    documentWith({
      hero_1: blankSection('hero', { settings: { title: '', subtitle: '', image: null, ctaLabel: '', ctaTarget: 'catalog', variant: 'template' } }),
      image_banner_1: createSectionInstance(expectDefined(SECTION_SCHEMAS.image_banner)),
    });

  it('reordena secciones con los botones de teclado y anuncia el resultado', () => {
    render(<PanelHarness initial={template()} />);

    fireEvent.click(screen.getByRole('button', { name: 'Mover Banners hacia arriba' }));

    expect(screen.getByTestId('order')).toHaveTextContent('image_banner_1,hero_1');
    expect(screen.getByRole('status')).toHaveTextContent('Banners ahora está en la posición 1 de 2.');
    expect(screen.getByRole('button', { name: 'Mover Banners hacia arriba' })).toBeDisabled();
  });

  it('agrega una sección disponible desde el diálogo y respeta las que ya no caben', () => {
    render(<PanelHarness initial={template()} />);

    fireEvent.click(screen.getByRole('button', { name: 'Agregar sección' }));
    const dialog = screen.getByRole('dialog', { name: 'Agregar una sección' });
    expect(within(dialog).getByRole('button', { name: /^portada.*1 de 1/i })).toBeDisabled();
    expect(within(dialog).getByRole('button', { name: /^banners.*1 de 2/i })).toBeEnabled();

    fireEvent.click(within(dialog).getByRole('button', { name: /^categorías/i }));
    expect(screen.getByTestId('order')).toHaveTextContent('hero_1,image_banner_1,category_list_1');
    expect(screen.getByRole('status')).toHaveTextContent('Se agregó la sección Categorías.');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('oculta, duplica y elimina con confirmación', () => {
    render(<PanelHarness initial={template()} />);

    fireEvent.click(screen.getByRole('switch', { name: /^portada/i }));
    expect(screen.getByTestId('hero-enabled')).toHaveTextContent('false');
    expect(screen.getByRole('status')).toHaveTextContent('La sección Portada queda oculta.');

    fireEvent.click(screen.getByRole('button', { name: 'Duplicar Banners' }));
    expect(screen.getByTestId('order')).toHaveTextContent('hero_1,image_banner_1,image_banner_2');
    expect(screen.getByRole('status')).toHaveTextContent('Se duplicó la sección Banners.');

    fireEvent.click(screen.getByRole('button', { name: 'Editar Portada' }));
    fireEvent.click(screen.getByRole('button', { name: 'Eliminar sección' }));
    const dialog = screen.getByRole('dialog', { name: '¿Eliminar Portada?' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Eliminar sección' }));

    expect(screen.getByTestId('order')).not.toHaveTextContent('hero_1');
    expect(screen.getByRole('status')).toHaveTextContent('Se eliminó la sección Portada.');
  });

  it('conserva una sección desconocida, la marca y permite editarla por JSON', () => {
    const unknown = documentWith({
      future_1: blankSection('future_section', { settings: { custom: 'se conserva' } }),
    });
    render(<PanelHarness initial={unknown} />);

    expect(screen.getByText('Tipo no disponible')).toBeInTheDocument();
    expect(screen.getByText(/hay 1 avisos del documento/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^editar sección no disponible: future_section$/i }));

    expect(screen.getByText('Esta versión no reconoce la sección')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Ver JSON' }));
    expect(screen.getByLabelText<HTMLTextAreaElement>(/json de sección no disponible: future_section/i).value).toContain(
      '"custom": "se conserva"',
    );
  });

  it('recupera una sección que quedó fuera del orden', () => {
    const orphan = documentWith({ hero_1: blankSection('hero') }, []);
    render(<PanelHarness initial={orphan} />);

    expect(screen.getByText('Secciones fuera del orden')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Recuperar Portada' }));
    expect(screen.getByTestId('order')).toHaveTextContent('hero_1');
    expect(screen.getByRole('status')).toHaveTextContent('La sección Portada volvió al orden.');
  });

  it('vista enfocada: solo muestra y agrega los tipos pedidos y ofrece volver a todas', () => {
    const onShowAll = vi.fn();
    render(<PanelHarness initial={template()} focusTypes={['hero']} onShowAll={onShowAll} />);

    expect(screen.getByRole('switch', { name: /^portada/i })).toBeInTheDocument();
    expect(screen.queryByRole('switch', { name: /^banners/i })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Ver todas las secciones' }));
    expect(onShowAll).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Agregar sección' }));
    const dialog = screen.getByRole('dialog', { name: 'Agregar una sección' });
    expect(within(dialog).getByRole('button', { name: /^portada.*1 de 1/i })).toBeDisabled();
    expect(within(dialog).queryByRole('button', { name: /^banners/i })).not.toBeInTheDocument();
  });
});
