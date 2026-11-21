# Control plane (superadministración)

Aplicación aparte del panel de los negocios: la usa solo el equipo de la plataforma. Rigen el `CLAUDE.md` raíz y
`apps/api/CLAUDE.md`; lo que sigue es lo específico de esta superficie.

## Reglas
- Solo habla con el módulo `controlplane` de `apps/api` mediante el contrato (`packages/contract`); nunca importa de `src/`
  (el front del panel) ni de `apps/api`. Lo compartido vive en `packages/*` (`ui`, `auth-rbac`, `contract`).
- Los permisos salen de `packages/auth-rbac`; ocultar en la UI es experiencia, no seguridad: decide el servidor.
- Acciones sobre un negocio (suspender, cambiar plan, ver datos): confirmación, motivo obligatorio y registro de auditoría
  en el servidor; sin datos personales en la interfaz sin permiso (`MaskedValue`).
- Mismos estándares que el panel: TypeScript estricto, sin `any`, textos desde i18n, WCAG 2.2 AA, estados completos
  (cargando, vacío, error, sin conexión, sin permiso), mobile first.
- Verificación: `npm -w apps/admin run typecheck && npm -w apps/admin run lint` y solo las pruebas que cubren el cambio.
