import { describe, expect, it } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { SessionProvider } from '@/features/auth';
import { AppRoutes } from '@/app/App';
import { contrastRatio } from '@/features/design/lib/contrast';
import { parseAuditParams, toAuditSearch } from '@/features/audit/lib/auditParams';
import { parseUsersParams, toUsersSearch } from '@/features/users/lib/usersParams';
import { activeVersion, allAudit, allFlags, allUsers, DEFAULT_TOKENS } from '@/mocks/adminDb';
import { MOCK_PASSWORD, MOCK_TOTP_CODE } from '@/mocks/accounts';
import { setScenarios } from '@/mocks/scenarios';
import { ThemeProvider } from '@/shared/theme';

const type = async (element: HTMLElement, value: string): Promise<void> => {
  await act(async () => {
    fireEvent.change(element, { target: { value } });
  });
};
const click = async (element: HTMLElement): Promise<void> => {
  await act(async () => {
    fireEvent.click(element);
  });
};

const Location = () => {
  const location = useLocation();
  return <output data-testid="location">{`${location.pathname}${location.search}`}</output>;
};

const openAt = async (email: string, path: string): Promise<void> => {
  render(
    <ThemeProvider>
      <SessionProvider>
        <MemoryRouter initialEntries={[`/acceso?volver=${encodeURIComponent(path)}`]}>
          <AppRoutes />
          <Location />
        </MemoryRouter>
      </SessionProvider>
    </ThemeProvider>,
  );
  await type(await screen.findByLabelText(/^Correo/), email);
  await type(screen.getByLabelText(/^Contraseña/), MOCK_PASSWORD);
  await click(screen.getByRole('button', { name: 'Continuar' }));
  await type(await screen.findByLabelText(/Código de verificación/), MOCK_TOTP_CODE);
  await click(screen.getByRole('button', { name: 'Verificar y entrar' }));
};

const REASON = 'Solicitud del propietario por correo';

describe('parámetros de la URL', () => {
  it('usuarios: valores inválidos vuelven a su valor por defecto y el enlace válido se reproduce idéntico', () => {
    expect(parseUsersParams(new URLSearchParams('status=x&page=-1&tenant=a b&q=' + 'x'.repeat(101)))).toEqual({ q: '', status: null, tenantId: '', page: 1 });
    const input = new URLSearchParams('q=ana&status=active&tenant=ten_1&page=2');
    expect(toUsersSearch(parseUsersParams(input)).toString()).toBe(input.toString());
  });

  it('auditoría: acción y fechas desconocidas no filtran', () => {
    expect(parseAuditParams(new URLSearchParams('action=otra&from=ayer&tenant=%24%7B'))).toEqual({ action: '', tenantId: '', from: '', to: '' });
    const input = new URLSearchParams('action=flag.set&tenant=ten_1&from=2026-11-01&to=2026-11-30');
    expect(toAuditSearch(parseAuditParams(input)).toString()).toBe(input.toString());
  });
});

describe('base simulada de administración', () => {
  it('usuarios sin datos de personas: correo enmascarado y sin contraseñas', () => {
    for (const user of allUsers()) {
      expect(user.emailMasked).toMatch(/^.\*\*\*@/);
      expect(JSON.stringify(user)).not.toMatch(/password|token/i);
    }
  });

  it('el diseño por defecto cumple el contraste AA que exige el servidor', () => {
    const { palette } = DEFAULT_TOKENS;
    for (const key of ['primary', 'accent', 'success', 'danger'] as const) expect(contrastRatio(palette[key], '#ffffff')).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(palette.warning, '#111827')).toBeGreaterThanOrEqual(4.5);
    expect(activeVersion().isDefault).toBe(true);
  });

  it('el catálogo de banderas es cerrado y la auditoría simulada encadena hashes', () => {
    expect(allFlags().map((flag) => flag.key)).toContain('store.templates.showcase');
    const entries = [...allAudit()].reverse();
    entries.slice(1).forEach((entry, index) => expect(entry.prevHash).toBe(entries[index]?.hash));
  });
});

