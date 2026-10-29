# Guía por sesiones: front del panel de bots de ventas (React + TypeScript)

Cada sesión sigue siempre el mismo ciclo de cuatro pasos:

1. **Gente:** lo que las personas deben preparar o decidir *antes* de abrir la IA.
2. **Prompt de la sesión:** lo que se pega en la IA (una conversación nueva por sesión).
3. **Prompt de verificación:** "Ahora revisa esto y esto y esto para ver si terminamos la sesión".
4. **Puerta de salida:** revisión corta de las personas. Si todo está en SÍ, se pega el **prompt de cierre** y se pasa a la siguiente sesión.

**Alcance:** solo front. Ya hay páginas construidas: la IA las audita, refactoriza y completa; no las reescribe desde cero. El backend se simula con OpenAPI + mocks y se conecta después. El front tiene **dos superficies**: el **panel de administración** (sesiones 3 a 13 y 14 a 18) y la **tienda con asistente de ventas** (sesiones 7B y 12C a 12F), que siguen el **Estándar UX/UI de comercio** descrito más abajo.
**Stack asumido:** React, TypeScript estricto, Vite, React Router, TanStack Query, React Hook Form + Zod, openapi-typescript + openapi-fetch, MSW, Vitest + Testing Library, Playwright. Si ya usas otras librerías (Redux, Axios, Formik…), anótalo en la Sesión 0 y la IA las respetará.

> Esta guía contiene prompts, no código ejecutado. La IA ejecuta los comandos en tu entorno; cada verificación pide evidencia (comando o archivo) para que no sea solo una afirmación.

> **Versión 2 (auditada, 22-10-2026).** Cambios respecto a la versión 1:
> - La **plantilla de calidad común** vive ahora en `CLAUDE.md` (antes solo estaba dentro del prompt de la Sesión 8 y las demás sesiones no la veían).
> - **i18n, regla de textos literales y puerto de analítica** se montan al inicio (sesiones 2 y 7B), no en la 13: las pantallas se escriben con claves desde el primer día.
> - **Checkout:** la clave de idempotencia se liga al checkout (recargar ya no duplica pedidos) y se separan el estado del pedido y el del pago (contra entrega, PSE pendiente…).
> - **HTML del catálogo:** un único componente `SafeHtml` autorizado; `dangerouslySetInnerHTML` sigue prohibido en todo lo demás.
> - **Asistente:** canal de tiempo real público por conversación para el traspaso a asesor de invitados.
> - **Seguridad:** CSP con `frame-src` para el captcha, `img-src` restringido, Trusted Types, token del pedido fuera de la URL compartible y `Referrer-Policy`.
> - **Legal Colombia:** precio total con impuestos, derecho de retracto, plazo de entrega informado antes de pagar, datos del vendedor y canal de atención en la tienda (validar con asesor legal).
> - **Arquitectura:** SPA/SSR, separar panel y tienda en apps distintas y dominios propios por negocio pasan a ser decisiones bloqueantes de la Sesión 0.
> - **Accesibilidad:** captcha no interactivo (WCAG 2.2 · 3.3.8) y alternativa con botones al deslizar (2.5.7).
> - **Proceso:** verificación en conversación nueva para las sesiones críticas (5, 7, 12E y 15); decisiones por sesión para evitar conflictos entre ramas; la 12C ya no depende de la 12B.
> - **Formato único de prompts:** los prompts del panel (sesiones 8 a 12B) están ahora en el mismo formato de diez secciones que la tienda (objetivo, contexto, flujo afectado, componentes, comportamiento, estados, responsive, accesibilidad, restricciones y criterios de aceptación). La 12B depende también de la 7B (puerto de analítica).
> - Correcciones menores: conteo de secciones de la Sesión 1, regla de `as` por ESLint, CSV con tabulador y retorno de carro, borradores del chat solo en memoria, la Sesión 8 no duplica el medidor de consumo, la Sesión 13 lee todas las notas previas.

## Índice

| # | Sesión | Responsable | Modelo sugerido | Consumo relativo |
|---|---|---|---|---|
| 0 | Preparación | Gente | n/a | ninguno |
| 1 | Auditoría del front existente | IA + gente | Opus 5.5 | medio |
| 2 | Estructura, TypeScript y entorno | IA | Sonnet 5.5 | medio |
| 3 | Identidad visual y sistema de diseño | Mixto | Sonnet 5.5 | medio |
| 4 | Shell, navegación y rutas | IA | Sonnet 5.5 | bajo |
| 5 | Contrato OpenAPI y cliente | Mixto (la gente valida) | Opus 5.5 | medio |
| 6 | Datos y mocks | IA | Sonnet 5.5 | medio |
| 7 | Sesión segura y tiempo real | IA + gente | Opus 5.5 | medio |
| 7B | Kit de UI de comercio (Atomic Design) | Mixto | Sonnet 5.5 | medio |
| 8 | Login y dashboard | IA | Sonnet 5.5 | medio |
| 9 | Conversaciones | IA + gente | Opus 5.5 | alto |
| 10 | Pedidos y contactos | IA | Sonnet 5.5 | medio |
| 11 | Bot y canales | IA | Sonnet 5.5 | medio |
| 12 | Equipo y plan | IA | Haiku 5.5 o Sonnet 5.5 | bajo |
| 12B | Prueba gratuita (trial) y plan gratuito | Mixto (la gente decide las reglas de negocio) | Opus 5.5 | medio-alto |
| 12C | Tienda: inicio, categorías, búsqueda y filtros | IA + gente | Sonnet 5.5 | medio |
| 12D | Tienda: ficha de producto y carrito | IA + gente | Sonnet 5.5 | medio |
| 12E | Tienda: checkout y confirmación del pedido | IA + gente | Opus 5.5 | alto |
| 12F | Asistente conversacional de ventas en la tienda | IA + gente | Opus 5.5 | alto |
| 13 | Textos, formatos y rendimiento | IA + gente | Sonnet 5.5 | medio |
| 14 | Accesibilidad | Mixto | Sonnet 5.5 | bajo |
| 15 | Seguridad del front | IA + gente | Opus 5.5 | medio |
| 16 | Pruebas | IA | Sonnet 5.5 | alto |
| 17 | Despliegue y CI/CD | Mixto | Sonnet 5.5 | medio |
| 18 | Revisión final y salida a producción | IA independiente + gente | Opus 5.5 (conversación nueva) | medio |

Los niveles de consumo son relativos, no mediciones. Las sesiones 8 a 12 son independientes entre sí: puedes abrirlas en paralelo en ramas distintas. La **12B** toca registro, sesión, plan y varias pantallas: hazla después de la 12 y no en paralelo con ella. El contrato y los mocks del trial y de la tienda se preparan antes, en las sesiones 5 y 6. La **7B** (kit de comercio) va antes de las sesiones 12C a 12F, que se hacen en orden (12C → 12D → 12E → 12F) porque cada una usa lo que construyó la anterior. La **12C** depende solo de la 7B (no de la 12B): la tienda puede avanzar en paralelo con el panel. La **12F** sí necesita la 12B (el asistente se habilita por entitlement).

## Reglas para gastar menos tokens
- Una sesión = una conversación nueva con un solo objetivo.
- El contexto vive en archivos: cada sesión lee solo `CLAUDE.md`, `docs/decisiones.md` y `docs/sesiones/<N-1>.md`.
- Indica siempre qué carpetas puede tocar la IA y pídele que no explore fuera de ellas.
- Plan de 5 líneas antes de codificar (evita rehacer trabajo).
- Los comandos se ejecutan mostrando solo los errores (últimas 40 líneas), no los registros completos.
- Lo manual (marca, validar el contrato, lector de pantalla, secretos, aprobar producción) lo hace la gente.
- **Ramas paralelas:** cada sesión anota sus decisiones nuevas en su propia nota `docs/sesiones/<N>.md`; `docs/decisiones.md` solo se actualiza al fusionar la rama a la principal (así las sesiones 8 a 12 y la tienda no chocan en el mismo archivo).
- **Verificación independiente en sesiones críticas (5, 7, 12E y 15):** el prompt de verificación se pega en una **conversación nueva** que no vio escribir el código (la IA no se califica a sí misma). En las demás sesiones basta la misma conversación.

---

## Estándar UX/UI de comercio (obligatorio en todos los prompts de la tienda y del Design System)

Es el estándar del proyecto y se resume también en `CLAUDE.md` para que la IA lo lea en cada sesión.

**1. Base.** UX de e-commerce (navegación, catálogo, búsqueda, filtros, ficha, carrito y checkout), diseño centrado en la conversión (jerarquía visual que facilite comprar y reduzca fricción), mobile first, comercio conversacional, Atomic Design, design tokens y WCAG 2.2 AA. El **Baymard Institute** es la referencia de principios de usabilidad de e-commerce. No se copian diseños de terceros: se aplican los principios a una identidad visual propia.
> Regla práctica: la IA no cita cifras ni estudios de Baymard (ni de nadie) de memoria. Aplica los principios; si hace falta un dato concreto, lo trae la gente desde la fuente (parte de la investigación de Baymard es de pago).

**2. Flujo de compra.** Inicio → Descubrimiento de productos → Categoría o búsqueda → Ficha de producto → Carrito → Checkout → Confirmación. Se llega a los productos por categorías, búsqueda, filtros y recomendaciones del asistente. **La compra tradicional funciona sin el bot**: nadie está obligado a conversar para comprar.

**3. Prioridades de usabilidad.** Navegación predecible; búsqueda visible; filtros que correspondan a los atributos reales del catálogo; información de producto clara; precios, gastos adicionales y condiciones transparentes; disponibilidad y plazos de entrega visibles; variantes fáciles de elegir; carrito editable sin perder el progreso; checkout con el menor número razonable de pasos y compra como invitado; validación contextual; errores que permitan recuperarse; confirmación explícita de acciones relevantes; prevención de compras accidentales y duplicadas; estados vacíos, de carga y de error cuidados.

**4. Ética de conversión.** Prohibidos los patrones engañosos, los cargos ocultos, la urgencia artificial y las opciones preseleccionadas que perjudiquen a quien compra. La conversión se mejora con buena experiencia, información transparente y menos fricción real.

**5. Asistente de IA.** Facilita la compra sin competir visualmente con la tienda ni tapar botones o información esencial. Recomienda solo productos del **catálogo real**, muestra tarjetas con precio e imagen, compara, explica diferencias, ayuda con variantes, consulta el carrito, orienta en el checkout y pasa a un asesor humano cuando corresponde. **Añade al carrito solo mediante acciones explícitas de la persona.** No inventa productos, precios, disponibilidad, descuentos ni políticas. **El backend valida las operaciones de compra y el bot no confirma una venta hasta que el sistema la confirme.**

**6. Sistema visual.** Design System con paleta y colores semánticos, tipografía, escala de espaciado, puntos de ruptura, radios, bordes, sombras, botones, campos, tarjetas, iconografía y estados (hover, focus, disabled, loading, success, error). Diseño limpio y profesional, sin saturar, sin abusar de animaciones o sombras ni decoración que distraiga. **No se inventan colores de marca definitivos si ya existe una identidad visual.**

**7. Cómo se redacta cada prompt de pantalla o funcionalidad de la tienda.**
Antes de redactarlo: (1) identificar el flujo de compra afectado; (2) consultar los componentes y patrones existentes; (3) reutilizar el Design System; (4) especificar estados de carga, error, éxito y sin datos; (5) definir el comportamiento responsive; (6) indicar requisitos de accesibilidad; (7) describir interacciones y resultados esperados; (8) fijar criterios de aceptación verificables; (9) no duplicar componentes ni introducir librerías visuales incompatibles; (10) no inventar funcionalidades fuera del alcance del producto.
Cada prompt incluye: **objetivo, contexto, flujo afectado, componentes afectados, comportamiento esperado, estados, responsive, accesibilidad, restricciones técnicas y criterios de aceptación.**

**8. Requisitos legales de comercio electrónico en Colombia (validar con asesor legal).** Se tratan como requisitos, no como decisiones de diseño:
- **Precio total con impuestos:** el precio que se muestra incluye todos los impuestos, costos y gastos que la persona debe pagar; los costos que dependen de la dirección (envío) se muestran antes de confirmar la compra.
- **Derecho de retracto:** se informa en la ficha, en el checkout y en la confirmación, con el procedimiento para ejercerlo. Los plazos y condiciones vigentes (Ley 1480 de 2011, modificada por la Ley 2439 de 2024) los aporta la gente desde la fuente oficial; la IA no los escribe de memoria.
- **Plazo de entrega** aceptado por la persona e informado **antes** de pagar; si un producto deja de estar disponible, se avisa de inmediato para que decida si continúa.
- **Datos del vendedor** visibles (razón social, NIT, dirección, teléfono y correo de atención) y un **canal de atención/PQR** de fácil acceso en la misma tienda.
- **Datos personales** (Ley 1581 de 2012): aviso de privacidad y autorización expresa, no premarcada, en el checkout y en el asistente.
- Términos, políticas de envío, devoluciones, garantía y reversión de pagos enlazados desde el pie de página y el checkout.

**Alcance de esta regla.** Los principios de comercio (puntos 1 a 6 y 8) se aplican por completo a las sesiones 3, 7B y 12C a 12F. El formato de diez secciones del punto 7 se usa en **todos** los prompts de pantalla, también en los del panel de administración (sesiones 8 a 12B); en el panel, "flujo de compra afectado" se lee como "flujo afectado" (el recorrido operativo de la pantalla).

**Decisiones de la gente que este estándar deja abiertas** (se anotan en la Sesión 0 y **bloquean** la Sesión 2, porque cambian la estructura del repositorio):
- **SPA o SSR para la tienda.** Si las fichas deben posicionar en buscadores, una SPA con Vite no basta: la tienda se hace con un framework con renderizado en servidor y la estructura de la Sesión 2 se aplica dentro de esa app.
- **App aparte o sección del mismo front.** Recomendación: un monorepo con dos apps (`apps/admin` y `apps/store`) y paquetes compartidos (`packages/ui`, `packages/commerce`, `packages/api`). Así se separan bundles, CSP y superficie de ataque: el código del panel nunca se descarga en la tienda pública.
- **Dominios por negocio:** subdominio (`negocio.tudominio.co`) o dominio propio del cliente (requiere emisión automática de certificados TLS y enrutamiento por dominio en el despliegue).
- **Tema visual por negocio** y si la tienda ya existe y qué parte se conserva.

---

## Plantillas que se usan en todas las sesiones

### `CLAUDE.md` (créalo en la Sesión 0; el agente lo lee solo)

```
# Panel de bots de ventas (front)
- Solo front. React + TypeScript estricto + Vite. Backend simulado con OpenAPI + MSW.
- Páginas existentes: NO reescribir desde cero; auditar, refactorizar y completar.
- Mobile first (360 px). Clean code y SOLID: la UI depende de puertos, no de fetch/SSE.
- Arquitectura por features: app → features → shared. Una feature no importa de otra.
- Prohibido any, @ts-ignore, console.log y dangerouslySetInnerHTML (única excepción: SafeHtml, abajo).
- Tipos de API generados desde api/openapi.yaml; nunca a mano.
- Access token solo en memoria. Sin secretos en el front. Todo input externo con Zod.
- Estados siempre: cargando, vacío, error, sin conexión, sin permiso.
- Plan y prueba gratuita: el servidor es la fuente de verdad (suscripción y entitlements). El front
  solo refleja y guía; nunca decide el acceso con el reloj del cliente. Ocultar o bloquear en la UI
  es experiencia, no seguridad. Nunca se capturan datos de tarjeta en el front.
- Estándar UX/UI de comercio: flujo Inicio → Descubrimiento → Categoría/Búsqueda → Ficha → Carrito →
  Checkout → Confirmación; la compra tradicional funciona sin el bot; Atomic Design y design tokens;
  Baymard como referencia de principios (no citar cifras de memoria); sin patrones engañosos, cargos
  ocultos, urgencia artificial ni opciones preseleccionadas que perjudiquen; el bot recomienda solo del
  catálogo real, añade al carrito solo por acción explícita, el backend valida y el bot no confirma
  ventas; no inventar colores de marca si ya hay identidad visual.
- Todo prompt de pantalla o funcionalidad (tienda y panel) incluye: objetivo, contexto, flujo afectado,
  componentes afectados, comportamiento esperado, estados (carga, error, éxito, sin datos), responsive,
  accesibilidad, restricciones técnicas y criterios de aceptación verificables. Reutiliza el Design
  System; sin duplicar componentes ni añadir librerías visuales.
- WCAG 2.2 AA. Textos en español (es-CO) SIEMPRE desde el catálogo i18n (shared/i18n), nunca literales;
  formatos con Intl (COP sin decimales: maximumFractionDigits 0; America/Bogota).
- Plantilla de calidad común (toda pantalla): skeleton al cargar con dimensiones finales, estado vacío
  con acción sugerida, error con reintento y requestId visible, sin conexión, sin permiso, foco al <h1>
  y título por ruta, usable a 360 px, formularios con RHF + Zod y mensajes de error claros en español.
- HTML de terceros (descripciones del catálogo): solo con el componente SafeHtml de shared/ui (lista
  blanca de etiquetas); es la ÚNICA excepción a la prohibición de dangerouslySetInnerHTML.
- Aserciones de tipo: prohibidas salvo "as const" (regla @typescript-eslint/consistent-type-assertions).
- Estilos: sin <style> ni atributos style en HTML; se permite asignar estilos por CSSOM (prop style de
  React, element.style.setProperty) solo para valores calculados (virtualización, variables de tema).
- Almacenamiento del navegador: solo ids opacos (cartId, checkoutId y su clave de idempotencia,
  conversationId) con caducidad;
  nunca datos personales, borradores de mensajes, tokens, entitlements ni estado de suscripción.
- Legal Colombia en la tienda: precio total con impuestos, retracto, plazo de entrega antes de pagar,
  datos del vendedor y canal de atención; textos legales los aporta la gente, la IA no los inventa.
- Antes de cambiar código: plan en 5 líneas y decisiones abiertas.
- Verificación: npm run typecheck && npm run lint && npm test (mostrar solo errores).
- Contexto: leer solo CLAUDE.md, docs/decisiones.md y la última docs/sesiones/NN.md.
```

### Prompt de cierre (se pega SOLO cuando la verificación está toda en SÍ y la gente aprobó)

```
Cierra la sesión <N>. Escribe docs/sesiones/<N>.md (máx. 25 líneas) con: qué se hizo,
archivos clave, decisiones tomadas, deuda pendiente, comandos para verificar y lo que debe
saber la siguiente sesión. Al final de esa nota, una sección "Decisiones nuevas" (una línea por
decisión: fecha, decisión, motivo). Si esta rama NO es paralela a otras, cópialas también a
docs/decisiones.md; si es paralela, se consolidan al fusionar. No modifiques nada más.
```

### Formato de respuesta que exigen todos los prompts de verificación

```
Tabla: Punto | ¿Cumple? (SÍ/NO) | Evidencia (comando ejecutado o archivo:línea)
```

---

# Sesión 0: Preparación

**Responsable:** gente. No se usa IA.

### 1. Gente
- [ ] Crear una rama de trabajo (por ejemplo `refactor/front-base`) y confirmar que el repositorio compila hoy.
- [ ] Confirmar acceso al registro de paquetes (npm) en el entorno donde se trabajará.
- [ ] Decidir qué librerías actuales se conservan (estado, formularios, HTTP, estilos) y cuáles se adoptan de la guía. Anotarlo en `docs/decisiones.md`.
- [ ] Crear `CLAUDE.md` con la plantilla de arriba, y las carpetas `docs/` y `docs/sesiones/`.
- [ ] Reunir los insumos de diseño: logo, paleta, tipografías, capturas de las páginas existentes.
- [ ] Listar las páginas que ya existen y cuáles faltan.
- [ ] Decidir el **modelo de prueba gratuita / plan gratuito** (tabla de decisiones de la Sesión 12B). Se decide ahora porque afecta al contrato (sesión 5), a los mocks (sesión 6) y a la sesión 12B.
- [ ] Anotar si ya existe algo de registro, planes, límites o prueba gratuita en el front actual.
- [ ] Decidir sobre la **tienda** (estándar UX/UI de comercio): ¿ya existe y qué se conserva? ¿es una app aparte o una sección del mismo front? ¿SPA o renderizado en servidor (SSR) por posicionamiento y carga inicial? (si la mayoría de las visitas llegan por enlaces de WhatsApp o códigos QR, una SPA puede bastar; si importa el posicionamiento en buscadores, conviene evaluar SSR antes de seguir). ¿Cada negocio tendrá su propio tema visual?
- [ ] Reunir 2 o 3 catálogos reales de ejemplo (categorías, atributos, variantes, rangos de precio) para que filtros y fichas se diseñen con datos verdaderos.
- [ ] **Decisión bloqueante de arquitectura:** una app o dos (recomendado: monorepo con `apps/admin` y `apps/store`), SPA o SSR para la tienda, y subdominios o dominios propios por negocio. Anotarlo en `docs/decisiones.md` antes de la Sesión 2.
- [ ] Listar los **métodos de pago reales** (tarjeta y PSE por pasarela, billeteras, efectivo en corresponsal, contra entrega, transferencia). Los que no usan página de pago alojada cambian el flujo de confirmación.
- [ ] Reunir la **información legal de la tienda** por negocio: razón social, NIT, dirección, canal de atención/PQR, políticas de envío, devoluciones, garantía, retracto y reversión de pagos, y el aviso de privacidad. Validarla con un asesor legal.
- [ ] Elegir el proveedor de **captcha no interactivo** (sin acertijos, por accesibilidad) y anotar sus dominios exactos para la CSP.

### 2. Prompt de la sesión
No aplica.

### 3. Verificación
No aplica.

### 4. Puerta de salida
- [ ] `CLAUDE.md`, `docs/decisiones.md` y `docs/sesiones/` existen en la rama.
- [ ] El proyecto instala y compila antes de empezar (línea base).
- [ ] Lista de páginas existentes guardada en `docs/decisiones.md`.
- [ ] Decisiones de arquitectura (una o dos apps, SPA o SSR, dominios por negocio) anotadas.

---

# Sesión 1: Auditoría del front existente

**Responsable:** IA + gente · **Modelo:** Opus 5.5 · **Depende de:** Sesión 0 · **Alcance de la IA:** lectura de todo el repo; solo escribe en `docs/`.

### 1. Gente
- [ ] Tener a mano la lista de páginas existentes y cualquier problema que ya conozcan (para comparar con lo que encuentre la IA).
- [ ] Decidir quién revisará el informe y en cuánto tiempo (esta decisión orienta todas las sesiones).

### 2. Prompt de la sesión

```
Sesión 1: auditoría del front existente.
Lee CLAUDE.md y docs/decisiones.md. Puedes leer todo el repositorio, pero SOLO escribir
en docs/. NO modifiques código en esta sesión.
Resume tu plan en 5 líneas antes de empezar.

Entrega docs/auditoria-front.md con:
1. Inventario: páginas/rutas, componentes, hooks, servicios, librerías y versiones.
2. Estado de TypeScript: configuración, cantidad de `any`, `as` y `@ts-ignore`, errores de typecheck.
3. Duplicación: componentes casi iguales, estilos repetidos, lógica copiada entre páginas.
4. Acoplamientos: componentes que hacen fetch directo, mezclan lógica con vista,
   archivos de más de 200 líneas, props drilling.
5. Datos: cómo se consume la API hoy, manejo de errores, caché, estados de carga.
6. Accesibilidad: problemas visibles (contraste, labels, foco, semántica).
7. Seguridad: dónde se guarda el token, uso de localStorage, dangerouslySetInnerHTML,
   URLs o claves en el código, resultado de npm audit.
8. Rendimiento: tamaño del bundle, code splitting, imágenes sin optimizar.
9. Responsive: páginas que fallan a 360 px.
10. Por cada página, una tabla: qué tiene, qué le falta (según las especificaciones de las
    sesiones 8 a 12), esfuerzo estimado (S/M/L).
11. Registro, prueba gratuita, planes y límites: documenta qué existe hoy en el front (pantallas,
    componentes, llamadas, textos) o indica expresamente que no existe nada.
12. Tienda: si existe, documenta el flujo de compra actual (Inicio → Descubrimiento → Categoría o
    búsqueda → Ficha → Carrito → Checkout → Confirmación), pantalla por pantalla, y evalúalo contra el
    Estándar UX/UI de comercio de la guía: búsqueda visible, filtros reales, precios y costos
    adicionales transparentes, carrito editable, compra como invitado, validación contextual,
    prevención de duplicados, patrones engañosos, accesibilidad y comportamiento a 360 px. Si no
    existe, indícalo. No cites cifras de Baymard de memoria.
Termina con un plan priorizado de refactor. Cada hallazgo cita archivo y línea.
Al ejecutar comandos, muéstrame solo los errores.
```

### 3. Prompt de verificación

```
Ahora revisa esto para saber si terminamos la sesión 1. Responde con la tabla
Punto | ¿Cumple? | Evidencia. Si algún punto es NO, corrígelo y vuelve a verificar.
No digas que terminamos hasta que todos sean SÍ.
1. docs/auditoria-front.md existe y tiene las 12 secciones.
2. Todas las rutas definidas en el router aparecen en el informe (lista ambas y compáralas).
3. Cada hallazgo cita archivo y línea.
4. Los conteos de any/as/@ts-ignore se obtuvieron con un comando (muéstralo).
5. El resultado de npm audit está incluido.
6. Hay tabla por página con "tiene / falta / esfuerzo".
7. Hay plan priorizado de refactor con orden y dependencias.
8. `git status` muestra cambios únicamente dentro de docs/ (ningún código modificado).
9. El informe documenta qué existe de registro, prueba gratuita, planes y límites (o dice que no existe nada).
10. El informe documenta el flujo de compra de la tienda pantalla por pantalla (o dice que no existe) y lo evalúa contra el estándar, sin cifras de Baymard citadas de memoria.
```

