# Plan de Implementación Estratégica: Clean UI e Iconografía Funcional

Documento operativo para ejecutar de manera modular, por partes y sin regresiones la estrategia global de **Clean UI, Minimalismo Funcional e Iconografía Funcional** en SalePilot (panel administrativo y tienda pública).

- **Fuente de verdad:** [`CLAUDE.md`](../CLAUDE.md), [`docs/decisiones.md`](decisiones.md) (secciones 1B y 1C) y [`TODO_PANEL.md`](../TODO_PANEL.md). Este plan no registra decisiones: solo las enlaza.
- **Componentes base:** [`Icon.tsx`](../src/shared/ui/atoms/Icon.tsx) (`lucide-react`, tamaños `xs`–`xl`, variantes semánticas) e `IconButton` (`shared/ui`, área táctil 44×44 px).
- **Criterio de ejecución:** cada parte se ejecuta en una sola sesión o turno cerrado, validando con linter, TypeScript y pruebas.

---

## Regla de etiquetas (regla mixta)

Aplica a toda acción de panel y tienda. Los iconos nunca son decorativos: comunican acción o estado.

| Tipo de acción | Presentación | Ejemplos |
|---|---|---|
| **Repetida y universal** | Solo icono: `IconButton` con `aria-label` (i18n), tooltip/`title` y 44×44 px | editar, cerrar, buscar, filtrar, copiar, descargar o ver detalle de una fila, acciones por fila en tablas, conmutadores de tema/vista |
| **Primaria de pantalla o formulario** | Icono + texto visible | Guardar, Pagar, Publicar, Conectar, Enviar, Añadir al carrito |
| **Destructiva o crítica** | Icono + texto explícito y confirmación (sección 1B) | Eliminar, revocar, cerrar sesión, cancelar pedido, desconectar canal |
| **Móvil (360 px) con poco espacio** | Una acción con icono + texto puede mostrar solo icono por debajo de `lg` si conserva `aria-label`, tooltip y 44×44 px; nunca una destructiva sin confirmación | barras de acciones de tabla o cabecera |

Reglas comunes:
- Todo texto sale del catálogo i18n (`shared/i18n`), nunca literal.
- Ningún botón queda solo con texto: lleva `<Icon />` acompañante (`aria-hidden`) salvo enlaces dentro de un párrafo.
- Un icono ambiguo no puede ir solo: si su significado no es inequívoco, se mantiene el texto.
- Prohibido importar `lucide-react` fuera de `shared/ui` (lo impide ESLint). Las features usan `<Icon name="Search" />` (nombre en PascalCase) o `IconButton`.

---

## Prompt para la IA (copiar y pegar por cada parte)

```text
Actúa como senior engineer del front. Consulta docs/plan-implementacion-estrategia.md y ejecuta exclusivamente la PARTE [N]:
0. Antes de cambiar código: inventario de los botones y acciones de esa parte (texto actual, tipo según la Regla de etiquetas, resultado) y plan en 5 líneas con decisiones abiertas.
1. Analiza solo los componentes listados en esa parte.
2. Aplica la Regla de etiquetas: acciones repetidas -> IconButton (solo icono); primarias -> icono + texto; destructivas -> icono + texto + confirmación existente.
3. Sustituye iconos crudos/ad-hoc de lucide por <Icon /> (@/shared/ui), trazo 1.75 y tokens semánticos. Reutiliza shared/ui; no dupliques componentes ni añadas librerías visuales ni colores de marca nuevos.
4. Accesibilidad WCAG 2.2 AA: todo control de solo icono con aria-label/title desde i18n y 44x44 px; iconos acompañantes con aria-hidden.
5. Mantén los estados cargando, vacío, error, sin conexión y sin permiso. No toques lógica de negocio, endpoints ni contratos OpenAPI.
6. Verifica al cierre, no durante el desarrollo: npm run typecheck && npm run lint (mostrar solo errores) y, de las pruebas, solo las que cubren lo cambiado (`npx vitest run <archivos>`), tras mostrar el resumen y recibir confirmación. No se corre la suite completa (`npm test`) sin autorización (ver CLAUDE.md). Revisa la pantalla a 360, 640, 768, 1024, 1280 y 1536 px.
```

---

## 1. Desglose del Plan por Partes

