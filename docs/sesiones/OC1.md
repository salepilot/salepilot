# OC1: Script responsive del panel (tarea O1, sprint A)

## Qué se hizo
- `e2e/responsive-panel.spec.ts`: inicia sesión con el usuario del mock (Carlos Mendoza) por la UI y recorre las pantallas sin recargar (el token vive en memoria; navegación con `history` + `popstate`).
- 6 anchos (360, 640, 768, 1024, 1280 y 1536 px), 7 pantallas públicas + 19 del panel (listas, fichas, ajustes, plan, salud, onboarding y `/ui`).
- Falla si `documentElement` o `#main-content` desbordan en horizontal e informa ruta, ancho, píxeles y elementos culpables. Corre solo en `chromium-desktop` porque el test fija el viewport.
- `playwright.config.ts` acepta `PORT` para no reutilizar el servidor de otro worktree; si el 3000 está ocupado, usar `PORT=3210`.
- Resultado en esta rama: 360, 640, 768, 1280 y 1536 en verde; 1024 detecta 11 px en Catálogo (tarea C1 de Claude). El resto de pantallas, incluida Equipo, sin scroll horizontal.

## Archivos clave
- `e2e/responsive-panel.spec.ts` (nuevo).
- `docs/auditorias/plan-pendientes.md` (petición transversal sobre iconos del HEAD).

## Deuda pendiente
- El HEAD no pasa `typecheck`/`lint` por nombres de icono retirados en `lucide-react` 1.64 (`Trash2`, `History`, `Fingerprint`) en archivos de Claude y de otras pantallas; anotado en «Peticiones para Claude». O1 no toca código de app.
- El script mide pantallas en reposo; los diálogos abiertos se auditan pantalla a pantalla.

## Comandos para verificar
- `npx playwright test e2e/responsive-panel.spec.ts --project=chromium-desktop` (6/6).
- `npm run typecheck && npm run lint && npm test` (bloqueado por la deuda de iconos del HEAD).

## Decisiones nuevas
- 2026-10-30, un solo script Playwright mide los seis anchos con un proyecto `chromium-desktop`; motivo: el ancho lo fija el test y así no se repite por cada proyecto del config.
