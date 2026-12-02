import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from '../i18n/index';
import { Button } from '../atoms/Button';
import { Icon } from '../atoms/Icon';
import { Input } from '../atoms/Input';
import { IconButton } from './IconButton';
import {
  IMAGE_LINK_PROTOCOL,
  IMAGE_UPLOAD_ACCEPT,
  IMAGE_UPLOAD_ACCEPTED_TYPES,
  IMAGE_UPLOAD_DEFAULT_MAX,
  IMAGE_UPLOAD_MAX_BYTES,
  IMAGE_UPLOAD_MAX_MB,
  IMAGE_UPLOAD_THUMB,
} from './imageUploadField.constants';

/**
 * Una imagen de la lista. Con `file` aún no se subió: se sube al guardar el formulario (no al elegir el archivo).
 * Sin `file`, `url` ya es la dirección definitiva (imagen guardada o enlace https).
 */
export interface ImageUploadItem {
  key: string;
  url: string;
  altText: string;
  file?: File | undefined;
  /** Vista previa local del archivo pendiente; el componente la libera al quitarla o al desmontarse. */
  previewUrl?: string | undefined;
}

export interface ImageUploadFieldProps {
  items: readonly ImageUploadItem[];
  onChange: (items: ImageUploadItem[]) => void;
  /** Nombre accesible del grupo (la etiqueta visible la pone el `FormField` que lo rodea). */
  label: string;
  /** Texto alternativo sugerido al añadir una imagen (por ejemplo, el nombre del producto); se puede editar. */
  defaultAlt?: string;
  max?: number;
  disabled?: boolean;
  /** Muestra el error de texto alternativo vacío (lo decide el formulario al validar). */
  altError?: boolean;
}

let itemSequence = 0;
const nextKey = (): string => {
  itemSequence += 1;
  return `img_${itemSequence}`;
};

