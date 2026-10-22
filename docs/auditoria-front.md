# Informe de Auditoría Frontend - SalePilot

Este documento presenta una auditoría exhaustiva del repositorio frontend actual de SalePilot, analizando arquitectura, tipos, duplicación, acoplamiento, datos, accesibilidad, seguridad, rendimiento, diseño responsivo y el estado detallado por ruta.

---

## 1. Inventario Técnico

### 1.1 Páginas y Rutas (`src/App.tsx`)
- **`/login`** (`src/pages/Login.tsx`): Vista de inicio de sesión con validación de credenciales.
- **`/register`** (`src/pages/Register.tsx`): Vista de registro de nuevos usuarios / empresas.
- **`/` (Dashboard)** (`src/pages/Dashboard.tsx`): Panel principal con métricas de ventas, gráficos (`recharts`) y resúmenes de actividad.
- **`/conversations`** (`src/pages/Conversations.tsx`): Centro de mensajería multicanal (WhatsApp, Instagram, Web) y gestión de leads.
- **`/bots`** (`src/pages/Bots.tsx`): Configuración y estado de agentes conversacionales (Ruta protegida para admin y manager).
- **`/bots/config`** (`src/pages/BotConfigDetail.tsx`): Ajustes avanzados de flujos y prompts del bot (Ruta protegida para admin).
- **`/catalog`** (`src/pages/Catalog.tsx`): Catálogo de productos y sincronización con Odoo ERP.
- **`/subscription`** (`src/pages/Subscription.tsx`): Gestión de planes de suscripción, pasarela de pagos y límites de uso.
- **`/help`** (`src/pages/Help.tsx`): Centro de ayuda y documentación para usuarios.
- **`/settings`** (`src/pages/Settings.tsx`): Configuración general de la organización e integraciones (Ruta protegida para admin).
- **`/team`** (`src/pages/TeamManagement.tsx`): Gestión de equipo, roles y permisos RBAC (Ruta protegida para admin).
- **`/health`** (`src/pages/AppHealth.tsx`): Estado del sistema, diagnósticos y logs de conectividad (Ruta protegida para admin).

### 1.2 Componentes (`src/components/`)
- **Estructurales / Layout**: `Layout.tsx`, `ProtectedRoute.tsx`.
- **Modales y Overlays**: `PaymentCheckoutModal.tsx`, `PlanGateModal.tsx`, `ProductModal.tsx`, `TrialPopup.tsx`, `TrialManagerBanner.tsx`.
- **UI / Widgets**: `AISummaryButton.tsx`, `NotificationCenter.tsx`, `PlanUsageCounter.tsx`, `QuickActions.tsx`, `VoiceInputButton.tsx`.
- **Biblioteca UI Genérica (`src/components/ui/`)**: `Badge.tsx`, `Button.tsx`, `Card.tsx`, `Skeleton.tsx`, `Table.tsx`, `index.ts`.

### 1.3 Hooks y Contextos (`src/hooks/`, `src/context/`)
- **Contextos**:
  - `AppContext.tsx`: Estado global de UI (barra lateral, etc.).
  - `AuthContext.tsx`: Autenticación de usuario actual, rol y persistencia en `localStorage`.
  - `SubscriptionContext.tsx`: Estado de suscripción, plan activo, prueba gratuita y contadores de uso de leads/bots/odoo.
  - `ThemeContext.tsx`: Modo oscuro / claro.
- **Hooks**:
  - `useRBAC.ts`: Control de acceso basado en roles (`admin`, `manager`, `viewer`, permisos de lectura/escritura).

### 1.4 Servicios y Tipos (`src/api/`, `src/types/`, `src/schemas/`)
- **`src/api/client.ts`**: Cliente API centralizado (`leads`, `catalog`, `bots`, `billing`, `system`) utilizando fetch contra `/api`.
- **Tipos**: `src/types/api.ts`, `src/types/auth.ts`.
- **Validación**: `src/schemas/validation.ts` (esquemas Zod para leads y validaciones).

