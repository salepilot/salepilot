// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { axe } from 'jest-axe';
import { HelpPage } from '@/app/pages/Help';
import { SessionProvider } from '@/shared/session';
import { expectDefined } from './expectDefined';

type TestRole = 'owner' | 'agent' | 'viewer';

const renderHelp = (role: TestRole | null = null, entry = '/help') => {
  const user = role
    ? { id: 'usr_help', email: 'ayuda@ejemplo.co', fullName: 'Usuario de prueba', role, tenantId: 'ten_help' }
    : null;

  return render(
    <MemoryRouter initialEntries={[entry]}>
      <SessionProvider user={user} isAuthenticated={role !== null} logout={async () => undefined}>
        <HelpPage />
      </SessionProvider>
    </MemoryRouter>,
  );
};

const linkHrefs = () => screen.getAllByRole('link').map((link) => link.getAttribute('href'));

describe('Centro de ayuda', () => {
  it('muestra la portada, el buscador y los accesos del recorrido inicial', () => {
    renderHelp('owner');

    expect(screen.getByRole('heading', { level: 1, name: /centro de ayuda/i })).toBeInTheDocument();
    expect(screen.getByRole('searchbox')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: /^primeros pasos$/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: /explora por tema/i })).toBeInTheDocument();

    const hrefs = linkHrefs();
    expect(hrefs).toContain('/channels');
    expect(hrefs).toContain('/catalog');
    expect(hrefs).toContain('/bots');
    expect(hrefs).toContain('/store-settings');
  });

  it('filtra guías y preguntas, y abre una guía con sus pasos', () => {
    renderHelp('owner');

    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'whatsapp' } });

    expect(screen.getByText(/resultados para/i)).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3, name: /guías/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3, name: /preguntas frecuentes/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /ver guía: conecta tu primer canal/i }));

    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByRole('heading', { level: 2, name: /conecta tu primer canal/i })).toBeInTheDocument();
    expect(within(dialog).getByText(/abre canales y elige cuál conectar/i)).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: /ir a la sección/i })).toBeInTheDocument();
  });

  it('explica las restricciones de rol sin ofrecer un enlace que lleve a un 403', () => {
    renderHelp('agent');

    expect(screen.getAllByText(/requiere rol de administrador/i).length).toBeGreaterThan(0);
    expect(linkHrefs()).not.toContain('/channels');

    fireEvent.click(screen.getByRole('button', { name: /ver guía: conecta tu primer canal/i }));

    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText(/requiere rol de administrador/i)).toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: /ir a la sección/i })).toBeNull();
  });

  it('permite a un viewer consultar Mi tienda y muestra el estado vacío de la búsqueda', () => {
    renderHelp('viewer');

    expect(linkHrefs()).toContain('/store-settings');

    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'zzzz sin resultados' } });

    expect(screen.getByRole('heading', { level: 3, name: /no encontramos resultados/i })).toBeInTheDocument();
    const clearButtons = screen.getAllByRole('button', { name: /limpiar búsqueda/i });
    fireEvent.click(expectDefined(clearButtons.at(-1)));
    expect(screen.getByRole('searchbox')).toHaveValue('');
  });

  it('avisa cuando el enlace de una guía no existe y permite descartarlo', () => {
    renderHelp('owner', '/help?articulo=no-existe');

    expect(screen.getByRole('alert')).toHaveTextContent(/no encontramos esa guía/i);
    expect(screen.queryByRole('dialog')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /cerrar/i }));
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('filtra por tema desde la URL y permite volver a todas las guías', () => {
    renderHelp('owner', '/help?tema=data');

    const pressed = screen.getByRole('button', { name: /datos y seguridad/i, pressed: true });
    expect(pressed.tagName).toBe('BUTTON');
    expect(screen.getByRole('heading', { level: 2, name: /guías de datos y seguridad/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /ver todas las guías/i }));
    expect(screen.getByRole('heading', { level: 2, name: /todas las guías/i })).toBeInTheDocument();
  });

  it('alterna un tema pulsándolo y no deja tarjetas con role button anidando encabezados', () => {
    renderHelp('viewer');

    const topic = screen.getByRole('button', { name: /catálogo/i, pressed: false });
    fireEvent.click(topic);
    expect(screen.getByRole('button', { name: /catálogo/i, pressed: true })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /catálogo/i, pressed: true }));
    expect(screen.getByRole('heading', { level: 2, name: /todas las guías/i })).toBeInTheDocument();
    expect(within(topic).queryByRole('heading')).toBeNull();
  });

  it('abre los pasos de una guía de primeros pasos desde su tarjeta', () => {
    renderHelp('owner');

    fireEvent.click(screen.getByRole('button', { name: /ver pasos: carga tu catálogo/i }));
    expect(within(screen.getByRole('dialog')).getByText(/abre catálogo y crea un producto/i)).toBeInTheDocument();
  });

  it('no tiene violaciones de accesibilidad detectables con axe', async () => {
    const { container } = renderHelp('owner');
    const results = await axe(container);
    expect(results.violations).toEqual([]);
  });
});
