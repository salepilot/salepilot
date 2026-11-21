# Arquitectura objetivo (Fase 2)

Se construye sobre lo que ya existe (monolito modular + front por features); no se reconstruye nada. Diagnóstico en `audit-report.md`; tareas en `refactoring-roadmap.md`. Los patrones de pantalla viven en `docs/decisiones.md` §1F y los de API en `docs/backend/decisiones.md`; aquí no se repiten.

## 1. Vista general

```
Navegador ── front (src/: panel + tienda + landing, por host) ──┐
Navegador ── apps/admin (control plane) ────────────────────────┤  contrato único
                                                                 ▼  api/openapi.yaml → packages/contract
                                            apps/api (Fastify, monolito modular)
                                            modules/<dominio>/{domain→application→infrastructure, http}
                                                                 │
                                   MongoDB (tenantId en todo)   │   adaptadores: pasarela, Meta, Google, S3
```

- Dependencias permitidas: `app → features → shared` (front); `http → application → domain` y `infrastructure → application/domain` (backend); `apps/* → packages/*`. Nunca al revés, nunca `front ↔ api` salvo por el contrato.
- Un módulo no importa los internos de otro: se comunican por puertos (interfaces en `application/ports.ts`) cableados en `compose.ts`.

## 2. Dominios y responsabilidades

| Dominio | Módulo backend | Responsabilidad | Front |
|---|---|---|---|
| Identidad y acceso | `auth` | Sesión, credenciales, passkeys, membresías | `features/auth` |
| Equipo y permisos | `team` + `packages/auth-rbac` | Roles, invitaciones, permisos | `features/team` |
| Suscripción y entitlements | `plans` | Plan, estado, límites, guardas 402 | `shared/entitlements`, `features/billing` |
| Pagos | `payments` | Pasarela, webhooks, conciliación | `features/billing` |
| Catálogo | `catalog` | Productos, variantes, stock | `features/orders` (catálogo) |
| Venta | `cart`, `orders` | Carrito, checkout, pedidos | `features/storefront`, `features/orders` |
| Tienda | `store` | Configuración, apariencia, publicación | `features/store-settings` |
| Conversación y bot | `conversations`, `bot`, `contacts` | Chats, bot, contactos | `features/{conversations,bot,contacts,assistant}` |
| Canales | `channels` | Adaptadores Meta/Google, tokens, sincronización | `features/channels` |
| Plataforma | `controlplane` | Operación de tenants por el equipo | `apps/admin` |

## 3. Multi-tenant

- `tenantId` sale del token (panel) o del host (tienda), nunca del body.
- **Decisión**: aislamiento estructural con un envoltorio `tenantCollection(tenantId)` que inyecta el filtro en toda lectura/escritura; las colecciones globales (usuarios, trabajos, limitador) se declaran en una lista cerrada. Complementado por una prueba de aislamiento por módulo y una guarda que prohíba `db.collection()` directo en `modules/*/infrastructure`.
- Cachés y claves de cliente con el negocio en la clave (carrito `store_cart_id:<slug>`); trabajos programados reciben `tenantId` explícito; archivos bajo prefijo del tenant.

## 4. Suscripciones y entitlements

- Una sola fuente: `plans` decide acceso. Los demás módulos llaman a las guardas (`requireFeature`, `requireLimit`, `requireActiveTrial`) y reciben 402 con `code`.
- Front: `shared/entitlements` refleja (`Gate`, `LimitMeter`, `UpgradePrompt`); ningún componente compara el plan por literal. El contrato expone capacidades, no nombres de plan (p. ej. modo de cambio de plan).
- Estado de suscripción, plan, límites, permisos de usuario y configuración de negocio permanecen como conceptos separados.

## 5. Integraciones

- Cada proveedor entra por un adaptador en `modules/channels/infrastructure` (o `payments`), con capa anticorrupción que traduce a tipos propios; el dominio nunca ve el formato externo.
- Webhooks: firma sobre cuerpo crudo, idempotencia por id de evento, respuesta rápida y proceso por trabajo con reintentos acotados y registro; tokens con expiración y renovación; reconciliación programada.
- Una falla externa degrada solo su canal (circuito abierto + estado de salud visible en `features/health`).

## 6. Estrategia de pruebas

- Unitarias de dominio puro; integración HTTP por módulo con Mongo en memoria (`testing/harness.ts`); contrato por deriva de tipos en CI; e2e Playwright para flujos críticos.
- Obligatorias por módulo: aislamiento cross-tenant, permisos por rol, guardas de plan, idempotencia de pagos/webhooks.
- La cobertura de CI mide `src/features`, `src/shared/lib`, `apps/*` y `packages/*`.

## 7. Seguridad y operación

- Ya vigente: argon2id, JWT asimétrico, refresh rotado, rate limit persistente, sin PII en logs.
- A cerrar: `npm audit` y Lighthouse en CI, entornos (staging/prod) y despliegue automatizado con rollback, trazas y registro centralizado, copia de seguridad y recuperación de Mongo. Se registran como P3 y no bloquean el resto.

## 8. Instrucciones (jerarquía)

1. `CLAUDE.md` raíz (reglas globales) → 2. este documento → 3. `apps/api/CLAUDE.md` y `apps/admin/CLAUDE.md` (por superficie) → 4. `docs/decisiones.md` y `docs/backend/decisiones.md` (única fuente de decisiones de cada área) → 5. convenciones en `docs/`. Una instrucción específica no contradice a una general sin justificación registrada en la fuente de decisiones.
