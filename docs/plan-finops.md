# Plan de trabajo: Cloud FinOps y monitoreo de costo y consumo

Fecha: 2026-12-03 · Documento de relevo: sirve para que otra IA o persona continúe sin la conversación original.

Es un plan, no una fuente de decisiones. Cada decisión que se confirme se registra en `docs/backend/decisiones.md` (API) o `docs/decisiones.md` (front y producto).

## 0. Estado (actualizar al terminar cada tarea)

| Fase | Estado |
|---|---|
| 0. Verificación de proveedores | Pendiente |
| 1. Medición propia | Pendiente |
| 2. Tarifas y costos | Pendiente |
| 3. Recolectores externos | Pendiente |
| 4. Presupuestos y alertas | Pendiente |
| 5. Contrato y panel admin | Pendiente |
| 6. Margen por negocio | Pendiente |
| 7. Control de consumo | Pendiente |

Todavía no se ha escrito código de esta funcionalidad.

## 1. Cómo debe trabajar quien continúe

Leer solo `CLAUDE.md`, `apps/api/CLAUDE.md`, `docs/backend/decisiones.md`, `docs/decisiones.md` y este archivo.

- TypeScript estricto. Prohibidos `any`, `@ts-ignore`, `console.log` y las aserciones de tipo (salvo `as const`). Todo input externo con Zod.
- El contrato es `api/openapi.yaml`. Los tipos se generan con `npm run gen:api`; nunca a mano.
- npm, no pnpm. Trabajo directo en `main`, sin ramas ni PR.
- Pruebas y commit solo cuando todo el alcance acordado esté desarrollado. Push solo con autorización expresa.
- Verificación: `npm run typecheck && npm run lint` y `npx vitest run <archivos del cambio>`.
- Al iniciar había cambios sin commit ajenos a este plan en `LandingHeader.tsx`, `src/mocks/handlers.ts`, `useLandingContent.ts`, `PaymentCheckoutModal.tsx` y dos pruebas. No revertirlos ni mezclarlos.

## 2. Puntos de integración comprobados en el código

| Qué | Dónde |
|---|---|
| Fábrica de clientes HTTP por proveedor (`httpFor`) | `apps/api/src/compose.ts:390` |
| Puerto HTTP (`HttpClient`, `UpstreamError`) | `apps/api/src/shared/http/httpClient.ts` |
| Implementación con reintentos | `apps/api/src/infrastructure/http/fetchHttpClient.ts` |
| Modelo de lenguaje (`LlmResponse` ya trae `inputTokens` y `outputTokens`) | `apps/api/src/shared/llm/llmPort.ts`, `infrastructure/llm/geminiAdapter.ts` |
| Tokens por negocio (solo el total) | `apps/api/src/modules/plans/infrastructure/mongoAiUsageStore.ts` |
| Jobs: `jobs.registry.scheduled(nombre, fn)` y `POST /internal/jobs/:name` | `apps/api/src/compose.ts:1415` en adelante |
| Control Plane (permisos con `requireScope`) | `apps/api/src/modules/controlplane/http/routes.ts` |
| Permisos | `packages/auth-rbac/src/permissions.ts`, `matrix.ts`; enum `CpPermission` en el contrato |
| Rutas del admin | `apps/admin/src/app/router/routes.constants.ts` |
| Mocks del admin (ejemplo) | `apps/admin/src/mocks/metricsHandlers.ts` |
| Días en hora de Bogotá (`bogotaDayOf`) | `apps/api/src/modules/controlplane/domain/metrics.ts` |

Ojo: `httpFor` se puede sustituir en pruebas (`overrides.http`). La envoltura de medición debe aplicarse por encima, para que las pruebas también la ejerciten. Confirmar si todos los adaptadores (R2, Meta, transportadoras, facturación) pasan por `httpFor`.

## 3. Inventario de servicios

La columna "Costo real" es una suposición hasta completar la fase 0.