### 4. Puerta de salida (gente)
- [ ] Leyeron el informe completo y corrigieron prioridades.
- [ ] Confirmaron qué se conserva tal cual y qué se refactoriza.
- [ ] No faltan páginas que ustedes sabían que existían.
→ Todo en SÍ: pegar el **prompt de cierre** con N = 1.

---

# Sesión 2: Estructura, TypeScript y entorno

**Responsable:** IA · **Modelo:** Sonnet 5.5 · **Depende de:** Sesión 1 · **Alcance:** `src/`, `package.json`, configuración raíz.

### 1. Gente
- [ ] Haber revisado `docs/auditoria-front.md` y decidido el orden de migración.
- [ ] Tener la rama limpia (sin cambios sin confirmar).
- [ ] Definir el nombre de los alias de importación si no quieren los de la guía (`@/app`, `@/features`, `@/shared`).

### 2. Prompt de la sesión

```
Sesión 2: estructura por features, TypeScript estricto, i18n base y entorno.
Lee solo CLAUDE.md, docs/decisiones.md, docs/sesiones/1.md y docs/auditoria-front.md.
Decisión de arquitectura de la Sesión 0: <una app | monorepo apps/admin + apps/store; SPA | SSR>.
Si es monorepo, aplica la estructura de abajo dentro de cada app y mueve shared/ui, shared/commerce,
shared/api, shared/i18n y shared/analytics a paquetes compartidos (packages/*); la tienda no puede
importar nada del panel.
Puedes tocar solo: src/, package.json, tsconfig*, configuración de ESLint/Prettier/Vite,
.husky y .env.example. No explores fuera de ellas.
Resume tu plan en 5 líneas y señala decisiones abiertas antes de codificar.

PARTE A: Estructura (sin cambiar comportamiento)
src/
  app/        (providers, router, layouts, manejo global de errores)
  features/   (auth, dashboard, conversations, orders, contacts, bot, channels, team, billing, onboarding,
                storefront, assistant)
                cada una: api/ hooks/ components/ pages/ model/ index.ts (API pública)
  shared/     (ui/ con atoms, molecules, organisms, templates y commerce/; api/, lib/, hooks/, config/,
                realtime/, i18n/, entitlements/, analytics/, captcha/, commerce/ para catálogo, carrito y
                modelos de comercio que usan tanto storefront como assistant sin importarse entre sí)
  mocks/      (handlers MSW, base de datos en memoria, fixtures)
  test/       (setup y utilidades de render)
- Mueve archivos con `git mv` para conservar el historial.
- Cada feature expone solo lo necesario desde su index.ts.
- Configura eslint-plugin-boundaries (o dependency-cruiser) para que el build FALLE si una
  feature importa de otra o si shared importa de features.
- Alias de importación en tsconfig y Vite.
- Una página = un archivo pequeño que compone componentes; la lógica va en hooks.
- i18n desde ya: shared/i18n con catálogo es-CO tipado (las claves faltantes rompen el typecheck),
  helpers de formato con Intl (COP sin decimales, America/Bogota, plurales) y regla de lint que
  prohíba textos de interfaz literales en componentes (por ejemplo i18next/no-literal-string). Los
  textos de las páginas existentes se extraen al catálogo en esta sesión o se listan como deuda con
  la regla en modo advertencia SOLO para esos archivos; todo archivo nuevo la cumple en modo error.

PARTE B: Calidad automática
- tsconfig con strict, noUncheckedIndexedAccess, exactOptionalPropertyTypes, noImplicitOverride.
- ESLint (flat config) con typescript-eslint strict, react-hooks, jsx-a11y, import/order, y
  reglas que prohíban any, console.log, dangerouslySetInnerHTML (excepto en shared/ui/SafeHtml) y
  aserciones de tipo distintas de "as const" (@typescript-eslint/consistent-type-assertions).
- Prettier, Husky + lint-staged (lint, typecheck y tests relacionados).
- Scripts: dev, build, preview, typecheck, lint, test, test:e2e, gen:api, audit.
- shared/config/env.ts valida import.meta.env con Zod al arrancar y falla con mensaje claro.
  Variables: VITE_API_BASE_URL (por defecto /api/v1), VITE_API_MOCKING (true|false),
  VITE_APP_ENV. Ninguna variable puede contener secretos (todo VITE_* es público).
- Corrige los errores que aparezcan SIN silenciarlos.
Muéstrame solo los errores al ejecutar comandos.
```

### 3. Prompt de verificación

```
Ahora revisa esto para saber si terminamos la sesión 2. Responde con la tabla
Punto | ¿Cumple? | Evidencia. Si algún punto es NO, corrígelo y vuelve a verificar.
1. La estructura de carpetas coincide con la definida (muestra el árbol de src/ a 3 niveles).
2. Los archivos se movieron con git mv (muestra `git log --follow` de un archivo movido).
3. Cada feature tiene index.ts y no hay imports entre features (muestra la salida de la regla de límites).
4. Prueba de la regla: crea un import ilegal entre dos features, muestra que el lint falla y reviértelo.
5. tsconfig tiene strict, noUncheckedIndexedAccess, exactOptionalPropertyTypes y noImplicitOverride.
6. `grep` de `any` y `@ts-ignore` en src/ devuelve 0, y la regla consistent-type-assertions está activa sin excepciones (muestra los comandos y el resultado; no uses grep de "as ", que también encuentra `as const` e imports).
7. env.ts valida con Zod: arranca la app sin VITE_API_BASE_URL válido y muestra el error claro, luego restáuralo.
8. Existen los scripts dev, build, preview, typecheck, lint, test, test:e2e, gen:api y audit.
9. Husky y lint-staged están configurados (haz un commit de prueba con un error de lint y muestra que lo bloquea).
10. `npm run typecheck && npm run lint && npm test && npm run build` terminan en verde.
11. Cada ruta existente de la Sesión 1 sigue cargando (lista rutas y resultado).
12. Existe shared/i18n con catálogo es-CO tipado: una clave inexistente rompe el typecheck (demuéstralo y revierte).
13. La regla de textos literales falla en un archivo nuevo con un texto escrito a mano (demuéstralo y revierte); los archivos pendientes de extraer están listados como deuda.
14. Si se decidió monorepo: la tienda no puede importar del panel (prueba de la regla de límites).
```

### 4. Puerta de salida (gente)
- [ ] Abrieron la app y navegaron las páginas principales: se ve y funciona igual que antes.
- [ ] Revisaron el diff por muestreo (tres movimientos de archivos al azar).
- [ ] No hay librerías añadidas que no hayan aprobado.
→ Todo en SÍ: **prompt de cierre** con N = 2.

---

# Sesión 3: Identidad visual y sistema de diseño

**Responsable:** mixto · **Modelo:** Sonnet 5.5 · **Depende de:** Sesión 2 · **Alcance:** `src/shared/ui`, estilos globales y migración de estilos en páginas.

### 1. Gente (obligatorio antes del prompt)
- [ ] Definir marca: colores primario y de acento, tipografía, tono y logo (o dar referencias).
- [ ] Entregar los tokens como archivo (JSON o CSS) si ya existen; si no, aprobar una propuesta de la IA en el prompt.
- [ ] Decidir si el tema oscuro entra en esta primera versión.
- [ ] Reunir capturas de pantallas que les gustan como referencia.

### 2. Prompt de la sesión

```
Sesión 3: sistema de diseño mobile first.
Lee solo CLAUDE.md, docs/decisiones.md, docs/sesiones/2.md y los insumos de diseño que
adjunto: <ruta del archivo de tokens / marca / capturas>.
Puedes tocar solo: src/shared/ui, src/shared/lib, estilos globales y los estilos de las
páginas existentes para migrarlos. Resume tu plan en 5 líneas antes de codificar.

1. Design tokens (variables CSS): colores semánticos (primary, surface, text, border,
   success, warning, danger, info), escala tipográfica, espaciado, radios, sombras, z-index.
   Tema claro y oscuro (prefers-color-scheme + selector manual persistido).
2. Componentes base accesibles y tipados: Button (variantes y tamaños), IconButton, Input,
   Textarea, Select, Checkbox, Switch, Badge, Avatar, Card, Tabs, Dialog (usa <dialog> nativo:
   trampa de foco y Esc, compatible con una CSP estricta), Sheet inferior para móvil,
   Tooltip, Toast (aria-live), Skeleton, Spinner, EmptyState, ErrorState, Pagination/LoadMore,
   FormField (label + ayuda + error enlazados con aria-describedby).
3. Mobile first: objetivos táctiles de 44x44 px, tipografía legible sin zoom, sin scroll
   horizontal, safe-area en iOS, uso de dvh.
4. Foco visible en todo, contraste AA, prefers-reduced-motion respetado.
5. Página interna /ui (solo en desarrollo) que muestra cada componente en todos sus estados.
6. Reemplaza en las páginas existentes los estilos duplicados por estos componentes y lista
   qué páginas migraste.
7. Organiza shared/ui por niveles de Atomic Design: atoms, molecules, organisms y templates, y deja
   preparada la carpeta shared/ui/commerce con la misma organización (se llena en la Sesión 7B).
   Cada componente documenta su responsabilidad, props, estados (hover, focus, disabled, loading,
   success, error), comportamiento y accesibilidad en la página /ui.
8. Tokens ampliados: puntos de ruptura, dimensiones de contenedor, y tokens de estado para cada
   componente interactivo. No inventes colores de marca definitivos si ya existe una identidad visual:
   usa la entregada por la gente. Si la tienda tendrá tema por negocio, define qué tokens puede
   cambiar cada tenant (solo colores, tipografía permitida y logo) y cómo se validan (solo valores
   seguros, por ejemplo colores hexadecimales y URL https permitidas); el resto del sistema no cambia.
Ninguna librería debe inyectar <style> o scripts en línea (la CSP será estricta). Asignar estilos
por CSSOM (prop style de React, element.style.setProperty) sí está permitido para valores calculados,
como el tema por negocio con variables CSS.
Muéstrame solo los errores al ejecutar comandos.
```

### 3. Prompt de verificación

```
Ahora revisa esto para saber si terminamos la sesión 3. Tabla Punto | ¿Cumple? | Evidencia.
Si algún punto es NO, corrígelo y vuelve a verificar.
1. Existen tokens para color, tipografía, espaciado, radios, sombras y z-index, y no hay
   colores hexadecimales fuera de los tokens (muestra el grep).
2. El tema claro y el oscuro funcionan y el manual persiste (describe la prueba).
3. Existen todos los componentes listados y cada uno está tipado sin any.
4. Dialog usa <dialog> nativo; ninguna dependencia inyecta <style> en tiempo de ejecución (muestra la comprobación).
5. La página /ui existe, solo en desarrollo, y muestra estados (normal, hover, foco, deshabilitado, error).
6. Ejecuta axe sobre /ui: cero violaciones (muestra el resultado).
7. Todos los botones y controles principales miden >= 44x44 px en móvil (muestra cómo lo verificaste).
8. Sin scroll horizontal a 360 px en /ui.
9. Foco visible en cada control (verifica con teclado).
10. prefers-reduced-motion desactiva las animaciones (muestra la regla).
11. Lista de las páginas migradas y búsqueda de estilos duplicados restantes (resultado).
12. shared/ui está organizado en atoms, molecules, organisms y templates, existe shared/ui/commerce vacía y la página /ui documenta responsabilidad, props, estados, comportamiento y accesibilidad de cada componente.
13. Los tokens incluyen puntos de ruptura y estados; no se inventaron colores de marca (muestra de dónde salen). Si hay tema por tenant, solo se pueden cambiar los tokens permitidos y un valor no válido se rechaza (test).
14. typecheck, lint, test y build en verde.
```

### 4. Puerta de salida (gente)
- [ ] Abrieron `/ui` en un celular real o en el modo móvil del navegador y aprobaron la apariencia.
- [ ] La marca (colores, tipografía) es la acordada.
- [ ] Probaron el tema oscuro y el foco con la tecla Tab.
→ Todo en SÍ: **prompt de cierre** con N = 3.

---

# Sesión 4: Shell, navegación y rutas

**Responsable:** IA · **Modelo:** Sonnet 5.5 · **Depende de:** Sesión 3 · **Alcance:** `src/app`, layouts y rutas.

### 1. Gente
- [ ] Definir los elementos del menú y su orden (Inicio, Chats, Pedidos, Contactos, Bot, Canales, Equipo, Plan) y cuáles van en "Más" en móvil.
- [ ] Definir qué rol ve cada sección (owner, admin, agent, viewer).
- [ ] Redactar los textos de las páginas 403, 404 y sin conexión (o aceptar los de la IA).

### 2. Prompt de la sesión

```
Sesión 4: shell de la aplicación, navegación y rutas.
Lee solo CLAUDE.md, docs/decisiones.md y docs/sesiones/3.md.
Puedes tocar solo: src/app y los layouts. Resume tu plan en 5 líneas antes de codificar.

- Móvil: barra de navegación inferior (Inicio, Chats, Pedidos, Más) y cabecera simple.
  Escritorio (>=1024 px): barra lateral colapsable + cabecera con selector de tema y menú de usuario.
  Menú y roles según: <pega aquí el menú y los roles decididos>.
- Rutas con React Router y lazy loading por feature (React.lazy + Suspense con Skeleton).
- Guards: RequireAuth y RequireRole (owner, admin, agent, viewer) con redirección y mensaje claros.
- ErrorBoundary por ruta y global; páginas 404, 403 y sin conexión.
- Enlace "Saltar al contenido", landmarks (header, nav, main), título del documento por ruta
  y foco al <h1> en cada cambio de ruta.
- Filtros y paginación en la URL (useSearchParams) para poder compartir y recargar.
- Los guards ocultan la navegación, pero recuerda que ocultar no es autorizar: la API decidirá.
- Reserva en el layout una franja superior para banners de estado de cuenta (prueba, límite de
  uso, pago pendiente) que no tape el contenido ni el foco, y declara las rutas públicas
  /signup, /verify-email y /forgot-password y la ruta protegida /onboarding (las pantallas se
  construyen en las sesiones 8 y 12B; aquí solo quedan las rutas con una pantalla provisional).
Muéstrame solo los errores al ejecutar comandos.
```

### 3. Prompt de verificación

```
Ahora revisa esto para saber si terminamos la sesión 4. Tabla Punto | ¿Cumple? | Evidencia.
Si algún punto es NO, corrígelo y vuelve a verificar.
1. En móvil hay barra inferior y en >=1024 px barra lateral colapsable (describe la comprobación).
2. `npm run build` genera chunks separados por feature (muestra los nombres y tamaños).
3. RequireAuth redirige sin sesión y RequireRole muestra 403 con un rol insuficiente (tests).
4. Existen ErrorBoundary global y por ruta; provoca un error en una página y muestra que no tumba el resto.
5. Existen las páginas 404, 403 y sin conexión.
6. El enlace "Saltar al contenido" funciona con teclado y existen los landmarks header, nav y main.
7. Cada ruta cambia el título del documento y mueve el foco al <h1>.
8. Los filtros de al menos una lista viven en la URL y sobreviven a recargar.
9. Navegación completa solo con teclado (describe el recorrido).
10. Existe la franja superior para banners de estado de cuenta y no tapa contenido ni foco (prueba con un banner de ejemplo).
11. Las rutas /signup, /verify-email, /forgot-password (públicas) y /onboarding (protegida) existen con pantalla provisional.
12. Tests de navegación y guards en verde; typecheck, lint y build en verde.
```

### 4. Puerta de salida (gente)
- [ ] Recorrieron el menú en móvil y escritorio.
- [ ] Entraron con cada rol de prueba y vieron solo lo que corresponde.
- [ ] Provocaron un 404 y un error de red y los mensajes son claros.
→ Todo en SÍ: **prompt de cierre** con N = 4.

---

# Sesión 5: Contrato OpenAPI y cliente tipado (sesión crítica)

**Responsable:** mixto (la gente valida) · **Modelo:** Opus 5.5 · **Depende de:** Sesión 4 · **Alcance:** `api/`, `src/shared/api`.

### 1. Gente (obligatorio)
- [ ] Revisar con quien conoce el negocio los estados de conversación, pedido y pago, y los nombres de los campos.
- [ ] Confirmar roles y permisos por operación.
- [ ] Confirmar moneda (COP en centavos) y zona horaria.
- [ ] Llevar la tabla de decisiones del trial (Sesión 12B) ya completada: estados de suscripción, duración, límites por plan y qué pasa al vencer. El contrato se escribe con esas reglas.
- [ ] Llevar los catálogos reales de ejemplo (atributos, variantes, categorías), los métodos de entrega y de pago, la cobertura geográfica y las políticas comerciales (envíos, devoluciones, garantía): el contrato de la tienda se escribe con esos datos, no con supuestos.
- [ ] Decidir quién validará el contrato antes de seguir: este archivo será la especificación del backend.

### 2. Prompt de la sesión

```
Sesión 5: contrato OpenAPI como fuente de verdad y cliente tipado.
Lee solo CLAUDE.md, docs/decisiones.md, docs/sesiones/4.md y docs/auditoria-front.md.
Puedes tocar solo: api/, src/shared/api y los hooks o servicios que hacen fetch (para quitarlos).
Resume tu plan en 5 líneas y señala decisiones abiertas antes de codificar.
Estados y reglas de negocio confirmados por la gente: <pega aquí>.

PARTE A: api/openapi.yaml (OpenAPI 3.1, base /api/v1). Revisa primero qué datos usan las
páginas existentes. Debe cubrir:
- Auth: POST /auth/login, POST /auth/refresh (cookie httpOnly), POST /auth/logout, GET /auth/me.
- Conversaciones: GET /conversations (filtros status, assignee, q; cursor),
  GET /conversations/{id}, GET /conversations/{id}/messages, POST /conversations/{id}/messages,
  POST /conversations/{id}/take, POST /conversations/{id}/release, POST /conversations/{id}/close.
- Contactos: GET /contacts, GET /contacts/{id}.
- Pedidos: GET /orders (filtros), GET /orders/{id}.
- Bot: GET /bot-config, PUT /bot-config.
- Canales e integraciones: GET /channels, PATCH /channels/{id}, GET /integrations, PATCH /integrations/{id}.
- Equipo: GET /team/members, POST /team/invitations, PATCH /team/members/{id}, DELETE /team/members/{id}.
- Métricas: GET /metrics/summary?range=7d|30d|90d (KPI con valor actual y del periodo anterior, y serie diaria).
- Plan, consumo y prueba gratuita (reglas acordadas por la gente: <pega la tabla de decisiones>):
  - GET /billing/plans: catálogo de planes (free, pro, business) con precio en COP (centavos),
    límites, funciones incluidas y trialDays.
  - GET /billing/subscription: { plan, status (trialing | active | past_due | canceled |
    trial_expired | free), trialEndsAt, currentPeriodEnd, cancelAtPeriodEnd, gracePeriodEndsAt,
    dataRetentionEndsAt, trialExtensionAvailable, serverTime }.
  - GET /billing/entitlements: { features: {clave: boolean}, limits: {métrica: número},
    usage: {métrica: número} }. Es lo que el front usa para mostrar o bloquear; el backend aplica.
  - GET /billing/usage: consumo por día y por métrica.
  - POST /billing/trial/extension-requests: solicitar extensión (una vez).
  - POST /billing/checkout-sessions: devuelve { url } del pago alojado por la pasarela.
  - POST /billing/portal-sessions: devuelve { url } del portal de facturación.
  - POST /billing/subscription/cancel y POST /billing/subscription/reactivate.
- Registro y activación:
  - POST /auth/signup { companyName, fullName, email, password, acceptedTerms, captchaToken }
    con respuesta neutral si el correo ya existe; POST /auth/verify-email { token };
    POST /auth/resend-verification; POST /auth/forgot-password; POST /auth/reset-password.
  - GET /onboarding/progress y PATCH /onboarding/steps/{id}: checklist de activación
    (conectar canal, sincronizar catálogo, configurar bot, probar el simulador, invitar a un
    compañero, primera conversación atendida) con estado y fecha de cada paso.
- Tienda (superficie pública, sin sesión de administración; el negocio se resuelve por el dominio):
  - GET /store/config: negocio, logo, moneda, tema permitido (solo tokens seguros), políticas
    resumidas (envíos, devoluciones, garantía, retracto), datos legales del vendedor (razón social,
    NIT, dirección, teléfono y correo de atención), enlace al canal de PQR, URL de términos y aviso
    de privacidad, y bandera assistant.enabled.
  - GET /store/categories: árbol de categorías con slug y conteo.
  - GET /store/products?q&category&sort&filters&cursor: lista paginada con facets reales del
    catálogo (cada filtro con sus valores y conteos, y rango de precio); GET /store/products/{slug}:
    ficha con imágenes (con texto alternativo), descripción, especificaciones, variantes y sus
    atributos, precio total con impuestos incluidos y precio anterior solo si es real, desglose de impuestos,
    disponibilidad, plazo de entrega estimado y productos relacionados;
    GET /store/search/suggestions?q: sugerencias de productos y categorías.
  - Carrito: POST /store/carts (devuelve un cartId opaco y no adivinable), GET /store/carts/{id},
    POST /store/carts/{id}/items, PATCH y DELETE /store/carts/{id}/items/{itemId}. La respuesta
    incluye líneas, subtotal, impuestos, total y avisos (stock o precio cambiado).
  - Checkout: POST /store/checkouts { cartId }, PATCH /store/checkouts/{id} (contacto, dirección,
    método de entrega, método de pago; el servidor guarda el borrador),
    GET /store/checkouts/{id}/delivery-options (costo y plazo por opción) y
    GET /store/checkouts/{id}/payment-methods (cada método con kind: hosted_redirect |
    cash_on_delivery | bank_transfer | cash_voucher), POST /store/checkouts/{id}/complete con
    cabecera Idempotency-Key. Completar es idempotente POR CHECKOUT: si el checkout ya está
    completado, la respuesta devuelve el MISMO pedido (200, no un pedido nuevo), aunque la clave sea
    distinta. Devuelve el pedido y, solo para hosted_redirect, la URL de pago alojado; para los demás
    métodos, las instrucciones de pago.
  - Pedido: dos estados SEPARADOS: orderStatus (pending_confirmation | confirmed | cancelled | …) y
    paymentStatus (pending | authorized | paid | failed | refunded | not_required_yet para contra
    entrega). Un pedido contra entrega puede estar confirmado y sin pagar.
    POST /store/orders/{id}/access-sessions { orderAccessToken } intercambia el token de un solo
    pedido (que llega en el retorno de la pasarela o en el correo) por una sesión corta en cookie
    httpOnly; GET /store/orders/{id} usa esa sesión. El token nunca queda en la URL compartible.
  - Asistente: POST /store/assistant/messages { conversationId?, text, context: { productId?, cartId? } }
    con respuesta en streaming (SSE) formada por BLOQUES tipados: text, product_refs (solo ids de
    producto: el front hidrata precio, imagen y disponibilidad desde el catálogo real),
    comparison (ids + atributos a comparar), variant_prompt, quick_replies, cart_summary_request y
    handoff_notice. No existe ningún bloque con el que el asistente declare una compra confirmada:
    el estado del pedido solo sale de GET /store/orders/{id}. POST /store/assistant/handoff para
    pedir un asesor. Tiempo real PÚBLICO para la tienda (sin JWT del panel): la primera respuesta del
    asistente entrega un conversationToken de alcance único (solo esa conversación, con caducidad) y
    GET /store/assistant/conversations/{id}/events (text/event-stream) lo usa para recibir
    assistant.message, agent.joined, agent.message y handoff.updated.
- Tiempo real: GET /events (text/event-stream) con tipos message.created,
  conversation.updated, handoff.requested, order.created, payment.confirmed y
  subscription.updated.
Reglas del contrato:
- Ids siempre string. Fechas ISO 8601 en UTC. Dinero como entero en centavos + moneda (COP).
- Paginación uniforme { items, nextCursor }, cursor opaco.
- Error estándar { code, message, details?, requestId } con los mismos códigos en todos los
  endpoints (401, 402, 403, 404, 409, 422, 429, 500) y ejemplos. El 402 se usa cuando hace falta
  mejorar el plan y trae un code específico: plan_limit_reached, trial_expired o
  feature_not_in_plan, con la métrica o la función afectada en details.
  Errores de compra: 409 con code out_of_stock, price_changed y delivery_unavailable (con los datos
  actualizados en details); 422 para validaciones de formulario indicando el campo; los endpoints
  que crean o completan pedidos aceptan la cabecera Idempotency-Key y repetir la misma clave no
  duplica el pedido.
- securitySchemes: bearer JWT. Cada operación declara los roles permitidos en x-roles.
- Ejemplos realistas (nombres colombianos, teléfonos +57, COP).
- Valida con Redocly CLI o Spectral con reglas estrictas, y agrégalo a CI.

PARTE B: cliente generado
- Script gen:api que genere src/shared/api/schema.d.ts con openapi-typescript.
- shared/api/client.ts con openapi-fetch y middlewares: Authorization desde memoria,
  cabecera X-Requested-With, credentials 'include' solo para /auth/*, y normalización de errores
  a una clase ApiError con code, status, requestId y un mensaje seguro para mostrar.
- CI falla si schema.d.ts no coincide con openapi.yaml (gen:api + git diff --exit-code).
- Elimina TODO fetch/axios suelto de páginas y componentes.
Muéstrame solo los errores al ejecutar comandos.
```

### 3. Prompt de verificación

