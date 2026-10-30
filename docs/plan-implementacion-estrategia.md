# Plan de Implementación Estratégica: Clean UI e Iconografía Funcional

Documento operativo para ejecutar de manera modular, por partes y sin regresiones la estrategia global de **Clean UI, Minimalismo Funcional e Iconografía Funcional** en SalePilot (panel administrativo y tienda pública).

- **Fuente de verdad:** [`CLAUDE.md`](../CLAUDE.md), [`docs/decisiones.md`](decisiones.md) y [`TODO_PANEL.md`](../TODO_PANEL.md).
- **Componente base:** [`src/shared/ui/atoms/Icon.tsx`](../src/shared/ui/atoms/Icon.tsx) (`lucide-react`, tokens de tamaño `xs`–`xl`, variantes semánticas y WCAG 2.2 AA).
- **Criterio de ejecución:** Cada parte se ejecuta en una sola sesión o turno cerrado, validando siempre con linter, TypeScript y pruebas unitarias.

---

## Prompt para la IA (Copiar y pegar por cada parte)

> **Instrucción de uso:** Este prompt está optimizado para consumir el mínimo de tokens posible y forzar a la IA a leer solo lo necesario, aplicar el átomo `<Icon />` respetando la accesibilidad y no alterar la lógica de negocio ni romper contratos.

```text
Actúa como senior engineer del front. Consulta docs/plan-implementacion-estrategia.md y ejecuta exclusivamente la PARTE [INDICAR NÚMERO AQUÍ]:
1. Analiza los componentes listados en esa parte.
2. Reemplaza iconos crudos/ad-hoc por el átomo central <Icon /> (@/shared/ui), aplicando minimalismo funcional (stroke 1.75, reducción de ruido visual, tokens semánticos).
3. Asegura accesibilidad estricta WCAG 2.2 AA: si el icono es interactivo o de solo icono, usa aria-label o title (desde i18n) y área táctil mínima de 44 px (con IconButton); si es acompañante/decorativo, usa aria-hidden (por defecto en Icon).
4. No toques lógica de negocio, endpoints ni contratos OpenAPI.
5. Al terminar, verifica que compilen los tipos (npm run typecheck), el linter (npm run lint) y los tests afectados.
```

---

## 1. Desglose del Plan por Partes

### Parte 1: Capa Base y Design System (Estado: ✅ Completado)
- [x] Registrar la regla de Clean UI e iconografía funcional en `CLAUDE.md`.
- [x] Registrar la decisión de arquitectura (Sección 1, 1B y registro) en `docs/decisiones.md`.
- [x] Instalar dependencia central `lucide-react`.
- [x] Crear átomo `Icon.tsx` con soporte para componente directo (`icon`), lookup por nombre (`name`), tamaños (`xs`–`xl`), variantes de color y accesibilidad automática.
- [x] Integrar en `src/shared/ui/atoms/index.ts` y exportar en `@/shared/ui`.
- [x] Mostrar catálogo interactivo en `src/app/pages/DesignSystemShowcase.tsx`.
- [x] Pruebas unitarias completadas en `src/test/icon-atom.test.tsx` (9/9 pasadas).

---

### Parte 2: Navegación y Estructura Global (Panel y Tienda) (Estado: ✅ Completado)
**Objetivo:** Limpiar las cabeceras, barras laterales y pies de página para ofrecer orientación espacial nítida sin recargar la pantalla.

- **Componentes a intervenir:**
  - [x] `src/app/layouts/DesktopSidebar.tsx`: Integrar `<Icon />` en los enlaces de navegación, respetando estado activo, colapsado y botón de colapso con área táctil accesible.
  - [x] `src/app/layouts/Layout.tsx`: Encabezado de escritorio y móvil, conmutador de tema, menú de usuario desplegable, barra inferior fija móvil y panel de "Más opciones".
  - [x] `src/app/layouts/OnboardingLayout.tsx`: Indicadores de estado fuera de línea y acción de cierre de sesión con `<Icon />`.
  - [x] `src/features/onboarding/components/SetupGuideMenuLink.tsx`: Entrada a guía de configuración con `<Icon />`.
  - [x] `src/shared/ui/commerce/organisms/StoreHeader.tsx`: Unificar iconos de búsqueda, menú de categorías y acceso a cuenta.
  - [x] `src/shared/ui/commerce/molecules/CartIndicator.tsx`: Icono de carrito minimalista con badge flotante.
  - [x] `src/shared/ui/commerce/organisms/StoreFooter.tsx`: Enlaces a redes, medios de pago y sellos legales.
