# CP4: Control Plane, fase 4 (Dashboard y KPIs)

## Qué se hizo
- API: `GET /cp/metrics/overview` (`cpMetricsOverview`) en `apps/api/src/modules/controlplane`, con pruebas (200 con datos, 200 vacío, 401, 403 por permiso y por alcance, 422 por rango, sin datos de personas).
- `packages/ui`: registro de iconos por app (`iconRegistry`, `icons/all`, `icons/admin`); el chunk `icons` de `apps/admin` baja de ~660 kB a ~15 kB.
- `apps/admin`: pantalla `/panel` (`features/dashboard`): filtros en la URL, rejilla `metrics`, gráficas SVG con tabla alternativa, estados completos y mock determinista con escenarios `empty|forbidden|slow`.

## Decisiones
Ver `docs/decisiones.md` (filas del 2026-11-19, fase 4) y `docs/backend/decisiones.md` («Control Plane — fase 4»).

## Pendiente
- `package-lock.json` sigue sin actualizar por las dependencias de los workspaces nuevos (el entorno bloquea la descarga): lo resuelve la persona con `npm install` con red.
- Fase 5: Negocios (listado y ficha con suspender y activar). La suspensión explícita sustituye el estado derivado de la suscripción que hoy usa el dashboard.