```
Eres un revisor independiente en una conversación nueva: no escribiste este código. Lee solo
CLAUDE.md, la nota de la sesión anterior, el prompt de esta sesión (te lo pego) y el diff de la rama
(git diff <rama base>...HEAD). No te fíes de afirmaciones: cada SÍ necesita evidencia ejecutada por ti.
Ahora revisa esto para saber si terminamos la sesión 5. Tabla Punto | ¿Cumple? | Evidencia.
Si algún punto es NO, corrígelo y vuelve a verificar.
1. api/openapi.yaml pasa el linter sin advertencias (muestra el comando y la salida).
2. Hay una tabla "página existente → endpoints que usa" y ninguna página queda sin endpoints.
3. Todos los endpoints de la lista existen en el contrato (lista operationId y compárala).
4. Ids son string, fechas ISO 8601 UTC, dinero en centavos con moneda (muestra ejemplos del contrato).
5. Todas las listas usan { items, nextCursor }.
6. Error estándar y códigos 401, 402, 403, 404, 409, 422, 429, 500 definidos con ejemplos; el 402 distingue plan_limit_reached, trial_expired y feature_not_in_plan.
6b. Existen los endpoints de plan, suscripción, entitlements, extensión de prueba, checkout, portal, cancelar/reactivar, registro, verificación de correo, recuperación de contraseña y onboarding, y el evento subscription.updated. Los 6 estados de suscripción están definidos como enumeración (trialing, active, past_due, canceled, trial_expired, free) y las respuestas incluyen serverTime.
6c. Existen los endpoints de la tienda (config, categorías, productos con facets, ficha, sugerencias, carrito, checkout con Idempotency-Key, pedido con token público y asistente con streaming y bloques tipados). Ningún bloque del asistente permite declarar una compra confirmada, y product_refs trae solo ids. Los errores out_of_stock, price_changed y delivery_unavailable están definidos con ejemplos. Los facets del contrato salen de los catálogos reales entregados por la gente (muestra la correspondencia).
6d. Completar un checkout ya completado devuelve el mismo pedido aunque cambie la Idempotency-Key; el pedido tiene orderStatus y paymentStatus separados; los métodos de pago declaran su kind (incluido contra entrega); existe el intercambio del token del pedido por sesión; existe el stream público de eventos del asistente con conversationToken; GET /store/config trae datos legales del vendedor y políticas (muestra los fragmentos del contrato).
7. Cada operación tiene x-roles y ejemplos realistas.
8. gen:api genera schema.d.ts sin errores y el cliente compila.
9. Demostración: cambia el tipo de un campo en el OpenAPI, regenera y muestra que el typecheck falla
   donde se usa mal; luego revierte.
10. CI incluye lint del contrato y la comprobación de diff de los tipos generados.
11. `grep` de fetch( y axios fuera de shared/api devuelve 0.
12. typecheck, lint, test y build en verde.
```

### 4. Puerta de salida (gente, obligatoria)
- [ ] Una persona de negocio revisó nombres de campos, estados y roles del contrato.
- [ ] Una persona técnica revisó paginación, errores y seguridad del contrato.
- [ ] El contrato queda marcado como "versión 0.1 acordada" en `docs/decisiones.md`.
→ Todo en SÍ: **prompt de cierre** con N = 5.

---

# Sesión 6: Datos y mocks

**Responsable:** IA · **Modelo:** Sonnet 5.5 · **Depende de:** Sesión 5 · **Alcance:** `src/features/*/api`, `src/mocks`.

### 1. Gente
- [ ] Aportar datos de ejemplo realistas si los tienen (nombres de productos, rangos de precios, textos de conversaciones).
- [ ] Definir cuántos registros y qué casos borde quieren ver (conversación sin leer, pedido cancelado, pago fallido).

### 2. Prompt de la sesión

```
Sesión 6: capa de datos con TanStack Query y mocks con MSW.
Lee solo CLAUDE.md, docs/decisiones.md, docs/sesiones/5.md y api/openapi.yaml.
No leas el código de las páginas salvo cuando necesites cambiar su consumo de datos.
Puedes tocar solo: src/features/*/api, src/shared/api, src/mocks y src/test.
Resume tu plan en 5 líneas antes de codificar.

PARTE A: datos
Por feature, en features/<x>/api:
- queryKeys.ts (fábrica de claves tipadas).
- Hooks useXList (useInfiniteQuery con cursor), useX (detalle) y mutaciones useXMutation.
- staleTime razonable por tipo de dato; retry solo en errores 5xx o de red (nunca en 4xx);
  invalidación precisa tras cada mutación; actualizaciones optimistas con rollback donde mejore
  la experiencia (enviar mensaje, tomar/soltar conversación, activar/desactivar canal).
- Un mapper por feature convierte DTO de la API → modelo de vista (fechas a Date, dinero a
  objeto Money). Las páginas SOLO ven el modelo de vista.
- Manejo global de errores: 401 → un intento de refresh; 403 → pantalla sin permiso;
  429 → toast con espera; 5xx → ErrorState con reintento y requestId visible.
- Sin useEffect para traer datos.

PARTE B: mocks
- Base de datos en memoria con fixtures coherentes (2 tenants, 40 contactos, 60 conversaciones
  con mensajes, 50 pedidos, equipo de 5 personas, canales e integraciones).
- Handlers para TODOS los endpoints del OpenAPI, tipados con schema.d.ts, que respeten
  filtros, paginación por cursor, validación (422), permisos por rol (403) y errores simulados
  (500 y 429 activables con un parámetro o un panel de desarrollo). Latencia configurable.
- Arranque condicionado por VITE_API_MOCKING=true; con false, el código de mocks NO entra al bundle.
- Los mismos handlers sirven en el navegador (service worker) y en tests (servidor Node).
- Un script que valide cada respuesta mock contra el OpenAPI.
- Simulación del ciclo de vida de la cuenta (indispensable para probar el trial): un panel de
  desarrollo (solo con mocks) que permita cambiar el estado de la suscripción a trialing (día 1,
  día 8, día 11, último día), trial_expired, free, past_due y canceled; el consumo al 80 % y al 100 %
  de cada métrica; una función bloqueada por plan; y un reloj del servidor simulado (serverTime)
  distinto del reloj del navegador. Los handlers de /billing/* y /onboarding/* leen ese estado y
  emiten el evento subscription.updated al cambiarlo. Las operaciones bloqueadas devuelven 402 con
  el code correcto.
- Registro con correo duplicado (respuesta neutral), enlace de verificación vencido y un captcha
  simulado que pueda fallar.
- Tienda: catálogo de al menos 120 productos con imágenes de ejemplo (locales o generadas, sin
  marcas ni fotos de terceros), categorías en árbol, variantes (talla, color u otras según los
  catálogos reales), productos sin stock, con precio anterior real y sin él, y facets calculados
  sobre los datos; búsqueda con sugerencias y resultados vacíos; carrito con cartId opaco que
  recalcula totales y devuelve avisos; checkout con borrador, opciones de entrega y pago y
  Idempotency-Key (repetir la clave devuelve el mismo pedido); escenarios activables desde el panel
  de desarrollo: stock agotado durante el checkout, precio cambiado, dirección sin cobertura, pago
  rechazado, pago pendiente, timeout, pago contra entrega (pedido confirmado y pago pendiente) y
  recarga en el último paso (completar dos veces el mismo checkout devuelve el mismo pedido);
  asistente simulado que emite bloques tipados con streaming, incluida una respuesta "no lo sé", un
  traspaso a asesor y mensajes del asesor por el stream público con conversationToken.
Casos borde adicionales pedidos por la gente: <pega aquí>.
Muéstrame solo los errores al ejecutar comandos.
```

### 3. Prompt de verificación

```
Ahora revisa esto para saber si terminamos la sesión 6. Tabla Punto | ¿Cumple? | Evidencia.
Si algún punto es NO, corrígelo y vuelve a verificar.
1. Cada feature tiene queryKeys.ts, hooks de lista, detalle y mutaciones.
2. Las listas usan useInfiniteQuery con cursor (muestra un ejemplo).
3. Las páginas no importan DTOs: solo modelos de vista (muestra un grep de imports de schema.d.ts en pages/).
4. Hay mappers con tests (fechas a Date, dinero a Money).
5. Pruebas con MSW para: éxito, error 4xx sin reintento, error 5xx con reintento, paginación y rollback optimista.
6. Manejo global: 401 con un solo refresh, 403, 429 y 5xx probados.
7. No quedan useEffect que traigan datos (muestra el grep).
8. El número de handlers coincide con el número de operaciones del OpenAPI (muestra ambas cifras).
9. El script de validación de respuestas mock contra el OpenAPI pasa.
10. `npm run build` con VITE_API_MOCKING=false no contiene "msw" en el bundle (muestra el comando).
11. Con VITE_API_MOCKING=true toda página existente carga datos y se puede navegar.
12. El panel de desarrollo cambia la cuenta entre trialing (día 1, 8, 11 y último día), trial_expired,
    free, past_due y canceled, y entre consumo 80 % y 100 %; el reloj simulado del servidor difiere del
    navegador (muestra la prueba). El panel NO entra al bundle de producción.
13. Los endpoints de billing y onboarding devuelven 402 con el code correcto cuando la cuenta lo exige (tests).
13b. Los mocks de la tienda cubren catálogo (>= 120 productos), facets coherentes con los datos, carrito, checkout con idempotencia (la misma Idempotency-Key devuelve el mismo pedido, test), los escenarios de error activables (stock, precio, cobertura, pago rechazado, pendiente, timeout) y el asistente con bloques tipados y streaming (tests).
14. typecheck, lint, test y build en verde.
```

### 4. Puerta de salida (gente)
- [ ] Navegaron toda la app solo con mocks y los datos se sienten creíbles.
- [ ] Probaron los errores simulados (500 y 429) y los mensajes son entendibles.
- [ ] Ningún dato real ni personal quedó en los fixtures.
→ Todo en SÍ: **prompt de cierre** con N = 6.

---

# Sesión 7: Sesión segura y tiempo real

**Responsable:** IA + gente · **Modelo:** Opus 5.5 · **Depende de:** Sesión 6 · **Alcance:** `src/features/auth`, `src/shared/realtime`, `src/shared/api`.

### 1. Gente
- [ ] Acordar con quien hará el backend: el refresh token irá en cookie httpOnly + Secure + SameSite y el access token solo en memoria.
- [ ] Definir el tiempo de inactividad antes de cerrar sesión y el aviso previo.
- [ ] Definir los roles y qué permisos tiene cada uno (matriz).

### 2. Prompt de la sesión

```
Sesión 7: autenticación segura y tiempo real.
Lee solo CLAUDE.md, docs/decisiones.md, docs/sesiones/6.md y api/openapi.yaml.
Puedes tocar solo: src/features/auth, src/shared/api, src/shared/realtime, src/app (providers) y tests.
Resume tu plan en 5 líneas y señala decisiones abiertas antes de codificar.

PARTE A: features/auth
- Access token solo en memoria (nunca localStorage, sessionStorage ni cookies legibles).
- Refresh token en cookie httpOnly + Secure + SameSite (lo fija el backend; el front solo
  llama a /auth/refresh con credentials).
- Al arrancar: un intento de /auth/refresh para restaurar sesión; mientras tanto, splash.
- Refresh "single-flight": si varias peticiones reciben 401 a la vez, se hace un solo refresh y
  las demás esperan y se reintentan una vez.
- Logout limpia la caché de React Query, el estado en memoria y cierra el canal de tiempo real.
- Logout sincronizado entre pestañas (BroadcastChannel).
- Expiración por inactividad configurable (<tiempo>) con aviso previo.
- Multi-tenant en el cliente: la caché se vacía al cambiar de tenant o de usuario; el tenant
  viene del token/sesión, nunca de un parámetro editable.
- Contexto de permisos (can('orders:read')) según esta matriz: <pega la matriz>.
  Ocultar no es autorizar: la API decide, la UI respeta el rol.

PARTE B: shared/realtime
- Puerto RealtimeClient { connect(), disconnect(), subscribe(type, handler), status }.
- Adaptador SseRealtimeClient (fetch-event-source con Authorization, reconexión con backoff
  exponencial y jitter, reanuda con Last-Event-ID).
- Adaptador MockRealtimeClient para mocks (emite mensajes y pedidos simulados).
- Se inyecta por contexto; la UI no sabe cuál adaptador usa.
- Hook useRealtimeSync que traduce eventos a actualizaciones de caché de React Query
  (insertar mensaje, actualizar conversación, marcar no leído) sin refetch innecesario.
- Indicador discreto de estado de conexión y banner "reconectando…".
- Pausa la conexión cuando la pestaña está oculta mucho tiempo y reconcilia al volver.
Muéstrame solo los errores al ejecutar comandos.
```

### 3. Prompt de verificación

```
Eres un revisor independiente en una conversación nueva: no escribiste este código. Lee solo
CLAUDE.md, la nota de la sesión anterior, el prompt de esta sesión (te lo pego) y el diff de la rama
(git diff <rama base>...HEAD). No te fíes de afirmaciones: cada SÍ necesita evidencia ejecutada por ti.
Ahora revisa esto para saber si terminamos la sesión 7. Tabla Punto | ¿Cumple? | Evidencia.
Si algún punto es NO, corrígelo y vuelve a verificar.
1. `grep` de localStorage, sessionStorage, document.cookie y indexedDB en src/ no muestra tokens almacenados.
2. El access token vive solo en memoria (muestra dónde y cómo se guarda).
3. Test del single-flight: 5 peticiones simultáneas con 401 producen UN solo refresh.
4. Test: tras un refresh fallido se limpia la sesión y se redirige al login.
5. Test: logout limpia la caché de React Query y cierra el canal de tiempo real.
6. Test: logout en una pestaña cierra la sesión en las otras (BroadcastChannel).
7. Test: al cambiar de tenant o usuario no queda ningún dato del anterior en caché.
8. La expiración por inactividad avisa y cierra (test con temporizadores falsos).
9. can() implementa la matriz acordada y hay tests por rol.
10. RealtimeClient es un puerto con dos adaptadores (SSE y Mock) y la UI importa solo el puerto.
11. Test de reconexión con backoff, jitter y Last-Event-ID.
12. Test: un evento message.created actualiza la caché sin refetch.
13. El indicador de conexión y el banner "reconectando…" aparecen en el estado correcto.
14. typecheck, lint, test y build en verde.
```

### 4. Puerta de salida (gente, obligatoria)
- [ ] Una persona técnica leyó a mano el código de manejo del token, el refresh y la limpieza de caché.
- [ ] Probaron iniciar sesión con dos usuarios de tenants distintos y no se mezcló ningún dato.
- [ ] Probaron cortar la red y volver: la app se reconecta sin recargar.
→ Todo en SÍ: **prompt de cierre** con N = 7.

---

# Sesión 7B: Kit de UI de comercio (Atomic Design) y datos de catálogo y carrito

**Responsable:** mixto · **Modelo:** Sonnet 5.5 · **Depende de:** Sesiones 3, 5, 6 y 7 · **Alcance:** `src/shared/ui` (atoms, molecules, organisms, templates y `commerce/`), `src/shared/commerce` (modelos, mappers y hooks de catálogo y carrito), `src/shared/analytics` (puerto de analítica, usado luego por la tienda y por la 12B), ajustes menores en `src/mocks` y la página `/ui`.

Esta sesión no construye pantallas completas: construye las **piezas reutilizables** y la **capa de datos de comercio** sobre las que se montan las sesiones 12C a 12F. Así el catálogo, la ficha, el carrito, el checkout y el asistente usan los mismos componentes y no se duplica nada.

### 1. Gente (antes del prompt)
- [ ] Entregar la identidad visual de la tienda (logo, paleta, tipografías) o confirmar que se usa el tema por negocio decidido en la Sesión 0. La IA no inventa colores de marca definitivos.
- [ ] Elegir, con los catálogos reales, qué datos muestra una ficha (por ejemplo marca, SKU, medidas, composición) y qué atributos se usan como variantes.
- [ ] Decidir los textos de disponibilidad y de plazo de entrega, y si se muestra "pocas unidades" (solo con dato real de la API, sin énfasis ni temporizadores).
- [ ] Confirmar el texto de impuestos: en Colombia el precio mostrado es el **total con impuestos** (no es opcional); decidir solo cómo se expresa (por ejemplo "IVA incluido").
- [ ] Entregar los datos legales del vendedor y los textos de retracto, garantía y canal de atención (validados con asesor legal).
- [ ] Redactar o aprobar los textos cortos de políticas (envíos, devoluciones, garantía) que irán en la ficha y el checkout.

### 2. Prompt de la sesión

```
Sesión 7B: kit de UI de comercio y datos de catálogo y carrito.
Lee solo CLAUDE.md, docs/decisiones.md, docs/sesiones/7.md, la sección de tienda de
api/openapi.yaml y los insumos de diseño: <ruta de marca, tema y catálogos de ejemplo>.
Puedes tocar solo: src/shared/ui, src/shared/commerce, src/shared/analytics, ajustes menores en
src/mocks y las pruebas.
Resume tu plan en 5 líneas y señala decisiones abiertas antes de codificar.

OBJETIVO
Crear los componentes reutilizables de comercio (Atomic Design) y la capa de datos compartida de
catálogo y carrito, para que las sesiones siguientes ensamblen las pantallas sin duplicar nada.

CONTEXTO
Panel y tienda comparten el Design System de la Sesión 3. La tienda es pública, mobile first y
debe funcionar sin el asistente. Estándar UX/UI de comercio de CLAUDE.md. Marca y tema: <insumos>.

FLUJO DE COMPRA AFECTADO
Todos los tramos (base): Inicio → Descubrimiento → Categoría o búsqueda → Ficha → Carrito →
Checkout → Confirmación.

COMPONENTES AFECTADOS (cada uno con responsabilidad única, props tipadas y estados hover, focus,
disabled, loading, success y error documentados en /ui)
- Atoms (shared/ui/commerce/atoms): Price (precio actual, precio anterior tachado solo si lo
  entrega la API, texto de impuestos; formato COP con Intl; NUNCA calcula descuentos), AvailabilityBadge
  (en stock, pocas unidades solo con dato real, agotado, bajo pedido; texto + icono), QuantityStepper
  (mínimo, máximo, teclado), ProductImage (relación de aspecto fija, srcset, carga diferida, alt
  obligatorio, imagen de respaldo), FilterChip, SafeHtml (único punto autorizado para HTML de
  terceros: lista blanca de etiquetas y atributos, enlaces solo http/https/mailto/tel con
  rel="noopener noreferrer", sin estilos ni eventos; es el único archivo con permiso de lint para
  dangerouslySetInnerHTML).
- Molecules: SearchBox (patrón combobox con sugerencias de productos y categorías), Breadcrumbs
  (solo cuando aportan orientación), VariantSelector (muestras de color, botones de talla o lista;
  opciones no disponibles visibles y explicadas; no preselecciona tallas ni opciones que cambien el
  precio), AddToCartButton (idle, loading, success, error y disabled con motivo; se bloquea durante
  la petición; confirmación no bloqueante), CartIndicator (contador con aria-live educado),
  PriceBlock (precio, descuento real, impuestos y envío conocido), DeliveryMethodOption,
  PaymentMethodOption, campos de checkout (contacto, teléfono +57, dirección de Colombia con
  departamento y municipio, indicaciones).
- Organisms: Header + MainNav (móvil: búsqueda siempre visible y menú en cajón; escritorio:
  navegación horizontal), CategoryMenu, ProductCard (variantes: estándar y compacta para el chat),
  ProductGrid y ProductList, FiltersPanel (lateral en escritorio; en móvil una hoja inferior con
  contador de resultados, aplicar y limpiar; chips de filtros activos), SortSelect, ProductGallery
  (miniaturas, ampliación, deslizar, teclado y botones anterior/siguiente como alternativa a
  deslizar, WCAG 2.5.7), CartLines y CartSummary (mini-carrito y página),
  secciones de CheckoutForm, OrderSummary (subtotal, envío, impuestos y total, sin cargos ocultos),
  OrderConfirmation, ResultStates (sin resultados con sugerencias, error con reintento, éxito),
  AssistantLauncher y AssistantPanel (solo cascarón visual; la lógica va en la Sesión 12F),
  ProductRecommendationCard, StoreFooter (datos legales del vendedor, canal de atención/PQR y
  enlaces a términos, privacidad, envíos, devoluciones, garantía y retracto, desde GET /store/config)
  y LegalNotice (aviso corto de retracto y plazo de entrega para ficha, checkout y confirmación).
- Templates: StorefrontLayout (cabecera, contenido, pie y ranura del launcher del asistente que
  respeta zonas seguras para no tapar botones de compra), CatalogLayout, ProductLayout y
  CheckoutLayout (cabecera mínima, sin navegación que distraiga).

COMPORTAMIENTO ESPERADO
- Capa de datos (shared/commerce): modelos de vista (Product, ProductSummary, Variant, Money, Cart,
  CartLine, Checkout, DeliveryOption, PaymentMethod, Order) con mappers desde schema.d.ts; hooks
  useCategories, useProducts (cursor y filtros en la URL), useProduct(slug), useSearchSuggestions
  (con debounce y cancelación de peticiones previas), useCart y mutaciones de agregar, cambiar y
  quitar con avisos de stock o precio, y deshacer al eliminar.
- Carrito: se guarda solo el cartId (opaco) en almacenamiento local con caducidad, sin datos
  personales; sincroniza entre pestañas; si el carrito expira se crea otro sin romper la interfaz.
- Precios y totales vienen siempre del servidor; el cliente solo los muestra.
- Mientras hay una mutación en curso, los botones relacionados se bloquean para evitar duplicados.
- Analítica (shared/analytics): puerto Analytics { track(evento, props), identify(idOpaco) } con
  adaptador no-op por defecto, un sanitizador que rechaza correo, teléfono, nombre, dirección,
  contenido de mensajes y tokens, y carga de adaptadores de terceros solo tras consentimiento.
  La tienda (12C a 12F) y el trial (12B) lo reutilizan; ninguna sesión crea otro.

ESTADOS
Cada componente con datos: cargando (skeleton con dimensiones finales), error con reintento,
éxito y sin datos. Documéntalos en /ui con datos de los mocks.

RESPONSIVE
Diseña primero para 360 px; objetivos táctiles de 44 px en acciones principales; cuadrículas de 2
columnas en móvil y más en pantallas grandes; filtros en hoja inferior en móvil; sin scroll horizontal.

ACCESIBILIDAD
WCAG 2.2 AA: teclado completo, foco visible, etiquetas, contraste, aria-live educado en carrito y
resultados, SearchBox con patrón combobox, textos alternativos de imagen, estados no dependientes
solo del color.

RESTRICCIONES TÉCNICAS
Solo tokens del Design System (sin colores ni medidas sueltas); sin estilos en línea ni librerías
visuales nuevas; componentes presentacionales puros (sin fetch); datos solo vía hooks de
shared/commerce; textos desde el catálogo i18n; TypeScript estricto sin any; nada de datos
personales en almacenamiento del navegador.

CRITERIOS DE ACEPTACIÓN
- Cada componente de la lista existe, está en su nivel de Atomic Design y documentado en /ui.
- Pruebas de componente por estado y de los hooks con MSW (carrito con aviso de stock, precio cambiado y deshacer).
- axe sin violaciones en /ui; teclado completo en SearchBox, VariantSelector y FiltersPanel.
- Se ve bien a 360 px y en escritorio.
- typecheck, lint, test y build en verde.
Muéstrame solo los errores al ejecutar comandos.
```

### 3. Prompt de verificación

```
Ahora revisa esto para saber si terminamos la sesión 7B. Tabla Punto | ¿Cumple? | Evidencia.
Si algún punto es NO, corrígelo y vuelve a verificar.
1. Tabla "componente de la lista → archivo → nivel de Atomic Design → documentado en /ui"; no falta ninguno (atoms, molecules, organisms y templates).
2. Price no calcula descuentos: solo muestra lo que recibe; precio anterior solo si viene de la API (test).
3. VariantSelector no preselecciona tallas ni opciones que cambien el precio; las no disponibles se ven y se explican (test).
4. AddToCartButton cubre idle, loading, success, error y disabled con motivo, y se bloquea durante la petición (test de doble clic).
5. SearchBox cumple el patrón combobox con teclado (flechas, Enter, Esc) y aria-activedescendant (test).
6. FiltersPanel: en móvil hoja inferior con contador, aplicar y limpiar; en escritorio lateral; chips activos (tests o capturas a 360 y 1280 px).
7. ProductGallery funciona con teclado y todas las imágenes exigen alt (test).
8. OrderSummary muestra subtotal, envío, impuestos y total sin cargos ocultos (test con datos de ejemplo).
9. El AssistantLauncher se coloca en una zona segura y no tapa el botón de compra ni el de pagar (prueba visual en móvil).
10. shared/commerce: modelos con mappers, hooks de catálogo y carrito y cartId opaco en almacenamiento con caducidad; `grep` de datos personales en storage = 0.
11. Tests de carrito: aviso de stock, precio cambiado, deshacer al eliminar, expiración y sincronización entre pestañas.
12. Mientras hay una mutación en curso los botones relacionados están bloqueados (test).
13. No hay colores ni medidas sueltas fuera de tokens (muestra el grep), ni estilos en línea, ni librerías visuales nuevas (muestra package.json diff).
14. axe sin violaciones en /ui; teclado completo en SearchBox, VariantSelector y FiltersPanel.
14b. SafeHtml: un HTML con <script>, <img onerror>, style y un enlace javascript: sale limpio (test); es el único archivo con excepción de lint para dangerouslySetInnerHTML (muestra la configuración).
14c. ProductGallery se puede usar sin deslizar (botones anterior/siguiente) (test).
14d. StoreFooter y LegalNotice muestran los datos legales y políticas desde la configuración, sin textos inventados (test con los mocks).
14e. El puerto Analytics existe con adaptador no-op y su sanitizador rechaza correo, teléfono, nombre, dirección, contenido de mensajes y tokens (test).
15. typecheck, lint, test y build en verde.
```

### 4. Puerta de salida (gente)
- [ ] Revisaron `/ui` en un celular real o emulado y la apariencia respeta la identidad visual entregada.
- [ ] Probaron buscador, variantes y filtros solo con teclado.
- [ ] Revisaron los textos de disponibilidad, impuestos y políticas.
- [ ] Confirmaron que no hay urgencia artificial, opciones preseleccionadas que perjudiquen ni cargos ocultos.
- [ ] Probaron las fichas con los 2 o 3 catálogos reales de ejemplo: los atributos y variantes caben y se entienden.
→ Todo en SÍ: **prompt de cierre** con N = 7B.

