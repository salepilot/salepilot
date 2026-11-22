import { render } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ThemeProvider } from '@/shared/theme';
import {
  APPEARANCE_ATTRIBUTE,
  DEFAULT_APPEARANCE,
  STORE_TEMPLATES,
  STORE_TEMPLATE_IDS,
  STOREFRONT_LAYOUTS,
  STOREFRONT_LAYOUT_IDS,
  applyAppearance,
  appearanceToCssVars,
  clearAppearance,
  contrastRatio,
  createAppearanceForTemplate,
  createAppearanceForLayout,
  fromLegacyAppearance,
  derivePrimaryPalette,
  isAccessibleAccent,
  isAccessiblePrimary,
  resolveAppearance,
  suggestAccessiblePrimary,
  validateAppearance,
  type StoreAppearance,
} from '@/shared/storefront-theme';
import { expectDefined } from './expectDefined';

const image = { url: 'https://cdn.ejemplo.co/hero.webp', alt: 'Vitrina', width: 1600, height: 900, focalX: 0.5, focalY: 0.5 };

describe('Contraste', () => {
  it('calcula las razones extremas y conocidas de WCAG', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 1);
    expect(contrastRatio('#ffffff', '#ffffff')).toBeCloseTo(1, 5);
    expect(contrastRatio('#777777', '#ffffff')).toBeCloseTo(4.48, 1);
  });

  it('el primario por defecto (token vigente) cumple AA', () => {
    expect(isAccessiblePrimary(DEFAULT_APPEARANCE.colors.primary)).toBe(true);
  });

  it('rechaza un primario claro y propone una variante accesible más oscura', () => {
    expect(isAccessiblePrimary('#ffeb3b')).toBe(false);
    const suggestion = suggestAccessiblePrimary('#ffeb3b');
    expect(suggestion).not.toBeNull();
    expect(isAccessiblePrimary(suggestion ?? '')).toBe(true);
  });

  it('el texto sobre el primario se elige solo y el acento exige 3:1 contra la superficie', () => {
    expect(derivePrimaryPalette('#4f46e5').contrast).toBe('#ffffff');
    expect(isAccessibleAccent('#d97706')).toBe(true);
    expect(isAccessibleAccent('#fde68a')).toBe(false);
  });
});

