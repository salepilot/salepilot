import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useTranslation } from '@/shared/i18n';
import { Button } from '../../atoms/Button';
import { Icon } from '../../atoms/Icon';
import { Skeleton } from '../../atoms/Skeleton';
import { ErrorState } from '../../molecules/ErrorState';
import { FormField } from '../../molecules/FormField';
import { IconButton } from '../../molecules/IconButton';
import { SegmentedControl } from '../../molecules/SegmentedControl';
import { RESPONSIVE_GRID } from '../../responsive.constants';
import { Dialog } from '../Dialog';
import { colorToCss, sampleCanvasColor, sampleCornerColor } from './imageEditor.background';
import { drawEdit, renderEditedFile } from './imageEditor.canvas';
import {
  IMAGE_EDIT_LIMITS,
  IMAGE_EDIT_PRESETS,
  IMAGE_EDIT_PREVIEW_WIDTH,
  type ImageEditPresetKey,
} from './imageEditor.constants';
import {
  clamp,
  clampPan,
  closestRatio,
  containZoom,
  frameSize,
  INITIAL_IMAGE_EDIT,
  isEditDirty,
  rotateEdit,
  type ImageEdit,
  type Size,
} from './imageEditor.model';

const FILE_EXTENSION = /\.[^.]+$/;
const FALLBACK_NAME = 'imagen';
const PERCENT = 100;
const CORS_MODE = 'anonymous';
const MAX_PREVIEW_HEIGHT_CLASS = 'max-h-[45dvh]';
/** Si no se pudo leer el fondo de la foto, se parte del blanco, que es el fondo más común de un logo. */
const DEFAULT_BACKGROUND_COLOR = 0xffffff;
/** Cuadrícula que deja ver la transparencia. */
const CHECKERBOARD_CLASS = 'bg-[repeating-conic-gradient(var(--color-border)_0%_25%,var(--color-surface)_0%_50%)] bg-[length:16px_16px]';

export interface ImageEditorDialogProps {
  isOpen: boolean;
  /** Para qué se usa la foto: fija las proporciones permitidas y el tamaño del archivo resultante. */
  preset: ImageEditPresetKey;
  /** Archivo recién elegido o dirección de una foto ya subida (debe permitir CORS). */
  source: File | string | null;
  /** Nombre de lo que se edita ("Logo", "Imagen de portada"), para el título y las etiquetas. */
  name: string;
  /** Peso máximo del archivo resultante en bytes. */
  maxBytes: number;
  onCancel: () => void;
  /** Recibe el archivo ya recortado y reducido; quien lo llama decide cuándo subirlo. */
  onApply: (file: File) => void;
}

type LoadState = 'loading' | 'ready' | 'error';

/**
 * Editor de imagen antes de usarla (patrón P12). Recorta con un marco fijo según el uso, acerca, mueve, gira,
 * refleja y ajusta brillo y contraste. Funciona solo con teclado: flechas mueven, + y − acercan.
 * Devuelve un archivo nuevo; el original no se modifica.
 */
export const ImageEditorDialog: React.FC<ImageEditorDialogProps> = ({ isOpen, source, ...props }) => {
  // Cada vez que se abre se monta de nuevo: la edición siempre parte de cero.
  if (!isOpen || source === null) return null;
  return <ImageEditorBody source={source} {...props} />;
};

interface ImageEditorBodyProps extends Omit<ImageEditorDialogProps, 'isOpen' | 'source'> {
  source: File | string;
}