---

# Sesión 8: Login y dashboard

**Responsable:** IA · **Modelo:** Sonnet 5.5 · **Depende de:** Sesión 7 · **Alcance:** `src/features/auth/pages`, `src/features/dashboard`.

### 1. Gente
- [ ] Decidir qué KPI quieren ver primero (la lista del prompt es la base) y los umbrales de alerta de consumo.
- [ ] Definir el texto de las pantallas de login, restablecer contraseña y mensajes de error.
- [ ] Elegir o aprobar la librería de gráficas (la IA propondrá una ligera y accesible).

### 2. Prompt de la sesión

```
Sesión 8: login (con recuperación) y dashboard.
Lee solo CLAUDE.md, docs/decisiones.md, docs/sesiones/7.md, la fila de estas páginas en
docs/auditoria-front.md y los endpoints de auth y metrics de api/openapi.yaml.
Puedes tocar solo: src/features/auth/pages, src/features/auth/components,
src/features/dashboard y sus tests. No reescribas desde cero lo que ya funcione: compara cada
página con esta especificación y completa lo que falte. Resume tu plan en 5 líneas y señala
decisiones abiertas antes de codificar.
Insumos de la gente: <KPI priorizados, umbrales, textos de login y recuperación, librería de gráficas aprobada>.

OBJETIVO
Que una persona del equipo entre de forma segura (y recupere su acceso si lo perdió) y, al entrar,
entienda en segundos cómo va el negocio y qué requiere su atención.

CONTEXTO
Panel de administración. La sesión segura (token en memoria, refresh single-flight, roles con can())
ya existe desde la Sesión 7. El consumo del plan se muestra aquí en versión simple; el medidor
definitivo (LimitMeter) llega en la Sesión 12B.

FLUJO AFECTADO
Acceso: login → (olvidé mi contraseña → correo → restablecer) → destino original o dashboard.
Visión general: dashboard → "Requiere atención" → conversación concreta.

COMPONENTES AFECTADOS
Reutiliza shared/ui: FormField, Input, Button, Card, Tabs o selector segmentado, Skeleton,
EmptyState, ErrorState, Toast. Nuevos en features/auth: LoginForm, ForgotPasswordForm,
ResetPasswordForm. Nuevos en features/dashboard: RangeSelector, KpiCard, SalesChart (con tabla
alternativa), AttentionList, UsageSummary (simple, sin aviso propio).

COMPORTAMIENTO ESPERADO
LOGIN
- Email + contraseña, mostrar/ocultar contraseña, validación en línea con Zod, autocomplete
  username / current-password, botón deshabilitado con spinner al enviar.
- Errores: credenciales inválidas con mensaje genérico (sin revelar si el correo existe), bloqueo
  por intentos (429 con tiempo de espera), error de red con mensaje propio.
- "Olvidé mi contraseña" con respuesta siempre neutral y pantalla de restablecer con token por URL.
- Redirección al destino original solo si es una ruta interna (sin open redirect).
- Sin información sensible en la URL ni en el historial.
DASHBOARD
- Selector de rango 7/30/90 días sincronizado con la URL.
- KPI con valor y variación frente al periodo anterior (color + icono + texto): conversaciones,
  tiempo de primera respuesta, resolución por bot, tasa de traspaso, conversión a pedido, ventas
  atribuidas (COP) y ticket promedio.
- Gráfica de ventas y conversaciones por día con alternativa en tabla o resumen en texto, colores
  aptos para daltonismo y tooltip operable con teclado.
- "Requiere atención": traspasos pendientes y conversaciones sin responder, con enlace directo.
- Consumo del plan (mensajes usados frente a límite) como texto y barra simple. NO crees un aviso
  propio del 80 %: en la Sesión 12B este bloque se reemplaza por LimitMeter.
- Cada bloque carga de forma independiente: un error en uno no tumba el resto.

ESTADOS
Plantilla de calidad común de CLAUDE.md en cada bloque. Además: login enviando, credenciales
inválidas, bloqueado por intentos, error de red; recuperación enviada (neutral), token de
restablecer vencido o inválido; dashboard sin datos en el rango (vacío con acción sugerida) y
error por bloque con reintento y requestId.

RESPONSIVE
360 px: formularios a ancho completo con teclados correctos; KPI en tarjetas apilables o carrusel
con scroll-snap; gráfica con alto adecuado y tabla alternativa a un toque. Escritorio: rejilla de
KPI y gráfica a ancho completo.

ACCESIBILIDAD
Etiquetas y errores enlazados (aria-invalid, aria-describedby), foco al primer campo inválido,
variación de KPI no dependiente solo del color, gráfica con alternativa textual y tooltip por
teclado, foco al <h1> y título por ruta, axe sin violaciones.

RESTRICCIONES TÉCNICAS
Datos solo vía hooks de features/*/api (TanStack Query); formularios RHF + Zod; formatos con Intl
es-CO (COP sin decimales); textos desde shared/i18n; librería de gráficas ligera aprobada por la
gente y cargada en un chunk aparte; sin datos sensibles en URL ni almacenamiento; sin librerías
visuales nuevas sin aprobar.

CRITERIOS DE ACEPTACIÓN
- Login, recuperación y restablecimiento funcionan con mensajes neutrales y sin open redirect (tests).
- Los 7 KPI con variación, la gráfica con alternativa y "Requiere atención" funcionan con el rango en la URL.
- Un bloque con error no afecta a los demás (test).
- axe sin violaciones; usable a 360 px; typecheck, lint, test y build en verde.
Muéstrame solo los errores al ejecutar comandos.
```

### 3. Prompt de verificación

```
Ahora revisa esto para saber si terminamos la sesión 8. Tabla Punto | ¿Cumple? | Evidencia.
Si algún punto es NO, corrígelo y vuelve a verificar.
LOGIN
1. Validación Zod en línea y autocomplete correcto (muestra el código).
2. Test: credenciales inválidas muestra mensaje genérico; 429 muestra el tiempo de espera; error de red tiene mensaje propio.
3. Flujo de recuperación completo con respuesta neutral (test).
4. Test de redirección: una URL externa en el parámetro de destino se rechaza.
5. No hay datos sensibles en la URL ni en el historial.
DASHBOARD
6. El rango se sincroniza con la URL y sobrevive a recargar.
7. Los 7 KPI existen con variación (color + icono + texto).
8. La gráfica tiene alternativa en texto o tabla, y funciona con teclado.
9. Un bloque con error muestra su ErrorState y el resto sigue funcionando (test).
10. El bloque de consumo muestra uso y límite en texto, sin un aviso del 80 % propio (queda para LimitMeter en la 12B).
11. Formatos con Intl es-CO (COP sin decimales) verificados con un ejemplo.
AMBAS
12. Skeleton, vacío, error y sin permiso presentes en cada bloque.
13. axe sin violaciones en ambas páginas.
14. Se ven bien a 360 px (describe la comprobación).
15. typecheck, lint, test y build en verde.
```

### 4. Puerta de salida (gente)
- [ ] Recorrieron login y recuperación con un correo de prueba.
- [ ] Leyeron los KPI: los nombres y las variaciones tienen sentido para el negocio.
- [ ] Revisaron el dashboard en celular.
→ Todo en SÍ: **prompt de cierre** con N = 8.

---

# Sesión 9: Conversaciones (la pantalla central)

**Responsable:** IA + gente · **Modelo:** Opus 5.5 · **Depende de:** Sesión 7 · **Alcance:** `src/features/conversations`.

### 1. Gente
- [ ] Definir las respuestas rápidas iniciales y los textos de los banners de traspaso.
- [ ] Decidir si Enter envía el mensaje o salta línea por defecto.
- [ ] Definir qué datos del contacto ve cada rol y cuáles se enmascaran.
- [ ] Aprobar un diseño de referencia del chat (captura o boceto).

### 2. Prompt de la sesión

```
Sesión 9: conversaciones (lista, chat, traspaso, composer y panel del contacto).
Lee solo CLAUDE.md, docs/decisiones.md, docs/sesiones/7.md, la fila de esta página en
docs/auditoria-front.md y los endpoints de conversaciones en api/openapi.yaml.
Puedes tocar solo: src/features/conversations y sus tests. No reescribas desde cero lo que
ya funcione: compara y completa. Resume tu plan en 5 líneas y señala decisiones abiertas.
Decisiones de la gente: <respuestas rápidas, textos de traspaso, Enter envía o salta línea,
qué datos del contacto ve cada rol y cuáles se enmascaran, diseño de referencia del chat>.

OBJETIVO
Que un asesor atienda conversaciones en tiempo real: vea qué requiere atención, tome la
conversación cuando el bot pide ayuda, responda con rapidez y la devuelva al bot o la cierre,
con el contexto del cliente a la vista.

CONTEXTO
Pantalla central del panel. El tiempo real (RealtimeClient y useRealtimeSync) y los permisos
(can()) existen desde la Sesión 7. Los mensajes llegan de WhatsApp y otros canales y su contenido
es de terceros: siempre se muestra como texto.

FLUJO AFECTADO
Lista de conversaciones → chat → banner de traspaso → tomar conversación → responder →
devolver al bot o cerrar; consulta del panel del contacto en cualquier momento.

COMPONENTES AFECTADOS
Reutiliza shared/ui: Input, Textarea, Button, IconButton, Badge, Avatar, Tabs, Dialog, Sheet,
Toast, Skeleton, EmptyState, ErrorState. Nuevos en features/conversations: ConversationList,
ConversationListItem, ConversationFilters, ChatView, MessageBubble (por tipo de mensaje),
DeliveryStatus, DaySeparator, HandoffBanner, Composer, QuickReplies, Window24hNotice,
ContactPanel, MaskedValue.

COMPORTAMIENTO ESPERADO
- Rutas: /conversations y /conversations/:id. Móvil: lista y chat en pantallas separadas.
  Escritorio: dos paneles (lista + chat) y, opcionalmente, un tercero con el contacto.
- Lista: búsqueda con debounce; filtros todos, bot activo, esperando asesor, mías y cerradas (en
  la URL); badge de no leídos; vista previa; hora relativa; indicador de quién atiende (bot o
  asesor); scroll infinito por cursor; actualización en vivo por tiempo real.
- Chat: burbujas diferenciadas (cliente, bot, asesor); estados enviado, entregado, leído y fallido
  con reintento; separadores por día; imagen, audio, ubicación, botones y listas interactivas de
  WhatsApp renderizados de forma segura (sin HTML crudo); carga de mensajes antiguos hacia arriba
  sin saltos de scroll; botón "ir al último mensaje".
- Traspaso: banner cuando el bot pidió ayuda humana; "Tomar conversación" (el bot deja de
  responder), "Devolver al bot" y "Cerrar", con confirmación en las acciones destructivas.
- Composer: textarea que crece; Enter y Shift+Enter según <decisión>; respuestas rápidas
  (<lista>); aviso de ventana de 24 h de WhatsApp vencida (solo plantillas); envío optimista con
  rollback; borrador por conversación solo en memoria (nunca en el almacenamiento del navegador).
- Panel del contacto: nombre, teléfono enmascarado según rol (<regla>), pedidos recientes,
  etiquetas y notas internas.

ESTADOS
Plantilla de calidad común de CLAUDE.md. Además: lista vacía por filtro, conversación no
encontrada, mensaje fallido con reintento, conversación tomada por otra persona (409),
reconectando (banner de la Sesión 7), ventana de 24 h vencida y sin permiso para tomar.

RESPONSIVE
360 px: lista y chat en rutas separadas con botón de volver; composer fijo sobre el teclado sin
tapar el último mensaje; panel del contacto en Sheet. ≥1024 px: paneles lado a lado y contacto
en tercer panel o Sheet lateral.

ACCESIBILIDAD
Lista de mensajes con role="log" y aria-live educado; foco gestionado al abrir y cerrar paneles y
al cambiar de conversación; estados de entrega con texto además del icono; acciones del traspaso
operables con teclado; axe sin violaciones.

RESTRICCIONES TÉCNICAS
Contenido de clientes siempre como texto (prohibido dangerouslySetInnerHTML); datos solo vía
hooks de features/conversations/api y actualizaciones de caché por useRealtimeSync (sin refetch
innecesario); virtualiza la lista si supera cientos de elementos y memoiza las burbujas; textos
desde shared/i18n; enmascarado según can(); sin librerías visuales nuevas.

CRITERIOS DE ACEPTACIÓN
- Un asesor ve un traspaso, toma la conversación, responde, y la devuelve al bot o la cierra (test e2e con mocks).
- Un mensaje con <script> o <img onerror> se muestra como texto (test).
- Envío optimista con rollback; estados de entrega con reintento (tests).
- Con 500 mensajes y 300 conversaciones la UI sigue fluida (medición descrita).
- axe sin violaciones; usable a 360 px; typecheck, lint, test y build en verde.
Muéstrame solo los errores al ejecutar comandos.
```

### 3. Prompt de verificación

```
Ahora revisa esto para saber si terminamos la sesión 9. Tabla Punto | ¿Cumple? | Evidencia.
Si algún punto es NO, corrígelo y vuelve a verificar.
1. Móvil: lista y chat en rutas separadas; escritorio: paneles lado a lado (describe la comprobación a 360 y 1280 px).
2. Búsqueda con debounce y filtros funcionando; los filtros viven en la URL.
3. Scroll infinito por cursor en la lista y carga de mensajes antiguos sin salto de scroll.
4. Un evento en tiempo real actualiza la lista y el chat sin recargar (test).
5. Estados de entrega incluyendo fallido con reintento (test).
6. Los tipos de mensaje (texto, imagen, audio, ubicación, botones, listas) se renderizan.
7. Prueba de seguridad: un mensaje con <script> e <img onerror> se muestra como texto (test).
8. Tomar conversación, devolver al bot y cerrar funcionan y piden confirmación cuando corresponde (tests).
9. Envío optimista con rollback si la API falla (test).
10. Aviso de ventana de 24 h vencida y restricción a plantillas.
11. Enter y Shift+Enter se comportan según lo decidido (test).
12. El teléfono aparece enmascarado según el rol (test por rol).
13. El contenedor de mensajes tiene role="log"; el foco se gestiona al abrir y cerrar paneles.
14. Con 500 mensajes y 300 conversaciones la UI sigue fluida (describe la medición).
15. Skeleton, vacío, error y sin permiso presentes; axe sin violaciones.
16. typecheck, lint, test y build en verde.
```

### 4. Puerta de salida (gente, obligatoria)
- [ ] Una persona que atiende clientes probó el flujo: ver un traspaso, tomar la conversación, responder y devolverla al bot.
- [ ] Probaron en celular real o emulado el flujo lista → chat → volver.
- [ ] Probaron con lector de pantalla al menos la lista y un mensaje nuevo.
→ Todo en SÍ: **prompt de cierre** con N = 9.

---

# Sesión 10: Pedidos y contactos

**Responsable:** IA · **Modelo:** Sonnet 5.5 · **Depende de:** Sesión 7 · **Alcance:** `src/features/orders`, `src/features/contacts`.

### 1. Gente
- [ ] Confirmar la lista final de estados de pedido y quién puede cambiar cada uno.
- [ ] Definir qué datos del contacto se enmascaran y para qué roles se pueden mostrar.
- [ ] Definir las etiquetas iniciales de contacto.

### 2. Prompt de la sesión

```
Sesión 10: pedidos y contactos.
Lee solo CLAUDE.md, docs/decisiones.md, docs/sesiones/7.md, las filas de estas páginas en
docs/auditoria-front.md y los endpoints de orders y contacts en api/openapi.yaml.
Puedes tocar solo: src/features/orders, src/features/contacts y sus tests. Reutiliza los
componentes de shared/ui. No reescribas desde cero lo que ya funcione: compara y completa.
Resume tu plan en 5 líneas y señala decisiones abiertas antes de codificar.
Decisiones de la gente: <estados de pedido y quién cambia cada uno, datos enmascarados por rol,
etiquetas iniciales de contacto>.

OBJETIVO
Que el equipo encuentre, entienda y gestione pedidos y contactos con rapidez, respetando permisos
y la protección de datos personales.

CONTEXTO
Panel de administración. Los pedidos tienen orderStatus y paymentStatus separados (Sesión 5). Los
contactos contienen datos personales: enmascarados por defecto y con derecho de supresión.

FLUJO AFECTADO
Pedidos: lista filtrada → detalle → cambio de estado permitido → conversación de origen.
Contactos: búsqueda → detalle → etiquetas y notas → (owner/admin) supresión de datos.

COMPONENTES AFECTADOS
Reutiliza shared/ui: Input, Select, Button, Badge, Card, Dialog, Toast, Pagination/LoadMore,
Skeleton, EmptyState, ErrorState. Nuevos: OrderFilters, OrderCard, OrderTable, OrderStatusBadge,
PaymentStatusBadge, OrderDetail, OrderTimeline, OrderStatusAction, CsvExportButton,
ContactFilters, ContactCard, ContactDetail, MaskedValue (o el de la Sesión 9 si ya está en
shared/ui), TagEditor, NotesEditor, ConsentStatus, DeleteContactDataDialog.

COMPORTAMIENTO ESPERADO
PEDIDOS
- Lista con filtros (estado, rango de fechas, canal, búsqueda por número o cliente), orden y
  paginación por cursor; todo en la URL.
- Estados con badge texto + icono + color (pendiente de pago, pagado, en preparación, enviado,
  entregado, cancelado, reembolsado) según <estados acordados>; el estado del pago se muestra aparte.
- Detalle: productos, cantidades, totales en COP con Intl, pago (método, referencia, estado),
  datos de entrega, línea de tiempo y enlace a la conversación de origen.
- Acciones según rol (ver, cambiar estado permitido, copiar enlace de pago) con confirmación y
  manejo de conflicto 409 (otra persona cambió el estado) con opción de recargar.
- Exportar CSV de lo filtrado, generado en el cliente con los datos visibles; valores que empiezan
  por = + - @, tabulador o retorno de carro prefijados con comilla simple; comas y comillas escapadas.
CONTACTOS
- Búsqueda y filtros (etiqueta, canal, último contacto) en la URL; lista paginada.
- Detalle: datos, historial de conversaciones y pedidos, etiquetas, notas internas, consentimiento
  y estado de opt-out (STOP) visible.
- Teléfono y correo enmascarados por defecto; "mostrar" solo para roles autorizados.
- Etiquetas y notas con guardado optimista y rollback.
- "Eliminar datos del contacto" (derecho de supresión) con doble confirmación y registro; visible
  solo para owner y admin.

ESTADOS
Plantilla de calidad común de CLAUDE.md. Además: sin resultados por filtro, conflicto 409, pedido
o contacto no encontrado, exportación sin filas, supresión en curso y completada.

RESPONSIVE
360 px: tarjetas para pedidos y contactos, filtros en Sheet inferior, acciones principales a un
toque. Escritorio: tabla de pedidos con columnas priorizadas y detalle en panel o página.

ACCESIBILIDAD
Tabla con <th scope>, badges con texto (no solo color), diálogos de confirmación con foco
gestionado, botón "mostrar" con etiqueta que explique qué revela, axe sin violaciones.

RESTRICCIONES TÉCNICAS
Datos solo vía hooks de cada feature; sin imports entre orders y contacts (lo común va a shared);
permisos con can(); el CSV no incluye datos enmascarados que la persona no puede ver; textos desde
shared/i18n; sin librerías visuales nuevas.

CRITERIOS DE ACEPTACIÓN
- Filtros, orden y paginación sobreviven a recargar (test).
- Conflicto 409, permisos por rol, enmascarado y supresión con doble confirmación probados (tests).
- El CSV no ejecuta fórmulas al abrirse (test con valores peligrosos).
- axe sin violaciones; usable a 360 px; typecheck, lint, test y build en verde.
Muéstrame solo los errores al ejecutar comandos.
```

### 3. Prompt de verificación

```
Ahora revisa esto para saber si terminamos la sesión 10. Tabla Punto | ¿Cumple? | Evidencia.
Si algún punto es NO, corrígelo y vuelve a verificar.
PEDIDOS
1. Filtros, orden y paginación por cursor en la URL (test de recarga).
2. Tarjetas en móvil y tabla accesible (th con scope) en escritorio.
3. Los 7 estados con badge texto + icono + color.
4. Detalle con totales en COP vía Intl, pago, entrega, línea de tiempo y enlace a la conversación.
5. Test de conflicto 409 con mensaje claro y opción de recargar.
6. Las acciones respetan el rol (tests por rol).
7. Test del CSV: valores que empiezan por = + - @, tabulador o retorno de carro salen prefijados y las comas y comillas se escapan.
CONTACTOS
8. Búsqueda y filtros funcionando con la URL.
9. Teléfono y correo enmascarados por defecto; "mostrar" solo para roles autorizados (tests).
10. Etiquetas y notas con guardado optimista y rollback.
11. Supresión de datos con doble confirmación, solo owner y admin (tests).
12. Opt-out (STOP) visible en el detalle.
AMBAS
13. Skeleton, vacío, error y sin permiso; axe sin violaciones; usable a 360 px.
14. typecheck, lint, test y build en verde.
```

### 4. Puerta de salida (gente)
- [ ] Cambiaron el estado de un pedido de prueba y vieron el conflicto simulado.
- [ ] Abrieron el CSV exportado en una hoja de cálculo y no se ejecutó ninguna fórmula.
- [ ] Verificaron el enmascarado con un usuario sin permiso.
→ Todo en SÍ: **prompt de cierre** con N = 10.

---

# Sesión 11: Configuración del bot y canales

**Responsable:** IA · **Modelo:** Sonnet 5.5 · **Depende de:** Sesión 7 · **Alcance:** `src/features/bot`, `src/features/channels`.

### 1. Gente
- [ ] Redactar el tono, saludo y políticas de ejemplo que verá el cliente en el formulario.
- [ ] Definir qué canales e integraciones se muestran primero.
- [ ] Definir qué roles pueden editar la configuración y conectar canales.
- [ ] Definir los temas que el bot no debe tratar y el descuento máximo por defecto.

### 2. Prompt de la sesión

```
Sesión 11: configuración del bot, y canales e integraciones.
Lee solo CLAUDE.md, docs/decisiones.md, docs/sesiones/7.md, las filas de estas páginas en
docs/auditoria-front.md y los endpoints de bot-config, channels e integrations en api/openapi.yaml.
Puedes tocar solo: src/features/bot, src/features/channels y sus tests. Reutiliza shared/ui.
No reescribas desde cero lo que ya funcione: compara y completa. Resume tu plan en 5 líneas y
señala decisiones abiertas antes de codificar.
Decisiones de la gente: <tono, saludo y políticas de ejemplo; canales e integraciones prioritarios;
roles que editan y conectan; temas prohibidos y descuento máximo por defecto>.

OBJETIVO
Que el negocio configure cómo vende su bot y conecte sus canales e integraciones de forma guiada,
segura y sin romper lo que ya funciona.

CONTEXTO
Panel de administración. La configuración del bot afecta a clientes reales: se guarda de forma
explícita, con control de edición concurrente, y se prueba en un simulador aislado. Los secretos
de canales nunca vuelven al front después de guardarse.

FLUJO AFECTADO
Bot: editar secciones → probar en el simulador → guardar (o descartar).
Canales: conectar (pasos u OAuth) → verificar estado → activar o desactivar → desconectar.
Integraciones: conectar → sincronizar → revisar errores → desconectar.

COMPONENTES AFECTADOS
Reutiliza shared/ui: FormField, Input, Textarea, Select, Switch, Tabs, Dialog, Sheet, Badge,
Toast, Skeleton, EmptyState, ErrorState. Nuevos: BotConfigForm por secciones (Identity,
BusinessRules, Handoff, QuickRepliesAndTemplates, Guardrails), CharCounter, UnsavedChangesGuard,
BotSimulator, ChannelList, ChannelCard, ConnectChannelWizard, SecretField ("••••• guardado"),
IntegrationList, IntegrationCard, SyncStatus.

COMPORTAMIENTO ESPERADO
BOT (formulario por secciones, guardado explícito y aviso de cambios sin guardar)
- Identidad: nombre del bot, tono (formal, cercano, neutro), idioma, saludo inicial.
- Reglas del negocio: políticas de envío y devoluciones, horarios, mensaje fuera de horario, zona horaria.
- Traspaso a humano: disparadores (palabras clave, número de fallos, quejas) y mensaje al traspasar.
- Respuestas rápidas y plantillas de WhatsApp (lista, crear, editar, estado de aprobación visible).
- Límites y seguridad: temas que el bot no debe tratar y descuento máximo permitido.
- Simulador: chat de prueba contra el endpoint de simulación (mock) sin afectar clientes reales.
- Validación Zod (longitudes y caracteres), contador de caracteres, ayuda por campo, y edición
  concurrente con 409 + ETag o versión (ofrece recargar la versión nueva).
- Solo owner y admin guardan; los demás ven todo en solo lectura.
CANALES E INTEGRACIONES
- Canales (WhatsApp, Instagram, Messenger, Webchat) con estado conectado, requiere atención o
  desconectado, cuenta o número enmascarado y último evento.
- "Conectar canal" guiado por pasos (Dialog o Sheet) con progreso y errores claros; los tokens y
  secretos NUNCA se muestran de nuevo tras guardarse.
- Integraciones (Shopify, WooCommerce, Odoo, pasarelas): conectar, "sincronizar ahora", fecha de
  última sincronización, errores legibles y desconectar con confirmación.
- Interruptor de canal con actualización optimista y rollback.
- OAuth: el front solo redirige a la URL que entrega la API y valida el parámetro state al volver,
  sin guardar tokens.

ESTADOS
Plantilla de calidad común de CLAUDE.md. Además: cambios sin guardar, guardando, conflicto 409,
solo lectura por rol, simulador respondiendo o con error, canal requiere atención, paso del
asistente de conexión fallido, OAuth con state inválido, sincronización en curso o con error.

RESPONSIVE
360 px: secciones del formulario en acordeón o pestañas desplazables; botón Guardar fijo sin tapar
campos; simulador en Sheet a pantalla completa; asistente de conexión a pantalla completa.
Escritorio: formulario y simulador lado a lado.

ACCESIBILIDAD
Etiquetas, ayuda y errores enlazados; contador de caracteres anunciado de forma educada al acercarse
al límite; pasos del asistente con progreso anunciado; interruptores con nombre accesible; foco
gestionado en diálogos; axe sin violaciones.

RESTRICCIONES TÉCNICAS
Datos solo vía hooks de cada feature; sin imports entre bot y channels; ningún secreto en estado,
almacenamiento ni DOM tras guardarse; redirección OAuth solo a la URL de la API; textos desde
shared/i18n; sin librerías visuales nuevas.

CRITERIOS DE ACEPTACIÓN
- Las 5 secciones validan, avisan de cambios sin guardar y resuelven el 409 (tests).
- El simulador funciona con el mock sin tocar datos reales.
- El alta de un canal funciona de principio a fin y ningún secreto vuelve a renderizarse (tests).
- OAuth rechaza un state incorrecto (test); roles respetados (tests).
- axe sin violaciones; usable a 360 px; typecheck, lint, test y build en verde.
Muéstrame solo los errores al ejecutar comandos.
```