describe('Plantillas', () => {
  it('cada plantilla genera una apariencia publicable', () => {
    for (const id of STORE_TEMPLATE_IDS) {
      expect(validateAppearance(createAppearanceForTemplate(id))).toEqual([]);
    }
  });

  it('cada estructura genera una apariencia válida con su layoutId', () => {
    for (const id of STOREFRONT_LAYOUT_IDS) {
      const appearance = createAppearanceForLayout(id);
      expect(appearance.layoutId).toBe(id);
      expect(validateAppearance(appearance)).toEqual([]);
    }
  });

  it('cambiar de estructura sincroniza el documento OS 2.0 y conserva el contenido común', () => {
    const editorial = createAppearanceForLayout('editorial_magazine');
    const content = { ...editorial.content, heroTitle: 'Titular de prueba' };
    const withDocument: StoreAppearance = {
      ...editorial,
      content,
      document: fromLegacyAppearance({ ...editorial, content }),
    };

    const minimal = createAppearanceForLayout('minimalist', withDocument);
    expect(minimal.sections.map((section) => section.key)).toEqual(
      STOREFRONT_LAYOUTS.minimalist.sections.map((section) => section.key),
    );

    const minimalHome = minimal.document?.templates.home;
    const minimalTypes = minimalHome?.order.map((id) => minimalHome.sections[id]?.type);
    expect(minimalTypes?.slice(0, 4)).toEqual([
      'image_banner',
      'featured_products',
      'category_list',
      'policy_highlights',
    ]);
    expect(
      minimalHome?.order
        .map((id) => minimalHome.sections[id])
        .some((section) => section?.type === 'hero' && section.enabled),
    ).toBe(false);

    const editorialAgain = createAppearanceForLayout('editorial_magazine', minimal);
    const editorialHome = editorialAgain.document?.templates.home;
    const heroAgain = editorialHome?.order
      .map((id) => editorialHome.sections[id])
      .find((section) => section?.type === 'hero');
    expect(heroAgain?.settings.title).toBe('Titular de prueba');
  });

  it('las plantillas heredadas no conservan el layout estructural anterior', () => {
    const legacy = createAppearanceForTemplate('showcase', DEFAULT_APPEARANCE);
    expect(legacy.layoutId).toBeUndefined();
    expect(validateAppearance(legacy)).toEqual([]);
  });

  it('cambiar de plantilla conserva colores, fuente, imágenes y el estado de las secciones comunes', () => {
    const custom: StoreAppearance = {
      ...DEFAULT_APPEARANCE,
      colors: { primary: '#1d4ed8', accent: '#d97706' },
      fontPairId: 'rounded',
      hero: image,
      sections: DEFAULT_APPEARANCE.sections.map((s) => (s.key === 'categories' ? { ...s, enabled: false } : s)),
    };
    const next = createAppearanceForTemplate('showcase', custom);
    expect(next.templateId).toBe('showcase');
    expect(next.colors).toEqual(custom.colors);
    expect(next.fontPairId).toBe('rounded');
    expect(next.hero).toEqual(image);
    expect(next.sections.find((s) => s.key === 'categories')?.enabled).toBe(false);
    expect(next.sections.map((s) => s.key)).toEqual(STORE_TEMPLATES.showcase.sections.map((s) => s.key));
  });

  it('al cambiar de plantilla, una sección que la nueva exige queda activa aunque estuviera apagada', () => {
    const essential = createAppearanceForTemplate('essential');
    expect(essential.sections.find((s) => s.key === 'contact')?.enabled).toBe(false);
    const services = createAppearanceForTemplate('services', essential);
    expect(services.sections.find((s) => s.key === 'contact')?.enabled).toBe(true);
    expect(validateAppearance(services)).toEqual([]);

    const heroOff = { ...essential, sections: essential.sections.map((s) => (s.key === 'hero' ? { ...s, enabled: false } : s)) };
    expect(validateAppearance(createAppearanceForTemplate('showcase', heroOff))).toEqual([]);
  });

  it('no deja apagar una sección obligatoria ni mezclar secciones de otra plantilla', () => {
    const services = createAppearanceForTemplate('services');
    const contactOff = { ...services, sections: services.sections.map((s) => (s.key === 'contact' ? { ...s, enabled: false } : s)) };
    expect(validateAppearance(contactOff)).toContainEqual({ code: 'required_section_off', field: 'appearance.sections.contact' });
    expect(validateAppearance({ ...services, sections: DEFAULT_APPEARANCE.sections })).toContainEqual({
      code: 'sections_mismatch',
      field: 'appearance.sections',
    });
  });

  it('admite secciones reordenadas y sigue rechazando repetidas o ajenas a la plantilla', () => {
    const services = createAppearanceForTemplate('services');
    expect(validateAppearance({ ...services, sections: [...services.sections].reverse() })).toEqual([]);

    const first = expectDefined(services.sections[0]);
    expect(validateAppearance({ ...services, sections: [...services.sections.slice(0, -1), first] })).toContainEqual({
      code: 'sections_mismatch',
      field: 'appearance.sections',
    });
    expect(
      validateAppearance({
        ...services,
        sections: [...services.sections.slice(0, -1), { key: 'categories', enabled: true }],
      }),
    ).toContainEqual({ code: 'sections_mismatch', field: 'appearance.sections' });
  });

  it('marca el color sin contraste con la ruta que usa el 422 del servidor', () => {
    const bad = { ...DEFAULT_APPEARANCE, colors: { primary: '#ffeb3b', accent: null } };
    expect(validateAppearance(bad)).toEqual([{ code: 'primary_contrast', field: 'appearance.colors.primary' }]);
  });
});