### 1.5 Librerías y Dependencias (`package.json`)
- **Framework & Routing**: `react` (^19.0.1), `react-dom` (^19.0.1), `react-router-dom` (^7.18.4).
- **Estilos & UI**: `@tailwindcss/vite` (^4.3.3), `tailwindcss` (^4.3.3), `clsx` (^2.1.1), `tailwind-merge` (^3.7.0), `lucide-react` (^0.546.0), `motion` (^12.23.24).
- **Gráficos & Utilidades**: `recharts` (^3.10.1), `papaparse` (^5.7.0), `zod` (^4.6.7), `dotenv` (^17.2.3).
- **Backend / Dev / Test**: `express` (^4.21.2), `vite` (^8.3.0), `typescript` (^7.0.2), `vitest` (^5.0.5), `@testing-library/react` (^16.3.3), `tsx` (^4.21.0).

---

## 2. Estado de TypeScript

- **Configuración (`tsconfig.json`)**: Configurado con estricta comprobación de tipos y soporte ESNext.
- **Uso de `any`**: Extremadamente bajo. Se detectaron únicamente **3 ocurrencias** en todo el proyecto:
  1. `src/components/VoiceInputButton.tsx` (L6): `(window as any).SpeechRecognition`
  2. `src/components/VoiceInputButton.tsx` (L15): `event: any` en Web Speech API.
  3. `src/pages/Conversations.tsx` (L430): `channel: e.target.value as any` en selector de canal.
- **Uso de `@ts-ignore` / `@ts-nocheck`**: **0 ocurrencias**.
- **Errores de Typecheck (`npm run lint` / `tsc --noEmit`)**:
  - Se detectó **1 error actual**: En `src/pages/Conversations.tsx` (L152): `Property 'errors' does not exist on type 'ZodError<...>'`. Esto ocurre porque Zod v4 expone los errores de validación a través de `.issues` en lugar de `.errors`.

---

## 3. Duplicación de Código

1. **Modales de Suscripción y Paywalls**: Existe superposición conceptual entre `PlanGateModal.tsx`, `PaymentCheckoutModal.tsx` y las advertencias dentro de `SubscriptionContext.tsx`. Se recomienda unificar los flujos de upgrade en un componente unificado de pasarela/gate.
2. **Lógica de Filtrado y Búsqueda**: Las páginas `Conversations.tsx`, `Catalog.tsx`, `Leads.tsx` y `TeamManagement.tsx` implementan lógica similar de filtrado por texto y estados locales duplicados.
3. **Estilos de Tarjetas y Botones**: Aunque se cuenta con `src/components/ui/`, algunas páginas (`Dashboard.tsx`, `Settings.tsx`) continúan escribiendo clases Tailwind extensas y repetitivas para contenedores y encabezados en lugar de componerlos con `Card.tsx` y `Button.tsx`.

---

## 4. Acoplamientos y Arquitectura

1. **Archivos Monolíticos (>200 líneas)**:
   - `src/pages/Conversations.tsx` (~468 líneas) - Concentra chat en vivo, gestión de leads, modales, filtrado y estados complejos.
   - `src/context/SubscriptionContext.tsx` (~362 líneas) - Contiene planes, reglas de negocio, contadores de uso y lógica de prueba gratuita en un solo archivo.
   - `src/pages/Catalog.tsx` (~350 líneas) - Mezcla listado de productos, modales de edición, sincronización con Odoo y filtros.
   - `src/components/PaymentCheckoutModal.tsx` (~285 líneas) - Lógica de pago simulado, selección de métodos y estados de tarjeta.
   - `src/pages/Dashboard.tsx` (~270 líneas) - Métricas, gráficos `recharts` y resúmenes comerciales combinados.
2. **Acoplamiento Directo Vista-Lógica**: Varios componentes ejecutan peticiones `fetch` o manipulan `localStorage` directamente en manejadores de eventos en lugar de encapsularlas en servicios dedicados o custom hooks (ej. `useBots`, `useCatalog`).

---

## 5. Gestión de Datos y Estado

- **Consumo de API**: `src/api/client.ts` centraliza los endpoints base (`/api/leads`, `/api/products`, `/api/bots/config`, `/api/billing/...`), pero la aplicación depende fuertemente de estados locales sincronizados con `localStorage` como fallback ante la ausencia de un servidor backend persistente activo.
- **Caché y SWR**: No se utiliza ninguna librería de caché de servidor (como React Query o SWR). Las mutaciones actualizan directamente el estado de React local.
- **Manejo de Errores y Carga**: Inconsistente. Faltan estados de carga (skeletons uniformes) en varias vistas al cambiar de pestaña, y el manejo de errores HTTP se limita a `try/catch` con `console.error` o alertas nativas de navegador (`alert(...)`).

