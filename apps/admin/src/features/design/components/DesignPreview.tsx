import type { CSSProperties } from 'react';
import { Badge, Button, Input } from '@salepilot/ui';
import { t } from '@/shared/i18n';
import type { DesignTokens } from '../api/designSchema';
import { DENSITY_VALUES, PREVIEW_CONTRAST, RADIUS_VALUES, SHADOW_VALUES, SPACING_VALUES } from '../lib/design.constants';

const isRadius = (value: string): value is keyof typeof RADIUS_VALUES => value in RADIUS_VALUES;
const radiusOf = (tokens: DesignTokens, override: string | undefined): string =>
  RADIUS_VALUES[override !== undefined && isRadius(override) ? override : tokens.radius];

/**
 * Vista previa de un conjunto de tokens. Los valores calculados se asignan como variables de CSS en el contenedor
 * (CSSOM: solo valores calculados) y los componentes reales de @salepilot/ui los heredan. No carga tipografías.
 */
export const DesignPreview = ({ tokens }: { tokens: DesignTokens }) => {
  const { palette } = tokens;
  const style: CSSProperties & Record<string, string> = {
    '--color-primary': palette.primary,
    '--color-primary-hover': palette.primary,
    '--color-primary-contrast': PREVIEW_CONTRAST,
    '--color-success-text': palette.success,
    '--color-warning-text': palette.warning,
    '--color-danger': palette.danger,
    '--color-danger-text': palette.danger,
    '--preview-radius': RADIUS_VALUES[tokens.radius],
    '--preview-card-radius': radiusOf(tokens, tokens.components.card?.radius),
    '--preview-button-radius': radiusOf(tokens, tokens.components.button?.radius),
    '--preview-input-radius': radiusOf(tokens, tokens.components.input?.radius),
    '--preview-table-radius': radiusOf(tokens, tokens.components.table?.radius),
    '--preview-gap': SPACING_VALUES[tokens.spacing],
    '--preview-pad': DENSITY_VALUES[tokens.density],
    '--preview-shadow': SHADOW_VALUES[tokens.shadow],
  };
  const accentStyle: CSSProperties = { color: palette.accent, borderColor: palette.accent };

  return (
    <section aria-labelledby="design-preview-title" style={style} className="flex min-w-0 flex-col gap-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-4">
      <div>
        <h2 id="design-preview-title" className="text-base font-semibold">
          {t('design.preview.title')}
        </h2>
        <p className="text-xs text-[var(--color-text-muted)]">{t('design.preview.hint')}</p>
      </div>
      <div className="flex min-w-0 flex-col gap-[var(--preview-gap)] rounded-[var(--preview-card-radius)] bg-[var(--color-surface-card)] p-[var(--preview-gap)] [box-shadow:var(--preview-shadow)]">
        <h3 className="text-sm font-semibold">{t('design.preview.cardTitle')}</h3>
        <p className="text-sm text-[var(--color-text-muted)]">{t('design.preview.cardBody')}</p>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" className="rounded-[var(--preview-button-radius)]!">
            {t('design.preview.primaryAction')}
          </Button>
          <Button size="sm" variant="outline" className="rounded-[var(--preview-button-radius)]!">
            {t('design.preview.secondaryAction')}
          </Button>
        </div>
        <div className="[&_input]:rounded-[var(--preview-input-radius)]">
          <Input aria-label={t('design.preview.field')} defaultValue={t('design.preview.fieldValue')} readOnly />
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge variant="success">{t('design.preview.badges.success')}</Badge>
          <Badge variant="warning">{t('design.preview.badges.warning')}</Badge>
          <Badge variant="danger">{t('design.preview.badges.danger')}</Badge>
          <span className="inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-medium" style={accentStyle}>
            {t('design.preview.badges.accent')}
          </span>
        </div>
        <div className="overflow-hidden rounded-[var(--preview-table-radius)] border border-[var(--color-border)] text-sm">
          <div className="bg-[var(--color-surface-subtle)] px-3 py-[var(--preview-pad)] font-medium">{t('design.preview.tableHead')}</div>
          <div className="px-3 py-[var(--preview-pad)]">{t('design.preview.tableRow')}</div>
        </div>
      </div>
    </section>
  );
};
