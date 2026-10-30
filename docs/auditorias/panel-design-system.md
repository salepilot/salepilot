# Auditoría del Design System — Panel

- **Fecha:** 2026-10-30
- **Alcance:** superficie PANEL (`src/app/**`, `src/features/**` salvo `storefront`, y lo que consumen de `src/shared/ui/**`).
- **Fuentes:** `CLAUDE.md`, `docs/decisiones.md` (secciones 1B y 1C) y `docs/auditorias/tienda-design-system.md` (la equivalente de la tienda).
- **Método:** búsqueda estática de elementos HTML crudos, importaciones de `lucide-react`, columnas responsive propias y atributos `style`. **No** se abrió cada pantalla ni se verificó en navegador a 360–1536 px.
- **Fuera de alcance:** contrato OpenAPI, reglas de negocio y backend.

## 1. Resumen ejecutivo

El panel cumple las reglas más estrictas: no hay `role="button"` ni `div` con `onClick`, `lucide-react` solo se importa en `shared/ui` (más el panel de desarrollo del mock), y los `style=` son valores calculados (alturas de barras, porcentajes, tipografía del tema). Lo que queda son elementos HTML crudos y columnas responsive propias que esquivan los componentes y recetas compartidos.

## 2. Hallazgos

| # | Hallazgo | Dónde | Impacto | Acción propuesta |
|---|---|---|---|---|
| 1 | **Columnas responsive propias** | 18 archivos (antes 32): landing (6), skeletons, `CheckoutPage`, `ProductDetailPage`, `StorefrontHome`, `StoreFooter`, `CatalogListingLayout`, `VariantSelector`, `BotConfigDetail` (12 col), `QuickRepliesSection`, `BrandingSection`, `ProductModal` y la propia página del DS | La regla «ninguna pantalla inventa columnas» | **Avance (2026-10-30)**: nuevas recetas `split` y `filters`; migrados Dashboard, detalles de pedido y contacto, carrito, filtros de catálogo y pedidos, y formularios de bot, canales, tienda y checkout. Lo que queda son maquetas con anchos propios (`[1fr_380px]`, 12 columnas), landing y tienda. El trinquete de `design-system-guard.test.ts` impide que crezca; `mocks/` queda fuera |
| 2 | **`<table>` crudo** en `MemberList` y `PermissionsMatrix` | `features/team/components/` | Sin densidad, marco ni estilos del átomo `Table` | **Resuelto** (2026-10-30): usan `Table`; se añadió `TableRowHeader` y un `<caption>` accesible |
| 3 | **`<input>`, `<select>` y `<textarea>` crudos** | **Resueltos**: `orders`, `StoreSettingsForm` (`Select`), `BrandingSection` (nuevo `ColorInput`) y `ConversationFilters` (`Input` y `Checkbox`). **Excepciones documentadas**: selector de archivo del RUT (`input file` oculto con botón propio), tarjetas de opción de `ConnectForm` y filas de estado de `ConversationFilters` (radios con diseño propio), el orden compacto de la bandeja (`select` sin marco), `OtpInput`, `Composer` y la landing | Foco y área táctil dependen de cada copia | Si se repiten las tarjetas de opción, evaluar `OptionCardGroup` (ya existe en comercio) para canales |
| 4 | **`<button>` crudo** | **Migrados** (2026-10-30) a `IconButton`, `BackButton`, `Button` y al nuevo `Chip`: `DesktopSidebar`, `OnboardingChecklist`, `BotConfigDetail`, `BotSimulator`, `AssistantBlocks` y `AssistantChat`. $1 `Layout` (disparador del menú de usuario, «Cerrar sesión», ítem del panel de desarrollo y pestaña «Más»: filas de menú con avatar y contenido libre), `SidebarDevPanelButton` (fila de navegación), `ConversationFilters` (chips con `X`, disparador de popover), `DeliveryStatus` (enlace de reintento dentro de la burbuja) y la landing (marketing). **Migrados después**: `BillingIntervalToggle` y las vistas de la bandeja a `SegmentedControl`; `ConversationListItem` y `QuickReplies` a `ListRowButton` | Sin variante equivalente en el DS | Candidato: un `MenuItemButton` si aparecen más menús |
| 5 | **`<img>` crudo** | `AssistantProductCard` y `MessageBubble`: **resueltos** con `ProductImage` (respaldo ante error). `BrandingSection` se queda: previsualiza un logo aún no guardado con `object-contain`, y `StoreLogo`/`ProductImage` no sirven (leen el tema guardado o recortan con `object-cover`) | Sin respaldo de imagen | Si se repite, crear un átomo `LogoImage` |
| 6 | **`lucide-react` fuera de `shared/ui`** | `src/mocks/panel/DevPanel.tsx` | Solo existe con `npm run dev`; viola la letra de la regla 1B | Mover los iconos a `Icon`/`IconButton`, o declarar la excepción en `docs/decisiones.md` |
| 7 | **Cobertura de la página del Design System** | `DesignSystemShowcase` | 35 componentes no estaban documentados | Resuelto: pestaña «Inventario» y prueba que falla si un componente de `shared/ui` no está inventariado. Pendiente: muestras en vivo de los organismos complejos |
| 8 | **`Card` pulsable con `role="button"`** | `shared/ui/atoms/Card.tsx` | Anidaba encabezados y no era un botón real | Resuelto: `Card` es pasivo y `CardButton` es un `<button>`; los dos usos pulsables migraron |
| 9 | **Componentes sin uso** | `ProductList`, `ProductLayout` | Código muerto en `shared/ui` | Resuelto: retirados. (`BrandIcons` sí se usa: iconos de canales) |

## 3. Lo que sí cumple

- Sin `role="button"` ni `onClick` en `div`.
- `style=` solo con valores calculados (`UsageHistoryChart`, `OnboardingChecklist`, tipografía del tema en `BrandingSection`).
- Textos desde el catálogo i18n (ESLint con `i18next/no-literal-string` activo y sin excepciones en la página del Design System).
- Rutas del panel construidas con `panelPath`/`authPath` (prueba de arquitectura).

## 4. Orden sugerido de trabajo

1. Hecho: tablas de `team`, formularios de `orders`, rejillas de tarjetas (`Orders`, `AppHealth`, secciones de `OrderDetail`, `ContactDetail` y `ProductModal`), `<button>` e `<img>` migrables y el chip compartido (`Chip`).
2. Hecho: `SegmentedControl`, `ListRowButton`, `ColorInput`, recetas `split` y `filters` y los formularios pendientes.
3. Pendiente: maquetas con anchos propios (checkout, ficha, 12 columnas del bot) y tienda; decidir si se aceptan como excepciones permanentes.
4. Verificar cada pantalla migrada a 360, 640, 768, 1024, 1280 y 1536 px.

## 5. Verificación

```
npx vitest run src/test/design-system-guard.test.ts src/test/help-center.test.tsx
npm run typecheck
npm run lint
```