### Parte 1: Capa Base y Design System (Estado: ✅ Completado)
- [x] Registrar la regla de Clean UI e iconografía funcional en `CLAUDE.md`.
- [x] Registrar la decisión de arquitectura (Sección 1, 1B y registro) en `docs/decisiones.md`.
- [x] Instalar dependencia central `lucide-react`.
- [x] Crear átomo `Icon.tsx` (`icon`/`name`, tamaños `xs`–`xl`, variantes de color, accesibilidad automática, trazo 1.75).
- [x] Integrar en `src/shared/ui/atoms/index.ts` y exportar en `@/shared/ui`.
- [x] Mostrar catálogo interactivo en `src/app/pages/DesignSystemShowcase.tsx`.
- [x] Pruebas unitarias en `src/test/icon-atom.test.tsx` (9/9).

### Parte 1B: Regla de etiquetas y control de regresiones (Estado: ✅ Completado)
**Objetivo:** que las partes 2 a 7 sean consistentes y que no se pueda volver a importar lucide suelto.

- [x] Registrar la Regla de etiquetas en `docs/decisiones.md` (sección 1B) y enlazarla desde este plan.
- [x] Regla ESLint `@typescript-eslint/no-restricted-imports` en `eslint.config.js`: `lucide-react` solo dentro de `shared/ui` (también `test` y `mocks`); se permiten imports de tipos. La lista temporal de excepciones `eslint.lucide-legacy.js` (111 archivos) se fue vaciando por partes y se eliminó al cerrar la Parte 7.
- [x] `DesignSystemShowcase.tsx` muestra los tres patrones (bloque «Regla de etiquetas»).
- [x] `aria-label` obligatorio en el tipo de `IconButton` (`AlertBanner` usa `common.close` por defecto) y prueba `src/test/icon-button-label.test.tsx` con `@ts-expect-error` que rompe `typecheck` si vuelve a ser opcional.
- **Criterio de éxito:** `npm run lint` falla si un archivo fuera de la lista legacy importa `lucide-react` (verificado con un archivo de prueba); el Showcase muestra los tres patrones.

---

### Parte 2: Navegación y Estructura Global (Panel y Tienda) (Estado: ✅ Completado)
**Objetivo:** cabeceras, barras laterales y pies de página con orientación clara y sin ruido.

- **Componentes:**
  - [x] `src/app/layouts/DesktopSidebar.tsx`
  - [x] `src/app/layouts/Layout.tsx` y `navigation.ts`: iconos por nombre (`NavItem.icon` es `IconName`), conmutador de tema con `IconButton`; cerrar sesión conserva icono + texto.
  - [x] `src/app/layouts/OnboardingLayout.tsx`
  - [x] `src/features/onboarding/components/SetupGuideMenuLink.tsx`
  - [x] `src/shared/ui/commerce/organisms/StoreHeader.tsx`: búsqueda y menú con `IconButton` + `<Icon />`.
  - [x] `src/shared/ui/commerce/molecules/CartIndicator.tsx`: `<Icon name="ShoppingCart" />` con badge.
  - [x] `src/shared/ui/commerce/organisms/StoreFooter.tsx`: sin redes ni medios de pago en la configuración; los enlaces externos llevan icono `ExternalLink` decorativo (textos legales los aporta la gente).
- **Criterio de éxito (verificable):** archivos retirados de `eslint.lucide-legacy.js`; cada `IconButton` tiene `aria-label`; prueba de ancho 360 y 1280 sin desbordes; áreas táctiles ≥ 44×44 px.

---

### Parte 3: Operación diaria P0 (Pedidos, Conversaciones y Catálogo) (Estado: ✅ Completado)
**Objetivo:** menos sobrecarga cognitiva en los flujos principales del comerciante.

- **Pedidos:**
  - `src/features/orders/components/OrderTable.tsx`: acciones por fila = solo icono.
  - `src/features/orders/components/OrderCard.tsx`, `OrderStatusBadge.tsx`, `PaymentStatusBadge.tsx`, `OrderStatusAction.tsx`, `OrderFilters.tsx`.
  - `src/features/orders/pages/OrderDetail.tsx` y `OrderTimeline.tsx`: cancelar pedido = destructiva (icono + texto + confirmación).
  - Exportación: usar `src/shared/dataTransfer/components/ExportButton.tsx` (el `CsvExportButton.tsx` del plan anterior no existe); también `ImportButton.tsx`.
