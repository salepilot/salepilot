import { Badge, Icon } from '@salepilot/ui';
import { t } from '@/shared/i18n';
import { contrastOnWhite } from '../lib/contrast';
import { CONTRAST_MIN } from '../lib/design.constants';

/** Resultado de contraste AA de un color sobre blanco: icono + texto (el significado nunca va solo en el color). */
export const ContrastBadge = ({ hex }: { hex: string }) => {
  const ratio = contrastOnWhite(hex.trim().toLowerCase());
  if (ratio === null) return null;
  const text = ratio.toFixed(2);
  return ratio >= CONTRAST_MIN ? (
    <Badge variant="success" size="sm">
      <Icon name="CircleCheck" size="xs" />
      {t('design.contrast.pass', { ratio: text })}
    </Badge>
  ) : (
    <Badge variant="danger" size="sm">
      <Icon name="CircleAlert" size="xs" />
      {t('design.contrast.fail', { ratio: text, min: CONTRAST_MIN })}
    </Badge>
  );
};
