// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { storeSettingsHandlers } from '@/mocks/storeSettingsHandlers';

// jsdom no comparte FormData con fetch; en Node (y en el navegador real) el mock sí recibe el multipart.
const upload = async (file: File): Promise<Response> => {
  const form = new FormData();
  form.append('file', file);
  const request = new Request('http://localhost/api/v1/store-settings/rut', { method: 'POST', body: form });
  const handler = storeSettingsHandlers.find((item) => item.info.path === '/api/v1/store-settings/rut');
  if (!handler) throw new Error('missing_handler');
  const result = await handler.run({ request, requestId: 'req_test', resolutionContext: { baseUrl: 'http://localhost' } });
  if (!result?.response) throw new Error('no_response');
  return result.response;
};

describe('Mock del endpoint de subida del RUT', () => {
  it('accepts a PDF up to 512 KB and returns its name and URL', async () => {
    const res = await upload(new File(['%PDF'], 'rut.pdf', { type: 'application/pdf' }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ rutFileName: 'rut.pdf', rutFileUrl: 'https://cdn.ejemplo.co/rut/rut.pdf' });
  });

  it('rejects other file types with invalid_file', async () => {
    const res = await upload(new File(['x'], 'rut.exe', { type: 'application/x-msdownload' }));
    expect(res.status).toBe(422);
    expect(((await res.json()) as { code: string }).code).toBe('invalid_file');
  });

  it('rejects files over 512 KB', async () => {
    const res = await upload(new File([new Uint8Array(512 * 1024 + 1)], 'grande.pdf', { type: 'application/pdf' }));
    expect(res.status).toBe(422);
  });
});