### 3. Prompt de verificación

```
Ahora revisa esto para saber si terminamos la sesión 11. Tabla Punto | ¿Cumple? | Evidencia.
Si algún punto es NO, corrígelo y vuelve a verificar.
BOT
1. Las 5 secciones existen con su validación Zod y contadores de caracteres.
2. Test de cambios sin guardar: aviso al salir de la página.
3. Test de 409 por edición concurrente con opción de recargar la versión nueva.
4. Roles: owner y admin guardan; los demás ven solo lectura (tests).
5. El simulador funciona con el mock y no afecta datos reales.
6. Plantillas de WhatsApp con estado de aprobación visible.
CANALES
7. Lista de canales con los 3 estados y datos enmascarados.
8. Flujo "Conectar canal" por pasos con errores claros (test del flujo completo).
9. Ningún secreto se vuelve a renderizar tras guardarse (test que busca el valor en el DOM).
10. Desconectar pide confirmación (test).
11. Interruptor con actualización optimista y rollback.
12. OAuth: se valida el parámetro state al volver; un state incorrecto se rechaza (test).
13. Errores de sincronización legibles y fecha de última sincronización.
AMBAS
14. Skeleton, vacío, error y sin permiso; axe sin violaciones; usable a 360 px.
15. typecheck, lint, test y build en verde.
```

### 4. Puerta de salida (gente)
- [ ] Cambiaron la personalidad del bot y probaron el simulador.
- [ ] Recorrieron el alta de un canal de prueba de principio a fin.
- [ ] Confirmaron que ningún secreto aparece en pantalla después de guardado.
→ Todo en SÍ: **prompt de cierre** con N = 11.

---

# Sesión 12: Equipo y plan

**Responsable:** IA · **Modelo:** Haiku 5.5 o Sonnet 5.5 · **Depende de:** Sesión 7 · **Alcance:** `src/features/team`, `src/features/billing`.

### 1. Gente
- [ ] Confirmar la matriz de permisos por rol que se mostrará a las personas usuarias.
- [ ] Confirmar los planes (nombres, límites) y qué se muestra al exceder el límite.
- [ ] Definir el texto de la invitación por correo (lo enviará el backend; aquí solo se muestra).

### 2. Prompt de la sesión

```
Sesión 12: equipo y roles, y plan y consumo.
Lee solo CLAUDE.md, docs/decisiones.md, docs/sesiones/7.md, las filas de estas páginas en
docs/auditoria-front.md y los endpoints de team y billing en api/openapi.yaml.
Puedes tocar solo: src/features/team, src/features/billing y sus tests. Reutiliza shared/ui.
No reescribas desde cero lo que ya funcione: compara y completa. Resume tu plan en 5 líneas y
señala decisiones abiertas antes de codificar.
Decisiones de la gente: <matriz de permisos por rol, planes y límites, qué se muestra al exceder,
texto de la invitación>.

OBJETIVO
Que el owner y los admins gestionen quién trabaja en la cuenta y con qué permisos, y que todos
entiendan cuánto del plan están usando.

CONTEXTO
Panel de administración. La API es la autoridad sobre roles y límites; la UI previene errores y
explica. Alcance: pantalla básica de equipo y de plan y consumo. Los estados de suscripción, la
prueba gratuita, la comparación de planes, el checkout y LimitMeter llegan en la Sesión 12B: no
los adelantes.

FLUJO AFECTADO
Equipo: invitar → (reenviar o revocar) → miembro activo → cambiar rol → eliminar.
Plan: ver plan y consumo → aviso de límite → ir a cambiar plan.

COMPONENTES AFECTADOS
Reutiliza shared/ui: Input, Select, Button, Badge, Avatar, Card, Dialog, Switch, Toast, Skeleton,
EmptyState, ErrorState. Nuevos: MemberList, InvitationList, InviteMemberDialog,
RoleSelect, RemoveMemberDialog, PermissionsMatrix, AgentAvailabilityToggle, PlanSummary,
UsageBar (simple; la 12B la sustituye por LimitMeter), UsageHistoryChart (con tabla alternativa),
ChangePlanButton (interfaz lista para la pasarela, mock).

COMPORTAMIENTO ESPERADO
EQUIPO
- Lista de miembros (nombre, correo, rol, estado, último acceso) e invitaciones pendientes.
- Invitar por correo con rol (owner, admin, agent, viewer), reenviar y revocar invitación.
- Cambiar rol y eliminar miembro con confirmación; no se puede quitar al último owner ni cambiar
  el propio rol: la UI lo impide y explica por qué.
- Matriz de permisos por rol visible y entendible, coherente con can() de la Sesión 7.
- Disponibilidad de asesores (disponible u ocupado) que usa el traspaso.
PLAN Y CONSUMO
- Plan actual y límites (mensajes por mes, canales, usuarios, conectores) con barras de uso que
  muestran el porcentaje en texto.
- Avisos al 80 % y al 100 % y qué ocurre al excederse (degradación controlada sin perder mensajes).
- Historial de consumo por día en gráfica con alternativa en tabla.
- Botón de cambio de plan con interfaz lista para la pasarela (mock).

ESTADOS
Plantilla de calidad común de CLAUDE.md. Además: sin invitaciones pendientes, invitación vencida,
acción bloqueada (último owner, propio rol) con explicación, consumo sin datos, consumo al 80 % y
al 100 %.

RESPONSIVE
360 px: miembros en tarjetas con acciones en menú; matriz de permisos desplazable con primera
columna fija o por rol en acordeón; barras de uso a ancho completo. Escritorio: tablas.

ACCESIBILIDAD
Barras con texto de porcentaje (no solo color) y rol progressbar con valores; matriz como tabla
con cabeceras; diálogos de confirmación con foco gestionado; motivo de acción bloqueada asociado
al control; axe sin violaciones.

RESTRICCIONES TÉCNICAS
Datos solo vía hooks de cada feature; sin imports entre team y billing; permisos con can(); nada
de tarjetas ni pagos reales en el front; textos desde shared/i18n; sin librerías visuales nuevas.

CRITERIOS DE ACEPTACIÓN
- Invitar, reenviar, revocar, cambiar rol y eliminar funcionan con confirmación (tests).
- No se puede quitar al último owner ni cambiar el propio rol, con explicación (test).
- La matriz coincide con can(); avisos al 80 % y 100 % (tests).
- axe sin violaciones; usable a 360 px; typecheck, lint, test y build en verde.
Muéstrame solo los errores al ejecutar comandos.
```

### 3. Prompt de verificación

```
Ahora revisa esto para saber si terminamos la sesión 12. Tabla Punto | ¿Cumple? | Evidencia.
Si algún punto es NO, corrígelo y vuelve a verificar.
EQUIPO
1. Lista de miembros e invitaciones pendientes con los campos indicados.
2. Invitar, reenviar y revocar funcionan (tests).
3. Test: no se puede quitar al último owner ni cambiar el propio rol, con mensaje explicativo.
4. Cambiar rol y eliminar piden confirmación.
5. La matriz de permisos se muestra y coincide con can() de la Sesión 7.
6. La disponibilidad de asesores se puede cambiar y se refleja en la lista.
PLAN
7. Barras de uso con porcentaje en texto, además del color.
8. Avisos al 80 % y al 100 % (tests).
9. Gráfica con alternativa en tabla.
10. El estado "sin datos" y el estado de error están cubiertos.
AMBAS
11. Skeleton, vacío, error y sin permiso; axe sin violaciones; usable a 360 px.
12. typecheck, lint, test y build en verde.
```

### 4. Puerta de salida (gente)
- [ ] Invitaron a una persona de prueba y revocaron la invitación.
- [ ] Intentaron quitar al último owner y la interfaz lo impidió.
- [ ] Simularon el 80 % y el 100 % de consumo y los avisos se entienden.
→ Todo en SÍ: **prompt de cierre** con N = 12.

---

# Sesión 12B: Prueba gratuita (trial) y plan gratuito

**Responsable:** mixto (las reglas de negocio las define la gente) · **Modelo:** Opus 5.5 · **Depende de:** Sesiones 5, 6, 7, 7B y 12 · **Alcance de la IA:** `src/features/auth` (registro y verificación), `src/features/billing`, `src/features/onboarding` (nueva), `src/shared/entitlements`, `src/shared/analytics`, `src/shared/captcha`, `src/app` (banner, guards, providers) y puntos mínimos de integración en `src/features/dashboard`.

**Qué cubre:** registro con prueba gratuita, estado de la suscripción, avisos de fin de prueba, activación guiada, bloqueo de funciones por plan, límites de uso, comparación de planes, checkout, fin de prueba y paso al plan gratuito. Si ya existe algo parecido, la IA lo compara, lo refactoriza y completa lo que falte.

**Prácticas habituales de mercado que se aplican** (son costumbres de SaaS, no obligaciones: ajústenlas a su negocio):
1. **El servidor es la fuente de verdad** (estado de suscripción y entitlements). El front solo refleja y guía; ocultar o bloquear en pantalla es experiencia de usuario, no seguridad.
2. **Prueba sin tarjeta**, corta (14 días es lo más habitual) y con acceso al plan completo, para que la persona llegue a ver el valor del producto.
3. **Al vencer, degradación en lugar de pérdida:** pasa a un plan gratuito con límites (o a solo lectura), con los datos conservados un tiempo y la exportación siempre disponible.
4. **Estados de suscripción explícitos:** trialing, active, past_due, canceled, trial_expired y free.
5. **Avisos graduales** de fin de prueba (7, 3 y 1 días antes y el día del vencimiento), en la app y por correo (el correo lo envía el backend).
6. **Activación guiada:** un checklist corto con los pasos que llevan a ver resultados (canal conectado, catálogo sincronizado, bot probado, primera conversación).
7. **Funciones bloqueadas visibles**, con explicación y camino para mejorar el plan, en lugar de desaparecer sin explicación.
8. **Límites suaves y duros:** aviso al 80 %, comportamiento definido al 100 %, sin perder mensajes de clientes.
9. **Pago alojado por la pasarela:** el front nunca captura ni toca datos de tarjeta.
10. **Transparencia:** precios claros con impuestos, cancelación fácil de encontrar, sin cuentas regresivas falsas ni otros patrones engañosos.
11. **Antiabuso:** una prueba por empresa o dominio (lo aplica el backend) y captcha en el registro.
12. **Medición del embudo** sin datos personales y con consentimiento cuando se usa analítica de terceros.

### 1. Gente (antes del prompt; obligatorio)

Completen esta tabla (ya se adelantó en las sesiones 0 y 5; confirmen que no cambió). La columna del medio es una recomendación habitual, no una obligación.

| Decisión | Recomendación habitual | Su decisión |
|---|---|---|
| Modelo | Prueba de 14 días sin tarjeta y plan gratuito al terminar | |
| Acceso durante la prueba | Todas las funciones del plan Pro | |
| Extensión | Una sola, de 7 días, a solicitud | |
| Al vencer | Pasa al plan gratuito con límites bajos; datos conservados 60 a 90 días; exportación siempre disponible | |
| Recordatorios | 7, 3 y 1 días antes y el día del vencimiento (correo + dentro de la app) | |
| Tarjeta | No se pide durante la prueba | |
| Antiabuso | Captcha en el registro + una prueba por empresa, dominio o teléfono (lo aplica el backend) | |
| Activación | Canal conectado + catálogo sincronizado + una conversación atendida por el bot | |
| Cobro | Checkout alojado por la pasarela de pagos | |
| Quién gestiona el plan | Solo owner cambia plan y cancela; admin lo ve; agent y viewer no acceden | |

- [ ] Definir el **mapa de entitlements**: claves de funciones (por ejemplo `channels.instagram`, `bot.simulator`, `analytics.export`) y métricas con límite (`messages_month`, `channels`, `seats`, `connectors`, `ai_tokens`), con su valor en prueba, gratuito, Pro y Business.
- [ ] Definir precios por plan en COP e indicar si se muestran con impuestos incluidos.
- [ ] Redactar o aprobar los textos: promesa del registro, banner de días restantes, fin de prueba, límites, comparación de planes y cancelación.
- [ ] Confirmar el proveedor de captcha **no interactivo** elegido en la Sesión 0 (sin acertijos, por WCAG 2.2 · 3.3.8) y elegir proveedor de analítica (o decidir no usar analítica de terceros); dar sus dominios exactos para la CSP.
- [ ] Confirmar con el backend: el servidor aplica límites y fin de prueba, envía los correos de recordatorio, controla la extensión y el antiabuso, y define las URL de retorno del checkout.
- [ ] Textos legales (términos, privacidad, consentimiento de datos personales, cobros y cancelación): validarlos con un asesor legal. Si más adelante piden tarjeta, hay que avisar antes del cobro y permitir cancelar fácilmente.

### 2. Prompt de la sesión

```
Sesión 12B: prueba gratuita (trial) y plan gratuito, con prácticas de mercado para SaaS.
Lee solo CLAUDE.md, docs/decisiones.md, docs/sesiones/12.md, docs/sesiones/7.md, docs/sesiones/7B.md,
las filas de registro/planes/límites de docs/auditoria-front.md y los endpoints de auth, billing y
onboarding de api/openapi.yaml.
Puedes tocar solo: src/features/auth (registro y verificación), src/features/billing,
src/features/onboarding (nueva), src/shared/entitlements, src/shared/analytics (solo el adaptador
real, si se decidió), src/shared/captcha, src/app (banner, guards, providers), puntos mínimos de
integración en src/features/dashboard y sus tests.
Compara con lo que ya existe y refactoriza o crea: no reescribas desde cero lo que funcione.
Resume tu plan en 5 líneas y señala decisiones abiertas antes de codificar.
Reglas acordadas por la gente: <pega aquí la tabla de decisiones, el mapa de entitlements y los textos>.

OBJETIVO
Que un negocio se registre sin tarjeta, llegue a ver valor durante la prueba con una activación
guiada, entienda en todo momento su estado y sus límites, y al terminar la prueba elija con
claridad entre pagar, seguir gratis o llevarse sus datos, sin presión ni trucos.

CONTEXTO
Panel de administración (SaaS B2B). El servidor es la fuente de verdad de la suscripción y los
entitlements; el front refleja y guía, nunca decide el acceso con el reloj del cliente. El pago es
alojado por la pasarela. can() (Sesión 7), la pantalla básica de plan (Sesión 12) y el puerto
Analytics (Sesión 7B) ya existen y se reutilizan.

FLUJO AFECTADO
Registro → verificación de correo → login → onboarding → uso en prueba → avisos de fin (7, 3, 1 y
último día) → vencimiento → mejorar plan, continuar gratis o exportar datos; además: cancelar,
reactivar, actualizar método de pago (past_due) y solicitar extensión.

COMPONENTES AFECTADOS
Reutiliza shared/ui y los de la Sesión 12 (PlanSummary, UsageHistoryChart, ChangePlanButton).
Nuevos: SignupForm, VerifyEmailPage, ResendWithCooldown, puerto Captcha (adaptador real y mock),
EntitlementsProvider, hooks useSubscription/useEntitlements/useTrial/useFeature/useLimit, Gate,
LimitMeter (sustituye UsageBar de la 12 y el bloque de consumo del dashboard de la 8),
UpgradePrompt global, TrialBanner, PlanComparison (tarjetas y tabla), CheckoutResultPage,
CancelSubscriptionDialog, TrialEndedPage, ExtensionRequestButton, OnboardingChecklist
(tarjeta en dashboard y página /onboarding).

COMPORTAMIENTO ESPERADO
REGISTRO Y VERIFICACIÓN (features/auth)
- /signup: empresa, nombre, correo y contraseña (reglas visibles, autocomplete new-password);
  términos y privacidad con casilla NO premarcada y enlaces; captcha NO interactivo (sin acertijos,
  WCAG 2.2 · 3.3.8) detrás del puerto Captcha (clave pública desde /config.json); promesa "sin
  tarjeta" y duración tomadas de GET /billing/plans (no escritas a mano); respuesta neutral si el
  correo ya existe; errores claros (422, 429, red).
- /verify-email?token=: verificando, verificado, vencido y error, con reenvío y enfriamiento visible.
- Al verificar: login y luego /onboarding. Redirecciones solo a rutas internas.
- /forgot-password y restablecimiento con respuestas neutrales.
SUSCRIPCIÓN Y ENTITLEMENTS (shared/entitlements; las features lo consumen sin importarse entre sí)
- Tipo cerrado SubscriptionStatus = 'trialing' | 'active' | 'past_due' | 'canceled' |
  'trial_expired' | 'free' y funciones puras: nivel de acceso, urgencia (aviso ≤7 días, urgente
  ≤3, crítico el último día, configurables) y días restantes.
- Reloj: desfase entre serverTime y el navegador SOLO para mostrar días restantes.
- Datos de GET /billing/subscription y /billing/entitlements con TanStack Query; refresco al volver
  a la pestaña, con el evento subscription.updated y tras mutaciones; tras el checkout, consulta con
  backoff y tope de intentos (el webhook puede tardar).
- Gate y LimitMeter (aviso al 80 % y estado al 100 %); la función bloqueada se ve con candado, qué
  plan la incluye y camino para mejorar. can() se compone con entitlements (rol Y plan).
- Interceptor HTTP: 402 (plan_limit_reached, trial_expired, feature_not_in_plan) abre el
  UpgradePrompt con explicación y "Ver planes".
- Guard de ruta por entitlements del servidor; con acceso limitado, billing y exportación de datos
  siempre disponibles.
EXPERIENCIA DEL TRIAL (features/billing y app)
- TrialBanner en la franja del layout con variante por estado (trialing con días, trial_expired,
  past_due con "Actualizar método de pago", canceled con fecha y "Reactivar", free discreto en la
  navegación); cerrable por sesión y reaparece en 7, 3, 1 y el último día.
- Página de Plan: comparación con precios en COP vía Intl (con impuestos si se cobran con ellos),
  plan actual resaltado; "Mejorar" → POST /billing/checkout-sessions → redirección SOLO a dominios
  de la lista permitida; resultado del checkout con consulta de estado; portal por
  POST /billing/portal-sessions.
- Cancelación fácil de encontrar, con explicación (acceso hasta fin de periodo, retención de
  datos), motivo opcional de una sola selección y "Reactivar".
- "Tu prueba terminó": elegir plan, continuar gratis (límites explicados) y exportar datos; fecha
  de eliminación de datos; "Necesito más tiempo" solo si trialExtensionAvailable.
- Al 100 %: explicación de que no se pierden mensajes de clientes (lo decide el backend); las
  acciones que exceden se ven deshabilitadas con motivo.
- Permisos: solo owner cambia plan, cancela y abre el portal; admin lo ve; agent y viewer no acceden.
ACTIVACIÓN GUIADA (features/onboarding)
- Pasos de GET /onboarding/progress: conectar canal, sincronizar catálogo, configurar el bot,
  probar el simulador, invitar a un compañero, primera conversación atendida; cada uno con por qué,
  tiempo estimado y enlace directo; automáticos los marca el servidor y manuales con
  PATCH /onboarding/steps/{id}; progreso "3 de 6" en texto; días de prueba al lado sin presionar;
  estado "activado" sobrio; se puede ocultar y volver a abrir.
ANALÍTICA
- Reutiliza el puerto Analytics de la 7B; solo añade, si se decidió, el adaptador real detrás de
  consentimiento. Eventos: signup_started, signup_completed, email_verified,
  onboarding_step_completed, activation_reached, trial_banner_viewed, upgrade_cta_clicked,
  checkout_started, plan_changed, trial_expired_viewed, extension_requested, trial_cancelled.

ESTADOS
Plantilla de calidad común de CLAUDE.md. Además: los 6 estados de suscripción; día 1, 8, 11 y
último de prueba; consumo 80 % y 100 %; función bloqueada; 402 por cada code; captcha fallido;
correo duplicado (neutral); enlace vencido; reenvío en enfriamiento; checkout en espera de
confirmación, exitoso, cancelado o sin cambio tras el tope de intentos; extensión ya usada.

RESPONSIVE
360 px: registro en una columna; comparación de planes en tarjetas; banner de una línea con acción
que no tapa contenido ni foco; checklist plegable. Escritorio: comparación en tabla accesible.

ACCESIBILIDAD
TrialBanner con role="status" sin anunciar cada segundo, texto + icono; candados con texto
("Incluido en Pro"); LimitMeter con porcentaje en texto; formularios con errores enlazados; captcha
sin prueba cognitiva; progreso del checklist en texto; prefers-reduced-motion respetado; axe sin
violaciones.

RESTRICCIONES TÉCNICAS
Nunca campos de tarjeta en el front; acceso decidido por el servidor (nada de reloj del cliente ni
banderas locales); sin estado de suscripción ni entitlements en el almacenamiento del navegador;
redirecciones de pago solo a dominios permitidos; analítica sin correo, teléfono, nombre ni
contenido de mensajes, y nada de terceros sin consentimiento; textos desde shared/i18n; precios con
Intl en COP y fechas en America/Bogota. Prohibido: cuentas regresivas falsas, casillas premarcadas de
marketing, cancelación escondida, textos que culpen a la persona usuaria.
Tests: funciones puras en sus límites y con el reloj del navegador adelantado y atrasado, Gate y
LimitMeter, banner por estado, interceptor 402, lista permitida, consulta posterior al checkout,
registro (validación, captcha, neutral), verificación vencida y reenvío, onboarding, permisos por rol.
Entrega docs/trial.md con máquina de estados, mapa de entitlements, textos, embudo de eventos y los
pasos para conectar el backend real.

CRITERIOS DE ACEPTACIÓN
- Con el panel de mocks se recorren día 1, 8, 11, último día, vencido, free, past_due y canceled, y cada uno se entiende y es honesto.
- Cambiar el reloj del navegador no concede ni quita acceso (test).
- Hay un único componente de consumo (LimitMeter) en dashboard, plan y límites.
- Ningún patrón engañoso; ningún dato de tarjeta en src/ (grep).
- axe sin violaciones; usable a 360 px; typecheck, lint, test y build en verde; el panel de simulación fuera del bundle de producción.
Muéstrame solo los errores al ejecutar comandos.
```

### 3. Prompt de verificación

```
Ahora revisa esto para saber si terminamos la sesión 12B. Tabla Punto | ¿Cumple? | Evidencia.
Si algún punto es NO, corrígelo y vuelve a verificar.
REGISTRO Y VERIFICACIÓN
1. /signup tiene validación Zod, términos NO premarcados con enlaces, captcha detrás de un puerto y
   promesa/duración tomadas de GET /billing/plans (muestra el código; `grep` de "14 días" literal en src/ = 0).
2. Tests: correo duplicado con respuesta neutral, captcha fallido, 422 y 429.
3. /verify-email cubre verificando, verificado, vencido y error, con reenvío y enfriamiento (tests).
4. Redirecciones solo a rutas internas (test).
SUSCRIPCIÓN Y ENTITLEMENTS
5. Los 6 estados existen como tipo cerrado y cada uno se prueba en pantalla (muestra capturas o tests).
6. Tests de los umbrales de urgencia en sus límites exactos (8, 7, 4, 3, 1 y 0 días).
7. Test del reloj: con el navegador adelantado y atrasado 2 días, los días restantes salen de serverTime y el acceso no cambia.
8. Gate y LimitMeter funcionan; las funciones bloqueadas se muestran con candado y camino para mejorar (test).
9. Interceptor 402: los 3 codes abren el UpgradePrompt correcto (tests).
10. Tras el checkout se consulta la suscripción con backoff y tope de intentos (test con temporizadores falsos).
11. El guard usa los entitlements del servidor; con acceso limitado, billing y exportación siguen disponibles (test).
12. No hay estado de suscripción ni entitlements en localStorage/sessionStorage (muestra el `grep`).
EXPERIENCIA DEL TRIAL
13. TrialBanner con variante por estado, cerrable por sesión y reaparece en 7, 3, 1 y último día; role="status" sin anuncios por segundo (tests).
14. Página de Plan: comparación accesible, plan actual resaltado, precios en COP vía Intl, "Mejorar" redirige solo si el dominio está en la lista permitida (test con un dominio no permitido).
15. Cancelación con explicación y "Reactivar" funcionando (tests).
16. "Tu prueba terminó" ofrece las 3 salidas y la fecha de eliminación de datos; "Necesito más tiempo" solo si trialExtensionAvailable (tests).
17. Avisos al 80 % y 100 % y acciones excedidas deshabilitadas con explicación.
18. Permisos: solo owner cambia plan, cancela y abre el portal; admin lo ve; agent y viewer no acceden (tests por rol).
ACTIVACIÓN, ANALÍTICA Y CALIDAD
19. Checklist en el dashboard y página /onboarding, con progreso en texto y enlaces directos; los pasos automáticos y manuales se reflejan (tests).
20. El sanitizador de analítica rechaza correo, teléfono, nombre y contenido de mensajes (test); sin consentimiento no se carga nada de terceros.
21. Los 12 eventos del embudo se emiten en el momento correcto (muestra la tabla evento → archivo).
22. `grep` de campos de tarjeta (number, cvc, cvv, expiry) en src/ devuelve 0.
23. Ningún texto usa patrones engañosos (revisa la lista de prohibidos y muestra la búsqueda).
24. axe sin violaciones en registro, verificación, plan, fin de prueba y onboarding; usables a 360 px.
25. docs/trial.md existe con estados, entitlements, textos, embudo y pasos para conectar el backend.
26. Con el panel de mocks recorriste: día 1, 8, 11, último día, vencido, free, past_due y canceled (describe lo que se ve en cada uno).
27. typecheck, lint, test y build en verde; el panel de simulación no aparece en el bundle de producción.
```

