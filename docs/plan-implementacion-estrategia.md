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

### Parte 2: Navegación y Estructura Global (Panel y Tienda)
**Objetivo:** Limpiar las cabeceras, barras laterales y pies de página para ofrecer orientación espacial nítida sin recargar la pantalla.

- **Componentes a intervenir:**
  - [x] `src/app/layouts/DesktopSidebar.tsx`: Integrar `<Icon />` en los enlaces de navegación, respetando estado activo, colapsado y botón de colapso con área táctil accesible.
  - [x] `src/app/layouts/Layout.tsx`: Encabezado de escritorio y móvil, conmutador de tema, menú de usuario desplegable, barra inferior fija móvil y panel de "Más opciones".
  - [x] `src/app/layouts/OnboardingLayout.tsx`: Indicadores de estado fuera de línea y acción de cierre de sesión con `<Icon />`.
  - [x] `src/features/onboarding/components/SetupGuideMenuLink.tsx`: Entrada a guía de configuración con `<Icon />`.
  - [ ] `src/shared/ui/commerce/organisms/StoreHeader.tsx`: Unificar iconos de búsqueda, menú de categorías y acceso a cuenta.
  - [ ] `src/shared/ui/commerce/molecules/CartIndicator.tsx`: Icono de carrito minimalista con badge flotante.
  - [ ] `src/shared/ui/commerce/organisms/StoreFooter.tsx`: Enlaces a redes, medios de pago y sellos legales.
- **Criterio de éxito:** Áreas táctiles de 44×44 px en todos los botones de icono; lectura limpia en móvil (360 px) y escritorio.

---

### Parte 3: Módulos de Operación Diaria P0 (Pedidos, Conversaciones y Catálogo)
**Objetivo:** Reducir la sobrecarga cognitiva en los flujos principales de gestión del comerciante.

- **Componentes a intervenir:**
  - **Pedidos:**
    - `src/features/orders/components/OrderTable.tsx`: Acciones por fila (ver detalle, cambiar estado, guía de entrega).
    - `src/features/orders/components/OrderCard.tsx`: Iconografía de estado del pedido y badges de pago.
    - `src/features/orders/pages/OrderDetail.tsx`: Iconos en la línea de tiempo (`OrderTimeline.tsx`) y acciones de cabecera.
    - `src/features/orders/components/CsvExportButton.tsx`: Icono funcional de exportación.
  - **Conversaciones:**
    - `src/features/conversations/components/AttentionList.tsx` y `ConversationListItem.tsx`: Canal de procedencia (WhatsApp, web), estado de lectura y urgencia.
    - `src/features/conversations/components/Composer.tsx`: Acciones de envío, adjuntos, respuestas rápidas y handoff a humano.
    - `src/features/conversations/components/DeliveryStatus.tsx`: Indicadores de entrega (enviado, recibido, leído).
  - **Catálogo:**
    - `src/features/orders/pages/Catalog.tsx`: Selector de vista (cuadrícula/tabla), filtros y modal de variantes (`ProductModal.tsx`).
- **Criterio de éxito:** Identificación inmediata del canal o estado en menos de 1 segundo sin saturar de texto.

---

### Parte 4: Canales, Bot y Ajustes del Panel (P0/P1)
**Objetivo:** Configuración guiada y minimalista con iconos de soporte en formularios y simulador.

- **Componentes a intervenir:**
  - **Canales e Integraciones:**
    - `src/features/channels/components/ChannelCard.tsx`: Estado de conexión, botón de conmutación y tipo de canal.
    - `src/features/channels/components/ConnectChannelDialog.tsx`: Tarjetas de selección de proveedor (WhatsApp, Instagram, Messenger, Web).
  - **Bot de Ventas:**
    - `src/features/bot/pages/Bots.tsx` y `BotConfigDetail.tsx`: Secciones de identidad, reglas de negocio, guardrails y respuestas rápidas.
    - `src/features/bot/components/BotSimulator.tsx`: Barra de herramientas del simulador, alternador de IA y reinicio de chat.
  - **Mi Tienda (`store-settings`):**
    - `src/features/store-settings/components/StoreSettingsForm.tsx` y `BrandingSection.tsx`: Carga de logo/RUT y estado de publicación.
    - `src/features/store-settings/components/ReadinessChecklist.tsx`: Checks funcionales de requisitos de publicación.
- **Criterio de éxito:** Formularios despejados, estados vacíos claros con `<EmptyState />` e iconografía contextual.

---

### Parte 5: Experiencia del Comprador (Tienda Pública y Checkout)
**Objetivo:** Flujo de compra fluido, confianza visual y cero fricción en el embudo tradicional.

- **Componentes a intervenir:**
  - `src/features/storefront/pages/ProductDetailPage.tsx`: Galería (`ProductGallery.tsx`), selector de variantes (`VariantSelector.tsx`), stepper (`QuantityStepper.tsx`) y políticas destacadas (`PolicyHighlight.tsx`).
  - `src/features/storefront/pages/CartPage.tsx`: Líneas del carrito (`CartLines.tsx`), alertas de stock y resumen (`CartSummary.tsx`).
  - `src/features/storefront/pages/CheckoutPage.tsx`: Métodos de entrega y pago (`OptionCardGroup.tsx`), validación de dirección y resumen final (`CheckoutSummary.tsx`).
  - `src/features/assistant/components/AssistantLauncher.tsx`: Botón flotante accesible del asistente de IA.
  - `src/features/assistant/components/AssistantChat.tsx`: Burbujas de mensaje, tarjetas de producto incrustadas y carrusel.
- **Criterio de éxito:** Flujo de compra intuitivo que no dependa obligatoriamente del bot de IA; feedback táctil claro.

---

### Parte 6: Equipo, Suscripción, Onboarding y Marketing
**Objetivo:** Interfaces administrativas y de conversión con tono profesional y sobrio.

- **Componentes a intervenir:**
  - `src/features/team/components/MemberList.tsx` e `InviteMemberDialog.tsx`: Acciones de edición de rol, reenvío y revocación.
  - `src/features/billing/components/PlanCard.tsx`, `UsageBar.tsx` e `InvoiceList.tsx`: Consumo de tokens/mensajes y comparativa de planes.
  - `src/features/onboarding/components/OnboardingChecklist.tsx`: Pasos cumplidos/pendientes con guía interactiva.
  - `src/app/pages/landing/`: `BentoGridFeatures.tsx`, `RoiCalculator.tsx`, `PlatformPreview.tsx` y `WorkflowSection.tsx`.
- **Criterio de éxito:** Tipografía y espaciado que respira; eliminación de cajas y bordes innecesarios.

---

## 2. Matriz de Verificación de Calidad por Cada Parte

Antes de dar por cerrada cualquier parte, se debe verificar:
1. `npm run typecheck` (cero errores de tipos en TypeScript).
2. `npm run lint` (cero advertencias y cero violaciones de eslint/i18n).
3. `npm test` (suite de pruebas en verde).
4. Todo botón de solo icono dispone de etiqueta accesible (`aria-label` o `title`).
5. Target size táctil mínimo de 44×44 px en dispositivos móviles.