| Servicio | Qué medir | Costo real | Quién paga |
|---|---|---|---|
| Railway | CPU, RAM, salida de red | API de uso | Plataforma |
| MongoDB Atlas | almacenamiento (M0: 512 MB), conexiones, operaciones | API de administración y facturas | Plataforma |
| Cloudflare R2 | GB, operaciones clase A y B | API de analítica | Plataforma |
| Netlify | ancho de banda, minutos de build | API parcial o carga manual | Plataforma |
| Gemini | tokens de entrada y salida por modelo y negocio | medición propia y factura | Plataforma |
| Resend | correos por día y mes | medición propia | Plataforma |
| Meta (WhatsApp, Instagram, Messenger) | mensajes por categoría | API de analítica | Verificar según modelo de conexión |
| Wompi, suscripciones | cobros y comisión | calculado por tarifa | Plataforma |
| GitHub Actions y workflows de Claude | minutos y consumo | API o carga manual | Plataforma |
| Turnstile, Google OAuth | volumen y errores | sin costo esperado | Plataforma |
| Wompi de tienda, Alegra, Siigo, transportadoras | salud y volumen | no es costo de la plataforma | Negocio |
| Dominio | renovación | carga manual | Plataforma |

## 4. Diseño

Módulo `apps/api/src/modules/finops/{domain,application,infrastructure,http}`.

Puertos:

```ts
interface UsageEvent {
  provider: ProviderId;
  metric: UsageMetric; // 'requests' | 'errors' | 'llm_input_tokens' | 'llm_output_tokens' | 'emails' | 'bytes_stored' | ...
  quantity: number;
  tenantId: string | null; // null: consumo de plataforma
  sku: string | null; // por ejemplo, el modelo de lenguaje
  at: Date;
}

interface UsageMeterPort {
  record(event: UsageEvent): void; // no bloquea ni lanza
  flush(): Promise<void>;
}

interface BillingSourcePort {
  provider: ProviderId;
  available(): boolean; // false sin credencial: se muestra "sin dato"
  collect(day: string): Promise<readonly ProviderReading[]>;
}
```

Colecciones: `finops_usage_daily`, `finops_cost_daily`, `finops_prices`, `finops_budgets`, `finops_alerts`, `finops_collector_runs`. Los documentos de plataforma llevan `tenantId: null`; registrar esa excepción a la regla multitenant.

Reglas:
- Cifra **estimada** (consumo × tarifa) y **facturada** (API o factura) siempre separadas y rotuladas. Sin dato nunca es cero.
- Dinero en enteros de micro-USD. COP con TRM configurable y fecha visible.
- El medidor acumula en memoria y vuelca cada 60 s con `$inc`; también vuelca al apagar. Se acepta perder hasta 60 s en una caída abrupta.
- Nunca se guarda URL, cabecera, cuerpo ni dato personal.
- Un fallo del medidor o de un recolector no afecta la petición del negocio ni a los demás recolectores.

## 5. Fases, tareas y criterios

### Fase 0. Verificación
- Confirmar en fuentes oficiales tarifas, APIs de consumo, cuotas y si existe token de solo lectura.
- Confirmar quién paga los mensajes de Meta.
- **Criterio:** cada proveedor tiene enlace oficial y fecha en `docs/backend/decisiones.md`. No citar cifras de memoria.

### Fase 1. Medición propia
- `modules/finops/domain/usage.ts`, `application/ports.ts`, `infrastructure/bufferedUsageMeter.ts`, `infrastructure/mongoUsageStore.ts`, `infrastructure/meteredHttpClient.ts`.
- Envolver `httpFor` en `compose.ts`.
- Registrar tokens de entrada, salida y modelo con su negocio; registrar correos enviados; lectura diaria de tamaño de Mongo (`dbStats`).
- No cambiar el comportamiento de `ai_usage`: gobierna los límites del plan.
- **Criterios:** cada llamada externa suma una petición al proveedor correcto; un error suma en `errors`; si el almacén falla, la petición responde igual; dos volcados no duplican.