- **Criterio de éxito:** Áreas táctiles de 44×44 px en todos los botones de icono; lectura limpia en móvil (360 px) y escritorio.

---

### Parte 3: Módulos de Operación Diaria P0 (Pedidos, Conversaciones y Catálogo) (Estado: ✅ Completado)
**Objetivo:** Reducir la sobrecarga cognitiva en los flujos principales de gestión del comerciante.

- **Componentes a intervenir:**
  - **Pedidos:**
    - [x] `src/features/orders/components/OrderTable.tsx`: Acciones por fila (ver detalle, cambiar estado, guía de entrega).
    - [x] `src/features/orders/components/OrderCard.tsx`: Iconografía de estado del pedido y badges de pago.
    - [x] `src/features/orders/pages/OrderDetail.tsx` / `OrderTimeline.tsx` / `OrderStatusAction.tsx`: Iconos en la línea de tiempo y acciones de estado.
    - [x] `src/features/orders/components/OrderStatusBadge.tsx` y `PaymentStatusBadge.tsx`: Badges de estado con iconografía funcional.
  - **Conversaciones:**
    - [x] `src/features/conversations/components/ConversationListItem.tsx`: Canal de procedencia y dirección de mensaje.
    - [x] `src/features/conversations/components/Composer.tsx`: Acciones de envío y respuestas rápidas.
    - [x] `src/features/conversations/components/DeliveryStatus.tsx`: Indicadores de entrega (enviado, recibido, leído).
  - **Catálogo:**
    - [x] `src/features/orders/pages/Catalog.tsx`: Selector de vista (cuadrícula/tabla), filtros y acciones de producto con `<Icon />`.
- **Criterio de éxito:** Identificación inmediata del canal o estado en menos de 1 segundo sin saturar de texto.

---

### Parte 4: Canales, Bot y Ajustes del Panel (P0/P1) (Estado: ✅ Completado)
**Objetivo:** Configuración guiada y minimalista con iconos de soporte en formularios y simulador.

- **Componentes a intervenir:**
  - **Canales e Integraciones:**
    - [x] `src/features/channels/components/ChannelCard.tsx`: Estado de conexión, botón de conmutación y tipo de canal.
    - [x] `src/features/channels/components/ConnectChannelDialog.tsx`: Tarjetas de selección de proveedor (WhatsApp, Instagram, Messenger, Web).
  - **Bot de Ventas:**
    - [x] `src/features/bot/components/BotSimulator.tsx`: Barra de herramientas del simulador, alternador de IA y reinicio de chat.
  - **Mi Tienda (`store-settings`):**
    - [x] `src/features/store-settings/components/StoreSettingsForm.tsx`: Carga de logo/RUT y estado de publicación.
    - [x] `src/features/store-settings/components/BrandingSection.tsx`: Branding y paleta de colores.
    - [x] `src/features/store-settings/components/ReadinessChecklist.tsx`: Checks funcionales de requisitos de publicación.
- **Criterio de éxito:** Formularios despejados, estados vacíos claros con `<EmptyState />` e iconografía contextual.

---

### Parte 5: Experiencia del Comprador (Tienda Pública y Checkout) (Estado: ✅ Completado)
**Objetivo:** Flujo de compra fluido, confianza visual y cero fricción en el embudo tradicional.

- **Componentes a intervenir:**
  - [x] `src/features/storefront/pages/ProductDetailPage.tsx`: Galería (`ProductGallery.tsx`), selector de variantes (`VariantSelector.tsx`), stepper (`QuantityStepper.tsx`) y políticas destacadas (`PolicyHighlight.tsx`).
  - [x] `src/features/storefront/pages/CartPage.tsx`: Líneas del carrito (`CartLines.tsx`), alertas de stock y resumen (`CartSummary.tsx`).
  - [x] `src/features/storefront/pages/CheckoutPage.tsx`: Métodos de entrega y pago (`OptionCardGroup.tsx`), validación de dirección y resumen final (`CheckoutSummary.tsx`).
  - [x] `src/features/assistant/components/AssistantLauncher.tsx`: Botón flotante accesible del asistente de IA.
  - [x] `src/features/assistant/components/AssistantChat.tsx`: Burbujas de mensaje, tarjetas de producto incrustadas y carrusel.
  - [x] `src/features/health/pages/AppHealth.tsx`: Estado de red y servicios (P0 para diagnóstico).
  - [x] `src/shared/ui/commerce/organisms/StoreHeader.tsx` & `StoreFooter.tsx`: Estructura global de la tienda.
  - [x] `src/shared/ui/commerce/molecules/CartIndicator.tsx` & `SearchBox.tsx`: Acciones principales de compra.