---

## 6. Accesibilidad (A11y)

1. **Contraste y Temas**: El soporte de modo oscuro/claro en `ThemeContext` y clases Tailwind es generalmente correcto, pero algunos elementos secundarios (textos `text-gray-400` sobre fondos oscuros) presentan relaciones de contraste limítrofes.
2. **Etiquetas ARIA y Labels**: Múltiples inputs de búsqueda en `Conversations.tsx`, `Catalog.tsx` y formularios carecen de atributos `aria-label` o etiquetas `<label>` asociadas explícitamente (`htmlFor`).
3. **Gestión de Foco en Modales**: Los modales (`PaymentCheckoutModal`, `PlanGateModal`, `ProductModal`) no atrapan el foco (`focus trap`) ni devuelven el foco al botón disparador al cerrarse.
4. **Semántica**: Uso frecuente de etiquetas `div` con manejadores `onClick` en lugar de botones nativos `<button>`, lo que afecta la navegación por teclado y lectores de pantalla.

---

## 7. Seguridad

1. **Almacenamiento de Sesión**: Los datos de usuario y planes se almacenan en `localStorage` (`salepilot_user`, `salepilot_subscription_plan`), lo que los hace vulnerables a ataques XSS si se inyectan scripts maliciosos. Se recomienda migrar a cookies `HttpOnly` firmadas en backend.
2. **`dangerouslySetInnerHTML`**: **0 ocurrencias** en el código fuente.
3. **Claves y Credenciales**: No se exponen API keys de producción en el cliente; las llamadas se canalizan a través del proxy `/api`.
4. **Auditoría de Dependencias**: Las dependencias declaradas en `package.json` no presentan vulnerabilidades críticas conocidas en su versión actual, aunque se aconseja ejecutar revisiones periódicas (`npm audit`).

---

## 8. Rendimiento y Optimización

1. **Code Splitting**: Todas las páginas se importan de forma estática en `src/App.tsx`. No se emplea `React.lazy()` ni `Suspense` para dividir el bundle por rutas.
2. **Tamaño del Bundle**: La inclusión de `recharts` y `@google/genai` incrementa el peso inicial del bundle principal.
3. **Optimización de Activos**: Se emplean iconos vectoriales limpios mediante `lucide-react`. No hay imágenes pesadas incrustadas directamente; los avatares e ilustraciones utilizan placeholders SVG o CSS.

---

## 9. Diseño Responsivo (Mobile & 360px)

- **Vistas críticas en pantallas estrechas (360px - 414px)**:
  - **Tablas (`Table.tsx`, `Catalog.tsx`, `Leads.tsx`)**: En anchos menores a 375px, las tablas con múltiples columnas desbordan el contenedor horizontalmente si no cuentan con envoltura de scroll horizontal (`overflow-x-auto`).
  - **Barra Lateral (`Layout.tsx`)**: En dispositivos móviles, el menú lateral requiere un comportamiento tipo drawer colapsable que en algunas pantallas superpone el contenido sin bloquear adecuadamente el scroll del body.
  - **Gráficos (`Dashboard.tsx`)**: Los gráficos de `recharts` ajustan su ancho mediante `ResponsiveContainer`, pero en pantallas muy estrechas (< 360px) las etiquetas del eje X tienden a solaparse.

---

## 10. Análisis por Página (Inventario, Faltantes y Esfuerzo)

