import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useForm, useWatch } from 'react-hook-form';
import { DEFAULT_APPEARANCE, CONTENT_LIMITS, STORE_TEMPLATES, STORE_TEMPLATE_IDS } from '@/shared/storefront-theme';
import { ContentFields, type ContentSection } from '@/features/store-settings/components/appearance/ContentFields';
import type { AppearanceFormValues } from '@/features/store-settings/hooks/useAppearanceValue';

/** Un borrador cuya plantilla incluye la sección (sin diseño propio): solo se editan los textos de las secciones que la tienda muestra. */
const appearanceWith = (section: ContentSection) => {
  const { layoutId, ...base } = DEFAULT_APPEARANCE;
  void layoutId;
  const templateId = STORE_TEMPLATE_IDS.find((id) => STORE_TEMPLATES[id].sections.some((item) => item.key === section)) ?? 'essential';
  return { ...base, templateId, sections: STORE_TEMPLATES[templateId].sections.map(({ key }) => ({ key, enabled: true })) };
};

/** Monta los textos de una sección y expone el contenido que queda en el borrador del formulario. */
const Harness = ({ section }: { section: ContentSection }) => {
  const form = useForm<AppearanceFormValues>({ defaultValues: { appearance: appearanceWith(section) } });
  const appearance = useWatch({ control: form.control, name: 'appearance' });
  return (
    <>
      <ContentFields form={form} section={section} />
      <output data-testid="content">{JSON.stringify(appearance.content)}</output>
      <output data-testid="hero-variant">{appearance.heroVariant}</output>
    </>
  );
};

const content = () => JSON.parse(screen.getByTestId('content').textContent ?? '{}') as Record<string, unknown> & {
  steps: Array<Record<string, string>>;
  faq: Array<Record<string, string>>;
  testimonials: Array<Record<string, string>>;
};

const renderSection = (section: ContentSection) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
      <Harness section={section} />
    </QueryClientProvider>,
  );

