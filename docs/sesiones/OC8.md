# OC8: Políticas de la tienda (O4, sprint B)

## Auditoría
- **Diagnóstico general:** Saludable con una salida única y poca jerarquía.
- **Puntos de fricción:** una clave inválida repetía el mismo título en `h1` y `EmptyState`; los saltos de línea del texto del negocio se perdían; el error de carga era genérico; solo se podía volver al inicio, sin pasar a otra política.
- **Propuesta de mejora (implementada):** estado propio para clave inexistente; `whitespace-pre-line`; nombre del negocio como contexto; error con título y reintento; navegación a las otras políticas y «Volver a la tienda».

## Qué se hizo
- El texto legal se muestra tal como lo aporta el negocio; no se redacta ni se completa.

## Archivos clave
- `src/features/storefront/pages/LegalPolicyPage.tsx`.

## Deuda pendiente
- Los Términos siguen diciendo prueba de 14 días y la decisión vigente es 3; lo corrige la gente.
- Faltan fecha de actualización y datos del vendedor en el contrato para mostrar contexto legal completo.

## Comandos para verificar
- `npx vitest run src/test/session12c-storefront.test.tsx src/test/storefront-medium-priority.test.tsx`.
- `$env:PORT='3210'; npx playwright test e2e/storefront-pages-responsive.spec.ts --project=chromium-desktop` (6/6).

## Decisiones nuevas
- 2026-10-30, las políticas no se completan con texto por defecto: si el negocio no la escribió, se muestra el vacío y se enlazan las demás.