### Fase 2. Tarifas y costos
- Tarifas versionadas por vigencia (`validFrom`), con cuota gratuita por métrica.
- Job `finops-daily-cost`; carga manual de facturas y costos fijos.
- **Criterios:** repetir el job da el mismo resultado; cambiar una tarifa no altera días cerrados; el corte de día es el de Bogotá.

### Fase 3. Recolectores externos (necesita tokens)
- Un adaptador de `BillingSourcePort` por proveedor; job `finops-collect`; variables en `config/env.ts` y `apps/api/.env.example`.
- **Criterios:** idempotente por proveedor y día; sin credencial queda "sin dato"; respuestas validadas con Zod; pruebas con servidor simulado en `apps/api/src/testing`.

### Fase 4. Presupuestos y alertas
- Job `finops-evaluate`: umbrales, pronóstico lineal del mes y anomalías; aviso por `MailPort`.
- **Criterios:** una sola alerta por presupuesto, umbral y periodo; los correos respetan un cupo reservado dentro de `OTP_DAILY_BUDGET`.

### Fase 5. Contrato y panel
- Contrato: `GET /cp/finops/overview`, `GET /cp/finops/services`, `GET /cp/finops/tenants`, `GET/PUT /cp/finops/budgets`, `GET /cp/finops/alerts`, `GET/POST /cp/finops/prices`, `GET/POST /cp/finops/invoices`.
- Permisos `finops:read` y `finops:write`; escrituras con auditoría, `Idempotency-Key` y control de concurrencia.
- `apps/admin/src/features/finops`, ruta `/costos`, pestañas en `?tab=`: Resumen, Servicios, Negocios, Presupuestos y alertas, Tarifas y facturas. Mocks MSW.
- Reutilizar `PageHeader`, `StatCard`, `UsageMeter`, `Table`; cifras con `toMetricNumber` o `toMetricCurrency` (comprobar que admite USD con decimales); textos en el catálogo i18n.
- **Criterios:** estados cargando, vacío, error con `requestId`, sin conexión y sin permiso; verificado a 360, 640, 768, 1024, 1280 y 1536 px; claro y oscuro; gráficas con resumen y tabla alternativa.

### Fase 6. Margen por negocio
- Costo atribuido directo más reparto del compartido; ingreso desde la suscripción.
- **Criterio:** atribuido más compartido es igual al total. Nunca se expone en la API del panel de negocios.

### Fase 7. Control de consumo
- Aviso al negocio y topes por entitlement. El servidor decide; nada se apaga sin regla registrada.

Orden: 0, 1, 2, 4, 5, 3, 6, 7. La fase 1 puede empezar sin la 0.

## 6. Valores PROPUESTOS (ajustables)

- Presupuesto mensual: staging 5 USD, beta 40 USD, producción 150 USD.
- Alertas al 50, 80 y 100 %, y cuando el pronóstico supere el presupuesto.
- Anomalía: día mayor que 2 veces la mediana de 7 días, con piso de 1 USD.
- Reparto del costo compartido: por peticiones del negocio.
- Retención del detalle diario: 400 días.

## 7. Seguridad y accesos

- Tokens de facturación de solo lectura, en variables de Railway, nunca en el repositorio, el front ni el chat. Si no hay solo lectura, carga manual.
- No activar el límite duro de Railway en un workspace con producción (decisión 3 del backend).
- Solo la persona dueña crea los tokens: Atlas, Cloudflare, Railway, Netlify, Meta y GitHub.

## 8. Reparto sugerido para otra IA

- **Sin credenciales y aislado:** fase 0 (investigación con fuentes) y las funciones puras de fases 2 y 4 (costo, pronóstico, anomalía) con sus tipos.
- **Requiere el repositorio completo:** fases 1 y 5.
- **Evitar conflictos:** una sola IA edita `compose.ts`, `api/openapi.yaml` y el esquema generado a la vez.

Al entregar, actualizar la tabla de estado y anotar archivos tocados, comandos corridos y resultado.
