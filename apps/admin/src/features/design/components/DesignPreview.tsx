import type { CSSProperties } from 'react';
import { t } from '@/shared/i18n';
import type { DesignTokens } from '../api/designApi';
import { isHexColor, textColorFor } from '../lib/contrast';
import { PALETTE_KEYS, PREVIEW_FALLBACK_COLOR, PREVIEW_PADDING_PX, PREVIEW_RADIUS_PX, PREVIEW_SHADOW } from '../lib/design.constants';

const colorOr = (value: string, fallback: string): string => (isHexColor(value) ? value : fallback);

/**
 * Vista previa de los tokens sobre un fragmento de interfaz. Los valores son calculados (paleta, radio, densidad) y se
 * asignan por la propiedad `style` de React (CSSOM): es el único uso permitido de estilos en línea. Un color que aún no es
 * hexadecimal válido se muestra en gris para no romper la vista mientras se escribe. La superficie es siempre clara, sea
 * cual sea el tema del panel (desviación aceptada: así se ve lo que ven las personas en la interfaz publicada).
 */
export const DesignPreview = ({ tokens }: { tokens: DesignTokens }) => {
  const gap = PREVIEW_PADDING_PX[tokens.spacing];
  const pad = tokens.density === 'compact' ? Math.round(gap * 0.6) : gap;
  const card: CSSProperties = { borderRadius: PREVIEW_RADIUS_PX[tokens.radius], boxShadow: PREVIEW_SHADOW[tokens.shadow], padding: gap * 1.5, gap };
  const button = (key: (typeof PALETTE_KEYS)[number]): CSSProperties => ({
    backgroundColor: colorOr(tokens.palette[key], PREVIEW_FALLBACK_COLOR),
    color: textColorFor(key),
    borderRadius: PREVIEW_RADIUS_PX[tokens.radius],
    padding: `${pad}px ${pad * 1.6}px`,
  });
  return (
    <section aria-label={t('design.preview.title')} className="flex flex-col gap-3">
      <h2 className="text-sm font-semibold">{t('design.preview.title')}</h2>
      <div className="flex flex-col border border-[var(--color-border)] bg-white text-[#111827]" style={card}>
        <p className="text-base font-semibold">{t('design.preview.heading')}</p>
        <p className="text-sm text-[#4b5563]">{t('design.preview.body')}</p>
        <div className="flex flex-wrap" style={{ gap }}>
          {PALETTE_KEYS.map((key) => (
            <span key={key} className="inline-flex items-center text-sm font-medium" style={button(key)}>
              {t(`design.palette.${key}`)}
            </span>
          ))}
        </div>
        <div className="border border-[#d1d5db] text-sm text-[#6b7280]" style={{ borderRadius: PREVIEW_RADIUS_PX[tokens.radius], padding: pad }}>
          {t('design.preview.input')}
        </div>
      </div>
    </section>
  );
};