### 4. Puerta de salida (gente)
- [ ] Recorrieron cada estado de la cuenta con el panel de mocks (día 1, 8, 11, último día, vencido, gratuito, pago pendiente y cancelado) y los mensajes son claros y honestos.
- [ ] Leyeron todos los textos como si fueran clientes: no hay presión indebida ni letra pequeña escondida.
- [ ] Hicieron el registro completo y el checklist en un celular real o emulado.
- [ ] Confirmaron los precios, límites y comparación de planes con la tabla de decisiones.
- [ ] Un asesor legal revisó términos, privacidad, cobros y cancelación.
- [ ] Definieron qué evento marca la "activación" y dónde se mirará el embudo.
- [ ] Anotaron que, cuando exista el backend, hay que repetir el recorrido del checkout y de los avisos contra su entorno de pruebas.
→ Todo en SÍ: **prompt de cierre** con N = 12B.

---

# Sesión 12C: Tienda: inicio, categorías, búsqueda y filtros

**Responsable:** IA + gente · **Modelo:** Sonnet 5.5 · **Depende de:** Sesión 7B (no depende de la 12B: puede avanzar en paralelo con el panel) · **Alcance:** `src/features/storefront` (inicio, categoría y búsqueda), `src/app` (rutas de la tienda y tema) y pruebas.

**Flujo de compra:** Inicio → Descubrimiento de productos → Categoría o búsqueda.

### 1. Gente (antes del prompt)
- [ ] Definir el contenido del inicio **solo con lo que el catálogo real permite**: categorías destacadas, productos destacados o nuevos, avisos de políticas. Las secciones que la API no entregue no se muestran (no se inventan).
- [ ] Confirmar los filtros que tienen sentido para cada catálogo real (por ejemplo talla, color, marca, rango de precio) y el orden por defecto.
- [ ] Redactar o aprobar los textos del inicio, de "sin resultados" y de las políticas visibles.
- [ ] Decidir si el inicio ofrece el asistente como entrada secundaria (nunca como único camino).
- [ ] Si hay tema por negocio, entregar un tema de prueba para validar que se aplica sin romper contraste.

### 2. Prompt de la sesión

```
Sesión 12C: tienda, parte 1 (inicio, categorías, búsqueda y filtros).
Lee solo CLAUDE.md, docs/decisiones.md, docs/sesiones/7B.md, la sección de
tienda de api/openapi.yaml y los insumos de contenido: <inicio, filtros, textos>.
Puedes tocar solo: src/features/storefront, src/app (rutas de la tienda y aplicación del tema) y
pruebas. Reutiliza los componentes de shared/ui/commerce y los hooks de shared/commerce: no
dupliques componentes ni añadas librerías visuales. Si ya existe algo parecido, compara y completa.
Resume tu plan en 5 líneas y señala decisiones abiertas antes de codificar.

OBJETIVO
Que una persona pueda llegar a los productos por navegación de categorías, búsqueda directa,
filtros y orden, de forma clara y rápida, sin necesidad de usar el asistente.

CONTEXTO
Tienda pública, mobile first, un negocio por dominio (GET /store/config). Estándar UX/UI de
comercio. Prohibidos los patrones engañosos y la urgencia artificial.

FLUJO DE COMPRA AFECTADO
Inicio → Descubrimiento de productos → Categoría o búsqueda (termina al abrir la ficha).

COMPONENTES AFECTADOS
StorefrontLayout, CatalogLayout, Header + MainNav, StoreFooter, CategoryMenu, SearchBox, Breadcrumbs,
ProductGrid/ProductList, ProductCard, FiltersPanel, SortSelect, FilterChip, ResultStates,
CartIndicator (solo lectura), AssistantLauncher (solo la ranura).

COMPORTAMIENTO ESPERADO
- Tema: aplica el tema del negocio de GET /store/config validando que solo cambien los tokens
  permitidos y que se mantenga el contraste AA; si el tema es inválido, usa el predeterminado.
- Inicio (/): cabecera con búsqueda visible, categorías, y las secciones que la API entregue
  (destacados, novedades); banner informativo de políticas (envíos, devoluciones) sin urgencia
  falsa; el asistente solo como entrada secundaria. En todas las páginas, StoreFooter con datos
  del vendedor, canal de atención/PQR y enlaces legales.
- Categoría (/c/:slug): migas de pan cuando aportan orientación, título, número de resultados,
  orden (relevancia, precio ascendente y descendente, novedades), filtros construidos SOLO con los
  facets reales que devuelve la API (valores con conteos, selección múltiple y rango de precio),
  chips de filtros activos y "limpiar todo", filtros y orden en la URL, paginación por cursor con
  botón "Cargar más" (sin scroll infinito que impida llegar al pie), y al volver desde una ficha se
  conservan posición de scroll, filtros y página.
- Búsqueda (/search?q=): caja visible en todas las páginas, sugerencias de productos y categorías
  mientras se escribe (con debounce y teclado), resultados con el mismo panel de filtros y orden,
  y, si no hay resultados, mensaje claro con acciones para recuperarse (revisar ortografía, quitar
  filtros, ver categorías populares). La tolerancia a errores de escritura la decide la API.
- Tarjeta de producto: imagen, nombre, precio (y precio anterior solo si es real), disponibilidad y
  resumen de variantes; agregar al carrito rápido SOLO si el producto no requiere elegir variante;
  en otro caso, el botón lleva a la ficha.
- Filtros en móvil: hoja inferior con contador de resultados en el botón "Ver N resultados",
  aplicar y limpiar; el cambio de filtros no pierde la posición ni el foco.

ESTADOS
Carga con skeletons del tamaño final (sin saltos), error con reintento, sin resultados con
sugerencias, sin conexión, tema inválido (usa el predeterminado) y catálogo vacío.

RESPONSIVE
360 px: cuadrícula de 2 columnas, búsqueda visible, filtros en hoja inferior. Tablet: 3 columnas.
Escritorio: 4 columnas y filtros laterales. Sin scroll horizontal.

ACCESIBILIDAD
Landmarks (header, nav, main, footer), título de documento y foco al <h1> por ruta, SearchBox
con patrón combobox, número de resultados anunciado (aria-live educado) al filtrar, filtros
operables con teclado, tarjetas con un único enlace principal, texto alternativo en imágenes, foco
visible y objetivos táctiles de 44 px.

RESTRICCIONES TÉCNICAS
Datos solo vía hooks de shared/commerce; sin imports entre features; filtros, orden y búsqueda en
la URL (useSearchParams); imágenes con srcset y relación de aspecto fija; eventos de analítica por
el puerto Analytics sin datos personales (view_item_list, search, select_item, filter_applied); textos
en el catálogo i18n; sin librerías visuales nuevas.

CRITERIOS DE ACEPTACIÓN
- Se puede llegar a una ficha por categoría, por búsqueda y con filtros, sin el asistente.
- Filtros y orden sobreviven a recargar y a volver desde una ficha (test).
- Los filtros mostrados coinciden con los facets de la API; ningún filtro inventado (test).
- Sin resultados ofrece vías de recuperación (test).
- axe sin violaciones; teclado completo; se ve bien a 360 px.
- typecheck, lint, test y build en verde.
Muéstrame solo los errores al ejecutar comandos.
```

### 3. Prompt de verificación

```
Ahora revisa esto para saber si terminamos la sesión 12C. Tabla Punto | ¿Cumple? | Evidencia.
Si algún punto es NO, corrígelo y vuelve a verificar.
1. Recorrido sin asistente: inicio → categoría → ficha, e inicio → búsqueda → ficha (describe o graba el recorrido e2e).
2. El inicio muestra solo secciones que entrega la API; con una sección vacía no aparece (test).
3. Los filtros mostrados son exactamente los facets de la API (test) y los conteos coinciden.
4. Filtros, orden y búsqueda viven en la URL y sobreviven a recargar (test).
5. Al volver desde una ficha se conservan scroll, filtros y página (test).
6. "Cargar más" usa cursor; no hay scroll infinito que impida llegar al pie (describe la comprobación).
7. SearchBox con sugerencias de productos y categorías, debounce, teclado y Esc (tests).
8. Sin resultados: mensaje claro con acciones de recuperación (test).
9. Tarjetas: precio anterior solo si es real; "agregar rápido" solo sin variantes (tests).
10. Móvil: filtros en hoja inferior con "Ver N resultados"; escritorio: filtros laterales (capturas a 360 y 1280 px).
11. El tema del negocio se aplica con tokens permitidos y un tema inválido se ignora (test); el contraste AA se mantiene.
12. Estados: carga sin saltos de diseño (CLS medido), error con reintento, sin conexión, catálogo vacío.
13. Anuncio aria-live del número de resultados al filtrar; landmarks, título y foco al <h1> (tests).
14. Eventos de analítica emitidos sin datos personales (test).
15. No hay patrones engañosos ni urgencia artificial (revisa textos y componentes).
16. No se duplicaron componentes ni se añadieron librerías visuales (muestra el diff de package.json y el grep de duplicados).
16b. StoreFooter aparece en todas las páginas de la tienda con datos del vendedor, canal de atención y enlaces legales tomados de GET /store/config.
17. axe sin violaciones; se ve bien a 360 px.
18. typecheck, lint, test y build en verde.
```

### 4. Puerta de salida (gente)
- [ ] Buscaron cinco productos reales de formas distintas (nombre, categoría, filtro, error de ortografía) y llegaron sin esfuerzo.
- [ ] Probaron en un celular real con conexión lenta.
- [ ] Los filtros tienen sentido para cada catálogo real.
- [ ] Un tema de prueba se ve bien y mantiene el contraste.
→ Todo en SÍ: **prompt de cierre** con N = 12C.

---

# Sesión 12D: Tienda: ficha de producto y carrito

**Responsable:** IA + gente · **Modelo:** Sonnet 5.5 · **Depende de:** Sesión 12C · **Alcance:** `src/features/storefront` (ficha y carrito) y pruebas.

**Flujo de compra:** Ficha de producto → Carrito.

### 1. Gente (antes del prompt)
- [ ] Confirmar la información obligatoria de la ficha según el catálogo real (marca, SKU, medidas, composición, cuidados).
- [ ] Redactar o aprobar los textos de plazos de entrega, envíos, devoluciones y garantía.
- [ ] Decidir la cantidad máxima por pedido y si se muestra "pocas unidades" (solo con dato real y sin énfasis).
- [ ] Confirmar que los cupones y descuentos por código **no** entran en esta fase (no están en el alcance salvo que lo decidan).
- [ ] Decidir cómo se avisa de un cambio de precio o de stock en el carrito.

### 2. Prompt de la sesión

```
Sesión 12D: tienda, parte 2 (ficha de producto y carrito).
Lee solo CLAUDE.md, docs/decisiones.md, docs/sesiones/12C.md, la sección de tienda de api/openapi.yaml
y los insumos de contenido: <información de ficha, textos de políticas, reglas de cantidad>.
Puedes tocar solo: src/features/storefront (ficha y carrito) y pruebas. Reutiliza shared/ui/commerce
y shared/commerce sin duplicar componentes ni añadir librerías visuales. Si ya existe algo parecido,
compara y completa. Resume tu plan en 5 líneas y señala decisiones abiertas antes de codificar.

OBJETIVO
Que la persona entienda bien el producto, elija su variante sin errores, lo agregue al carrito con
confirmación clara y pueda revisar y editar el carrito sin perder su progreso.

CONTEXTO
Se llega desde categoría, búsqueda o recomendaciones del asistente. El carrito es del servidor
(cartId opaco). Los precios, totales y avisos los entrega la API. Estándar UX/UI de comercio.

FLUJO DE COMPRA AFECTADO
Ficha de producto → Carrito (termina al pulsar "Ir a pagar").

COMPONENTES AFECTADOS
ProductLayout, ProductGallery, PriceBlock, AvailabilityBadge, VariantSelector, QuantityStepper,
AddToCartButton, Breadcrumbs, ProductCard (relacionados), CartIndicator, CartLines, CartSummary,
mini-carrito, ResultStates, AssistantLauncher (solo la ranura y el atajo "preguntar sobre este producto").

COMPORTAMIENTO ESPERADO
- Ficha (/p/:slug): galería con ampliación, deslizar y teclado; nombre; PriceBlock con precio actual
  TOTAL con impuestos incluidos (obligatorio en Colombia), precio anterior solo si es real y costos
  adicionales ya conocidos;
  disponibilidad y plazo de entrega estimado; selector de variantes que actualiza precio, imágenes y
  disponibilidad, muestra las combinaciones no disponibles con su motivo y NO preselecciona tallas
  ni opciones que cambien el precio; la variante elegida se refleja en la URL; cantidad con mínimo y
  máximo; descripción con SafeHtml y especificaciones; resumen de políticas de envío, devoluciones y
  garantía, y LegalNotice con el derecho de retracto y el plazo de entrega;
  productos relacionados que entrega la API; migas de pan.
- Agregar al carrito: el botón se bloquea durante la petición, muestra confirmación no bloqueante
  (mini-carrito con "Ver carrito" y "Seguir comprando") sin redirigir a la fuerza y con anuncio
  accesible; si falta elegir variante, el error se explica junto al selector y lleva el foco a él.
- Atajo al asistente: botón secundario "Preguntar sobre este producto" que abre el asistente con el
  producto como contexto (la lógica del asistente llega en la Sesión 12F; aquí solo el atajo).
- Carrito (/cart y mini-carrito): líneas con imagen, nombre, variante, precio unitario y total de
  línea; cantidad editable (stepper con mínimo 1 y máximo según stock), eliminar con "Deshacer" (en
  lugar de confirmación bloqueante); resumen con subtotal, impuestos, envío (estimado o "se calcula
  en el checkout" dicho con claridad) y total; avisos cuando la API informa cambio de precio o de
  stock, con acciones claras (aceptar el nuevo precio, quitar el producto, elegir alternativa);
  persistencia: se recupera al recargar, al volver desde otra página y entre pestañas, sin perder
  progreso; carrito vacío con acceso claro para seguir comprando; botón "Ir a pagar" siempre
  visible (fijo en móvil sin tapar contenido); sin cupones ni funciones fuera del alcance.
- Prevención de duplicados: ningún doble clic agrega dos veces; las mutaciones se bloquean mientras
  están en curso.

ESTADOS
Ficha: carga con skeleton del tamaño final, producto no encontrado (404) con vías de recuperación,
producto agotado (con alternativas y sin botón engañoso), error con reintento. Carrito: carga,
vacío, error, línea sin stock (409 out_of_stock), precio cambiado (409 price_changed), carrito
expirado (se recrea y se explica).

RESPONSIVE
360 px: galería a ancho completo, información en orden de lectura, botón de agregar visible sin
tapar la información, resumen del carrito debajo de las líneas, "Ir a pagar" fijo. Escritorio:
galería y compra en dos columnas, resumen del carrito lateral.

ACCESIBILIDAD
Galería operable con teclado y alt en cada imagen; VariantSelector como grupo con etiqueta y
estados no disponibles anunciados; mini-carrito y avisos con aria-live educado; QuantityStepper
con etiquetas; foco gestionado al abrir y cerrar el mini-carrito; errores asociados a sus campos;
estados no dependientes solo del color; objetivos táctiles de 44 px.

RESTRICCIONES TÉCNICAS
Datos solo vía shared/commerce; sin imports entre features; la descripción HTML del catálogo se
muestra SOLO con el componente SafeHtml (ningún otro mecanismo); nada de datos personales en
almacenamiento; precios y totales siempre del servidor; eventos de analítica (view_item,
add_to_cart, remove_from_cart, view_cart) por el puerto Analytics sin datos personales; textos en el
catálogo i18n; sin librerías visuales nuevas.

CRITERIOS DE ACEPTACIÓN
- Se puede elegir variante, agregar al carrito, editar cantidades, eliminar y deshacer, y llegar a
  "Ir a pagar" sin usar el asistente.
- No se puede agregar un producto con variante sin elegirla, y el error es claro (test).
- Doble clic no duplica la línea (test).
- Cambio de precio y falta de stock se avisan y se resuelven con acciones claras (tests).
- El carrito sobrevive a recargar y se sincroniza entre pestañas (tests).
- axe sin violaciones; teclado completo; se ve bien a 360 px.
- typecheck, lint, test y build en verde.
Muéstrame solo los errores al ejecutar comandos.
```

### 3. Prompt de verificación

```
Ahora revisa esto para saber si terminamos la sesión 12D. Tabla Punto | ¿Cumple? | Evidencia.
Si algún punto es NO, corrígelo y vuelve a verificar.
FICHA
1. La ficha muestra galería, precio, impuestos, disponibilidad, plazo de entrega, variantes, cantidad, descripción saneada, políticas y relacionados (describe con una captura a 360 y 1280 px).
2. La variante elegida actualiza precio, imágenes y disponibilidad, y se refleja en la URL (test).
3. No se preselecciona talla ni opción que cambie el precio; agregar sin elegir variante muestra el error junto al selector y mueve el foco allí (test).
4. Las combinaciones no disponibles se ven con su motivo (test).
5. La descripción se muestra con SafeHtml: una con <script> o <img onerror> sale limpia (test).
5b. El precio mostrado es el total con impuestos y la ficha muestra LegalNotice con retracto y plazo de entrega (test).
6. Producto agotado y 404 tienen estados con vías de recuperación (tests).
AGREGAR AL CARRITO Y CARRITO
7. El botón se bloquea durante la petición y un doble clic no duplica la línea (test).
8. La confirmación de agregado no bloquea, no redirige a la fuerza y se anuncia de forma accesible (test).
9. Cantidad editable con mínimo y máximo; eliminar con "Deshacer" (tests).
10. Cambio de precio (price_changed) y falta de stock (out_of_stock) se avisan y se resuelven con acciones claras (tests).
11. El carrito sobrevive a recargar, a navegar y entre pestañas; un carrito expirado se recrea y se explica (tests).
12. El envío aparece como estimado o "se calcula en el checkout" dicho con claridad; ningún cargo oculto.
13. "Ir a pagar" siempre visible, fijo en móvil sin tapar contenido (captura a 360 px).
14. Carrito vacío con acceso para seguir comprando.
TRANSVERSAL
15. El atajo "Preguntar sobre este producto" existe como botón secundario y la tienda funciona igual con el asistente desactivado.
16. Eventos de analítica emitidos sin datos personales (test).
17. Sin patrones engañosos ni urgencia artificial (revisa textos y componentes); sin cupones ni funciones fuera de alcance.
18. No se duplicaron componentes ni se añadieron librerías visuales.
19. axe sin violaciones; teclado completo en galería, variantes, cantidad y carrito.
20. typecheck, lint, test y build en verde.
```

### 4. Puerta de salida (gente)
- [ ] Compraron "en seco" tres productos distintos (con variante, sin variante y agotado) y el flujo es claro.
- [ ] Cambiaron un precio y un stock en los mocks y vieron los avisos.
- [ ] Probaron en un celular real con una mano: ficha, variante, agregar, carrito.
- [ ] Revisaron los textos de plazos, envíos y devoluciones.
→ Todo en SÍ: **prompt de cierre** con N = 12D.

---

# Sesión 12E: Tienda: checkout y confirmación del pedido

**Responsable:** IA + gente · **Modelo:** Opus 5.5 · **Depende de:** Sesión 12D · **Alcance:** `src/features/storefront` (checkout, retorno de pago y confirmación) y pruebas.

**Flujo de compra:** Checkout → Confirmación del pedido.

### 1. Gente (antes del prompt; obligatorio)
- [ ] Decidir la estructura del checkout con el menor número razonable de pasos. Recomendación habitual: contacto y entrega, envío y pago, y revisión final, en una sola página con secciones o en tres pasos cortos.
- [ ] Confirmar que se permite **comprar como invitado** y los campos mínimos obligatorios.
- [ ] Definir los métodos de entrega y de pago disponibles y la cobertura geográfica (departamentos y municipios) con el backend.
- [ ] Confirmar con el backend: el borrador del checkout se guarda en el servidor, la creación del pedido acepta Idempotency-Key, el pago se hace en la página alojada de la pasarela y el estado del pedido solo lo confirma el servidor.
- [ ] Redactar o aprobar los textos de términos, privacidad (consentimiento de datos personales), la casilla de aceptación (NO premarcada), los mensajes de error y la confirmación. Validar con un asesor legal lo que corresponda.
- [ ] Definir por qué canal se envía la confirmación (correo o WhatsApp) y quién la envía (el backend).
- [ ] Confirmar los métodos de pago por tipo (pasarela con redirección, contra entrega, transferencia, efectivo en corresponsal) y qué significa "pedido confirmado" en cada uno.
- [ ] Entregar los textos legales del checkout: retracto, plazo de entrega, garantía, datos del vendedor y autorización de datos personales (validados con asesor legal).

### 2. Prompt de la sesión

```
Sesión 12E: tienda, parte 3 (checkout y confirmación del pedido).
Lee solo CLAUDE.md, docs/decisiones.md, docs/sesiones/12D.md, la sección de tienda de api/openapi.yaml
y las decisiones del checkout: <estructura, campos, métodos de entrega y pago, cobertura, textos>.
Puedes tocar solo: src/features/storefront (checkout, retorno de pago y confirmación) y pruebas.
Reutiliza shared/ui/commerce y shared/commerce sin duplicar componentes ni añadir librerías visuales.
Si ya existe algo parecido, compara y completa. Resume tu plan en 5 líneas y señala decisiones abiertas.

OBJETIVO
Que una persona complete la compra con el menor número razonable de pasos, entendiendo en todo
momento qué va a pagar, y reciba una confirmación clara que solo se muestre cuando el sistema
haya confirmado realmente el pedido.

CONTEXTO
Desde el carrito. Compra como invitado. El pago lo realiza la pasarela en su página alojada: el
front nunca captura ni toca datos de tarjeta. El servidor guarda el borrador del checkout y valida
stock, precio, cobertura y pago. Estándar UX/UI de comercio: sin cargos ocultos, sin opciones
preseleccionadas que perjudiquen, sin urgencia artificial.

FLUJO DE COMPRA AFECTADO
Carrito → Checkout → Confirmación del pedido.

COMPONENTES AFECTADOS
CheckoutLayout (cabecera mínima), secciones de CheckoutForm (contacto, dirección de Colombia,
entrega, pago, revisión), DeliveryMethodOption, PaymentMethodOption, OrderSummary, OrderConfirmation,
ResultStates, indicador de progreso, resumen del pedido colapsable en móvil.

COMPORTAMIENTO ESPERADO
- Checkout (/checkout): cabecera mínima con enlace claro para volver al carrito, indicador de
  progreso, y sin navegación que distraiga. Se crea con POST /store/checkouts { cartId } y cada
  sección se guarda en el servidor con PATCH; en el navegador solo se conservan el id del checkout y
  su clave de idempotencia (los datos personales viven en memoria y en el servidor, nunca en
  localStorage ni sessionStorage).
- Contacto: nombre, correo y teléfono (+57) con formato tolerante. Dirección de Colombia:
  departamento, municipio, dirección, complemento o barrio e indicaciones; atributos autocomplete y
  teclados correctos (tel, email). Sin crear cuenta obligatoria.
- Validación contextual: al salir de cada campo y al enviar; mensajes que dicen cómo corregir; nunca
  se borra lo ya escrito; al enviar con errores, un resumen y el foco al primer campo inválido.
- Entrega: opciones de GET /store/checkouts/{id}/delivery-options con costo y plazo; al elegir una,
  el total se actualiza; si la dirección no tiene cobertura (delivery_unavailable) se explica y se
  ofrece corregir la dirección. NO se preselecciona la opción más cara ni una que perjudique.
- Pago: métodos de GET /store/checkouts/{id}/payment-methods según su kind: hosted_redirect se
  completa en la página alojada de la pasarela (se redirige solo si el dominio está en la lista
  permitida); cash_on_delivery, bank_transfer y cash_voucher no redirigen y muestran sus
  instrucciones en la confirmación.
- Resumen del pedido siempre visible o a un toque (colapsable en móvil): líneas, subtotal, envío,
  impuestos y total final, sin cargos nuevos en el último paso.
- Revisión final y confirmación explícita: se repiten contacto, dirección, entrega con su plazo,
  pago y total, más LegalNotice (retracto y plazo de entrega aceptado);
  casilla de términos y privacidad NO premarcada; botón "Confirmar y pagar" con el total.
- Prevención de duplicados: la Idempotency-Key se genera UNA vez por checkout y se guarda junto al
  checkoutId (con caducidad), de modo que reintentos, recargas y "atrás" reutilizan la misma clave;
  además, el servidor devuelve el mismo pedido si ese checkout ya se completó. Botón bloqueado
  durante la petición y reintento seguro tras un error de red.
- Recuperación de errores: stock agotado (out_of_stock) con opción de quitar o cambiar el producto;
  precio cambiado (price_changed) con confirmación explícita del nuevo total antes de continuar;
  pago rechazado con posibilidad de reintentar con otro método sin perder los datos; tiempo de
  espera agotado con estado claro y sin duplicar.
- Retorno de la pasarela (/checkout/result): si llega un token de pedido, lo intercambia de
  inmediato por una sesión corta (POST /store/orders/{id}/access-sessions) y lo retira de la URL
  con history.replaceState; luego consulta el estado del pedido al servidor con
  reintentos y espera progresiva; muestra pagado, pendiente o rechazado tal como lo informa el
  servidor; "pendiente" se explica con claridad y NO se presenta como confirmado.
- Confirmación (/order/:id, con la sesión corta del pedido; el token nunca queda en la URL ni se
  envía como Referer: Referrer-Policy no-referrer en estas rutas). Muestra orderStatus y
  paymentStatus por separado: un pedido contra entrega se muestra "confirmado, pago al recibir" y
  un pago pendiente nunca se presenta como pagado. Incluye número de pedido, resumen,
  método de pago y de entrega, entrega estimada, próximos pasos, cómo contactar soporte y acceso para
  seguir comprando; menciona el envío de la confirmación por correo o WhatsApp solo si el servidor
  lo confirma; LegalNotice con retracto, garantía y canal de atención. Sin ofertas agresivas ni
  ventas cruzadas que distraigan.

ESTADOS
Carga, error con reintento, validación por campo, sin cobertura, stock agotado, precio cambiado,
pago pendiente, pago rechazado, timeout, carrito vacío al entrar a /checkout (redirige al carrito
con explicación), pedido no encontrado o token inválido, sin conexión.

RESPONSIVE
360 px: una columna, secciones colapsables con resumen del pedido a un toque, botón principal fijo
sin tapar campos, teclados adecuados por campo. Escritorio: formulario y resumen en dos columnas.

ACCESIBILIDAD
Etiquetas y ayuda enlazadas, errores asociados a su campo (aria-invalid y aria-describedby), resumen
de errores con foco, autocomplete correcto, orden de tabulación lógico, progreso comunicado a
lectores de pantalla, mensajes de estado con aria-live educado, no depender solo del color, y
objetivos táctiles de 44 px.

RESTRICCIONES TÉCNICAS
Nunca campos de tarjeta en el front; datos personales no se guardan en localStorage ni
sessionStorage; el token del pedido no va a analítica ni a registros y se retira de la URL; la URL
de pago solo se sigue si su dominio está permitido; el estado del pedido sale únicamente de
GET /store/orders/{id}; Idempotency-Key ligada al checkout; eventos de analítica (begin_checkout, add_shipping_info,
add_payment_info, purchase) por el puerto Analytics sin datos personales y "purchase" solo cuando
el servidor informa orderStatus confirmed (en contra entrega no se espera al pago); textos en el catálogo i18n; sin librerías visuales nuevas.

CRITERIOS DE ACEPTACIÓN
- Se completa una compra como invitado de principio a fin, en el menor número razonable de pasos.
- Doble clic, recarga y "atrás" no crean pedidos duplicados (tests).
- Cada error (stock, precio, cobertura, pago rechazado, timeout, pendiente) permite recuperarse sin perder datos (tests).
- La confirmación solo aparece cuando el servidor informa el pedido como confirmado (test).
- Ningún dato personal en almacenamiento del navegador ni campos de tarjeta (greps).
- axe sin violaciones; formulario operable con teclado; se ve bien a 360 px.
- typecheck, lint, test y build en verde.
Muéstrame solo los errores al ejecutar comandos.
```

