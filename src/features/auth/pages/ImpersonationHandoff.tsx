import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { apiClient, setAccessToken, setImpersonatedSession } from '@/shared/api/client';
import { useTranslation } from '@/shared/i18n';
import { authPath, panelPath } from '@/shared/navigation';
import { Card, Icon, Spinner, TextLink } from '@/shared/ui';
import { EMPTY_HANDOFF_PROFILE, EMPTY_HANDOFF_RESPONSE, HANDOFF_CODE_PARAM } from '../model/auth.session.constants';
import { useAuth } from '../model/AuthContext';
import { toSessionUser } from '../model/sessionUser';

/** El código viaja en el fragmento de la dirección (`#code=…`): el fragmento no llega al servidor ni a registros de acceso. */
const codeSchema = z.string().min(16).max(128).regex(/^[A-Za-z0-9_-]+$/);

const readCode = (): string | null => {
  const parsed = codeSchema.safeParse(new URLSearchParams(window.location.hash.slice(1)).get(HANDOFF_CODE_PARAM));
  return parsed.success ? parsed.data : null;
};

/**
 * Traspaso desde el Control Plane: canjea el código de un solo uso por la sesión suplantada. El código se lee una vez y se
 * borra de la barra de direcciones ANTES de pedir nada (un refresco o el historial no lo repiten). El token queda solo en
 * memoria; la sesión no se renueva y termina al vencer o al terminar la suplantación en el servidor.
 */
export const ImpersonationHandoff = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { startImpersonatedSession } = useAuth();
  // El código se lee UNA vez al montar (el fragmento se borra de la barra de direcciones en cuanto se monta).
  const [code] = useState(readCode);
  const [exchangeFailed, setExchangeFailed] = useState(false);
  const failed = code === null || exchangeFailed;
  const startedRef = useRef(false);
  const h1Ref = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (failed) h1Ref.current?.focus({ preventScroll: true });
  }, [failed]);

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;
    window.history.replaceState(null, '', window.location.pathname);
    if (code === null) return;
    const run = async (): Promise<void> => {
      try {
        const exchanged = await apiClient.POST('/auth/impersonation/exchange', { body: { code } });
        if (!exchanged.data) throw new Error(EMPTY_HANDOFF_RESPONSE);
        const { accessToken, impersonation } = exchanged.data;
        // El perfil se lee con el token suplantado: el panel muestra a la persona suplantada, no a la de este navegador.
        setImpersonatedSession(true);
        setAccessToken(accessToken);
        const me = await apiClient.GET('/auth/me');
        if (!me.data) throw new Error(EMPTY_HANDOFF_PROFILE);
        startImpersonatedSession(accessToken, toSessionUser(me.data), impersonation);
        navigate(panelPath.root(), { replace: true });
      } catch {
        setImpersonatedSession(false);
        setAccessToken(null);
        setExchangeFailed(true);
      }
    };
    void run();
  }, [code, navigate, startImpersonatedSession]);

  if (failed) {
    return (
      <Card className="w-full space-y-4 p-6 text-center sm:p-8">
        <Icon size="2xl" name="CircleAlert" className="mx-auto text-[var(--color-danger-text)]" />
        <h1 ref={h1Ref} tabIndex={-1} className="text-xl font-bold text-[var(--color-text)] outline-none">
          {t('auth.impersonation.errorTitle')}
        </h1>
        <p role="alert" className="text-sm text-[var(--color-text-muted)]">
          {t('auth.impersonation.errorBody')}
        </p>
        <TextLink to={authPath.login()} standalone trailingIcon="ArrowRight">
          {t('auth.access.returnBackToLogin')}
        </TextLink>
      </Card>
    );
  }

  return (
    <div role="status" className="flex flex-col items-center justify-center gap-3">
      <Spinner />
      <p className="text-sm text-[var(--color-text-muted)]">{t('auth.impersonation.processing')}</p>
    </div>
  );
};
