# OC3: Salud de la app (O2, sprint A)

## Auditoría
- **Diagnóstico general:** Requiere optimización. Las comprobaciones son reales y honestas, pero había que leer cuatro filas para saber el estado global y la tabla se anunciaba completa en cada recomprobación.
- **Puntos de fricción:** sin resumen global; `aria-live` sobre toda la tabla (ruido para lectores de pantalla); `Table` envuelta en un segundo contenedor con scroll; tabla sin `caption`; cabecera de servicios apretada a 360 px; sin hora de última comprobación; sin conexión se lanzaban igualmente las consultas.
- **Propuesta de mejora (implementada):** tarjeta de resumen con estado, «N de 4» y hora; `aria-live` solo en el resumen; tabla con `caption`, `aria-busy`, densidad compacta y sin scroll extra; cabecera con `flex-wrap`; recompobar deshabilitado sin conexión y resumen que lo explica. Se conservan `requestId` por fila y las comprobaciones reales; no se inventan porcentajes.

## Qué se hizo
- `useHealthChecks` publica `lastCheckedAt`; la página calcula el resumen (operativo, lento, con problemas, sin conexión) sin ocultar el detalle por servicio.

## Archivos clave
- `src/features/health/pages/AppHealth.tsx`, `src/features/health/api/useHealthChecks.ts`, `src/shared/i18n/locales/es-CO.ts`, `src/test/health.test.tsx`.

## Deuda pendiente
- «Carga de la aplicación» sigue midiendo la navegación inicial del navegador, no la ruta actual; el umbral de lentitud (1.500 ms) es fijo.
- No hay reintento por servicio: se usa «Volver a comprobar» para todos.
- `typecheck`/`lint` globales siguen bloqueados por los iconos retirados del HEAD; Health pasa ESLint y typecheck sin errores propios.

## Comandos para verificar
- `npx vitest run src/test/health.test.tsx` (3 en verde).
- `$env:PORT='3210'; npx playwright test e2e/responsive-panel.spec.ts --project=chromium-desktop -g "360 px|640 px|768 px|1280 px|1536 px"` (5/5; 1024 solo falla por Catálogo, tarea C1).
- `npx eslint "src/features/health/**/*.{ts,tsx}" --max-warnings 0`.

## Decisiones nuevas
- 2026-10-30, el estado global de Salud se deriva solo de las comprobaciones medidas; nunca de uptime histórico ni de un valor fijo.
