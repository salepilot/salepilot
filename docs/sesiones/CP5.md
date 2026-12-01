# CP5: Control Plane, fase 5 (Negocios)

## Qué se hizo
- **Contrato y API:** `cpTenantsList`, `cpTenantGet`, `cpTenantSuspend` y `cpTenantActivate` en `apps/api/src/modules/controlplane`. Suspensión explícita en el documento del negocio (reversible, con motivo, `Idempotency-Key` y un registro de auditoría por cambio), sesiones del negocio cerradas al suspender y estado derivado ajustado (`cpMetricsOverview`).
- **Efecto de la suspensión:** el panel de negocio responde 403 `account_not_operational` (login, refresh y llamadas) y la tienda 503 `store_suspended` con el canal de atención del vendedor; `src/**` muestra `AccountNotOperationalPage` y la variante «temporalmente no disponible» de `StoreUnavailableState`.
- **`apps/admin`:** `/negocios` (listado con búsqueda, estado, orden y página en la URL; tarjetas hasta `lg`, tabla desde `xl`) y `/negocios/:tenantId` (ficha con suspender y reactivar). Piezas compartidas del admin: `Table`, `DetailHeader`, `ListToolbar`, `Pagination`, `Dialog`. Mocks MSW con 40 negocios y los escenarios `conflict` y `scoped`.

## Decisiones
Ver `docs/decisiones.md` (filas del 2026-11-19, fase 5) y `docs/backend/decisiones.md` («Control Plane — fase 5»).

## Pendiente
- `package-lock.json` sigue sin actualizar por las dependencias de los workspaces nuevos (el entorno bloquea la descarga): lo resuelve la persona con `npm install` con red.
- Fase 6: Usuarios y suplantación segura (decidir ahí el permiso para revelar el contacto del propietario).