### 3. Prompt de verificación

```
Eres un revisor independiente en una conversación nueva: no escribiste este código. Lee solo
CLAUDE.md, la nota de la sesión anterior, el prompt de esta sesión (te lo pego) y el diff de la rama
(git diff <rama base>...HEAD). No te fíes de afirmaciones: cada SÍ necesita evidencia ejecutada por ti.
Ahora revisa esto para saber si terminamos la sesión 12E. Tabla Punto | ¿Cumple? | Evidencia.
Si algún punto es NO, corrígelo y vuelve a verificar.
ESTRUCTURA Y FORMULARIO
1. Compra completa como invitado, de carrito a confirmación, en el número de pasos acordado (muestra el e2e).
2. Datos personales: `grep` de localStorage/sessionStorage no muestra nombre, correo, teléfono ni dirección; solo se guardan el id del checkout y su clave de idempotencia (muestra el grep).
3. `grep` de campos de tarjeta (number, cvc, cvv, expiry) en src/ = 0; el pago se hace en la página alojada.
4. Dirección de Colombia con departamento, municipio, dirección, complemento e indicaciones; autocomplete y teclados correctos (test).
5. Validación contextual: al salir del campo y al enviar; no se borra lo escrito; resumen de errores con foco al primer inválido (test).
ENTREGA, PAGO Y TOTALES
6. Las opciones de entrega muestran costo y plazo y el total se actualiza al elegir (test).
7. Ninguna opción de entrega o pago viene preseleccionada de forma perjudicial; la casilla de términos NO está premarcada (test).
8. El resumen del pedido está siempre visible o a un toque y no aparecen cargos nuevos en el último paso (test comparando el total del carrito con el total final).
9. Revisión final: se repiten datos, entrega, pago y total, y el botón dice "Confirmar y pagar" con el total.
DUPLICADOS Y ERRORES
10. La Idempotency-Key se genera una vez por checkout y se reutiliza; doble clic, recarga en el último paso y "atrás" no crean un segundo pedido; completar dos veces el mismo checkout devuelve el mismo pedido (tests).
11. Error de stock (out_of_stock): permite quitar o cambiar el producto sin perder datos (test).
12. Precio cambiado (price_changed): exige confirmar el nuevo total antes de continuar (test).
13. Cobertura (delivery_unavailable): explica y permite corregir la dirección (test).
14. Pago rechazado: permite reintentar con otro método sin perder datos (test).
15. Timeout y pago pendiente: estado claro, sin duplicar, y "pendiente" nunca se muestra como confirmado (tests).
16. La URL de pago solo se sigue si su dominio está permitido (test con un dominio no permitido).
RETORNO Y CONFIRMACIÓN
17. El retorno de la pasarela consulta el estado al servidor con espera progresiva y tope de intentos (test con temporizadores falsos).
18. La confirmación solo aparece cuando el servidor informa el pedido confirmado; con token inválido o pedido inexistente muestra un estado claro (tests).
18b. orderStatus y paymentStatus se muestran por separado; contra entrega se ve como "confirmado, pago al recibir" y no redirige a la pasarela (test).
18c. El token del pedido se intercambia por sesión y desaparece de la URL; las rutas de pedido envían Referrer-Policy no-referrer (test).
18d. Revisión final y confirmación muestran plazo de entrega y LegalNotice con retracto; el total incluye impuestos y envío antes de confirmar (test).
19. La confirmación muestra número, resumen, entrega estimada, próximos pasos y soporte; sin ventas cruzadas agresivas.
20. El evento "purchase" se emite solo con confirmación del servidor y sin datos personales ni el token del pedido (test).
TRANSVERSAL
21. Carrito vacío al entrar a /checkout redirige al carrito con explicación (test).
22. Sin patrones engañosos, cargos ocultos ni urgencia artificial (revisa textos y componentes).
23. No se duplicaron componentes ni se añadieron librerías visuales.
24. axe sin violaciones; formulario completo con teclado; se ve bien a 360 px con botón principal fijo sin tapar campos.
25. typecheck, lint, test y build en verde.
```

### 4. Puerta de salida (gente, obligatoria)
- [ ] Hicieron una compra completa en un celular real o emulado, como invitado, y entendieron qué pagaban en cada momento.
- [ ] Forzaron con el panel de mocks cada error (stock, precio, cobertura, pago rechazado, pendiente, timeout) y la recuperación fue clara.
- [ ] Probaron hacer doble clic y recargar en el último paso: no hubo pedido duplicado.
- [ ] Un asesor legal revisó términos, privacidad y textos de confirmación.
- [ ] Anotaron que, con el backend real, hay que repetir el recorrido contra el entorno de pruebas de la pasarela.
→ Todo en SÍ: **prompt de cierre** con N = 12E.

---

# Sesión 12F: Asistente conversacional de ventas en la tienda

**Responsable:** IA + gente · **Modelo:** Opus 5.5 · **Depende de:** Sesiones 7, 12D y 12E · **Alcance:** `src/features/assistant`, `src/app` (montaje del asistente en el layout de la tienda) y pruebas.

**Flujo de compra:** transversal (descubrimiento, ficha, carrito y checkout), siempre como apoyo y nunca como único camino.

### 1. Gente (antes del prompt)
- [ ] Definir el tono, el mensaje de bienvenida y el aviso de que se conversa con un asistente de IA.
- [ ] Confirmar con el backend las reglas del asistente: solo catálogo real, políticas comerciales de la fuente oficial, qué hace cuando no sabe y cuándo pasa a un asesor.
- [ ] Definir horarios y expectativas del asesor humano (tiempo de espera, qué ocurre fuera de horario).
- [ ] Decidir qué contexto puede recibir el asistente (producto que se mira, carrito) y comunicarlo con claridad en el aviso de privacidad.
- [ ] Confirmar qué plan incluye el asistente (entitlement) y el mensaje neutral cuando se alcanza el límite.

### 2. Prompt de la sesión

```
Sesión 12F: asistente conversacional de ventas en la tienda.
Lee solo CLAUDE.md, docs/decisiones.md, docs/sesiones/12E.md, docs/sesiones/7.md, la sección del
asistente en api/openapi.yaml y las reglas acordadas: <tono, bienvenida, aviso de IA, handoff,
entitlement>.
Puedes tocar solo: src/features/assistant, src/app (montaje en el layout de la tienda) y pruebas.
Reutiliza shared/ui/commerce (AssistantLauncher, AssistantPanel, ProductRecommendationCard,
VariantSelector, CartSummary) y shared/commerce. No dupliques componentes ni añadas librerías
visuales. Resume tu plan en 5 líneas y señala decisiones abiertas antes de codificar.

OBJETIVO
Que el asistente ayude a descubrir, comparar, elegir variantes y avanzar en la compra, sin
competir con la tienda tradicional ni sustituirla.

CONTEXTO
La tienda funciona completa sin el asistente. El asistente solo recomienda productos del catálogo
real, no inventa productos, precios, disponibilidad, descuentos ni políticas, y no confirma ventas:
las operaciones de compra las valida el backend. El estado de un pedido solo sale de
GET /store/orders/{id}. Estándar UX/UI de comercio.

FLUJO DE COMPRA AFECTADO
Transversal: Descubrimiento → Ficha → Carrito → Checkout, con atajos desde cada tramo.

COMPONENTES AFECTADOS
AssistantLauncher, AssistantPanel, bloques de mensaje (texto, tarjetas de producto, comparación,
selector de variantes, respuestas rápidas, resumen del carrito, aviso de traspaso), ProductRecommendationCard,
VariantSelector, CartSummary, indicador de escritura, estado de traspaso a asesor.

COMPORTAMIENTO ESPERADO
- Launcher discreto: aparece en la ranura reservada, nunca sobre los botones de compra, "Ir a pagar"
  ni la información esencial; en móvil se integra de forma que no tape la barra de compra; se puede
  ocultar. Si assistant.enabled es falso o el plan no lo incluye, no aparece y la tienda no cambia.
- Panel: en móvil, hoja a pantalla completa con cierre claro; en escritorio, panel lateral no modal;
  la conversación se conserva al navegar entre páginas (en memoria; solo el conversationId opaco va
  a sessionStorage para recuperarla al recargar, y el conversationToken vive solo en memoria y se
  vuelve a pedir si se pierde); aviso visible de que es un asistente de IA;
  Esc cierra y devuelve el foco al launcher.
- Mensajes con respuesta en streaming por bloques tipados de POST /store/assistant/messages, con
  indicador de escritura, cancelar y reintentar:
  - text: texto plano con un subconjunto mínimo y seguro de formato (nunca HTML).
  - product_refs: solo ids; el front hidrata nombre, imagen, precio y disponibilidad desde el
    catálogo real y muestra ProductRecommendationCard; precio y disponibilidad NUNCA salen del texto del asistente.
  - comparison: tarjetas o tabla compacta con atributos reales del catálogo.
  - variant_prompt: usa el VariantSelector real para elegir variante.
  - quick_replies: botones de respuesta rápida.
  - cart_summary_request: muestra el resumen REAL del carrito.
  - handoff_notice: estado del traspaso.
- Acciones: "Añadir al carrito" es siempre un botón explícito que llama a la API de carrito
  estándar (no es un efecto implícito de la respuesta del asistente) y muestra el resultado real,
  incluidos avisos de stock o precio; "Ver producto" y "Ir al carrito" navegan por rutas normales;
  para el checkout, el asistente orienta con enlaces y no completa la compra por la persona.
- No confirma ventas: no existe ningún bloque con el que el asistente declare una compra
  confirmada. Mensajes sobre pedidos se muestran con el componente de pedido que lee el servidor.
- Cuando no sabe: respuesta honesta ("no tengo ese dato") con alternativas y oferta de asesor.
- Traspaso a asesor: POST /store/assistant/handoff; muestra "esperando asesor" con expectativa de
  tiempo y alternativa (dejar un contacto, con autorización de datos personales no premarcada), y
  continúa la conversación cuando responde por el stream público
  GET /store/assistant/conversations/{id}/events con conversationToken (un adaptador del puerto
  RealtimeClient de la Sesión 7; nunca el JWT del panel).
- Contexto: envía solo el id del producto que se mira y el cartId, y lo explica en el aviso de
  privacidad; no envía datos personales del checkout.
- Límites: si se alcanza el límite del plan o hay un 429, mensaje neutral y la tienda sigue.

ESTADOS
Cerrado, abierto vacío (bienvenida y sugerencias), escribiendo, error de red o de servicio con
reintento, límite alcanzado, sin disponibilidad del asistente, esperando asesor, asesor conectado,
producto del bloque no encontrado (se omite con elegancia).

RESPONSIVE
360 px: hoja a pantalla completa con el campo de texto sobre el teclado y botón de cierre visible;
escritorio: panel lateral sin cubrir el contenido principal ni los botones de compra.

ACCESIBILIDAD
Lista de mensajes con role="log" y aria-live educado; panel con foco gestionado (modal en móvil con
trampa de foco, no modal en escritorio); tarjetas y botones operables con teclado; etiquetas claras;
Esc para cerrar; respeto de prefers-reduced-motion; contraste AA; no ocultar botones de compra ni
información esencial.

RESTRICCIONES TÉCNICAS
Aislado con ErrorBoundary: un fallo del asistente no afecta a la tienda; mensajes del asistente y
de la persona como texto (sin HTML) y enlaces validados; datos de producto solo desde shared/commerce;
sin imports entre features (usa shared); eventos de analítica (assistant_opened,
assistant_message_sent, assistant_product_clicked, assistant_add_to_cart,
assistant_handoff_requested) sin contenido de mensajes ni datos personales; textos en el catálogo
i18n; sin librerías visuales nuevas; gating por el entitlement del asistente.

CRITERIOS DE ACEPTACIÓN
- La tienda completa (inicio a confirmación) funciona igual con el asistente desactivado o caído.
- Las tarjetas de producto muestran siempre precio y disponibilidad del catálogo real (test con un
  texto del asistente que "diga" otro precio).
- Añadir al carrito solo ocurre por clic explícito (test).
- El asistente no puede declarar una compra confirmada (test del tipo de bloques y del renderizado).
- El launcher no tapa botones de compra a 360 px ni en escritorio.
- axe sin violaciones; teclado completo.
- typecheck, lint, test y build en verde.
Muéstrame solo los errores al ejecutar comandos.
```

### 3. Prompt de verificación

```
Ahora revisa esto para saber si terminamos la sesión 12F. Tabla Punto | ¿Cumple? | Evidencia.
Si algún punto es NO, corrígelo y vuelve a verificar.
INDEPENDENCIA Y ENTITLEMENTS
1. Con assistant.enabled en falso, o sin el entitlement, el asistente no aparece y la tienda funciona igual (test e2e).
2. Con el asistente caído (error 500 o red), la tienda sigue funcionando y el ErrorBoundary aísla el fallo (test).
3. Con el límite del plan alcanzado o un 429, aparece un mensaje neutral y la tienda sigue (test).
VERACIDAD Y COMPRA
4. product_refs trae solo ids y el front hidrata precio, imagen y disponibilidad del catálogo real (test con un texto del asistente que diga otro precio: se muestra el real).
5. Añadir al carrito solo ocurre con clic explícito en un botón y usa la API estándar de carrito, mostrando avisos de stock o precio (test).
6. No existe ningún bloque con el que el asistente declare una compra confirmada; un mensaje que diga "tu pedido está confirmado" se muestra como texto y no cambia ningún estado (test).
7. Los pedidos solo se muestran con el componente que lee GET /store/orders/{id}.
8. Cuando no sabe, responde con honestidad y ofrece alternativas y un asesor (test con la respuesta "no lo sé" del mock).
BLOQUES Y STREAMING
9. Se renderizan text, product_refs, comparison, variant_prompt (con el VariantSelector real), quick_replies, cart_summary_request (con el carrito real) y handoff_notice (tests).
10. Streaming con indicador de escritura, cancelar y reintentar; error de red con reintento (tests).
11. Un producto inexistente en product_refs se omite sin romper el mensaje (test).
TRASPASO
12. El traspaso muestra "esperando asesor" con expectativa de tiempo y alternativa, y continúa cuando el asesor responde por el stream público con conversationToken, sin usar el JWT del panel (test).
12b. Al recargar, la conversación se recupera con el conversationId; el conversationToken no está en ningún almacenamiento del navegador (test y grep).
SEGURIDAD Y PRIVACIDAD
13. Un mensaje del asistente o de la persona con HTML se muestra como texto; enlaces no válidos se rechazan (tests).
14. El contexto enviado contiene solo productId y cartId (test); no se envían datos del checkout.
15. Los eventos de analítica no contienen el texto de los mensajes ni datos personales (test).
INTERFAZ
16. El launcher no tapa botones de compra, "Ir a pagar" ni información esencial a 360 px ni en escritorio (capturas y test visual).
17. Móvil: hoja a pantalla completa con cierre visible; escritorio: panel lateral no modal; Esc cierra y devuelve el foco (tests).
18. La conversación se conserva al navegar entre páginas.
19. Aviso visible de que es un asistente de IA y de qué contexto recibe.
20. role="log", aria-live educado, teclado completo en tarjetas y botones; prefers-reduced-motion respetado; axe sin violaciones.
21. No se duplicaron componentes ni se añadieron librerías visuales.
22. typecheck, lint, test y build en verde.
```

### 4. Puerta de salida (gente, obligatoria)
- [ ] Hicieron una compra asistida completa (pedir una recomendación, comparar, elegir variante, añadir al carrito y pagar) y una compra sin asistente.
- [ ] Intentaron "engañar" al asistente (pedirle un precio inventado, un descuento, que confirme un pedido) y el front mostró siempre datos reales.
- [ ] Probaron el traspaso a un asesor humano de principio a fin.
- [ ] Probaron en un celular real que el asistente no tapa los botones de compra.
- [ ] Revisaron el aviso de IA y de privacidad con quien corresponda.
- [ ] Confirmaron con el backend que el contrato de bloques y de eventos coincide con lo implementado.
→ Todo en SÍ: **prompt de cierre** con N = 12F.

---

# Sesión 13: Textos, formatos y rendimiento

**Responsable:** IA + gente · **Modelo:** Sonnet 5.5 · **Depende de:** Sesiones 8 a 12F · **Alcance:** `src/shared/i18n`, `src/` (extracción de textos) y configuración de build.

### 1. Gente
- [ ] Definir el glosario de términos del negocio (por ejemplo "traspaso", "pedido", "asesor") para que todos los textos sean consistentes.
- [ ] Decidir si el inglés se prepara o queda solo es-CO por ahora.
- [ ] Definir el dispositivo de referencia para medir rendimiento (móvil de gama media, 4G).

### 2. Prompt de la sesión

```
Sesión 13: internacionalización, formatos y rendimiento.
Lee solo CLAUDE.md, docs/decisiones.md, la sección "lo que debe saber la siguiente sesión" de
docs/sesiones/8.md a docs/sesiones/12F.md (todas, no solo la última: esta sesión toca todo src/) y
el glosario: <pega el glosario>.
Puedes tocar solo: src/ (para extraer textos), src/shared/i18n, configuración de Vite y CI.
Resume tu plan en 5 líneas antes de codificar.

PARTE A: i18n y formatos (la base se montó en la Sesión 2; aquí se completa y se audita)
- Extrae a shared/i18n los textos que quedaron como deuda en la Sesión 2 y pasa la regla de textos
  literales a modo error en TODO src/; deja el inglés preparado aunque no se active.
- Fechas y horas con Intl.DateTimeFormat y America/Bogota; fechas relativas; moneda COP sin
  decimales; números con separadores locales; pluralización correcta.
- Prohibido construir texto concatenando variables a mano.
- Confirma que la regla de lint de textos literales está en modo error sin excepciones.

PARTE B: rendimiento
- Presupuesto: JS inicial <= 200 kB gzip, LCP < 2,5 s e INP < 200 ms en móvil de gama media con 4G.
- Code splitting por ruta y por librerías pesadas (gráficas); prefetch al pasar el mouse o el foco sobre enlaces.
- Fuentes autoalojadas con font-display: swap y subsets; imágenes con dimensiones fijas y lazy loading.
- Evita re-renders: selectores de caché, memo solo donde se mida beneficio, listas virtualizadas.
- Tienda (rendimiento y conversión): presupuestos propios para inicio, categoría y ficha (LCP
  < 2,5 s, CLS < 0,1, INP < 200 ms en móvil de gama media con 4G); imagen principal con prioridad
  y las demás con carga diferida; imágenes con srcset, formatos modernos y relación de aspecto fija
  para evitar saltos; skeletons con las mismas dimensiones que el contenido final; prefetch de la
  ficha al interactuar con una tarjeta; conservar posición de scroll, filtros y página al volver
  desde una ficha. Etiquetas meta y datos estructurados de producto (JSON-LD) según la decisión
  de SPA o SSR de la Sesión 0: documenta qué se logra y qué no con la opción elegida.
- Análisis de bundle (rollup-plugin-visualizer) y reporte Lighthouse en CI con umbrales que
  rompen el pipeline.
- Entrega docs/rendimiento.md con el antes y el después.
Muéstrame solo los errores al ejecutar comandos.
```

### 3. Prompt de verificación

```
Ahora revisa esto para saber si terminamos la sesión 13. Tabla Punto | ¿Cumple? | Evidencia.
Si algún punto es NO, corrígelo y vuelve a verificar.
1. La regla de lint de textos literales está activa y src/ pasa sin excepciones (muestra el resultado).
2. Hay un catálogo es-CO tipado y las claves faltantes rompen el typecheck.
3. Fechas con Intl en America/Bogota; COP sin decimales; pluralización correcta (muestra 3 ejemplos con tests).
4. No quedan textos concatenados a mano (muestra el grep).
5. Los términos del glosario se usan de forma consistente (muestra un grep de variantes no deseadas).
6. JS inicial <= 200 kB gzip (muestra el tamaño real).
7. LCP < 2,5 s e INP < 200 ms según Lighthouse con el perfil móvil (muestra el informe).
8. Las gráficas y otras librerías pesadas están en chunks separados (muestra el análisis del bundle).
9. Fuentes autoalojadas con font-display: swap; imágenes con dimensiones y lazy.
9b. Tienda: LCP < 2,5 s, CLS < 0,1 e INP < 200 ms en inicio, categoría y ficha con perfil móvil (muestra los informes); la imagen principal tiene prioridad y el resto carga diferida; al volver desde una ficha se conservan scroll, filtros y página (test); docs/rendimiento.md explica qué logra y qué no el enfoque SPA o SSR elegido en cuanto a metaetiquetas y datos estructurados.
10. Lighthouse en CI con umbrales que rompen el pipeline (muestra la configuración).
11. docs/rendimiento.md tiene antes y después con números.
12. typecheck, lint, test y build en verde.
```

### 4. Puerta de salida (gente)
- [ ] Revisaron el español de las pantallas principales (tono, tildes, términos).
- [ ] Probaron la app en un celular de gama media con conexión lenta.
- [ ] Aprobaron los presupuestos de rendimiento como umbrales del pipeline.
→ Todo en SÍ: **prompt de cierre** con N = 13.

---

# Sesión 14: Accesibilidad

**Responsable:** mixto · **Modelo:** Sonnet 5.5 · **Depende de:** Sesión 13 · **Alcance:** `src/` (correcciones) y `docs/accesibilidad.md`.

### 1. Gente (primero, antes del prompt; esta parte no se delega)
- [ ] Recorrer cada pantalla solo con teclado (Tab, Shift+Tab, Enter, Esc, flechas).
- [ ] Usar un lector de pantalla (NVDA en Windows o VoiceOver en Mac/iOS) en: login, lista de conversaciones, chat, un formulario y un diálogo.
- [ ] Probar zoom al 200 %, texto ampliado y modo de alto contraste.
- [ ] Anotar cada fallo con: pantalla, qué pasó y qué se esperaba. Esa lista se pega en el prompt.

### 2. Prompt de la sesión

```
Sesión 14: accesibilidad WCAG 2.2 AA.
Lee solo CLAUDE.md, docs/decisiones.md y docs/sesiones/13.md.
Puedes tocar solo: src/ (correcciones de accesibilidad), configuración de pruebas y docs/accesibilidad.md.
Resume tu plan en 5 líneas antes de codificar.

Fallos encontrados por las personas en las pruebas manuales (corrígelos todos):
<pega aquí la lista: pantalla | qué pasó | qué se esperaba>

Además:
- Pruebas automáticas con jest-axe en cada página y @axe-core/playwright en e2e.
- Objetivos táctiles: mínimo 24 px y 44 px en las acciones principales móviles.
- El foco no debe quedar oculto por cabeceras fijas.
- Los mensajes de error se asocian a sus campos (aria-describedby / aria-invalid).
- Los anuncios de toasts y mensajes nuevos usan aria-live de forma educada.
- Respeta prefers-reduced-motion y el modo de alto contraste.
- Tienda: buscador con patrón combobox (teclado, aria-activedescendant, Esc); filtros operables con
  teclado y con anuncio del número de resultados (aria-live educado); galería de imágenes con
  teclado, texto alternativo y sin trampas de foco; selector de variantes con estados no disponibles
  anunciados; formulario de checkout con errores asociados, resumen de errores con foco al primer
  campo inválido, autocomplete y tipos de teclado correctos; el asistente no tapa botones de compra
  ni información esencial y su panel gestiona el foco; el contador del carrito anuncia los cambios.
- Documenta en docs/accesibilidad.md: qué se probó, con qué herramienta, resultado y pendientes.
Muéstrame solo los errores al ejecutar comandos.
```