describe('Usuarios (/usuarios)', () => {
  it('lista con contador honesto, correo enmascarado y sin botón de revelar', async () => {
    await openAt('super@salepilot.test', '/usuarios');
    expect(await screen.findByRole('heading', { level: 1, name: 'Usuarios' })).toBeInTheDocument();
    expect(await screen.findByText(/Mostrando 25 de 60/)).toBeInTheDocument();
    expect(document.title).toBe('Usuarios · SalePilot Control Plane');
    expect(screen.queryByRole('button', { name: /revelar|copiar/i })).not.toBeInTheDocument();
  });

  it('sin permiso (DESIGN_ADMIN no tiene user:read) la ruta lleva a «Sin permiso»', async () => {
    await openAt('design@salepilot.test', '/usuarios');
    expect(await screen.findByRole('heading', { level: 1, name: 'Sin permiso' })).toBeInTheDocument();
  });

  it('un servidor caído muestra el error con reintento y requestId, sin el mensaje crudo', async () => {
    await openAt('super@salepilot.test', '/usuarios');
    await screen.findByText(/Mostrando 25 de 60/);
    setScenarios('server-error');
    await type(screen.getByRole('searchbox', { name: 'Buscar' }), 'ana');
    expect(await screen.findByText('No pudimos cargar los usuarios', undefined, { timeout: 3000 })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
    expect(screen.getByText(/req_mock_/)).toBeInTheDocument();
  });

  it('cambiar el rol exige motivo de 10 caracteres y actualiza la ficha', async () => {
    const owner = allUsers().find((user) => user.memberships.some((membership) => membership.role === 'agent'));
    await openAt('super@salepilot.test', `/usuarios/${owner?.id ?? ''}`);
    await click(await screen.findByRole('button', { name: 'Cambiar rol' }));
    const dialog = await screen.findByRole('dialog');
    const submit = within(dialog).getByRole('button', { name: 'Cambiar rol' });
    expect(submit).toBeDisabled();
    await type(within(dialog).getByLabelText(/^Rol nuevo/), 'viewer');
    await type(within(dialog).getByLabelText(/^Motivo/), 'corto');
    expect(submit).toBeDisabled();
    await type(within(dialog).getByLabelText(/^Motivo/), REASON);
    await waitFor(() => expect(submit).toBeEnabled());
    await click(submit);
    expect(await screen.findByText('Rol actualizado.')).toBeInTheDocument();
  });

  it('SUPPORT_ADMIN no puede pasar a una persona a administrador: 403 y el rol no cambia', async () => {
    const target = allUsers().find((user) => user.memberships.some((membership) => membership.role === 'agent'));
    await openAt('support@salepilot.test', `/usuarios/${target?.id ?? ''}`);
    await click(await screen.findByRole('button', { name: 'Cambiar rol' }));
    const dialog = await screen.findByRole('dialog');
    await type(within(dialog).getByLabelText(/^Rol nuevo/), 'admin');
    await type(within(dialog).getByLabelText(/^Motivo/), REASON);
    await click(within(dialog).getByRole('button', { name: 'Cambiar rol' }));
    expect(await within(dialog).findByText('No pudimos completar la acción')).toBeInTheDocument();
    expect(target?.memberships.some((membership) => membership.role === 'admin')).toBe(false);
  });

  it('suplantar muestra el banner del servidor y «Salir» lo quita', async () => {
    const target = allUsers().find((user) => user.memberships.length > 0);
    await openAt('support@salepilot.test', `/usuarios/${target?.id ?? ''}`);
    await click(await screen.findByRole('button', { name: 'Suplantar' }));
    const dialog = await screen.findByRole('dialog');
    // SUPPORT_ADMIN no ve la opción de escritura.
    expect(within(dialog).queryByRole('option', { name: 'Lectura y escritura' })).not.toBeInTheDocument();
    await type(within(dialog).getByLabelText(/^Motivo/), 'Revisar el pedido reportado');
    await click(within(dialog).getByRole('button', { name: 'Iniciar suplantación' }));
    expect(await screen.findByText(/Estás suplantando a una persona en modo solo lectura/)).toBeInTheDocument();
    await click(screen.getByRole('button', { name: 'Salir de la suplantación' }));
    await waitFor(() => expect(screen.queryByText(/Estás suplantando/)).not.toBeInTheDocument());
  });
});

describe('Flags (/flags)', () => {
  it('guarda un cambio con la versión vista y muestra el aviso', async () => {
    await openAt('super@salepilot.test', '/flags');
    const [first] = await screen.findAllByRole('switch', { name: 'Valor global' });
    await click(first as HTMLElement);
    await click(screen.getAllByRole('button', { name: 'Guardar' })[0] as HTMLElement);
    expect(await screen.findByText(/Bandera .* guardada\./)).toBeInTheDocument();
    expect(allFlags()[0]?.version).toBe(2);
  });

  it('un conflicto de versión (409) avisa y ofrece recargar sin pisar el cambio ajeno', async () => {
    await openAt('super@salepilot.test', '/flags');
    const [first] = await screen.findAllByRole('switch', { name: 'Valor global' });
    setScenarios('conflict');
    await click(first as HTMLElement);
    await click(screen.getAllByRole('button', { name: 'Guardar' })[0] as HTMLElement);
    expect(await screen.findByText('Otra persona cambió esta bandera')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Recargar' })).toBeInTheDocument();
  });

  it('DEVELOPER ve las banderas pero no puede editarlas', async () => {
    await openAt('dev@salepilot.test', '/flags');
    await screen.findByText('Tu rol puede verlas, pero no cambiarlas.', { exact: false });
    for (const toggle of await screen.findAllByRole('switch', { name: 'Valor global' })) expect(toggle).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Guardar' })).not.toBeInTheDocument();
  });
});

describe('Design Admin (/design-admin)', () => {
  it('un color sin contraste AA bloquea «Guardar borrador» y lo explica', async () => {
    await openAt('super@salepilot.test', '/design-admin');
    const hex = (await screen.findAllByDisplayValue('#4f46e5'))[0] as HTMLElement;
    await type(hex, '#ffff00');
    expect(await screen.findByText(/no llegan al contraste AA/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Guardar borrador' })).toBeDisabled();
  });

  it('guardar el borrador habilita publicar', async () => {
    await openAt('super@salepilot.test', '/design-admin');
    const radius = (await screen.findAllByLabelText('Radio'))[0] as HTMLElement;
    await type(radius, 'xl');
    await click(screen.getByRole('button', { name: 'Guardar borrador' }));
    expect(await screen.findByText('Borrador guardado.')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Publicar' })).toBeEnabled());
  });

  it('DESIGN_ADMIN edita pero no publica', async () => {
    await openAt('design@salepilot.test', '/design-admin');
    expect(await screen.findByText('Borrador')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Publicar' })).not.toBeInTheDocument();
  });
});

describe('Pruebas, auditoría, cuentas y laboratorio', () => {
  it('Pruebas muestra salud y escenarios, con latencia validada', async () => {
    await openAt('dev@salepilot.test', '/pruebas');
    expect(await screen.findByText('Salud del sistema')).toBeInTheDocument();
    const latency = await screen.findByLabelText(/^Latencia añadida/);
    await type(latency, '99999');
    expect(await screen.findByText('Escribe un entero entre 0 y 10000.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Guardar escenarios' })).toBeDisabled();
  });

  it('Auditoría lista registros, filtra por acción desde la URL y carga más por cursor', async () => {
    await openAt('super@salepilot.test', '/auditoria');
    expect(await screen.findByText(/Mostrando 25/)).toBeInTheDocument();
    await click(screen.getByRole('button', { name: 'Cargar más' }));
    await screen.findByText(/Mostrando 48/);
    expect(screen.queryByRole('button', { name: 'Cargar más' })).not.toBeInTheDocument();
    await type(screen.getByLabelText('Acción'), 'flag.set');
    await waitFor(() => expect(screen.getByTestId('location').textContent).toContain('action=flag.set'));
  });

  it('Cuentas: la propia no tiene botón de cambio de rol y OPS_ADMIN no ve la sección', async () => {
    await openAt('super@salepilot.test', '/cuentas');
    expect(await screen.findByText('Es tu cuenta: nadie cambia su propio rol.')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Cambiar rol' }).length).toBe(5);
  });

  it('Cuentas sin cprole:manage lleva a «Sin permiso»', async () => {
    await openAt('ops@salepilot.test', '/cuentas');
    expect(await screen.findByRole('heading', { level: 1, name: 'Sin permiso' })).toBeInTheDocument();
  });

  it('Laboratorio UI muestra una entrada por componente real y el banco de pruebas', async () => {
    await openAt('qa@salepilot.test', '/laboratorio-ui');
    expect(await screen.findByRole('heading', { level: 1, name: 'Laboratorio UI' })).toBeInTheDocument();
    expect(screen.getByText('Banco de pruebas')).toBeInTheDocument();
    // Una entrada por componente: el átomo Button con sus variantes reales.
    await type(screen.getByLabelText('Secciones del laboratorio'), 'atoms-button');
    expect(await screen.findByRole('heading', { name: 'Button' })).toBeInTheDocument();
    // El ancho se emula con un contenedor y el estado deshabilitado se fuerza sobre la muestra.
    await click(screen.getByRole('button', { name: '768 px' }));
    // El interruptor del banco es el primero con ese nombre (la muestra de Button trae otro propio).
    await click(screen.getAllByRole('button', { name: 'Deshabilitado' })[0] as HTMLElement);
    expect(document.querySelector('fieldset[disabled]')).not.toBeNull();
    // Los componentes propios del Control Plane también tienen entrada.
    await type(screen.getByLabelText('Secciones del laboratorio'), 'controlPlane-errorState');
    expect(await screen.findByRole('heading', { name: 'ErrorState' })).toBeInTheDocument();
  });
});

describe('Facturación en la ficha del negocio', () => {
  it('muestra plan, límites y cupos; SUPER_ADMIN extiende la prueba con motivo y SUPPORT solo lee', async () => {
    await openAt('super@salepilot.test', '/negocios/ten_1000');
    expect(await screen.findByRole('heading', { level: 2, name: 'Facturación' })).toBeInTheDocument();
    expect(await screen.findByText('Límites y consumo')).toBeInTheDocument();
    await click(screen.getByRole('button', { name: 'Extender prueba' }));
    const dialog = await screen.findByRole('dialog');
    const submit = within(dialog).getByRole('button', { name: 'Extender prueba' });
    expect(submit).toBeDisabled();
    await type(within(dialog).getByLabelText(/^Motivo/), 'Solicitud de soporte aprobada');
    await waitFor(() => expect(submit).toBeEnabled());
    await click(submit);
    expect(await screen.findByText('Cambio guardado.')).toBeInTheDocument();
    expect(screen.getByText('1 de 3')).toBeInTheDocument();
  });

  it('soporte ve la facturación pero no tiene acciones', async () => {
    await openAt('support@salepilot.test', '/negocios/ten_1000');
    expect(await screen.findByRole('heading', { level: 2, name: 'Facturación' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Extender prueba' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Asignar plan' })).not.toBeInTheDocument();
  });
});
