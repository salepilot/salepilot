import { beforeEach, describe, expect, it } from 'vitest';
import { ApiError, apiClient, getBaseUrl } from '@/shared/api';
import { db } from '@/mocks/db';
import { resetDevState, updateDevState } from '@/mocks/devState';

const csvFile = (rows: string[]) => ['title,sku', ...rows].join('\n');

/** jsdom y el fetch de Node no comparten FormData: el multipart se arma a mano con su límite. */
const createImport = async (csv: string) => {
  const boundary = 'testboundary';
  const body = [
    `--${boundary}`,
    'Content-Disposition: form-data; name="entity"',
    '',
    'catalog_products',
    `--${boundary}`,
    'Content-Disposition: form-data; name="file"; filename="productos.csv"',
    'Content-Type: text/csv',
    '',
    csv,
    `--${boundary}--`,
    '',
  ].join('\r\n');
  const response = await fetch(`${getBaseUrl()}/imports`, { method: 'POST', headers: { 'Content-Type': `multipart/form-data; boundary=${boundary}` }, body });
  const data = await response.json();
  return { response, data };
};

const confirmImport = (id: string | undefined, key: string) =>
  apiClient.POST('/imports/{id}/confirm', { params: { path: { id: id ?? '' }, header: { 'Idempotency-Key': key } } });

describe('Exportaciones e importaciones (mocks del contrato)', () => {
  beforeEach(() => {
    db.reset();
    resetDevState();
  });

  it('exporta en CSV con URL de corta vida y deja el historial solo con metadatos', async () => {
    const { data, response } = await apiClient.POST('/exports', {
      params: { header: { 'Idempotency-Key': 'exp-key-1' } },
      body: { entity: 'orders' },
    });
    expect(response.status).toBe(202);
    expect(data?.status).toBe('ready');
    expect(data?.downloadUrl).toContain('.csv');
    expect(data?.expiresAt).toBeTruthy();
    const history = await apiClient.GET('/exports');
    expect(history.data?.items).toHaveLength(1);
  });

  it('no exporta después de vencer la prueba', async () => {
    updateDevState({ subscriptionStatus: 'trial_expired' });
    await expect(
      apiClient.POST('/exports', { params: { header: { 'Idempotency-Key': 'exp-key-2' } }, body: { entity: 'catalog_products' } }),
    ).rejects.toMatchObject({ status: 402, code: 'trial_expired' });
  });

  it('valida en seco, no aplica nada y solo aplica al confirmar', async () => {
    const created = await createImport(csvFile(['Bolso,SKU-1', 'Cinturón,SKU-2']));
    expect(created.response.status).toBe(202);
    expect(created.data).toMatchObject({ status: 'ready', totalRows: 2, validRows: 2, invalidRows: 0, appliedRows: null });

    const confirmed = await confirmImport(created.data?.id, 'imp-key-1');
    expect(confirmed.data).toMatchObject({ status: 'completed', appliedRows: 2 });
    await expect(confirmImport(created.data?.id, 'imp-key-1')).rejects.toMatchObject({ status: 409 });
  });

  it('marca las filas con error y no deja confirmar un archivo inválido', async () => {
    const created = await createImport(csvFile(['Bolso,SKU-1', 'sin-columnas']));
    expect(created.data).toMatchObject({ status: 'invalid', invalidRows: 1 });
    expect(created.data?.errors).toEqual([{ row: 3, message: 'Faltan columnas.' }]);
    expect(created.data?.errorReportUrl).toContain('errores.csv');
    await expect(confirmImport(created.data?.id, 'imp-key-2')).rejects.toBeInstanceOf(ApiError);
  });

  it('rechaza archivos que superan el límite de filas del plan', async () => {
    const rows = Array.from({ length: 5001 }, (_, index) => `Producto ${index},SKU-${index}`);
    const created = await createImport(csvFile(rows));
    expect(created.response.status).toBe(402);
    expect(created.data).toMatchObject({ code: 'plan_limit_reached' });
  });
});