### 3. Prompt de verificación

```
Ahora revisa esto para saber si terminamos la sesión 14. Tabla Punto | ¿Cumple? | Evidencia.
Si algún punto es NO, corrígelo y vuelve a verificar.
1. Cada fallo de la lista entregada por las personas está corregido (una fila por fallo, con el archivo).
2. Existe una prueba jest-axe por cada página y todas pasan con cero violaciones críticas o serias.
3. Hay pruebas e2e con axe sobre los flujos principales.
4. Todos los campos con error tienen aria-invalid y aria-describedby (test o grep).
5. El foco nunca queda oculto por cabeceras fijas (describe la comprobación).
6. Objetivos táctiles >= 24 px en general y >= 44 px en acciones principales móviles.
7. Los toasts y mensajes nuevos se anuncian con aria-live (test).
8. prefers-reduced-motion y alto contraste respetados.
9. docs/accesibilidad.md existe con herramientas, resultados y pendientes.
10. typecheck, lint, test y build en verde.
```

### 4. Puerta de salida (gente)
- [ ] Repitieron los recorridos con teclado y lector de pantalla en las pantallas que fallaron.
- [ ] Firmaron la lista de `docs/accesibilidad.md` (quién probó, con qué, cuándo).
- [ ] Los pendientes que quedan están aceptados y registrados como deuda.
→ Todo en SÍ: **prompt de cierre** con N = 14.

---

# Sesión 15: Seguridad del front

**Responsable:** IA + gente · **Modelo:** Opus 5.5 · **Depende de:** Sesión 14 · **Alcance:** `src/`, cabeceras en `deploy/` si ya existen, y `docs/seguridad-front.md`.

### 1. Gente
- [ ] Definir los dominios permitidos para conectarse (API, CDN de imágenes si hay) para armar la CSP.
- [ ] Confirmar con quien hará el backend: cookies httpOnly/SameSite, cabecera X-Requested-With y CORS del mismo origen.
- [ ] Decidir la política de actualización de dependencias y quién revisa las alertas.

### 2. Prompt de la sesión

```
Sesión 15: seguridad del front.
Lee solo CLAUDE.md, docs/decisiones.md, docs/sesiones/14.md y docs/auditoria-front.md (sección de seguridad).
Puedes tocar solo: src/, configuración de build y CI, y docs/seguridad-front.md.
Dominios permitidos para conexión: <pega aquí>. Resume tu plan en 5 líneas antes de codificar.

- Define la CSP estricta (sin 'unsafe-inline' ni 'unsafe-eval'): default-src 'self';
  script-src 'self' <dominio exacto del captcha> <dominio de analítica solo si se aceptó>;
  style-src 'self'; img-src 'self' data: <dominios exactos de imágenes del catálogo/CDN>;
  font-src 'self'; connect-src 'self' <dominios>; frame-src <dominio exacto del captcha>;
  frame-ancestors 'none'; base-uri 'self'; form-action 'self' <dominio de la pasarela si su
  checkout usa envío de formulario>; object-src 'none'; require-trusted-types-for 'script'
  (con una única política de Trusted Types usada por SafeHtml). Si hay dos apps, cada una tiene su
  propia CSP (la del panel no incluye pasarela ni catálogo; la de la tienda no incluye el panel).
  Referrer-Policy: strict-origin-when-cross-origin en general y no-referrer en las rutas de pedido. Verifica que ninguna librería inyecte <style> o scripts en línea.
- XSS: todo contenido de clientes (mensajes, nombres, notas) se renderiza como texto;
  enlaces externos con rel="noopener noreferrer" y validación de protocolo (solo http, https, tel, mailto).
- Si hay subida de archivos: validar tipo y tamaño en el cliente (sin confiar solo en eso).
- Sin secretos, sin source maps públicos en producción, sin console con datos de usuario.
- Dependencias: npm audit en CI, Renovate o Dependabot, lockfile obligatorio, versiones fijadas,
  revisión de licencias y SBOM generado.
- CSRF: documenta el contrato con el backend (SameSite + cabecera personalizada).
- Prueba gratuita y pagos: el acceso lo decide siempre el backend (el front no confía en su reloj ni
  en banderas locales); el front nunca ve ni envía datos de tarjeta (checkout y portal alojados por
  la pasarela); las URL de checkout y portal solo se siguen si su dominio está en una lista
  permitida; el registro usa captcha y la CSP incluye solo los dominios exactos del proveedor de
  captcha y de analítica elegidos; el modo de mocks y su panel de desarrollo no existen en el bundle
  de producción; nada de entitlements ni estado de suscripción en localStorage.
- Tienda y asistente: la descripción del producto puede traer HTML del catálogo (Shopify, Woo, Odoo)
  y se sanea con una lista de etiquetas permitidas o se muestra como texto; los mensajes del asistente
  y los textos de clientes se muestran como texto o con un subconjunto mínimo y seguro de formato;
  las imágenes solo vienen de dominios permitidos (img-src); el tema por negocio solo acepta valores
  seguros (colores hexadecimales, URL https permitidas) para evitar inyección de CSS; en el checkout
  los datos personales (nombre, dirección, teléfono, correo) no se guardan en localStorage ni
  sessionStorage (el borrador vive en el servidor y el front guarda solo el id del checkout y su
  clave de idempotencia); el cartId es opaco y no contiene datos personales; la Idempotency-Key se
  liga al checkout; el enlace de confirmación del pedido usa un token de un solo pedido que se
  intercambia por una sesión corta, se retira de la URL y no se registra en analítica ni en
  registros del navegador; el conversationToken del asistente vive solo en memoria.
- Pruebas que intentan inyectar HTML y JS por mensajes, nombres, notas y parámetros de URL.
- docs/seguridad-front.md con el modelo de amenazas (XSS, robo de token, clickjacking,
  open redirect, fuga entre tenants en caché, dependencias comprometidas) y cómo se mitiga cada una.
Muéstrame solo los errores al ejecutar comandos.
```

### 3. Prompt de verificación

```
Eres un revisor independiente en una conversación nueva: no escribiste este código. Lee solo
CLAUDE.md, la nota de la sesión anterior, el prompt de esta sesión (te lo pego) y el diff de la rama
(git diff <rama base>...HEAD). No te fíes de afirmaciones: cada SÍ necesita evidencia ejecutada por ti.
Ahora revisa esto para saber si terminamos la sesión 15. Tabla Punto | ¿Cumple? | Evidencia.
Si algún punto es NO, corrígelo y vuelve a verificar.
1. La CSP no contiene 'unsafe-inline' ni 'unsafe-eval' (muestra el texto exacto).
1b. img-src no contiene "https:" genérico; frame-src y script-src incluyen solo el dominio exacto del captcha; require-trusted-types-for está activo y SafeHtml es la única política; el captcha y la pasarela funcionan con la CSP aplicada (describe la prueba).
1c. Referrer-Policy: no-referrer en las rutas de pedido y strict-origin-when-cross-origin en el resto (muestra las cabeceras).
2. Con la CSP aplicada, la app corre sin errores de violación de CSP en consola (describe la prueba en el navegador).
3. Ninguna dependencia inyecta <style> o scripts en línea (muestra la comprobación).
4. Tests de XSS: un mensaje con <script>, <img onerror> y un nombre con HTML se muestran como texto.
5. Tests de enlaces: javascript: y data: se rechazan; los externos llevan rel="noopener noreferrer".
6. `grep` de dangerouslySetInnerHTML, eval y new Function en src/ devuelve 0.
7. No hay secretos en el repositorio ni en el bundle (muestra la búsqueda y el escáner de secretos).
8. Los source maps no se publican en producción (muestra la configuración).
9. npm audit sin vulnerabilidades altas o críticas; hay Renovate/Dependabot, lockfile y SBOM.
10. Open redirect probado: destino externo rechazado (test).
11. Trial y pagos: una URL de checkout o portal con dominio no permitido se rechaza (test); `grep` de
    campos de tarjeta (number, cvc, cvv, expiry) en src/ devuelve 0; cambiar el reloj del navegador
    no concede ni quita acceso (test); no hay estado de suscripción en localStorage/sessionStorage.
12. La CSP incluye solo los dominios exactos del captcha y de la analítica elegidos (muestra el texto).
12b. Tienda y asistente: una descripción de producto con <script> y <img onerror> sale limpia por SafeHtml y no hay otro dangerouslySetInnerHTML en src/ (test y grep); un mensaje del asistente con HTML se muestra como texto (test); un tema con un color o una URL no válidos se rechaza (test); `grep` de localStorage/sessionStorage no muestra datos personales del checkout; el token del pedido no aparece en eventos de analítica (test).
13. docs/seguridad-front.md contiene las 6 amenazas con su mitigación, más abuso del trial y manipulación del reloj.
14. typecheck, lint, test y build en verde.
```

### 4. Puerta de salida (gente, obligatoria)
- [ ] Una persona técnica probó a mano inyecciones de HTML en mensajes y nombres.
- [ ] Revisaron el documento de amenazas y aceptaron los riesgos que quedan.
- [ ] Confirmaron con el backend el contrato de cookies, CORS y cabeceras.
→ Todo en SÍ: **prompt de cierre** con N = 15.

---

# Sesión 16: Pruebas

**Responsable:** IA · **Modelo:** Sonnet 5.5 · **Depende de:** Sesión 15 · **Alcance:** `src/**/*.test.*`, `e2e/`, configuración de pruebas y CI.

### 1. Gente
- [ ] Priorizar los flujos que no pueden fallar (los 10 e2e del prompt son el mínimo; agreguen los suyos).
- [ ] Definir los navegadores y tamaños de pantalla a soportar.
- [ ] Decidir el umbral de cobertura mínimo (propuesta: 80 % en features y 90 % en shared/lib).

### 2. Prompt de la sesión

```
Sesión 16: pruebas.
Lee solo CLAUDE.md, docs/decisiones.md, docs/sesiones/15.md y la lista de flujos críticos: <pega aquí>.
Puedes tocar solo: archivos de pruebas, e2e/, configuración de Vitest y Playwright y CI.
Trabaja feature por feature. Ante un fallo, muéstrame solo el mensaje y el archivo, no el registro completo.
Resume tu plan en 5 líneas antes de empezar.

Pirámide:
- Unitarias: utilidades, mappers, formateadores y hooks (Vitest).
- Componentes: Testing Library con MSW, probando comportamiento y no implementación.
- E2E con Playwright contra la app con mocks: login, ver conversaciones, tomar una conversación
  y responder, filtrar pedidos, guardar la configuración del bot, invitar a un miembro y el
  ciclo completo de la prueba gratuita (registro → verificación de correo → checklist de
  activación → aviso de fin de prueba → vencimiento → mejorar plan o continuar con el plan
  gratuito), usando el panel de mocks para cambiar el estado de la cuenta; y los tres flujos de la
  tienda: compra completa como invitado (inicio → búsqueda → ficha → carrito → checkout →
  confirmación), compra con recuperación de errores (stock agotado, precio cambiado, pago rechazado,
  doble clic y recarga en el último paso sin pedido duplicado, contra entrega confirmado sin pago) y compra asistida por el bot (recomendación → añadir al carrito
  con acción explícita → checkout), comprobando además que la tienda funciona sin el asistente;
  en Chromium, Firefox y WebKit, con viewport móvil (360x800) y escritorio.
- Pruebas de accesibilidad (axe) y de regresión visual de las pantallas clave.
- Cobertura mínima: 80 % en features y 90 % en shared/lib; el pipeline falla por debajo.
- Cero esperas arbitrarias (sleep): usa esperas por condición.
- Corrige los errores reales que las pruebas descubran en el código, sin debilitar las pruebas.
```

### 3. Prompt de verificación

```
Ahora revisa esto para saber si terminamos la sesión 16. Tabla Punto | ¿Cumple? | Evidencia.
Si algún punto es NO, corrígelo y vuelve a verificar.
1. Existen pruebas unitarias, de componentes y e2e (muestra el conteo de cada tipo).
2. Los 10 flujos e2e (incluidos el ciclo de la prueba gratuita y los 3 de la tienda) pasan en Chromium, Firefox y WebKit, en móvil y en escritorio (muestra el reporte).
3. Hay pruebas de accesibilidad y regresión visual en las pantallas clave.
4. Cobertura >= 80 % en features y >= 90 % en shared/lib (muestra el reporte) y el umbral rompe el pipeline si baja.
5. `grep` de sleep, waitForTimeout y setTimeout en pruebas devuelve 0.
6. Ejecuta toda la suite 3 veces seguidas: las 3 en verde (muestra los resultados).
7. Ninguna prueba fue debilitada o saltada (`grep` de .skip, .only y xit).
8. Los bugs hallados están corregidos en el código y listados en docs/sesiones.
9. La suite corre en CI.
10. typecheck, lint, test y build en verde.
```

### 4. Puerta de salida (gente)
- [ ] Vieron el reporte de cobertura y los flujos e2e en video o captura.
- [ ] Los flujos críticos de negocio están cubiertos y confían en ellos.
- [ ] Aprobaron los umbrales del pipeline.
→ Todo en SÍ: **prompt de cierre** con N = 16.

---

# Sesión 17: Despliegue y CI/CD

**Responsable:** mixto · **Modelo:** Sonnet 5.5 · **Depende de:** Sesión 16 · **Alcance:** `Dockerfile`, `deploy/`, `.github/workflows/`, `docs/`.

### 1. Gente (obligatorio; los secretos NUNCA se pegan en el chat)
- [ ] Elegir dónde se despliega (nube, registro de imágenes, orquestador) y crear las cuentas.
- [ ] Crear los entornos (staging y producción), los secretos en el repositorio y las reglas de aprobación (quién aprueba producción).
- [ ] Definir el dominio, el certificado TLS y el valor de API_UPSTREAM (dirección del backend).
- [ ] Si las tiendas usan dominio propio del cliente: definir cómo se emiten los certificados (automático, por ejemplo con ACME) y cómo el proxy resuelve el negocio por dominio.
- [ ] Decidir la herramienta de monitoreo de errores (Sentry u otra) y crear el proyecto.
- [ ] Decidir si por ahora el despliegue corre con mocks (VITE_API_MOCKING=true) o esperará al backend.

### 2. Prompt de la sesión

```
Sesión 17: empaquetado, despliegue y CI/CD.
Lee solo CLAUDE.md, docs/decisiones.md, docs/sesiones/16.md y docs/seguridad-front.md.
Puedes tocar solo: Dockerfile, deploy/, .github/workflows/ y docs/. No pidas ni escribas
secretos: usa variables y secretos del repositorio por nombre. Plataforma elegida: <pega aquí>.
Resume tu plan en 5 líneas antes de codificar.

- Dockerfile multi-stage (Node para build, nginx sin privilegios para servir), imagen mínima,
  usuario no root, sistema de archivos de solo lectura donde sea posible, healthcheck.
- nginx: fallback de SPA; caché inmutable para assets con hash y no-cache para index.html;
  compresión gzip/brotli; cabeceras de seguridad (CSP de la Sesión 15, HSTS, X-Content-Type-Options,
  Referrer-Policy, Permissions-Policy, frame-ancestors, COOP); proxy /api hacia el backend por
  la variable API_UPSTREAM para que cookies y CORS sean del mismo origen. Referrer-Policy
  no-referrer en las rutas de pedido. Si hay dos apps, dos configuraciones con su propia CSP. Si
  hay tiendas en subdominios o dominios propios: enrutamiento por Host hacia la app de la tienda y
  emisión automática de certificados documentada.
- Configuración por entorno en tiempo de despliegue (sin reconstruir la imagen) mediante un
  /config.json servido por nginx y validado con Zod al arrancar (incluye la clave pública del
  captcha y la configuración pública de analítica; ningún secreto).
- GitHub Actions: instalar con lockfile, typecheck, lint, test, gen:api + diff, build, audit,
  Lighthouse, e2e, escaneo de la imagen (Trivy), publicación de la imagen y despliegue por
  entornos (staging automático; producción con aprobación manual).
- Despliegue progresivo y rollback documentados; monitoreo de errores con limpieza de datos
  personales y sin source maps públicos.
- docs/despliegue.md con pasos, variables, y cómo conectar el backend real
  (VITE_API_MOCKING=false y API_UPSTREAM).
Muéstrame solo los errores al ejecutar comandos.
```

### 3. Prompt de verificación

```
Ahora revisa esto para saber si terminamos la sesión 17. Tabla Punto | ¿Cumple? | Evidencia.
Si algún punto es NO, corrígelo y vuelve a verificar.
1. La imagen se construye (muestra el comando) y pesa menos de 50 MB (muestra el tamaño).
2. El contenedor corre como usuario no root (muestra `whoami` o la configuración).
3. Con el contenedor levantado, `curl -I` muestra CSP, HSTS, X-Content-Type-Options,
   Referrer-Policy, Permissions-Policy y frame-ancestors (muestra la salida).
4. index.html con no-cache y los assets con hash con caché inmutable (muestra las cabeceras).
5. Un enlace profundo (por ejemplo /orders/123) recarga correctamente por el fallback de SPA.
6. /config.json se sirve y se valida con Zod; cambiar su valor cambia el comportamiento sin reconstruir.
7. El proxy /api apunta a API_UPSTREAM (muestra la configuración).
8. El healthcheck responde.
9. Trivy sin vulnerabilidades altas o críticas (muestra el informe).
10. El workflow ejecuta todos los pasos y falla si cualquiera falla (muestra una ejecución verde y una forzada en rojo).
11. Producción exige aprobación manual (muestra la regla).
12. docs/despliegue.md incluye rollback y la guía para conectar el backend real.
12b. `curl -I` sobre una ruta de pedido muestra Referrer-Policy: no-referrer; si hay tiendas por dominio, una petición con otro Host llega a la tienda correcta (muestra la salida).
13. No hay secretos en los archivos ni en los registros (muestra el escáner de secretos).
```

### 4. Puerta de salida (gente)
- [ ] El pipeline corrió de punta a punta en staging y lo vieron en verde.
- [ ] Abrieron staging en el celular y navegaron con los mocks.
- [ ] Probaron el rollback en staging.
- [ ] Quién aprueba producción está definido y probó la aprobación.
→ Todo en SÍ: **prompt de cierre** con N = 17.

---

# Sesión 18: Revisión final y salida a producción

**Responsable:** IA independiente + gente · **Modelo:** Opus 5.5 en una conversación nueva (idealmente otro modelo del que escribió el código) · **Depende de:** Sesión 17 · **Alcance:** lectura de todo; solo escribe `docs/checklist-produccion.md`.

### 1. Gente
- [ ] Abrir una conversación completamente nueva (la IA no debe haber visto cómo se escribió el código).
- [ ] Tener a mano la tabla de páginas de la auditoría y las notas de las sesiones 1 a 17.
- [ ] Reservar tiempo para comprobar al azar al menos tres puntos "aprobados".

### 2. Prompt de la sesión

```
Sesión 18: revisión final independiente de salida a producción.
Lee CLAUDE.md, docs/decisiones.md, todas las docs/sesiones/*.md, docs/auditoria-front.md,
docs/seguridad-front.md, docs/accesibilidad.md, docs/rendimiento.md y docs/despliegue.md.
Puedes leer todo el repositorio y ejecutar comandos, pero SOLO escribir docs/checklist-produccion.md.
No arregles nada: si algo falla, regístralo con evidencia.

Entrega docs/checklist-produccion.md con APROBADO o RECHAZADO y la evidencia (comando o
archivo y línea) para cada punto:
1. typecheck, lint, tests, e2e y build en verde; cero any; cero advertencias.
2. Todas las páginas cumplen su especificación (tabla página por página con las listas de las sesiones 8 a 12).
3. Contrato OpenAPI lintado, tipos sincronizados, mocks válidos contra el contrato y fuera del bundle de producción.
4. Auth: token en memoria, refresh single-flight, logout limpia todo, guards por rol, sin fuga entre tenants.
5. Seguridad: CSP sin unsafe-*, sin secretos, auditoría de dependencias sin vulnerabilidades altas o críticas, XSS probado.
6. Accesibilidad: axe sin violaciones y revisión manual documentada.
7. Rendimiento: presupuestos cumplidos en móvil.
8. Estados: cada pantalla probada en cargando, vacío, error, sin conexión y sin permiso.
9. Docker y nginx: cabeceras verificadas con curl -I y escaneo de la imagen limpio.
10. Pasos para conectar el backend real: variable que cambia (VITE_API_MOCKING=false, API_UPSTREAM)
    y qué verificar (pruebas de contrato contra el backend).
11. Prueba gratuita y plan gratuito: los 6 estados de suscripción están cubiertos en pantalla
    (trialing, active, past_due, canceled, trial_expired, free); avisos de fin de prueba en los
    umbrales definidos; checklist de activación; fin de prueba con las tres salidas (mejorar plan,
    continuar con el plan gratuito, exportar datos); el acceso depende del servidor y no del reloj
    del cliente; sin datos de tarjeta en el front; sin patrones engañosos (cuentas regresivas
    falsas, cancelar escondido); el panel de simulación no está en producción.
12. Tienda y asistente (Estándar UX/UI de comercio): el flujo Inicio → Descubrimiento → Categoría o
    búsqueda → Ficha → Carrito → Checkout → Confirmación funciona completo sin el asistente; búsqueda
    visible, filtros reales, precios y costos adicionales transparentes antes del último paso,
    carrito editable sin perder progreso, compra como invitado, validación contextual, prevención de
    duplicados con idempotencia, ningún patrón engañoso (urgencia artificial, opciones
    preseleccionadas que perjudiquen, cargos ocultos); el asistente solo recomienda del catálogo
    real, añade al carrito solo por acción explícita, no confirma ventas (la confirmación sale del
    backend) y no tapa botones de compra; accesibilidad y rendimiento de la tienda en móvil
    cumplidos; tabla componente por componente contra los listados de la Sesión 7B. Requisitos
    legales del estándar (punto 8): precio total con impuestos, retracto, plazo de entrega antes de
    pagar, datos del vendedor, canal de atención y autorización de datos. Idempotencia por checkout
    y estados de pedido y pago separados. No cites cifras de Baymard de memoria.
Incluye además: riesgos pendientes, deuda técnica conocida y una recomendación final
(salir / salir con condiciones / no salir). Al ejecutar comandos, muéstrame solo los errores.
```

### 3. Prompt de verificación

```
Ahora revisa esto para saber si terminamos la sesión 18. Tabla Punto | ¿Cumple? | Evidencia.
Si algún punto es NO, corrígelo y vuelve a verificar.
1. docs/checklist-produccion.md tiene los 12 puntos, cada uno con APROBADO o RECHAZADO.
2. Cada APROBADO tiene evidencia reproducible (comando o archivo y línea), no solo una afirmación.
3. Volviste a ejecutar tú mismo los comandos de los puntos 1, 5 y 9 y los resultados coinciden con lo escrito.
4. La tabla página por página cubre todas las páginas de la Sesión 1 y ninguna queda sin evaluar.
5. Los riesgos pendientes y la deuda técnica están listados con su impacto.
6. Hay una recomendación final y su justificación.
7. No se modificó ningún archivo fuera de docs/checklist-produccion.md (muestra `git status`).
```

### 4. Puerta de salida (gente, decisión final)
- [ ] Comprobaron al azar al menos tres puntos "aprobados" siguiendo su evidencia.
- [ ] Los puntos RECHAZADOS se corrigieron en una sesión nueva y se volvió a ejecutar esta revisión.
- [ ] Aceptaron por escrito los riesgos pendientes.
- [ ] Quien aprueba producción firmó la salida.
→ Todo en SÍ: **prompt de cierre** con N = 18. Después, a producción.

---

## Anexo A: Qué NO delegar a la IA
- Decisiones de marca y tono.
- Validar que el contrato refleja el negocio real.
- Pruebas con lector de pantalla y con dispositivos reales.
- Crear y custodiar secretos y credenciales.
- Aprobar el paso a producción.
- Definir precios, duración de la prueba, límites por plan, qué pasa al vencer y los textos legales
  (términos, privacidad, cobros y cancelación); estos últimos conviene validarlos con un asesor legal.
- Definir las políticas comerciales de la tienda (envíos, devoluciones, garantía), los métodos de
  entrega y de pago, la cobertura geográfica y el catálogo real; el bot no puede inventarlos y el
  front no debe suponerlos.
- Los textos legales de la tienda (retracto, garantía, datos del vendedor, autorización de datos
  personales) y sus plazos vigentes: los aporta la gente desde la fuente oficial y los valida un
  asesor legal.
- Las decisiones de arquitectura de la Sesión 0 (una o dos apps, SPA o SSR, dominios por negocio).

## Anexo B: Cuándo dividir una sesión
- La IA empieza a olvidar decisiones o a repetir preguntas (contexto saturado).
- Un prompt toca más de una carpeta de feature.
- El diff supera lo que pueden revisar con calma en una sola pasada.
En esos casos: pegar el prompt de cierre, abrir una conversación nueva y continuar con la apertura "lee solo CLAUDE.md, docs/decisiones.md y la última nota de sesión".

## Anexo C: Si una verificación sale en NO
1. Pídele a la IA que corrija solo ese punto y vuelva a ejecutar **únicamente** esa verificación.
2. Si falla dos veces, no sigan insistiendo: cierren la conversación, abran otra con el punto fallido como único objetivo y la evidencia del fallo.
3. Registren la causa en `docs/decisiones.md` para no repetirla.