| Página / Ruta | Componente Base | Qué Tiene Actualmente | Qué Le Falta (Fase C / Requerido) | Esfuerzo Estimado |
| :--- | :--- | :--- | :--- | :---: |
| **`/` (Dashboard)** | `src/pages/Dashboard.tsx` | Métricas generales, gráficos con `recharts`, tarjetas de resumen rápido. | Filtros de fecha dinámicos, exportación de reportes, comparación con periodo anterior. | **M** |
| **`/conversations`** | `src/pages/Conversations.tsx` | Lista de chats, vista de mensajes, creación de leads con Zod, notas rápidas. | Paginación de mensajes, asignación de agentes en tiempo real, integración real con webhooks. | **L** |
| **`/bots`** | `src/pages/Bots.tsx` | Tarjetas de bots activos, interruptores de activación, canales conectados. | Métricas de rendimiento por bot (tasa de conversión, tiempo de respuesta), logs de errores. | **M** |
| **`/bots/config`** | `src/pages/BotConfigDetail.tsx` | Formulario de prompt del sistema, temperatura, canales habilitados. | Pruebas interactivas en vivo (sandbox de chat), historial de versiones de prompts. | **M** |
| **`/catalog`** | `src/pages/Catalog.tsx` | Listado de productos, búsqueda, modal de detalles/creación, sincronización Odoo. | Paginación del catálogo, gestión de stock en tiempo real, importación masiva CSV avanzada. | **M** |
| **`/subscription`** | `src/pages/Subscription.tsx` | Comparativa de planes (Starter, Pro, Business), estado de prueba gratuita. | Historial de facturación descargable (PDF), métodos de pago guardados (Stripe elements). | **M** |
| **`/help`** | `src/pages/Help.tsx` | Preguntas frecuentes, guías de inicio rápido, enlaces de soporte. | Buscador interactivo en la base de conocimientos, chat de soporte integrado. | **S** |
| **`/settings`** | `src/pages/Settings.tsx` | Ajustes de organización, credenciales de Odoo, preferencias de notificación. | Validación robusta de formularios, webhooks personalizados, logs de auditoría de cambios. | **M** |
| **`/team`** | `src/pages/TeamManagement.tsx` | Listado de miembros del equipo, asignación de roles (admin, manager, viewer). | Invitación por email con enlace seguro, permisos granulares por módulo. | **M** |
| **`/health`** | `src/pages/AppHealth.tsx` | Indicadores de estado de servicios (API, Base de Datos, Webhooks). | Gráficos de latencia histórica, alertas automáticas de caída de servicios. | **S** |
| **`/login`** | `src/pages/Login.tsx` | Formulario de acceso, validación de credenciales, enlace a registro. | Autenticación de dos factores (2FA), recuperación de contraseña por email. | **S** |
| **`/register`** | `src/pages/Register.tsx` | Formulario de registro de nueva cuenta / empresa. | Verificación de email, selección inicial de industria / plan. | **S** |

---

## 11. Plan Priorizado de Refactorización

### Fase 1: Estabilidad y Corrección de Tipos (Inmediato)
1. **Corregir Zod v4**: Actualizar `src/pages/Conversations.tsx` (L152) para acceder a `validation.error.issues[0].message` en lugar de `.errors`, resolviendo el error de `tsc --noEmit`.
2. **Validación de Tipos Estricta**: Asegurar que todas las llamadas tipificadas cumplan con el compilador sin advertencias.

### Fase 2: Modularización de Componentes Monolíticos (Corto Plazo)
1. **Desacoplar `Conversations.tsx`**: Dividir en subcomponentes (`ChatList`, `MessageThread`, `NewLeadModal`).
2. **Modularizar `SubscriptionContext.tsx`**: Separar las reglas de planes, contadores de uso y pasarela de pago en módulos independientes.
3. **Refactorizar `Catalog.tsx` y `Dashboard.tsx`**: Extraer lógica de negocio a custom hooks (`useCatalog`, `useDashboardMetrics`).

### Fase 3: Robustecimiento de Datos, Accesibilidad y Seguridad (Mediano Plazo)
1. **Gestión de Errores y Loading**: Implementar un sistema unificado de notificaciones toast y skeletons consistentes en todas las vistas de datos.
2. **Mejoras de Accesibilidad (A11y)**: Añadir `aria-labels` faltantes, implementar gestión de foco (`focus trap`) en modales y asegurar semántica de botones.
3. **Seguridad de Sesión**: Preparar la arquitectura frontend para autenticación basada en cookies HttpOnly y tokens seguros.

### Fase 4: Optimización y Rendimiento (Largo Plazo)
1. **Code Splitting**: Configurar `React.lazy` y `Suspense` en `src/App.tsx` para cargar las páginas bajo demanda.
2. **Diseño Responsivo en Viewports Extreos (360px)**: Revisar desbordamientos en tablas y ajustar el layout mobile de la barra lateral y gráficos.