describe('resolveAppearance (entrada externa)', () => {
  it('sin bloque o con forma inválida cae a los valores por defecto', () => {
    expect(resolveAppearance(undefined)).toBe(DEFAULT_APPEARANCE);
    expect(resolveAppearance({ templateId: 'otra' })).toBe(DEFAULT_APPEARANCE);
  });

  it('rechaza imágenes con esquemas peligrosos', () => {
    const hostile = { ...DEFAULT_APPEARANCE, hero: { ...image, url: 'javascript:alert(1)' } };
    expect(resolveAppearance(hostile)).toBe(DEFAULT_APPEARANCE);
  });

  it('en vista previa muestra una imagen local aunque el alt todavía esté vacío', () => {
    const preview = {
      ...createAppearanceForTemplate('showcase'),
      logo: { ...image, url: 'data:image/png;base64,AAAA', alt: '' },
    };
    const resolved = resolveAppearance(preview, { allowLocalImages: true });
    expect(resolved).not.toBe(DEFAULT_APPEARANCE);
    expect(resolved.logo?.url).toBe('data:image/png;base64,AAAA');
  });

  it('fuera de la vista previa una imagen sin alt no se publica', () => {
    const invalid = { ...createAppearanceForTemplate('showcase'), logo: { ...image, alt: '' } };
    expect(resolveAppearance(invalid)).toBe(DEFAULT_APPEARANCE);
  });

  it('un color ilegible no llega a pintarse: conserva el resto y vuelve a los colores del sistema', () => {
    const resolved = resolveAppearance({ ...DEFAULT_APPEARANCE, fontPairId: 'compact', colors: { primary: '#ffeb3b', accent: null } });
    expect(resolved.colors).toEqual(DEFAULT_APPEARANCE.colors);
    expect(resolved.fontPairId).toBe('compact');
  });

  it('acepta una apariencia completa y válida', () => {
    const valid = { ...createAppearanceForTemplate('showcase'), hero: image, colors: { primary: '#1d4ed8', accent: '#d97706' } };
    expect(resolveAppearance(valid)).toEqual(valid);
  });
});

describe('applyAppearance', () => {
  it('fija variables y atributos solo en el elemento y los limpia', () => {
    const element = document.createElement('div');
    const appearance: StoreAppearance = { ...createAppearanceForTemplate('showcase'), colors: { primary: '#1d4ed8', accent: '#d97706' }, radius: 'lg' };
    applyAppearance(element, appearance);
    expect(element.style.getPropertyValue('--primary-color')).toBe('#1d4ed8');
    expect(element.style.getPropertyValue('--primary-color-contrast')).toBe('#ffffff');
    expect(element.style.getPropertyValue('--store-accent')).toBe('#d97706');
    expect(element.style.getPropertyValue('--border-radius')).toBe('0.875rem');
    expect(element.style.getPropertyValue('--store-font-heading')).toContain('Playfair Display Variable');
    expect(element.getAttribute(APPEARANCE_ATTRIBUTE.template)).toBe('showcase');
    expect(document.documentElement.style.getPropertyValue('--primary-color')).toBe('');

    clearAppearance(element);
    expect(element.style.getPropertyValue('--primary-color')).toBe('');
    expect(element.hasAttribute(APPEARANCE_ATTRIBUTE.template)).toBe(false);
  });

  it('forma y densidad se traducen en variables que leen las tarjetas y las rejillas', () => {
    const vars = (radius: StoreAppearance['radius'], density: StoreAppearance['density']) =>
      appearanceToCssVars({ ...DEFAULT_APPEARANCE, radius, density });
    expect(vars('none', 'comfortable')).toMatchObject({ '--border-radius': '0rem', '--store-density': '1' });
    expect(vars('sm', 'compact')).toMatchObject({ '--border-radius': '0.25rem', '--store-density': '0.75' });
    expect(vars('lg', 'comfortable')['--border-radius']).toBe('0.875rem');
  });

  it('la escala de radios se calcula en cada elemento (@theme inline) y las tarjetas usan la densidad', () => {
    const css = readFileSync(resolve(__dirname, '../../packages/ui/src/tokens.css'), 'utf8');
    const inlineBlock = css.slice(css.indexOf('@theme inline'));
    expect(inlineBlock).toContain('--radius-2xl: calc(var(--border-radius) * 2)');
    const card = readFileSync(resolve(__dirname, '../shared/ui/commerce/organisms/ProductCard.tsx'), 'utf8');
    expect(card).toContain('var(--store-density,1)');
  });

  it('sin acento no define variables de acento', () => {
    expect(Object.keys(appearanceToCssVars(DEFAULT_APPEARANCE))).not.toContain('--store-accent');
  });
});

describe('Tema claro forzado en la tienda', () => {
  beforeEach(() => localStorage.setItem('app_theme_mode', 'dark'));
  afterEach(() => {
    localStorage.removeItem('app_theme_mode');
    document.documentElement.classList.remove('dark');
    delete document.documentElement.dataset.theme;
  });

  it('ignora la preferencia guardada y no activa el modo oscuro', () => {
    render(<ThemeProvider forcedTheme="light"><span /></ThemeProvider>);
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(document.documentElement.classList.contains('dark')).toBe(false);
  });

  it('sin forzar respeta la preferencia (el panel conserva su modo oscuro)', () => {
    render(<ThemeProvider><span /></ThemeProvider>);
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
  });
});