/** Imágenes de un producto: elegir archivos (se suben al guardar) o añadir un enlace https, con su texto alternativo. */
export const ImageUploadField = ({
  items,
  onChange,
  label,
  defaultAlt = '',
  max = IMAGE_UPLOAD_DEFAULT_MAX,
  disabled = false,
  altError = false,
}: ImageUploadFieldProps) => {
  const { t } = useTranslation();
  const fileInput = useRef<HTMLInputElement>(null);
  const linkInput = useRef<HTMLInputElement>(null);
  const hintId = useId();
  const errorId = useId();
  const [error, setError] = useState<string | null>(null);
  const [isLinkOpen, setIsLinkOpen] = useState(false);
  const [link, setLink] = useState('');
  const latest = useRef(items);

  useEffect(() => {
    latest.current = items;
  }, [items]);

  // Las vistas previas locales son memoria del navegador: se liberan al desmontar.
  useEffect(
    () => () => {
      for (const item of latest.current) {
        if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
      }
    },
    [],
  );

  const isFull = items.length >= max;

  const addFiles = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = '';
    if (files.length === 0) return;

    const room = max - items.length;
    if (room <= 0) {
      setError(t('ui.imageUpload.errorLimit', { max }));
      return;
    }
    const accepted: ImageUploadItem[] = [];
    let problem: string | null = null;
    for (const file of files.slice(0, room)) {
      if (!IMAGE_UPLOAD_ACCEPTED_TYPES.includes(file.type)) {
        problem = t('ui.imageUpload.errorType');
      } else if (file.size === 0 || file.size > IMAGE_UPLOAD_MAX_BYTES) {
        problem = t('ui.imageUpload.errorSize', { size: IMAGE_UPLOAD_MAX_MB });
      } else {
        accepted.push({ key: nextKey(), url: '', altText: defaultAlt, file, previewUrl: URL.createObjectURL(file) });
      }
    }
    if (files.length > room) problem = t('ui.imageUpload.errorLimit', { max });
    setError(problem);
    if (accepted.length > 0) onChange([...items, ...accepted]);
  };

  const addLink = () => {
    const value = link.trim();
    let valid = false;
    try {
      valid = new URL(value).protocol === IMAGE_LINK_PROTOCOL;
    } catch {
      valid = false;
    }
    if (!valid) {
      setError(t('ui.imageUpload.errorLink'));
      linkInput.current?.focus();
      return;
    }
    setError(null);
    onChange([...items, { key: nextKey(), url: value, altText: defaultAlt }]);
    setLink('');
    setIsLinkOpen(false);
  };

  const remove = (key: string) => {
    const removed = items.find((item) => item.key === key);
    if (removed?.previewUrl) URL.revokeObjectURL(removed.previewUrl);
    setError(null);
    onChange(items.filter((item) => item.key !== key));
  };

  const setAlt = (key: string, altText: string) =>
    onChange(items.map((item) => (item.key === key ? { ...item, altText } : item)));

  const shownError = error ?? (altError ? t('ui.imageUpload.errorAlt') : null);

  return (
    <div role="group" aria-label={label} aria-describedby={hintId} className="space-y-3">
      {items.length > 0 && (
        <ul className="space-y-2">
          {items.map((item, index) => (
            <li key={item.key} className="flex items-start gap-3 rounded-xl border border-[var(--color-border)] p-2">
              <img src={item.previewUrl ?? item.url} alt="" className={IMAGE_UPLOAD_THUMB} />
              <div className="min-w-0 flex-1 space-y-1">
                <Input
                  value={item.altText}
                  onChange={(event) => setAlt(item.key, event.target.value)}
                  placeholder={t('ui.imageUpload.altPlaceholder')}
                  aria-label={t('ui.imageUpload.altLabel', { number: index + 1 })}
                  aria-invalid={item.altText.trim() === '' && altError ? true : undefined}
                  maxLength={250}
                  disabled={disabled}
                />
                {item.file && <p className="text-xs text-[var(--color-text-muted)]">{t('ui.imageUpload.pending')}</p>}
              </div>
              <IconButton
                type="button"
                variant="ghost"
                aria-label={t('ui.imageUpload.remove', { number: index + 1 })}
                disabled={disabled}
                onClick={() => remove(item.key)}
              >
                <Icon name="X" size={16} />
              </IconButton>
            </li>
          ))}
        </ul>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <input
          ref={fileInput}
          type="file"
          accept={IMAGE_UPLOAD_ACCEPT}
          multiple
          aria-label={t('ui.imageUpload.upload')}
          tabIndex={-1}
          className="sr-only"
          onChange={addFiles}
        />
        <Button type="button" size="sm" variant="outline" disabled={disabled || isFull} onClick={() => fileInput.current?.click()}>
          <Icon name="ImagePlus" size={14} />
          <span>{t('ui.imageUpload.upload')}</span>
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          disabled={disabled || isFull}
          aria-expanded={isLinkOpen}
          onClick={() => setIsLinkOpen((open) => !open)}
        >
          <Icon name="Link" size={14} />
          <span>{t('ui.imageUpload.addByLink')}</span>
        </Button>
        <span className="text-xs text-[var(--color-text-muted)]">{t('ui.imageUpload.count', { count: items.length, max })}</span>
      </div>

      {isLinkOpen && (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <Input
            ref={linkInput}
            type="url"
            inputMode="url"
            value={link}
            onChange={(event) => setLink(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault();
                addLink();
              }
            }}
            placeholder={t('ui.imageUpload.linkPlaceholder')}
            aria-label={t('ui.imageUpload.linkLabel')}
            className="sm:flex-1"
          />
          <div className="flex gap-2">
            <Button type="button" size="sm" variant="primary" onClick={addLink}>
              <Icon name="Check" size={14} />
              <span>{t('ui.imageUpload.linkAdd')}</span>
            </Button>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => {
                setIsLinkOpen(false);
                setLink('');
                setError(null);
              }}
            >
              <Icon name="X" size={14} />
              <span>{t('ui.imageUpload.linkCancel')}</span>
            </Button>
          </div>
        </div>
      )}

      <p id={hintId} className="text-xs text-[var(--color-text-muted)]">
        {t('ui.imageUpload.hint', { size: IMAGE_UPLOAD_MAX_MB })}
      </p>
      {shownError && (
        <p id={errorId} role="alert" className="text-sm text-[var(--color-danger-text)]">
          {shownError}
        </p>
      )}
    </div>
  );
};
