# OC9: Documento legal (O5, sprint B)

## Auditoría
- **Diagnóstico general:** Requiere optimización. Documento largo sin índice ni retorno rápido.
- **Puntos de fricción:** cinco secciones extensas sin navegación interna; el foco del `h1` existía, pero no había forma de volver arriba; las secciones no estaban identificadas para lectores de pantalla.
- **Propuesta de mejora (implementada):** índice «Contenido» con anclas, `id` y `scroll-mt` por sección, `aria-labelledby`, «Volver arriba» y enlace de vuelta al registro.

## Qué se hizo
- Se conserva el aviso de contenido provisional y los textos legales sin cambios.

## Archivos clave
- `src/app/pages/LegalDocumentPage.tsx`.

## Deuda pendiente
- Textos legales provisionales (los Términos hablan de 14 días de prueba y la decisión vigente es 3); los aporta y revisa la gente.
- La fecha de «última actualización» está fija en el catálogo i18n.

## Comandos para verificar
- `npx vitest run src/test/o5-pages.test.tsx src/test/pages-bot-realtime.test.tsx`.
- `$env:PORT='3210'; npx playwright test e2e/responsive-panel.spec.ts --project=chromium-desktop` (6/6).

## Decisiones nuevas
- 2026-10-30, el documento legal gana índice y anclas; el contenido sigue siendo el que aporte la gente, sin reescritura del agente.