- **Criterio de éxito:** Flujo de compra intuitivo que no dependa obligatoriamente del bot de IA; feedback táctil claro.

---

### Parte 6: Equipo, Suscripción, Onboarding y Marketing (Estado: ✅ Completado)
**Objetivo:** Interfaces administrativas y de conversión con tono profesional y sobrio.

- **Componentes a intervenir:**
  - [x] `src/features/team/components/MemberList.tsx` e `InviteMemberDialog.tsx` & `RemoveMemberDialog.tsx`: Gestión de equipo completa.
  - [x] `src/features/billing/components/PlanCard.tsx`: Comparativa de planes y límites.
  - [x] `src/features/onboarding/components/OnboardingChecklist.tsx` & `SetupProgressBanner.tsx`: Guía de inicio y progreso.
  - [x] `src/app/pages/landing/`: `BentoGridFeatures.tsx`, `RoiCalculator.tsx`, `PlatformPreview.tsx` y `WorkflowSection.tsx`.
- **Criterio de éxito:** Tipografía y espaciado que respira; eliminación de cajas y bordes innecesarios.

---

### Parte 7: Consolidación de Layouts y Shared UI (Estado: ✅ Completado)
**Objetivo:** Asegurar que la estructura global y los componentes base usen el átomo `<Icon />` con trazo 1.75 y accesibilidad total.

- **Componentes a intervenir:**
  - [x] `src/app/layouts/Layout.tsx`: Migrar todos los iconos del header, menú de usuario y barra móvil.
  - [x] `src/app/layouts/DesktopSidebar.tsx`: Migrar iconos de navegación y colapso.
  - [x] `src/shared/ui/molecules/AlertBanner.tsx`, `EmptyState.tsx`, `ErrorState.tsx`, `Pagination.tsx`.
  - [x] `src/shared/ui/organisms/Dialog.tsx`, `Sheet.tsx`, `Toast.tsx`, `TrialManagerBanner.tsx`.
  - [x] `src/shared/ui/commerce/`: `StoreHeader.tsx`, `StoreFooter.tsx`, `CartIndicator.tsx`, `SearchBox.tsx`.
- **Criterio de éxito:** Cero importaciones directas de `lucide-react` en componentes visuales (excepto en `Icon.tsx`).

---

### Parte 8: Módulos Administrativos Restantes (Contactos, Dashboard y Ayuda) (Estado: ✅ Completado)
**Objetivo:** Completar la migración en las áreas de gestión de datos y soporte.

- **Componentes a intervenir:**
  - [x] `src/features/contacts/`: `Contacts.tsx`, `ContactDetail.tsx`, `ContactCard.tsx`, `ContactTable.tsx`, `ContactFilters.tsx`, `ConsentStatus.tsx`, `DeleteContactDataDialog.tsx`, `NotesEditor.tsx`, `TagEditor.tsx`.
  - [x] `src/features/dashboard/`: `Dashboard.tsx`, `KpiCard.tsx`, `SalesChart.tsx`, `RangeSelector.tsx`, `UsageSummary.tsx`.
  - [x] `src/app/pages/help/`: `HelpArticleCard.tsx`, `HelpFaqList.tsx`, `HelpArticleDialog.tsx`.
- **Criterio de éxito:** Consistencia total en el panel administrativo.

---

### Parte 9: Páginas de Sistema y Barrido Final (Estado: ✅ Completado)
**Objetivo:** Pulir detalles finales en páginas de error y estados de sistema.

- **Componentes a intervenir:**
  - [x] `src/app/pages/`: `NotFoundPage.tsx`, `ForbiddenPage.tsx`, `OfflinePage.tsx`.
  - [x] `src/app/pages/landing/`: `LandingHeader.tsx`, `FaqSection.tsx`, `MetricsGrid.tsx`, `HeroSection.tsx`, `FinalCtaBanner.tsx`, `LandingFooter.tsx`.
- **Criterio de éxito:** Cierre del proyecto con verificación de linter y build.

---

## 2. Matriz de Verificación de Calidad por Cada Parte

Antes de dar por cerrada cualquier parte, se debe verificar:
1. `npm run typecheck` (cero errores de tipos en TypeScript).
2. `npm run lint` (cero advertencias y cero violaciones de eslint/i18n).
3. `npm test` (suite de pruebas en verde).
4. Todo botón de solo icono dispone de etiqueta accesible (`aria-label` o `title`).
5. Target size táctil mínimo de 44×44 px en dispositivos móviles.
