import { Badge, Button } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { useIsDevEnvironmentActive } from '@/shared/config/devEnvironment';
import { MethodIcon } from './MethodIcon';

/**
 * Métodos de fase 2 (passkey) como botón desactivado, solo en desarrollo local: sirve para controlar
 * que todas las funciones del acceso tengan su lugar en la interfaz. Fuera de desarrollo no renderiza nada.
 */
export const DevPreviewMethods = () => {
  const { t } = useTranslation();
  const isDevEnvironment = useIsDevEnvironmentActive();
  if (!isDevEnvironment) return null;

  return (
    <div className="space-y-2">
      <Button type="button" variant="outline" fullWidth disabled>
        <span className="inline-flex items-center gap-2">
          <MethodIcon method="passkey" />
          {t('auth.access.passkey')}
        </span>
      </Button>
      <p className="text-center">
        <Badge variant="info">{t('auth.access.devPreview')}</Badge>
      </p>
    </div>
  );
};