describe('Apariencia: textos de las secciones del inicio', () => {
  describe('portada e historia', () => {
    it('edits the hero title and subtitle, and stores empty text as null', async () => {
      renderSection('hero');

      fireEvent.change(await screen.findByLabelText('Titular de la portada'), { target: { value: 'Moda con alma' } });
      await waitFor(() => expect(content()['heroTitle']).toBe('Moda con alma'));

      fireEvent.change(screen.getByLabelText('Titular de la portada'), { target: { value: '  ' } });
      await waitFor(() => expect(content()['heroTitle']).toBeNull());
    });

    it('lets the business pick another hero layout', async () => {
      renderSection('hero');
      await screen.findByLabelText('Titular de la portada');

      const options = screen.getAllByRole('radio');
      const other = options.find((option) => option.getAttribute('aria-checked') !== 'true' && (option as HTMLInputElement).checked !== true)!;
      fireEvent.click(other);

      await waitFor(() => expect(screen.getByTestId('hero-variant')).not.toHaveTextContent('template'));
    });

    it('edits the story title and body', async () => {
      renderSection('story');

      fireEvent.change(await screen.findByLabelText('Título de la historia'), { target: { value: 'Nuestro taller' } });
      fireEvent.change(screen.getByLabelText(/cuerpo de la historia|texto de la historia|historia/i, { selector: 'textarea' }), { target: { value: 'Desde 2015' } });

      await waitFor(() => expect(content()).toMatchObject({ storyTitle: 'Nuestro taller', storyBody: 'Desde 2015' }));
    });
  });

  describe('cómo funciona', () => {
    it('adds, edits and removes steps, and stops at the limit', async () => {
      renderSection('how_it_works');
      const add = () => fireEvent.click(screen.getByRole('button', { name: 'Añadir paso' }));

      add();
      fireEvent.change(await screen.findByLabelText('Título del paso 1'), { target: { value: 'Elige' } });
      fireEvent.change(screen.getByLabelText('Descripción del paso 1'), { target: { value: 'Mira el catálogo' } });
      await waitFor(() => expect(content().steps[0]).toEqual({ title: 'Elige', description: 'Mira el catálogo' }));

      for (let index = 1; index < CONTENT_LIMITS.steps; index += 1) add();
      await waitFor(() => expect(content().steps).toHaveLength(CONTENT_LIMITS.steps));
      expect(screen.queryByRole('button', { name: 'Añadir paso' })).toBeNull();

      fireEvent.click(screen.getByRole('button', { name: 'Quitar paso 1' }));
      await waitFor(() => expect(content().steps).toHaveLength(CONTENT_LIMITS.steps - 1));
      expect(screen.getByRole('button', { name: 'Añadir paso' })).toBeInTheDocument();
    });
  });

  describe('opiniones', () => {
    it('adds opinions, reorders them, confirms they are real and removes one', async () => {
      renderSection('testimonials');
      const add = () => fireEvent.click(screen.getByRole('button', { name: 'Agregar opinión' }));

      add();
      fireEvent.change(await screen.findByLabelText('Opinión 1'), { target: { value: 'Excelente' } });
      fireEvent.change(screen.getByLabelText('Nombre de quien la dijo 1'), { target: { value: 'Laura' } });
      add();
      fireEvent.change(await screen.findByLabelText('Opinión 2'), { target: { value: 'Muy buena' } });
      await waitFor(() => expect(content().testimonials.map((item) => item['quote'])).toEqual(['Excelente', 'Muy buena']));

      expect(screen.getByRole('button', { name: 'Subir la opinión 1' })).toBeDisabled();
      expect(screen.getByRole('button', { name: 'Bajar la opinión 2' })).toBeDisabled();
      fireEvent.click(screen.getByRole('button', { name: 'Subir la opinión 2' }));
      await waitFor(() => expect(content().testimonials.map((item) => item['quote'])).toEqual(['Muy buena', 'Excelente']));
      fireEvent.click(screen.getByRole('button', { name: 'Bajar la opinión 1' }));
      await waitFor(() => expect(content().testimonials.map((item) => item['quote'])).toEqual(['Excelente', 'Muy buena']));

      fireEvent.click(screen.getByRole('switch', { name: /confirmo que estas opiniones son reales/i }));
      await waitFor(() => expect(content()['testimonialsConfirmed']).toBe(true));

      fireEvent.click(screen.getByRole('button', { name: 'Quitar la opinión 1' }));
      await waitFor(() => expect(content().testimonials).toHaveLength(1));
    });

    it('stops offering new opinions at the limit', async () => {
      renderSection('testimonials');
      for (let index = 0; index < CONTENT_LIMITS.testimonialItems; index += 1) {
        fireEvent.click(screen.getByRole('button', { name: 'Agregar opinión' }));
        await waitFor(() => expect(content().testimonials).toHaveLength(index + 1));
      }
      expect(screen.queryByRole('button', { name: 'Agregar opinión' })).toBeNull();
    });
  });

  describe('preguntas frecuentes', () => {
    it('adds, edits, reorders and removes questions', async () => {
      renderSection('faq');
      const add = () => fireEvent.click(screen.getByRole('button', { name: 'Agregar pregunta' }));

      add();
      fireEvent.change(await screen.findByLabelText('Pregunta 1'), { target: { value: '¿Envían?' } });
      fireEvent.change(screen.getByLabelText('Respuesta 1'), { target: { value: 'Sí, a todo el país' } });
      add();
      fireEvent.change(await screen.findByLabelText('Pregunta 2'), { target: { value: '¿Cambios?' } });
      await waitFor(() => expect(content().faq.map((item) => item['question'])).toEqual(['¿Envían?', '¿Cambios?']));

      expect(screen.getByRole('button', { name: 'Subir la pregunta 1' })).toBeDisabled();
      fireEvent.click(screen.getByRole('button', { name: 'Subir la pregunta 2' }));
      await waitFor(() => expect(content().faq.map((item) => item['question'])).toEqual(['¿Cambios?', '¿Envían?']));
      fireEvent.click(screen.getByRole('button', { name: 'Bajar la pregunta 1' }));
      await waitFor(() => expect(content().faq.map((item) => item['question'])).toEqual(['¿Envían?', '¿Cambios?']));

      fireEvent.click(screen.getByRole('button', { name: 'Quitar la pregunta 2' }));
      await waitFor(() => expect(content().faq).toHaveLength(1));
    });

    it('stops offering new questions at the limit', async () => {
      renderSection('faq');
      for (let index = 0; index < CONTENT_LIMITS.faqItems; index += 1) {
        fireEvent.click(screen.getByRole('button', { name: 'Agregar pregunta' }));
        await waitFor(() => expect(content().faq).toHaveLength(index + 1));
      }
      expect(screen.queryByRole('button', { name: 'Agregar pregunta' })).toBeNull();
    });
  });

  describe('logos de aliados', () => {
    it('offers to upload a logo and rejects a file that is not an image', async () => {
      const { container } = renderSection('partners');
      expect(await screen.findByRole('button', { name: 'Subir un logo' })).toBeInTheDocument();

      fireEvent.change(container.querySelector<HTMLInputElement>('input[type="file"]')!, {
        target: { files: [new File(['hola'], 'notas.txt', { type: 'text/plain' })] },
      });

      expect(await screen.findByText('No pudimos subir el logo')).toBeInTheDocument();
      expect(screen.queryByRole('dialog')).toBeNull();
    });
  });
});
