import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider, useMutation } from '@tanstack/react-query';
import { db } from '@/mocks/db';
import { resetDevState, updateDevState } from '@/mocks/devState';
import { ApiError, getBaseUrl } from '@/shared/api';
import { ExportButton, ImportButton } from '@/shared/dataTransfer';
import { mapImportJobDto } from '@/shared/dataTransfer/api/mappers';
import type { UserRole } from '@/shared/entitlements';

const rbac = vi.hoisted(() => ({ role: 'owner' as UserRole }));

vi.mock('@/shared/session', () => ({
  useSession: () => ({
    user: { id: 'usr_1', email: 'owner@ejemplo.co', fullName: 'Carlos Mendoza', role: rbac.role, tenantId: 'ten_1' },
    isAuthenticated: true,
  }),
}));

// jsdom y el fetch de Node no comparten FormData con archivos: la subida arma el multipart a mano.
vi.mock('@/shared/dataTransfer/api/useDataTransfer', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/shared/dataTransfer/api/useDataTransfer')>();
  return {
    ...actual,
    useCreateImport: () =>
      useMutation({
        mutationFn: async ({ entity, file, authorizationConfirmed }: { entity: 'catalog_products' | 'orders' | 'contacts'; file: File; authorizationConfirmed?: boolean }) => {
          const boundary = 'b';
          const body = [
            `--${boundary}`,
            'Content-Disposition: form-data; name="entity"',
            '',
            entity,
            `--${boundary}`,
            'Content-Disposition: form-data; name="file"; filename="p.csv"',
            '',
            await file.text(),
            ...(authorizationConfirmed === undefined
              ? []
              : [`--${boundary}`, 'Content-Disposition: form-data; name="authorizationConfirmed"', '', String(authorizationConfirmed)]),
            `--${boundary}--`,
            '',
          ].join('\r\n');
          const response = await fetch(`${getBaseUrl()}/imports`, { method: 'POST', headers: { 'Content-Type': `multipart/form-data; boundary=${boundary}` }, body });
          const data = await response.json();
          if (!response.ok) throw new ApiError(response.status, data.code, data.message, data.requestId);
          return mapImportJobDto(data);
        },
      }),
  };
});

const renderWith = (ui: React.ReactNode) => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
};

const pickFile = (content: string) => {
  const input = document.querySelector('input[type="file"]');
  if (!(input instanceof HTMLInputElement)) throw new Error('No hay campo de archivo');
  fireEvent.change(input, { target: { files: [new File([content], 'productos.csv', { type: 'text/csv' })] } });
};

describe('Botón Exportar CSV', () => {
  beforeEach(() => {
    db.reset();
    resetDevState();
    rbac.role = 'owner';
  });

  it('no aparece para quien no es propietario ni administrador', () => {
    rbac.role = 'agent';
    renderWith(<ExportButton entity="orders" />);
    expect(screen.queryByRole('button', { name: /exportar csv/i })).toBeNull();
  });

  it('pide la exportación y ofrece la descarga con su vencimiento', async () => {
    renderWith(<ExportButton entity="orders" filters={{ q: 'ana' }} />);
    fireEvent.click(screen.getByRole('button', { name: /exportar csv/i }));
    const link = await screen.findByRole('link', { name: /descargar csv/i });
    expect(link).toHaveAttribute('href', expect.stringContaining('/downloads/transfers/'));
    expect(screen.getByText(/disponible hasta/i)).toBeInTheDocument();
  });

  it('con la prueba vencida explica el motivo y lleva a elegir un plan', async () => {
    updateDevState({ subscriptionStatus: 'trial_expired' });
    renderWith(<ExportButton entity="catalog_products" />);
    fireEvent.click(screen.getByRole('button', { name: /exportar csv/i }));
    expect(await screen.findByText(/tu prueba terminó/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /elegir plan/i })).toHaveAttribute('href', '/billing');
    expect(screen.queryByRole('link', { name: /descargar csv/i })).toBeNull();
  });
});

