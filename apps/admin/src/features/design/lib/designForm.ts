import { z } from 'zod';
import { t } from '@/shared/i18n';
import type { ComponentVariant, DesignTokens } from '../api/designSchema';
import { meetsAa } from './contrast';
import { COMPONENT_KEYS, DENSITIES, FONT_PAIRS, HEX_PATTERN, INHERIT, NOTE_MAX_LENGTH, NOTE_MIN_LENGTH, RADII, SHADOWS, SPACINGS } from './design.constants';
import type { ComponentKey, PaletteKey } from './design.constants';

const color = z
  .string()
  .trim()
  .regex(HEX_PATTERN, t('design.colorInvalid'))
  .refine((value) => meetsAa(value.toLowerCase()), { message: t('design.sections.paletteHint') });

const variantFields = z.object({ radius: z.enum([INHERIT, ...RADII]), density: z.enum([INHERIT, ...DENSITIES]) });

/** Formulario del borrador (RHF + Zod): mismos valores que el contrato; el contraste AA se valida también aquí. */
export const tokensFormSchema = z.object({
  palette: z.object({ primary: color, accent: color, success: color, warning: color, danger: color }),
  fontPair: z.enum(FONT_PAIRS),
  spacing: z.enum(SPACINGS),
  radius: z.enum(RADII),
  shadow: z.enum(SHADOWS),
  density: z.enum(DENSITIES),
  components: z.object({ button: variantFields, input: variantFields, table: variantFields, card: variantFields }),
});
export type TokensFormValues = z.infer<typeof tokensFormSchema>;

const variantToForm = (variant: ComponentVariant | undefined): TokensFormValues['components'][ComponentKey] => ({
  radius: variant?.radius ?? INHERIT,
  density: variant?.density ?? INHERIT,
});

export const formFromTokens = (tokens: DesignTokens): TokensFormValues => ({
  palette: { ...tokens.palette },
  fontPair: tokens.fontPair,
  spacing: tokens.spacing,
  radius: tokens.radius,
  shadow: tokens.shadow,
  density: tokens.density,
  components: {
    button: variantToForm(tokens.components.button),
    input: variantToForm(tokens.components.input),
    table: variantToForm(tokens.components.table),
    card: variantToForm(tokens.components.card),
  },
});

/** Del formulario al contrato: colores en minúsculas y sin los componentes que heredan todo. */
export const tokensFromForm = (values: TokensFormValues): DesignTokens => {
  const hex = (value: string): string => value.trim().toLowerCase();
  const components: DesignTokens['components'] = {};
  for (const key of COMPONENT_KEYS) {
    const { radius, density } = values.components[key];
    if (radius !== INHERIT || density !== INHERIT) components[key] = { radius, density };
  }
  return {
    palette: { primary: hex(values.palette.primary), accent: hex(values.palette.accent), success: hex(values.palette.success), warning: hex(values.palette.warning), danger: hex(values.palette.danger) },
    fontPair: values.fontPair,
    spacing: values.spacing,
    radius: values.radius,
    shadow: values.shadow,
    density: values.density,
    components,
  };
};

export const publishNoteSchema = z.object({
  note: z
    .string()
    .trim()
    .min(NOTE_MIN_LENGTH, t('design.publishDialog.noteTooShort', { min: NOTE_MIN_LENGTH }))
    .max(NOTE_MAX_LENGTH, t('design.publishDialog.noteTooLong', { max: NOTE_MAX_LENGTH })),
});
export type PublishNoteValues = z.infer<typeof publishNoteSchema>;

export type { ComponentKey, PaletteKey };