- **Conversaciones:** `AttentionList.tsx`, `ConversationListItem.tsx`, `Composer.tsx` (enviar = primaria), `DeliveryStatus.tsx`, `QuickReplies.tsx`, `HandoffBanner.tsx`.
- **Catálogo:** `src/features/orders/pages/Catalog.tsx` (selector cuadrícula/tabla = solo icono; filtros) y `ProductModal.tsx`.
- **Criterio de éxito (verificable):** el canal y el estado de cada fila se identifican por icono semántico con texto accesible; ninguna acción repetida de fila queda con texto; pruebas existentes de pedidos y conversaciones en verde.
- **Decisiones aplicadas:** acciones por fila de tablas y selectores de vista (cuadrícula/tabla) pasan a `IconButton` con `aria-label` y `title`; `OrderCard` conserva icono + texto por ser su acción primaria; las acciones de estado del pedido conservan texto (cancelar sigue con diálogo de confirmación); el borrado en tabla del catálogo es solo icono con `aria-label` y diálogo de confirmación; `ExportButton`/`ImportButton` de cabecera quedan con icono + texto (no hay `CsvExportButton`). Se migraron también los demás archivos de `conversations/`. Pruebas: `src/test/part3-operations-icons.test.tsx`.

---

### Parte 4: Canales, Bot y Ajustes del Panel (Estado: ✅ Completado)
**Objetivo:** configuración guiada y minimalista.

- **Canales:** `src/features/channels/components/ChannelCard.tsx` (conmutar = icono con estado; desconectar = destructiva), `ConnectChannelDialog.tsx` (tarjetas de proveedor), `IntegrationCard.tsx`, `pages/Settings.tsx`.
- **Bot:** `src/features/bot/pages/Bots.tsx`, `BotConfigDetail.tsx`, `BotConfigForm.tsx`, secciones `GuardrailsSection.tsx` y `QuickRepliesSection.tsx`, `TagListField.tsx`, `UnsavedChangesGuard.tsx`, `BotSimulator.tsx` (reinicio de chat = solo icono; guardar = primaria).
- **Mi Tienda:** `StoreSettingsForm.tsx`, `BrandingSection.tsx`, `ReadinessChecklist.tsx`, `StoreSettingsPage.tsx`. Publicar = primaria.
- **Criterio de éxito (verificable):** estados vacíos con `<EmptyState />` y acción sugerida; formularios con RHF + Zod sin cambios de comportamiento; pruebas de canales, bot y tienda en verde.
- **Decisiones aplicadas:** `ChannelTypeIcon` (en `channelIcons.tsx`) centraliza el icono por canal: lucide para WhatsApp y web, glifos propios para Instagram y Messenger. Quitar respuesta rápida, quitar etiqueta y reiniciar el simulador pasan a `IconButton` con `aria-label` y `title`; guardar, publicar y conectar conservan icono + texto; despublicar y los diálogos de confirmación no cambian. Pruebas: `src/test/part4-channels-bot-icons.test.tsx`.

---

### Parte 5: Experiencia del Comprador (Tienda pública y Checkout) (Estado: ✅ Completado)
**Objetivo:** compra fluida y sin depender del bot.

- **Páginas:** `src/features/storefront/pages/ProductDetailPage.tsx`, `CartPage.tsx`, `CheckoutPage.tsx`, `StorefrontHome.tsx`.
- **Componentes en `src/shared/ui/commerce/`:** `organisms/ProductGallery.tsx`, `molecules/VariantSelector.tsx`, `molecules/QuantityStepper.tsx`, `molecules/PolicyHighlight.tsx`, `organisms/CartLines.tsx`, `organisms/CartSummary.tsx`, `molecules/OptionCardGroup.tsx`, `organisms/CheckoutSummary.tsx`, `molecules/AddToCartButton.tsx`, `organisms/MiniCartDrawer.tsx`.
- **Asistente:** `src/features/assistant/components/AssistantLauncher.tsx`, `AssistantChat.tsx`, `AssistantPanel.tsx` y las versiones de `shared/ui/commerce/organisms/` (revisar duplicación antes de intervenir).
- **Reglas de comercio:** precio total con impuestos, sin cargos ocultos, sin urgencia artificial ni opciones preseleccionadas; Pagar y Añadir al carrito = primarias con texto; quitar línea del carrito = icono con `aria-label` más deshacer o confirmación.
- **Criterio de éxito (verificable):** `e2e/storefront-responsive.spec.ts` y pruebas del flujo carrito → checkout en verde; el flujo completo funciona con el asistente desactivado.
- **Decisiones aplicadas:** los componentes de `shared/ui/commerce` usan `<Icon />` (importado de `../../atoms/Icon`); `QuantityStepper` pasa a `IconButton` (antes 36 px, ahora 44 px); añadir al carrito, pagar, seguir comprando y el atajo al asistente conservan icono + texto; `CheckoutPage`, `OptionCardGroup`, `CheckoutSummary`, `PolicyHighlight` y `features/assistant` no usaban lucide. No se tocó la lógica del carrito ni del checkout. Pruebas: `src/test/part5-storefront-icons.test.tsx`.

---

