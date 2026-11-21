# CP3: Control Plane, fase 3 (`apps/admin`)

## Qué se hizo
- `apps/admin`: app Vite propia; acceso en dos pasos (`/acceso`), restauración de sesión, guardas por permiso (mapa único en `app/router/routes.constants.ts`), shell (menú lateral por bloques `w-64`/`w-20`, barra inferior móvil con «Más», menú de cuenta con tema), banner de entorno, secciones «Disponible próximamente», «Sin permiso» y 404.
- `packages/ui`: tokens, recetas responsive y 9 componentes; `src/shared/ui` los reexporta (mismas rutas).
- Mocks MSW de `/cp/*` solo en desarrollo, con escenarios por `?mock=`.
- Reglas ESLint de frontera en ambos sentidos y `src/test/cp-boundaries.test.ts`.

## Decisiones
Ver `docs/decisiones.md` (filas del 2026-11-18, fase 3). Sin cambios en el contrato.

## Pendiente
- El chunk `icons` del admin pesa ~660 kB (el átomo `Icon` resuelve el nombre contra todo `lucide-react`). Un registro de iconos por app lo reduce (no urgente).
- Fase 4: Dashboard y KPIs.
