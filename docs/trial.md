# Documentación de Prueba Gratuita y Plan Gratuito (Sesión 12B)

## 1. Máquina de Estados de Suscripción (`SubscriptionStatus`)
- `trialing`: Periodo de prueba de máximo 3 días (`trialDays` del plan) y sin prórroga (no existe el endpoint ni el campo en el contrato) activo con todas las funciones Pro habilitadas.
- `active`: Suscripción de pago activa (Pro o Negocios).
- `past_due`: Pago pendiente o tarjeta rechazada; muestra la alerta para actualizar el método de pago.
- `canceled`: Suscripción cancelada que conserva acceso hasta el final del periodo facturado.
- `trial_expired`: Prueba finalizada sin elegir plan; bloquea funciones avanzadas y muestra opciones para elegir plan, continuar gratis o exportar datos.
- `free`: Plan gratuito permanente con límites básicos (500 mensajes/mes, 2 canales, 5 usuarios).

## 2. Mapa de Entitlements
Valores alineados con los mocks (`src/mocks/fixtures/billing.ts`). Los de `ai_tokens` y `bot.simulator.ai` son una **propuesta pendiente de aprobación de negocio** (ver `decisiones.md` sec. 7); el servidor es la fuente de verdad.

| Clave | Tipo | Prueba | Gratuito | Pro | Business |
|---|---|---|---|---|---|
| `messages_month` | límite | 5,000 | 500 | 5,000 | 25,000 |
| `channels` | límite | 5 | 2 | 5 | 20 |
| `seats` | límite | 10 | 5 | 10 | 20 |
| `connectors` | límite | 5 | 1 | 5 | 20 |
| `ai_tokens` | límite | 10,000,000 | 1,000,000 | 10,000,000 | 50,000,000 |
| `channels.instagram` | función | true | false | true | true |
| `bot.simulator` | función | true | false | true | true |
| `bot.simulator.ai` | función | true | false | true | true |
| `analytics.export` | función | true | false | true | true |
| `store.assistant` | función | true | false | true | true |

**Cálculo de `ai_tokens` (supuesto, no medido):** `messages_month` × 2,000 tokens por respuesta del bot. Una prueba del simulador con IA gasta unos 3,000 a 5,000 tokens y no puede usar más del 15 % del cupo (lo aplica el backend). Medir el consumo real las dos primeras semanas y ajustar.

## 3. Textos y Restricciones de UX
- **Sin tarjeta**: Promesa honesta con los días que entrega el servidor (`trialDays`, hoy 3): "3 días de prueba gratis. Sin tarjeta de crédito." Si el servidor no los informa, no se menciona un número.
- **Casilla de términos**: NO premarcada por defecto (cumplimiento normativo y WCAG).
- **Captcha**: No interactivo (sin acertijos, WCAG 2.2 · 3.3.8) con soporte para Cloudflare Turnstile / reCAPTCHA v3.
- **Límites de consumo**: Componente unificado `LimitMeter` con aviso preventivo al 80% y estado informado al 100% (garantizando que no se pierden mensajes entrantes de clientes).
- **Pasarela de pagos**: Checkout alojado (`hosted_redirect`) con lista blanca de dominios seguros (previene open redirect y elimina campos de tarjeta en el front).

- **Aviso de fin de prueba**: un día antes del vencimiento (correo + aviso fijo dentro de la app, no se puede cerrar) y el último día. Antes de eso el aviso se puede cerrar. Los correos los envía el backend.

## 4. Embudo de Eventos de Analítica
- `signup_started` -> `signup_completed` -> `email_verified` -> `onboarding_step_completed` -> `activation_reached`
- `trial_banner_viewed`, `upgrade_cta_clicked`, `checkout_started`, `plan_changed`, `trial_expired_viewed`, `trial_cancelled`
*Nota: Sanitización automática estricta que excluye correo, teléfonos, nombres y contenido de mensajes por diseño.*

## 5. Pasos para Conectar el Backend Real
1. Configurar la URL base de API en las variables de entorno de producción (`VITE_API_BASE_URL`).
2. Configurar las credenciales de la pasarela de pagos alojada (Wompi / Stripe / Mercado Pago) en el backend.
3. Asegurar las cabeceras CORS y cookies `HttpOnly` para el intercambio de tokens de sesión y refresh tokens.
