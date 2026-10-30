# Centro de ayuda del panel

La ruta `/help` es el centro de ayuda para todas las personas con sesión en el panel. Explica el producto con
las mismas reglas de `CLAUDE.md`: el servidor es la fuente de verdad, no se inventan precios, políticas ni
contactos, y el contenido se escribe en español (es-CO) desde el catálogo i18n.

## Archivos

- `src/app/pages/Help.tsx`: página, búsqueda, filtros por tema, preguntas frecuentes y recursos de soporte.
- `src/app/pages/help/helpCatalog.constants.ts`: catálogo de temas, guías y preguntas; enlaces a secciones reales.
- `src/app/pages/help/HelpQuickStart.tsx` y `HelpSupport.tsx`: secciones «Primeros pasos» (con acceso a los pasos de cada guía) y soporte.
- `src/app/pages/help/HelpArticleCard.tsx`: tarjeta de guía.
- `src/app/pages/help/HelpArticleDialog.tsx`: detalle de la guía, pasos y enlace a la sección.
- `src/app/pages/help/HelpFaqList.tsx`: preguntas frecuentes con `<details>` nativo.
- `src/shared/i18n/locales/es-CO.ts`: textos visibles bajo `help.*`.
- `src/test/help-center.test.tsx`: búsqueda, guías, restricciones por rol y accesibilidad con axe.

## Cómo agregar una guía

1. Agrega los textos en `es-CO.ts` bajo `help.articles.<id>`: `title`, `summary`, `step1`, `step2`, `step3`.
   El tipo `TranslationKey` admite hasta cuatro segmentos; no anides más.
2. Registra la guía en `HELP_ARTICLES` con su tema, icono y claves de traducción.
3. Si la guía lleva a una sección, usa `panelPath` y declara `audience`:
   - `admin`: solo owner y admin (Bot, Canales, Equipo, Plan, Estado del sistema).
   - `store`: owner, admin y viewer (Mi tienda).
   - sin `audience`: todos los roles.
   El contenido se muestra a todos; solo se oculta el atajo cuando el rol no puede abrir la sección.
4. Si la guía debe salir en «Primeros pasos», agrega su `id` a `QUICK_START_IDS`.
5. Verifica que el enlace exista en `src/app/App.tsx` y en `src/shared/navigation/panelPaths.ts`.

## Cómo agregar una pregunta frecuente

Agrega `help.faq.<id>Question` y `help.faq.<id>Answer` en `es-CO.ts` y registra el par en `HELP_FAQ`.
La búsqueda revisa pregunta y respuesta.

## Contenido y límites

- La fuente del contenido son `docs/decisiones.md`, `docs/trial.md`, `docs/backend/decisiones.md` y las notas
  de `docs/sesiones/`. Si un comportamiento no está documentado o el contrato no lo define, no se promete.
- No se muestran correos, teléfonos ni enlaces de soporte que no estén configurados por el negocio.
- Los pasos describen lo que la persona ve en el panel; los permisos y estados los decide el servidor.
- Las guías pueden abrirse con un enlace compartible: `/help?articulo=<id>`; si el id no existe se avisa con un aviso descartable.
- El tema elegido viaja en la URL: `/help?tema=<id>`. Sin tema se muestran todas las guías; pulsar el tema activo vuelve a todas.
- Los temas son `CardButton` (botones reales con `aria-pressed`); las rejillas usan `RESPONSIVE_GRID`, nunca columnas propias.

## Verificación

```bash
npx vitest run src/test/help-center.test.tsx src/test/design-system-guard.test.ts src/test/pages-bot-realtime.test.tsx
npm run typecheck
npm run lint
```