### Parte 6: Equipo, Suscripción, Onboarding y Marketing (Estado: ✅ Completado)
**Objetivo:** interfaces sobrias con densidad equilibrada.

- **Equipo:** `MemberList.tsx`, `InviteMemberDialog.tsx`, `ChangeRoleDialog.tsx`, `RemoveMemberDialog.tsx` (revocar/eliminar = destructiva), `InvitationList.tsx`, `PermissionsMatrix.tsx`.
- **Suscripción:** `PlanCard.tsx`, `UsageBar.tsx`, `InvoiceList.tsx`, `ChangePlanButton.tsx`, `UsageHistoryChart.tsx`, `Subscription.tsx`. Sin captura de tarjeta en el front.
- **Onboarding:** `OnboardingChecklist.tsx`, `SetupProgressBanner.tsx`, `WelcomePage.tsx`, `OnboardingPage.tsx`.
- **Marketing:** `src/app/pages/landing/` (`BentoGridFeatures.tsx`, `RoiCalculator.tsx`, `PlatformPreview.tsx`, `WorkflowSection.tsx`, `HeroSection.tsx`, `MetricsGrid.tsx`, `FaqSection.tsx`, `FinalCtaBanner.tsx`, `LandingHeader.tsx`).
- **Criterio de éxito (verificable):** sin cajas o bordes nuevos fuera de `Card` y tokens del Design System; archivos retirados de `eslint.lucide-legacy.js`; pruebas de equipo y suscripción en verde.
- **Decisiones aplicadas:** `<Icon />` en equipo, suscripción, onboarding y toda la landing; los iconos de datos viven en `landingIcons.constants.ts`; tema, menú móvil, cierre del banner de configuración y quitar miembro en tabla pasan a `IconButton`; revocar/reenviar invitación y quitar miembro en tarjeta móvil conservan icono + texto (destructivas); no se tocó el Design System (sin cajas ni bordes nuevos). Se corrigieron conflictos de tamaño en `<Icon>` de las partes 3 a 6 (clases `h-N w-N` + tamaño del átomo). Pruebas: `src/test/part6-team-billing-landing-icons.test.tsx`.

---

### Parte 7: Páginas y módulos restantes (cobertura total) (Estado: ✅ Completado)
**Objetivo:** cumplir «todas las páginas» del postulado.

- **Acceso:** `src/features/auth/` (`Login`, `Register`, `ForgotPassword`, `ResetPassword`, `AccessReturn`, `AccessPasswordStep`, `SignupDetailsStep`, `ResetPasswordForm`, `ResetPasswordDone`, `MethodIcon`).
- **Contactos y datos:** `src/features/contacts/` (`ConsentStatus`, `ContactCard`, etc.).
- **Dashboard:** `src/features/dashboard/`.
- **Ayuda y estados globales:** `src/app/pages/Help.tsx` y `help/*`, `ForbiddenPage.tsx`, `NotFoundPage.tsx`, `OfflinePage.tsx`, `LegalDocumentPage.tsx`.
- **Criterio de éxito (verificable):** `eslint.lucide-legacy.js` vacío y eliminado, `npm run lint` sin imports de lucide fuera de `shared/ui`; revisión manual de cada pantalla en los seis anchos.
- **Decisiones aplicadas:** `eslint.lucide-legacy.js` eliminado; ya ningún archivo fuera de `shared/ui`, `test` y `mocks` importa `lucide-react` y ESLint lo impide. `helpCatalog.constants.ts` y `Help` usan `IconName`; `MethodIcon` conserva el glifo de Google; mostrar contraseña, quitar etiqueta y selectores de vista (contactos, gráfico de ventas) pasan a `IconButton`. Se añadió `icon` a los atributos y propiedades que ignora la regla de textos literales (son nombres de icono, no texto visible).

---

## 2. Matriz de verificación por parte

Antes de cerrar una parte:
1. `npm run typecheck` sin errores.
2. `npm run lint` sin advertencias ni violaciones de eslint/i18n (incluida la regla de lucide, tras la Parte 1B).
3. Las pruebas que cubren la parte en verde (`npx vitest run <archivos>`); la suite completa solo con autorización (ver CLAUDE.md).
4. Todo control de solo icono tiene `aria-label` o `title` desde i18n, foco visible y feedback hover/focus/active.
5. Área táctil mínima 44×44 px.
6. Pantalla revisada a 360, 640, 768, 1024, 1280 y 1536 px.
7. Estados presentes: cargando, vacío con acción, error con reintento y `requestId`, sin conexión, sin permiso.
8. Toda acción destructiva conserva confirmación y texto explícito.
9. Inventario de botones de la parte archivado en la sesión (`docs/sesiones/NN.md`).