describe('Botón Importar CSV', () => {
  beforeEach(() => {
    db.reset();
    resetDevState();
    rbac.role = 'owner';
  });

  it('no aparece para quien no es propietario ni administrador', () => {
    rbac.role = 'viewer';
    renderWith(<ImportButton entity="catalog_products" />);
    expect(screen.queryByRole('button', { name: /importar csv/i })).toBeNull();
  });

  it('revisa el archivo sin guardar, solo aplica al confirmar y avisa que terminó', async () => {
    const onCompleted = vi.fn();
    renderWith(<ImportButton entity="catalog_products" onCompleted={onCompleted} />);
    fireEvent.click(screen.getByRole('button', { name: /importar csv/i }));
    expect(await screen.findByRole('button', { name: /descargar plantilla csv/i })).toBeInTheDocument();
    pickFile('title,slug,price_cop\nBolso,bolso-importado,50000\nCinturón,cinturon-importado,30000');
    fireEvent.click(await screen.findByRole('button', { name: /confirmar e importar 2 filas/i }));
    expect(await screen.findByText(/se importaron 2 filas/i)).toBeInTheDocument();
    await waitFor(() => expect(onCompleted).toHaveBeenCalledTimes(1));
  });

  it('muestra las filas con error y no deja confirmar', async () => {
    renderWith(<ImportButton entity="catalog_products" />);
    fireEvent.click(screen.getByRole('button', { name: /importar csv/i }));
    await screen.findByRole('button', { name: /elegir archivo csv/i });
    pickFile('title,slug,price_cop\nBolso,bolso-importado,50000\nCinturón,cinturon-importado,3.5');
    expect(await screen.findByText(/fila 3: el precio debe ser un entero/i)).toBeInTheDocument();
    expect(screen.getByText(/no se guardó nada/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /confirmar e importar/i })).toBeNull();
  });

  it('avisa cuando el archivo supera las filas del plan', async () => {
    db.billingEntitlements = { ...db.billingEntitlements, limits: { ...db.billingEntitlements.limits, import_rows_per_job: 5000 } };
    renderWith(<ImportButton entity="catalog_products" />);
    fireEvent.click(screen.getByRole('button', { name: /importar csv/i }));
    await screen.findByRole('button', { name: /elegir archivo csv/i });
    const rows = Array.from({ length: 5001 }, (_, index) => `P${index},p-${index},1000`).join('\n');
    pickFile(`title,slug,price_cop\n${rows}`);
    expect(await screen.findByText(/supera las filas que permite tu plan/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /elegir plan/i })).toBeInTheDocument();
  });
});

describe('Botón Importar CSV: contactos y pedidos', () => {
  beforeEach(() => {
    db.reset();
    resetDevState();
    rbac.role = 'owner';
  });

  it('en contactos no deja subir el archivo hasta declarar la autorización', async () => {
    renderWith(<ImportButton entity="contacts" />);
    fireEvent.click(screen.getByRole('button', { name: /importar csv/i }));
    const chooseFile = await screen.findByRole('button', { name: /elegir archivo csv/i });
    expect(chooseFile).toBeDisabled();
    expect(screen.getByText(/texto provisional/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /descargar plantilla csv/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('checkbox', { name: /tiene la autorización de las personas/i }));
    expect(chooseFile).toBeEnabled();
    pickFile('full_name,phone\nAna Pérez,+573001112233\nLuis Gómez,+573004445566');
    fireEvent.click(await screen.findByRole('button', { name: /confirmar e importar 2 filas/i }));
    expect(await screen.findByText(/se importaron 2 filas/i)).toBeInTheDocument();
  });

  it('avisa las filas omitidas porque el contacto ya existe, sin tratarlas como error', async () => {
    renderWith(<ImportButton entity="contacts" />);
    fireEvent.click(screen.getByRole('button', { name: /importar csv/i }));
    fireEvent.click(await screen.findByRole('checkbox', { name: /tiene la autorización de las personas/i }));
    pickFile(`full_name,phone\nAna Pérez,${db.contacts[0]?.phone ?? ''}`);
    expect(await screen.findByText(/1 fila omitida/i)).toBeInTheDocument();
    expect(screen.getByText(/ya existe un contacto con este teléfono/i)).toBeInTheDocument();
  });

  it('en pedidos explica que son históricos y no pide la declaración de autorización', async () => {
    renderWith(<ImportButton entity="orders" />);
    fireEvent.click(screen.getByRole('button', { name: /importar csv/i }));
    expect(await screen.findByText(/solo pedidos históricos/i)).toBeInTheDocument();
    expect(screen.queryByRole('checkbox')).toBeNull();
    expect(screen.getByRole('button', { name: /elegir archivo csv/i })).toBeEnabled();
    expect(screen.getByRole('button', { name: /descargar plantilla csv/i })).toBeInTheDocument();
  });
});
