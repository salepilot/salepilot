// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { AppProviders } from '@/app/providers';
import { ImageEditorDialog, IMAGE_EDIT_PRESETS } from '@/shared/ui';
import { renderEditedFile } from '@/shared/ui/organisms/imageEditor/imageEditor.canvas';
import {
  clampPan,
  closestRatio,
  containZoom,
  frameSize,
  INITIAL_IMAGE_EDIT,
  isEditDirty,
  rotatedSize,
  rotateEdit,
} from '@/shared/ui/organisms/imageEditor/imageEditor.model';
import { expectDefined } from './expectDefined';

const SOURCE = { width: 1600, height: 1000 };
const FRAME_16_9 = frameSize({ width: 16, height: 9 }, 640);
const MAX_BYTES = 2 * 1024 * 1024;

describe('Editor de imagen: lógica de recorte', () => {
  it('frameSize respeta la proporción', () => {
    expect(frameSize({ width: 16, height: 9 }, 640)).toEqual({ width: 640, height: 360 });
    expect(frameSize({ width: 1, height: 1 }, 512)).toEqual({ width: 512, height: 512 });
  });

  it('rotatedSize intercambia ancho y alto solo a 90° y 270°', () => {
    expect(rotatedSize(SOURCE, 0)).toEqual(SOURCE);
    expect(rotatedSize(SOURCE, 90)).toEqual({ width: 1000, height: 1600 });
    expect(rotatedSize(SOURCE, 180)).toEqual(SOURCE);
    expect(rotatedSize(SOURCE, 270)).toEqual({ width: 1000, height: 1600 });
  });

  it('clampPan no deja un borde vacío cuando la foto llena el marco', () => {
    // 1600×1000 en un marco 16:9: sobra alto, no ancho, así que solo se puede mover en vertical.
    const moved = clampPan({ ...INITIAL_IMAGE_EDIT, panX: 0.4, panY: 0.4 }, SOURCE, FRAME_16_9);
    expect(moved.panX).toBe(0);
    expect(moved.panY).toBeGreaterThan(0);
    expect(moved.panY).toBeLessThan(0.4);
    const zoomed = clampPan({ ...INITIAL_IMAGE_EDIT, zoom: 2, panX: 5, panY: -5 }, SOURCE, FRAME_16_9);
    expect(zoomed.panX).toBeGreaterThan(0.4);
    expect(zoomed.panY).toBeLessThan(0);
  });

  it('con zoom por debajo de 1 la foto no se desplaza', () => {
    const result = clampPan({ ...INITIAL_IMAGE_EDIT, zoom: 0.5, panX: 0.3, panY: 0.3 }, SOURCE, FRAME_16_9);
    expect(result.panX).toBe(0);
    expect(result.panY).toBe(0);
  });

  it('rotateEdit gira de 90 en 90, vuelve a 0 y recentra', () => {
    let edit = { ...INITIAL_IMAGE_EDIT, zoom: 2, panX: 0.2 };
    edit = rotateEdit(edit, 1, SOURCE, FRAME_16_9);
    expect(edit.rotation).toBe(90);
    expect(edit.panX).toBe(0);
    edit = rotateEdit(rotateEdit(rotateEdit(edit, 1, SOURCE, FRAME_16_9), 1, SOURCE, FRAME_16_9), 1, SOURCE, FRAME_16_9);
    expect(edit.rotation).toBe(0);
    expect(rotateEdit(INITIAL_IMAGE_EDIT, -1, SOURCE, FRAME_16_9).rotation).toBe(270);
  });

  it('isEditDirty distingue lo editado de lo original', () => {
    expect(isEditDirty(INITIAL_IMAGE_EDIT)).toBe(false);
    expect(isEditDirty({ ...INITIAL_IMAGE_EDIT, flipX: true })).toBe(true);
    expect(isEditDirty({ ...INITIAL_IMAGE_EDIT, brightness: 120 })).toBe(true);
  });

  it('cada uso admite al menos una proporción', () => {
    Object.values(IMAGE_EDIT_PRESETS).forEach((preset) => {
      expect(preset.ratios.length).toBeGreaterThan(0);
      expect(preset.maxWidth).toBeGreaterThan(0);
    });
  });

  it('un logo parte de la proporción más cercana y con la imagen completa', () => {
    const logo = IMAGE_EDIT_PRESETS.logo;
    const wideFrame = frameSize(logo.ratios[1] ?? logo.ratios[0]!, 640);
    // 1200×300 (4:1) en el marco 3:1: entra completo con un zoom menor que 1.
    expect(closestRatio({ width: 1200, height: 300 }, logo.ratios)).toBe('wide');
    expect(containZoom({ width: 1200, height: 300 }, 0, wideFrame)).toBeCloseTo(0.75, 2);
    // 1:1 elige el marco cuadrado y no necesita alejarse.
    expect(closestRatio({ width: 400, height: 400 }, logo.ratios)).toBe('square');
    expect(containZoom({ width: 400, height: 400 }, 0, frameSize(logo.ratios[0]!, 640))).toBeCloseTo(1);
  });
});

