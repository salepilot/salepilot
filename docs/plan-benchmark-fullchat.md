# Plan de implementación — Benchmark FullChat

Documento operativo para cerrar, por sesiones, las brechas de mayor valor detectadas en el benchmark
de fullchat.co (2026-11-17). No registra decisiones: solo enlaza.

- **Fuente de verdad:** [`CLAUDE.md`](../CLAUDE.md), [`docs/decisiones.md`](decisiones.md) (secciones 1F y §7), [`api/openapi.yaml`](../api/openapi.yaml) y [`TODO_PANEL.md`](../TODO_PANEL.md).
- **Estado:** `Hecho` · `Parcial` · `Pendiente` · `Bloqueado por contrato`
- **Prioridad:** `P0` valor alto · `P1` valor medio · `P2` backlog

## 1. Resumen

| WS | Brecha | Valor | Esfuerzo | Estado | Prioridad |
|----|--------|-------|----------|--------|-----------|
| WS1 | Citas + confianza en bot/asistente | Alto | Bajo | Parcial | P0 |
| WS4 | Cobro en conversación | Alto | Medio | Pendiente | P0 |
| WS5 | Landing: demo + «IA que no inventa» | Medio | Bajo | Pendiente | P0 |
| WS2 | Pipeline de ventas mínimo | Medio-alto | Medio-alto | Pendiente | P2 |
| WS3 | Bandeja: email + SMS | Medio-bajo | Medio-alto | Pendiente | P2 |

**Criterio de valor:** se copia lo que demuestra valor con el propio producto (confianza del bot y
cerrar la venta desde el chat), no el core de FullChat (omnicanal, telefonía, campañas).

## 2. Workstreams

### WS1 · Citas + confianza (P0)

- **Objetivo:** toda respuesta del bot/asistente muestra «Fuente · confianza N%»; sin fuente no se pinta nada.
- **Hallazgo:** `sources` ya existe en `BotSimulationReply` y se pinta en el simulador, pero el `Message` real y el SSE del asistente no devuelven fuentes ni confianza.
- **Contrato:** añadir `sources[]`/`confidence` a `Message` (`author: bot`) y a los bloques SSE del asistente.
- **Componentes:** crear `SourceChip`/`ConfidenceBadge` en `shared/ui`; mejorar `MessageBubble` y `AssistantLog`; reutilizar `Icon`/`IconButton`; i18n `es-CO`/`en-US`; catálogo `/ui`.
- **Entitlement:** `assistant.citations` (función, Pro+). Costo ≈ 0.
- **Criterios de aceptación:** fuente visible cuando existe; sin fuente no hay bloque; el simulador conserva su `aiSources`; pruebas de `MessageBubble`/asistente.

### WS4 · Cobro en conversación (P0)

- **Objetivo:** generar un enlace de pago de un pedido y ofrecerlo dentro del chat, sin capturar tarjeta.
- **Contrato:** `POST /orders/{id}/payment-link`; el estado se refleja vía `Message.orderEvent.payment_changed` (ya existe).
- **Componentes:** acción «Cobrar» en chat/panel; reutilizar `PaymentCheckoutModal` y `MoneyText mode="exact"`.
- **Entitlement:** `payments.in_chat` (función, Pro+). Costo = comisión pasarela (ya modelada).
- **Criterios de aceptación:** enlace pendiente → pagado reflejado; el bot no confirma ventas; error con `requestId`.

### WS5 · Landing (P0)

- **Objetivo:** demo animada de bandeja con fuente/confianza + bloque «IA que no inventa».
- **Componentes:** mejorar `PlatformPreview`; crear `AiTrustSection`; datos desde `metrics.constants.ts`/`roi.constants.ts`.
- **Criterios de aceptación:** respeta `prefers-reduced-motion`; contraste AA; 360 → 1536 px sin desbordes. Costo 0.

### WS2 · Pipeline de ventas mínimo (P2, fuera del MVP)

- Convierte cada conversación en oportunidad (contacto, intención, señal, próxima acción, estado).
- Patrón nuevo «Pipeline» (se registra en 1F al activarlo). Entitlement `crm.pipeline`.

### WS3 · Bandeja: email + SMS (P2, fuera del MVP)

- Ampliar `Channel.type` a `email`/`sms`; conectores por OAuth/API sin credenciales en el front.
- Entitlements `channels.email` / `channels.sms`. Costo de proveedor al costo (como Meta).

## 3. Entitlements nuevos (se registran en `decisiones.md` §7 al cerrar cada WS)

| Clave | Tipo | Tier | WS |
|-------|------|------|----|
| `assistant.citations` | función | Pro+ | WS1 |
| `payments.in_chat` | función | Pro+ | WS4 |

## 4. Fuera del MVP (documentado, no implementado)

WS2 (`crm.pipeline`), WS3 (`channels.email`/`channels.sms`), campañas outbound, telefonía/PBX/Voice
Bot/IVR y SSO/whitelabel.

## 5. Sesiones

| # | Sesión | WS | Responsable |
|---|--------|----|-------------|
| 47 | Contrato + mocks: fuentes/confianza | WS1 | IA + gente (valida contrato) — Hecho |
| 48 | UI: `SourceChip`/`ConfidenceBadge` + asistente | WS1 | IA |
| 49 | Contrato + UI: cobro en conversación | WS4 | IA + gente |
| 50 | Landing: demo + «IA que no inventa» | WS5 | IA |