const ImageEditorBody: React.FC<ImageEditorBodyProps> = ({ preset, source, name, maxBytes, onCancel, onApply }) => {
  const { t } = useTranslation();
  const hintId = useId();
  const { ratios, maxWidth, transparentBackground } = IMAGE_EDIT_PRESETS[preset];
  const [ratioId, setRatioId] = useState(ratios[0]?.id ?? '');
  const [edit, setEdit] = useState<ImageEdit>(INITIAL_IMAGE_EDIT);
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [loadState, setLoadState] = useState<LoadState>('loading');
  const [attempt, setAttempt] = useState(0);
  const [isApplying, setIsApplying] = useState(false);
  const [applyFailed, setApplyFailed] = useState(false);
  /** Color del fondo según las esquinas de la foto; `null` si ya es transparente o no se puede leer. */
  const [cornerColor, setCornerColor] = useState<number | null>(null);
  const [isPicking, setIsPicking] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{ x: number; y: number } | null>(null);
  const isLogo = preset === 'logo';

  const ratio = ratios.find((item) => item.id === ratioId) ?? ratios[0];
  const previewFrame = useMemo<Size>(
    () => (ratio ? frameSize(ratio, IMAGE_EDIT_PREVIEW_WIDTH) : { width: IMAGE_EDIT_PREVIEW_WIDTH, height: IMAGE_EDIT_PREVIEW_WIDTH }),
    [ratio],
  );
  const sourceSize = useMemo<Size | null>(
    () => (image ? { width: image.naturalWidth, height: image.naturalHeight } : null),
    [image],
  );

  // Un logo no es una foto: se parte de la proporción más cercana y con la imagen completa, sin recortarla.
  const baseline = useMemo<ImageEdit>(() => {
    if (!isLogo || !sourceSize || !ratio) return INITIAL_IMAGE_EDIT;
    return { ...INITIAL_IMAGE_EDIT, zoom: containZoom(sourceSize, 0, frameSize(ratio, IMAGE_EDIT_PREVIEW_WIDTH)) };
  }, [isLogo, sourceSize, ratio]);

  // Carga de la foto. Un archivo local usa una URL temporal que se libera al terminar.
  useEffect(() => {
    const url = typeof source === 'string' ? source : URL.createObjectURL(source);
    const element = new Image();
    if (typeof source === 'string') element.crossOrigin = CORS_MODE;
    element.onload = () => {
      setImage(element);
      setCornerColor(sampleCornerColor(element));
      setLoadState('ready');
      // Un logo no es una foto: se abre con la proporción más cercana y con la imagen completa, sin recortarla.
      if (isLogo) {
        const size = { width: element.naturalWidth, height: element.naturalHeight };
        const nextRatio = ratios.find((item) => item.id === closestRatio(size, ratios)) ?? ratios[0];
        if (nextRatio) {
          setRatioId(nextRatio.id);
          setEdit({ ...INITIAL_IMAGE_EDIT, zoom: containZoom(size, 0, frameSize(nextRatio, IMAGE_EDIT_PREVIEW_WIDTH)) });
        }
      }
    };
    element.onerror = () => setLoadState('error');
    element.src = url;
    return () => {
      element.onload = null;
      element.onerror = null;
      if (typeof source !== 'string') URL.revokeObjectURL(url);
    };
  }, [source, attempt, isLogo, ratios]);

  useEffect(() => {
    if (canvasRef.current && image) drawEdit(canvasRef.current, image, edit, previewFrame);
  }, [image, edit, previewFrame]);

  const change = (patch: Partial<ImageEdit>) => {
    setEdit((current) => {
      const next = { ...current, ...patch };
      return sourceSize ? clampPan(next, sourceSize, previewFrame) : next;
    });
  };

  const pickRatio = (id: string) => {
    setRatioId(id);
    const nextRatio = ratios.find((item) => item.id === id) ?? ratios[0];
    if (!nextRatio) return;
    const nextFrame = frameSize(nextRatio, IMAGE_EDIT_PREVIEW_WIDTH);
    setEdit((current) => {
      const next = { ...current, panX: 0, panY: 0 };
      // Al cambiar de proporción, el logo vuelve a caber entero (el usuario puede acercarlo para recortar).
      if (isLogo && sourceSize) next.zoom = containZoom(sourceSize, current.rotation, nextFrame);
      return sourceSize ? clampPan(next, sourceSize, nextFrame) : next;
    });
  };

  const zoomBy = (delta: number) => change({ zoom: clamp(edit.zoom + delta, IMAGE_EDIT_LIMITS.zoomMin, IMAGE_EDIT_LIMITS.zoomMax) });

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const step = IMAGE_EDIT_LIMITS.panKeyStep;
    const moves: Record<string, Partial<ImageEdit>> = {
      ArrowLeft: { panX: edit.panX - step },
      ArrowRight: { panX: edit.panX + step },
      ArrowUp: { panY: edit.panY - step },
      ArrowDown: { panY: edit.panY + step },
    };
    const move = moves[event.key];
    if (move) {
      event.preventDefault();
      change(move);
    } else if (event.key === '+' || event.key === '=') {
      event.preventDefault();
      zoomBy(IMAGE_EDIT_LIMITS.zoomKeyStep);
    } else if (event.key === '-') {
      event.preventDefault();
      zoomBy(-IMAGE_EDIT_LIMITS.zoomKeyStep);
    }
  };

  /** Toma el color del punto tocado, tal como está en la foto (sin brillo, contraste ni fondo quitado). */
  const pickBackgroundColor = (event: React.PointerEvent<HTMLDivElement>) => {
    const canvas = canvasRef.current;
    if (!canvas || !image) return;
    const box = canvas.getBoundingClientRect();
    if (box.width === 0 || box.height === 0) return;
    const probe = document.createElement('canvas');
    const neutral = { ...edit, bgTolerance: 0, brightness: IMAGE_EDIT_LIMITS.toneDefault, contrast: IMAGE_EDIT_LIMITS.toneDefault };
    drawEdit(probe, image, neutral, previewFrame);
    const color = sampleCanvasColor(probe, (event.clientX - box.left) / box.width, (event.clientY - box.top) / box.height);
    setIsPicking(false);
    if (color !== null) change({ bgColor: color, bgTolerance: edit.bgTolerance || IMAGE_EDIT_LIMITS.bgToleranceDefault });
  };

  const setTolerance = (value: number) =>
    change({ bgTolerance: value, bgColor: edit.bgColor ?? cornerColor ?? DEFAULT_BACKGROUND_COLOR });

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (isPicking) {
      pickBackgroundColor(event);
      return;
    }
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { x: event.clientX, y: event.clientY };
  };

  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const start = drag.current;
    const canvas = canvasRef.current;
    if (!start || !canvas) return;
    const box = canvas.getBoundingClientRect();
    if (box.width === 0 || box.height === 0) return;
    drag.current = { x: event.clientX, y: event.clientY };
    change({ panX: edit.panX + (event.clientX - start.x) / box.width, panY: edit.panY + (event.clientY - start.y) / box.height });
  };

  const apply = async () => {
    if (!image || !ratio || source === null) return;
    setIsApplying(true);
    setApplyFailed(false);
    const outputWidth = Math.min(maxWidth, Math.max(image.naturalWidth, image.naturalHeight));
    const baseName = typeof source === 'string' ? FALLBACK_NAME : source.name.replace(FILE_EXTENSION, '') || FALLBACK_NAME;
    let file: File | null = null;
    try {
      file = await renderEditedFile(image, edit, frameSize(ratio, outputWidth), baseName, maxBytes);
    } catch {
      file = null;
    } finally {
      setIsApplying(false);
    }
    if (file) onApply(file);
    else setApplyFailed(true);
  };

  const isKeyed = edit.bgTolerance > 0 && edit.bgColor !== null;
  const dirty = isEditDirty(edit, baseline);
  const ready = loadState === 'ready' && sourceSize !== null;

  return (
    <Dialog
      isOpen
      onClose={onCancel}
      title={t('ui.imageEditor.title', { name })}
      description={t('ui.imageEditor.description')}
      maxWidth="xl"
      dismissible={!dirty && !isApplying}
    >
      <div className="space-y-4">
        {loadState === 'loading' && (
          <div role="status" aria-busy="true">
            <span className="sr-only">{t('ui.imageEditor.loading')}</span>
            <Skeleton className="aspect-video w-full rounded-xl" />
          </div>
        )}

        {loadState === 'error' && (
          <ErrorState
            title={t('ui.imageEditor.loadError')}
            message={t('ui.imageEditor.loadErrorMessage')}
            onRetry={() => {
              setLoadState('loading');
              setAttempt((current) => current + 1);
            }}
          />
        )}

        {ready && (
          <div className={RESPONSIVE_GRID.form}>
            <div className="space-y-2">
              {/* eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- lienzo de recorte: se mueve con flechas y arrastre; la pista de uso la anuncia aria-describedby */}
              <div
                role="group"
                // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- el lienzo de recorte se opera con teclado: necesita foco
                tabIndex={0}
                aria-label={t('ui.imageEditor.canvasLabel', { name })}
                aria-describedby={hintId}
                onKeyDown={onKeyDown}
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={() => {
                  drag.current = null;
                }}
                onPointerCancel={() => {
                  drag.current = null;
                }}
                className={`touch-none overflow-hidden rounded-xl border border-[var(--color-border-subtle)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-primary)] ${isPicking ? 'cursor-crosshair' : 'cursor-grab active:cursor-grabbing'} ${isKeyed ? CHECKERBOARD_CLASS : 'bg-[var(--color-surface-subtle)]'}`}
              >
                <canvas ref={canvasRef} aria-hidden="true" className={`mx-auto block h-auto w-auto max-w-full ${MAX_PREVIEW_HEIGHT_CLASS}`} />
              </div>
              <p id={hintId} className="text-xs text-[var(--color-text-muted)]">
                {t('ui.imageEditor.hint')}
              </p>
            </div>

            <div className="space-y-4">
              {ratios.length > 1 && (
                <SegmentedControl
                  label={t('ui.imageEditor.ratio')}
                  value={ratioId}
                  onChange={pickRatio}
                  options={ratios.map((item) => ({ value: item.id, label: `${item.width}:${item.height}` }))}
                  fill
                />
              )}

              <FormField label={t('ui.imageEditor.zoom')}>
                <input
                  type="range"
                  min={IMAGE_EDIT_LIMITS.zoomMin}
                  max={IMAGE_EDIT_LIMITS.zoomMax}
                  step={IMAGE_EDIT_LIMITS.zoomStep}
                  value={edit.zoom}
                  aria-valuetext={`${Math.round(edit.zoom * PERCENT)} %`}
                  className="min-h-11 w-full accent-[var(--color-primary)]"
                  onChange={(event) => change({ zoom: Number(event.target.value) })}
                />
              </FormField>

              <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t('ui.imageEditor.transform')}>
                <IconButton
                  aria-label={t('ui.imageEditor.rotateLeft')}
                  variant="outline"
                  icon={<Icon name="RotateCcw" size={16} />}
                  onClick={() => sourceSize && setEdit(rotateEdit(edit, -1, sourceSize, previewFrame))}
                />
                <IconButton
                  aria-label={t('ui.imageEditor.rotateRight')}
                  variant="outline"
                  icon={<Icon name="RotateCw" size={16} />}
                  onClick={() => sourceSize && setEdit(rotateEdit(edit, 1, sourceSize, previewFrame))}
                />
                <IconButton
                  aria-label={t('ui.imageEditor.flip')}
                  aria-pressed={edit.flipX}
                  variant={edit.flipX ? 'secondary' : 'outline'}
                  icon={<Icon name="ArrowLeftRight" size={16} />}
                  onClick={() => change({ flipX: !edit.flipX })}
                />
              </div>

              <FormField label={t('ui.imageEditor.brightness')}>
                <input
                  type="range"
                  min={IMAGE_EDIT_LIMITS.toneMin}
                  max={IMAGE_EDIT_LIMITS.toneMax}
                  step={IMAGE_EDIT_LIMITS.toneStep}
                  value={edit.brightness}
                  aria-valuetext={`${edit.brightness} %`}
                  className="min-h-11 w-full accent-[var(--color-primary)]"
                  onChange={(event) => change({ brightness: Number(event.target.value) })}
                />
              </FormField>
              <FormField label={t('ui.imageEditor.contrast')}>
                <input
                  type="range"
                  min={IMAGE_EDIT_LIMITS.toneMin}
                  max={IMAGE_EDIT_LIMITS.toneMax}
                  step={IMAGE_EDIT_LIMITS.toneStep}
                  value={edit.contrast}
                  aria-valuetext={`${edit.contrast} %`}
                  className="min-h-11 w-full accent-[var(--color-primary)]"
                  onChange={(event) => change({ contrast: Number(event.target.value) })}
                />
              </FormField>

              {transparentBackground && (
                <div className="space-y-2" role="group" aria-label={t('ui.imageEditor.backgroundGroup')}>
                  <FormField label={t('ui.imageEditor.removeBackground')} hint={t('ui.imageEditor.removeBackgroundHint')}>
                    <input
                      type="range"
                      min={0}
                      max={IMAGE_EDIT_LIMITS.bgToleranceMax}
                      step={IMAGE_EDIT_LIMITS.bgToleranceStep}
                      value={edit.bgTolerance}
                      aria-valuetext={edit.bgTolerance === 0 ? t('ui.imageEditor.backgroundOff') : `${edit.bgTolerance} %`}
                      className="min-h-11 w-full accent-[var(--color-primary)]"
                      onChange={(event) => setTolerance(Number(event.target.value))}
                    />
                  </FormField>
                  <div className="flex flex-wrap items-center gap-2">
                    <IconButton
                      aria-label={t('ui.imageEditor.pickColor')}
                      aria-pressed={isPicking}
                      variant={isPicking ? 'secondary' : 'outline'}
                      icon={<Icon name="Pipette" size={16} />}
                      onClick={() => setIsPicking((current) => !current)}
                    />
                    {cornerColor !== null && (
                      <IconButton
                        aria-label={t('ui.imageEditor.useCornerColor')}
                        variant="outline"
                        icon={<Icon name="SquareDashed" size={16} />}
                        onClick={() => change({ bgColor: cornerColor, bgTolerance: edit.bgTolerance || IMAGE_EDIT_LIMITS.bgToleranceDefault })}
                      />
                    )}
                    {edit.bgColor !== null && (
                      <span
                        role="img"
                        aria-label={t('ui.imageEditor.backgroundColor')}
                        className="size-8 shrink-0 rounded-full border border-[var(--color-border)]"
                        ref={(node) => node?.style.setProperty('background-color', colorToCss(edit.bgColor ?? DEFAULT_BACKGROUND_COLOR))}
                      />
                    )}
                  </div>
                  {isPicking && (
                    <p role="status" className="text-xs text-[var(--color-text-muted)]">
                      {t('ui.imageEditor.pickColorHint')}
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {applyFailed && (
          <p role="alert" className="text-sm text-[var(--color-danger-text)]">
            {t('ui.imageEditor.applyError')}
          </p>
        )}

        <div className="flex flex-wrap justify-end gap-2 pt-1">
          <Button type="button" variant="outline" disabled={!ready || !dirty || isApplying} onClick={() => setEdit(baseline)}>
            <Icon name="Undo2" size={16} />
            <span>{t('ui.imageEditor.reset')}</span>
          </Button>
          <Button type="button" variant="secondary" disabled={isApplying} onClick={onCancel}>
            <Icon name="X" size={16} />
            <span>{t('ui.imageEditor.cancel')}</span>
          </Button>
          <Button type="button" variant="primary" disabled={!ready} isLoading={isApplying} onClick={() => void apply()}>
            <Icon name="Check" size={16} />
            <span>{t('ui.imageEditor.apply')}</span>
          </Button>
        </div>
      </div>
    </Dialog>
  );
};