/** jsdom no decodifica imágenes ni dibuja en canvas: se sustituyen por dobles mínimos. */
let imageShouldFail = false;
let holdImage = false;
let heldLoad: (() => void) | null = null;
let blobSize = 100;

class FakeImage {
  naturalWidth = 1600;
  naturalHeight = 1000;
  crossOrigin = '';
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  set src(_value: string) {
    if (holdImage) {
      heldLoad = () => this.onload?.();
      return;
    }
    setTimeout(() => (imageShouldFail ? this.onerror?.() : this.onload?.()), 0);
  }
}

beforeEach(() => {
  imageShouldFail = false;
  holdImage = false;
  heldLoad = null;
  blobSize = 100;
  vi.stubGlobal('Image', FakeImage);
  URL.createObjectURL = vi.fn(() => 'blob:fake');
  URL.revokeObjectURL = vi.fn();
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(function toBlob(callback, type, quality) {
    // El peso baja con la calidad, como en un codificador real.
    const size = Math.round(blobSize * (quality ?? 1) * 10);
    callback(new Blob([new Uint8Array(size)], { type: type ?? '' }));
  });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('Editor de imagen: archivo resultante', () => {
  const image = () => new FakeImage();

  it('entrega un WebP con el nombre de la foto y dentro del límite', async () => {
    const file = await renderEditedFile(image() as unknown as HTMLImageElement, INITIAL_IMAGE_EDIT, FRAME_16_9, 'logo', MAX_BYTES);
    expect(file).not.toBeNull();
    expect(file?.name).toBe('logo.webp');
    expect(file?.type).toBe('image/webp');
  });

  it('baja la calidad hasta que cabe', async () => {
    blobSize = 1000;
    const calls: number[] = [];
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(function toBlob(callback, type, quality) {
      calls.push(quality ?? 0);
      callback(new Blob([new Uint8Array(Math.round(blobSize * (quality ?? 1) * 10))], { type: type ?? '' }));
    });
    const file = await renderEditedFile(image() as unknown as HTMLImageElement, INITIAL_IMAGE_EDIT, FRAME_16_9, 'foto', 8000);
    expect(file).not.toBeNull();
    expect(calls.length).toBeGreaterThan(1);
    expect(calls).toEqual([...calls].sort((a, b) => b - a));
    expect(file?.size ?? Infinity).toBeLessThanOrEqual(8000);
  });

  it('devuelve null si ninguna calidad ni tamaño cabe', async () => {
    const file = await renderEditedFile(image() as unknown as HTMLImageElement, INITIAL_IMAGE_EDIT, FRAME_16_9, 'foto', 1);
    expect(file).toBeNull();
  });
});

describe('Editor de imagen: diálogo', () => {
  const renderDialog = (overrides: Partial<React.ComponentProps<typeof ImageEditorDialog>> = {}) => {
    const onCancel = vi.fn();
    const onApply = vi.fn();
    render(
      <AppProviders>
        <ImageEditorDialog
          isOpen
          preset="hero"
          source={new File(['x'], 'portada.jpg', { type: 'image/jpeg' })}
          name="Imagen de portada"
          maxBytes={MAX_BYTES}
          onCancel={onCancel}
          onApply={onApply}
          {...overrides}
        />
      </AppProviders>,
    );
    return { onCancel, onApply };
  };

  it('no se monta cerrado o sin foto', () => {
    renderDialog({ isOpen: false });
    expect(screen.queryByRole('dialog')).toBeNull();
    cleanup();
    renderDialog({ source: null });
    expect(screen.queryByText(/editar imagen de portada/i)).toBeNull();
  });

  it('anuncia la carga y luego muestra los controles', async () => {
    holdImage = true;
    renderDialog();
    const loading = await screen.findByText(/cargando la foto/i);
    expect(loading.closest('[role="status"]')).toHaveAttribute('aria-busy', 'true');
    await waitFor(() => expect(heldLoad).not.toBeNull());
    act(() => heldLoad?.());
    expect(await screen.findByRole('group', { name: /vista previa de imagen de portada/i })).toBeInTheDocument();
    expect(screen.getByRole('slider', { name: /acercamiento/i })).toBeInTheDocument();
    expect(screen.getByRole('slider', { name: /brillo/i })).toBeInTheDocument();
    expect(screen.getByRole('slider', { name: /contraste/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /girar a la izquierda/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /reflejar horizontalmente/i })).toBeInTheDocument();
  });

  it('ofrece las dos proporciones de la portada y cambia entre ellas', async () => {
    renderDialog();
    await screen.findByRole('group', { name: /vista previa/i });
    const wide = screen.getByRole('radio', { name: '21:9' });
    fireEvent.click(wide);
    expect(wide).toBeChecked();
  });

  it('un logo se abre con la proporción más cercana y sin recortar', async () => {
    renderDialog({ preset: 'logo' });
    await screen.findByRole('group', { name: /vista previa/i });
    // La foto de prueba es 1600×1000 (1,6:1): el marco cuadrado es el más cercano y se aleja para caber.
    await waitFor(() => expect(screen.getByRole('radio', { name: '1:1' })).toBeChecked());
    expect(Number((screen.getByRole('slider', { name: /acercamiento/i }) as HTMLInputElement).value)).toBeCloseTo(0.625, 2);
    expect(screen.getByRole('button', { name: /restablecer/i })).toBeDisabled();
  });

  it('«Restablecer» solo se habilita tras editar y devuelve los valores originales', async () => {
    renderDialog();
    await screen.findByRole('group', { name: /vista previa/i });
    const reset = screen.getByRole('button', { name: /restablecer/i });
    expect(reset).toBeDisabled();
    const zoom = screen.getByRole('slider', { name: /acercamiento/i });
    fireEvent.change(zoom, { target: { value: '2' } });
    expect(zoom).toHaveValue('2');
    expect(reset).toBeEnabled();
    fireEvent.click(reset);
    expect(zoom).toHaveValue('1');
    expect(reset).toBeDisabled();
  });

  it('con teclado, + y − acercan y alejan la foto', async () => {
    renderDialog();
    const canvas = await screen.findByRole('group', { name: /vista previa/i });
    const zoom = screen.getByRole('slider', { name: /acercamiento/i });
    fireEvent.keyDown(canvas, { key: '+' });
    expect(Number(zoom.getAttribute('value') ?? (zoom as HTMLInputElement).value)).toBeCloseTo(1.1);
    fireEvent.keyDown(canvas, { key: '-' });
    fireEvent.keyDown(canvas, { key: '-' });
    expect(Number((zoom as HTMLInputElement).value)).toBeCloseTo(0.9);
  });

  it('el espejo anuncia su estado', async () => {
    renderDialog();
    await screen.findByRole('group', { name: /vista previa/i });
    const flip = screen.getByRole('button', { name: /reflejar horizontalmente/i });
    expect(flip).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(flip);
    expect(flip).toHaveAttribute('aria-pressed', 'true');
  });

  it('«Cancelar» no entrega ningún archivo', async () => {
    const { onCancel, onApply } = renderDialog();
    await screen.findByRole('group', { name: /vista previa/i });
    fireEvent.click(screen.getByRole('button', { name: /^cancelar$/i }));
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onApply).not.toHaveBeenCalled();
  });

  it('«Usar imagen» entrega el archivo editado', async () => {
    const { onApply } = renderDialog();
    await screen.findByRole('group', { name: /vista previa/i });
    fireEvent.click(screen.getByRole('button', { name: /usar imagen/i }));
    await waitFor(() => expect(onApply).toHaveBeenCalledTimes(1));
    const file: File = expectDefined(onApply.mock.calls[0])[0];
    expect(file.name).toBe('portada.webp');
    expect(file.type).toBe('image/webp');
  });

  it('si no cabe en el peso permitido avisa y no entrega nada', async () => {
    const { onApply } = renderDialog({ maxBytes: 1 });
    await screen.findByRole('group', { name: /vista previa/i });
    fireEvent.click(screen.getByRole('button', { name: /usar imagen/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/peso permitido/i);
    expect(onApply).not.toHaveBeenCalled();
  });

  it('si la foto no carga muestra el error con reintento', async () => {
    imageShouldFail = true;
    renderDialog({ source: 'https://cdn.ejemplo.co/foto.jpg' });
    expect(await screen.findByText(/no pudimos abrir la foto/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /usar imagen/i })).toBeDisabled();
    imageShouldFail = false;
    fireEvent.click(screen.getByRole('button', { name: /reintentar/i }));
    expect(await screen.findByRole('group', { name: /vista previa/i })).toBeInTheDocument();
  });
});
