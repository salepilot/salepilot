import { FormField, Icon, Input } from '@salepilot/ui';
import { t } from '@/shared/i18n';
import { SELECT_CLASSES } from '@/shared/ui';
import type { DesignTokens } from '../api/designApi';
import { isHexColor, paletteContrast } from '../lib/contrast';
import {
  COMPONENT_DENSITIES,
  COMPONENT_NAMES,
  COMPONENT_RADII,
  DENSITIES,
  FONT_PAIRS,
  INHERIT,
  MIN_CONTRAST,
  PALETTE_KEYS,
  RADII,
  SHADOWS,
  SPACINGS,
} from '../lib/design.constants';

const pick = <T extends string>(options: readonly T[], value: string, fallback: T): T => options.find((option) => option === value) ?? fallback;

export interface TokenEditorProps {
  tokens: DesignTokens;
  disabled: boolean;
  onChange: (next: DesignTokens) => void;
}

/** Un color de la paleta: selector nativo + valor hexadecimal + contraste AA con el texto con el que se usa. */
const ColorField = ({ name, value, disabled, onChange }: { name: (typeof PALETTE_KEYS)[number]; value: string; disabled: boolean; onChange: (next: string) => void }) => {
  const contrast = paletteContrast(name, value);
  const invalidHex = !isHexColor(value);
  return (
    <FormField
      label={t(`design.palette.${name}`)}
      error={invalidHex ? t('design.palette.invalid') : undefined}
      hint={
        contrast === null ? undefined : (
          <span className={`inline-flex items-center gap-1 ${contrast.passes ? 'text-[var(--color-success-text)]' : 'text-[var(--color-danger-text)]'}`}>
            <Icon name={contrast.passes ? 'CircleCheck' : 'TriangleAlert'} size="xs" />
            {contrast.passes ? t('design.palette.contrastOk', { ratio: contrast.ratio.toFixed(2) }) : t('design.palette.contrastFail', { ratio: contrast.ratio.toFixed(2), min: MIN_CONTRAST })}
          </span>
        )
      }
    >
      <div className="flex items-center gap-2">
        <input
          type="color"
          aria-label={t('design.palette.picker', { color: t(`design.palette.${name}`) })}
          value={invalidHex ? '#000000' : value}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value)}
          className="h-11 w-14 shrink-0 cursor-pointer rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-1 disabled:opacity-50"
        />
        <Input value={value} maxLength={7} autoComplete="off" spellCheck={false} disabled={disabled} onChange={(event) => onChange(event.target.value)} />
      </div>
    </FormField>
  );
};

/** Editor del esquema cerrado de tokens: paleta con contraste AA en vivo y listas cerradas para lo demás. Nunca CSS libre. */
export const TokenEditor = ({ tokens, disabled, onChange }: TokenEditorProps) => (
  <div className="flex flex-col gap-6">
    <fieldset className="flex flex-col gap-3" disabled={disabled}>
      <legend className="mb-1 text-sm font-semibold">{t('design.palette.title')}</legend>
      {PALETTE_KEYS.map((name) => (
        <ColorField key={name} name={name} value={tokens.palette[name]} disabled={disabled} onChange={(next) => onChange({ ...tokens, palette: { ...tokens.palette, [name]: next } })} />
      ))}
    </fieldset>

    <fieldset className="grid grid-cols-1 gap-3 sm:grid-cols-2" disabled={disabled}>
      <legend className="mb-1 text-sm font-semibold">{t('design.base.title')}</legend>
      <FormField label={t('design.base.fontPair')}>
        <select className={SELECT_CLASSES} value={tokens.fontPair} onChange={(event) => onChange({ ...tokens, fontPair: pick(FONT_PAIRS, event.target.value, tokens.fontPair) })}>
          {FONT_PAIRS.map((option) => (
            <option key={option} value={option}>
              {t(`design.fontPairs.${option}`)}
            </option>
          ))}
        </select>
      </FormField>
      <FormField label={t('design.base.spacing')}>
        <select className={SELECT_CLASSES} value={tokens.spacing} onChange={(event) => onChange({ ...tokens, spacing: pick(SPACINGS, event.target.value, tokens.spacing) })}>
          {SPACINGS.map((option) => (
            <option key={option} value={option}>
              {t(`design.spacings.${option}`)}
            </option>
          ))}
        </select>
      </FormField>
      <FormField label={t('design.base.radius')}>
        <select className={SELECT_CLASSES} value={tokens.radius} onChange={(event) => onChange({ ...tokens, radius: pick(RADII, event.target.value, tokens.radius) })}>
          {RADII.map((option) => (
            <option key={option} value={option}>
              {t(`design.radii.${option}`)}
            </option>
          ))}
        </select>
      </FormField>
      <FormField label={t('design.base.shadow')}>
        <select className={SELECT_CLASSES} value={tokens.shadow} onChange={(event) => onChange({ ...tokens, shadow: pick(SHADOWS, event.target.value, tokens.shadow) })}>
          {SHADOWS.map((option) => (
            <option key={option} value={option}>
              {t(`design.shadows.${option}`)}
            </option>
          ))}
        </select>
      </FormField>
      <FormField label={t('design.base.density')}>
        <select className={SELECT_CLASSES} value={tokens.density} onChange={(event) => onChange({ ...tokens, density: pick(DENSITIES, event.target.value, tokens.density) })}>
          {DENSITIES.map((option) => (
            <option key={option} value={option}>
              {t(`design.densities.${option}`)}
            </option>
          ))}
        </select>
      </FormField>
    </fieldset>

    <fieldset className="flex flex-col gap-3" disabled={disabled}>
      <legend className="mb-1 text-sm font-semibold">{t('design.components.title')}</legend>
      {COMPONENT_NAMES.map((name) => {
        const current = tokens.components[name] ?? {};
        return (
          <div key={name} className="grid grid-cols-1 gap-3 rounded-xl border border-[var(--color-border)] p-3 sm:grid-cols-2">
            <p className="text-sm font-medium sm:col-span-2">{t(`design.components.${name}`)}</p>
            <FormField label={t('design.base.radius')}>
              <select
                className={SELECT_CLASSES}
                value={current.radius ?? INHERIT}
                onChange={(event) => onChange({ ...tokens, components: { ...tokens.components, [name]: { ...current, radius: pick(COMPONENT_RADII, event.target.value, INHERIT) } } })}
              >
                {COMPONENT_RADII.map((option) => (
                  <option key={option} value={option}>
                    {option === INHERIT ? t('design.components.inherit') : t(`design.radii.${option}`)}
                  </option>
                ))}
              </select>
            </FormField>
            <FormField label={t('design.base.density')}>
              <select
                className={SELECT_CLASSES}
                value={current.density ?? INHERIT}
                onChange={(event) => onChange({ ...tokens, components: { ...tokens.components, [name]: { ...current, density: pick(COMPONENT_DENSITIES, event.target.value, INHERIT) } } })}
              >
                {COMPONENT_DENSITIES.map((option) => (
                  <option key={option} value={option}>
                    {option === INHERIT ? t('design.components.inherit') : t(`design.densities.${option}`)}
                  </option>
                ))}
              </select>
            </FormField>
          </div>
        );
      })}
    </fieldset>
  </div>
);
