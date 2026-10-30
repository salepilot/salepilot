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
| 1 | **32 archivos definen columnas responsive propias** (`sm:grid-cols-*`, `lg:grid-cols-*`…) en lugar de `RESPONSIVE_GRID` | Dashboard, Orders, Catalog, OrderDetail, ContactDetail, AppHealth, BotConfig (4), StoreSettings (2), ConnectForm, OrderFilters, ProductModal, landing (6)… | La regla «ninguna pantalla inventa columnas» se incumple; cambiar una receta no las actualiza | Migrar por pantalla a `catalog` / `entity` / `metrics` / `form`. Protegido por un trinquete en `design-system-guard.test.ts`: no entran archivos nuevos y cada migración exige quitarlo de la lista |
| 2 | **`<table>` crudo** en `MemberList` y `PermissionsMatrix` | `features/team/components/` | Sin densidad, marco ni estilos del átomo `Table` | **Resuelto** (2026-10-30): usan `Table`; se añadió `TableRowHeader` y un `<caption>` accesible |
| 3 | **`<input>`, `<select>` y `<textarea>` crudos** | `orders` (`ProductModal`, `Catalog`, `CatalogInventoryDialog`): **resuelto** con `Select`, `Textarea` y `Checkbox`. Pendientes: `StoreSettingsForm` (2), `BrandingSection`, `ConnectForm`, `ConversationFilters` (4); `OtpInput` y `Composer` son entradas especializadas | Foco, errores y área táctil dependen de cada copia | Migrar los pendientes a `Input`/`Select`/`Checkbox` con `FormField`; documentar `OtpInput` y `Composer` como excepciones |
| 4 | **`<button>` crudo** | **Migrados** (2026-10-30) a `IconButton`, `BackButton`, `Button` y al nuevo `Chip`: `DesktopSidebar`, `OnboardingChecklist`, `BotConfigDetail`, `BotSimulator`, `AssistantBlocks` y `AssistantChat`. **Se quedan crudos, con motivo**: `Layout` (disparador del menú de usuario, «Cerrar sesión», ítem del panel de desarrollo y pestaña «Más»: filas de menú con avatar y contenido libre), `SidebarDevPanelButton` (fila de navegación), `ConversationListItem` y `QuickReplies` (filas pulsables con contenido libre), `BillingIntervalToggle` (`role="radio"` segmentado), `ConversationFilters` (chips con `X`, disparador de popover y pestañas de vista), `DeliveryStatus` (enlace de reintento dentro de la burbuja) y la landing (marketing) | Sin variante equivalente en el DS | Candidatos a componentes nuevos: `SegmentedControl` (radio y pestañas de vista) y `ListRowButton` (filas pulsables) |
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
2. Formularios pendientes: `StoreSettingsForm`, `BrandingSection`, `ConnectForm` y `ConversationFilters`.
3. Decidir si se crean `SegmentedControl`, `ListRowButton` y una receta de rejilla para layouts principal + lateral y barras de filtros (los 30 archivos restantes del trinquete).
4. Verificar cada pantalla migrada a 360, 640, 768, 1024, 1280 y 1536 px.

## 5. Verificación

```
npx vitest run src/test/design-system-guard.test.ts src/test/help-center.test.tsx
npm run typecheck
npm run lint
```
