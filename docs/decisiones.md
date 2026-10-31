# Decisiones del proyecto (front del panel y la tienda)

Este archivo lo completa la **gente** en la Sesión 0 y lo leen todas las sesiones.
- Las tablas de arriba son la foto actual de cada decisión: si cambia, se edita la fila y se anota el cambio en el **Registro** del final.
- Esta es la **única fuente de verdad de decisiones del front y del producto**. Las de APIs y backend viven solo en `docs/backend/decisiones.md`; no se repiten en otros documentos.
- La columna "Recomendación" es una práctica habitual, no una obligación.
- En ramas paralelas, las decisiones nuevas van primero en `docs/sesiones/<N>.md` y se copian aquí al fusionar.

---

## 1. Arquitectura (bloquea la Sesión 2)

| Decisión | Recomendación | Su decisión |
|---|---|---|
| Una app o dos | Monorepo: `apps/admin` + `apps/store` + `packages/*` (ui, commerce, api, i18n, analytics) | |
| Tienda SPA o SSR | SSR si las fichas deben posicionar en buscadores; SPA si casi todo el tráfico llega por WhatsApp o QR | |
| Dominios de la tienda | Subdominio por negocio al inicio; dominio propio después, con certificados automáticos | |
| Mapa de superficies | Landing pública en `salepilot.co` ("/" = marketing); panel en `app.salepilot.co` ("/" = dashboard o login); tienda en `<slug>.salepilot.co` ("/" = inicio de la tienda). En local: `salepilot.localhost` = landing y `localhost/landing` = alternativa si no resuelven subdominios; `app.localhost` = panel, `<slug>.localhost` = tienda | |
| Requisitos para publicar una tienda | Datos legales completos, políticas, 1 método de entrega, 1 método de pago y 1 producto visible | |
| Tema visual por negocio | Sí, solo colores, tipografía permitida y logo | |
| Tema oscuro en la primera versión (panel) | Sí: claro, oscuro y automático (preferencia del sistema); claro por defecto | **Adoptado (2026-10-30).** Light SaaS profesional como base, con tokens semánticos y `[data-theme]`; el oscuro se diseña y prueba aparte (no es una inversión de colores). La tienda usa el tema visual del sistema; no hay personalización de colores, tipografía ni logo por negocio. La preferencia se guarda en `app_theme_mode` (único dato de interfaz permitido en `localStorage`, junto a los ids opacos) |
| Principio de diseño y UI global | Clean UI y minimalismo funcional con iconografía funcional / UI orientada a iconos | Principio transversal de Clean UI y minimalismo funcional en todas las páginas (panel y tienda), con diseño basado en iconografía funcional accesible (WCAG 2.2 AA) |

## 1B. Principio de diseño global: UI orientada a iconos y minimalismo funcional (Clean UI)

| Principio | Definición y aplicación en el front |
|---|---|
| **Clean UI y minimalismo funcional** | Reducción activa de la sobrecarga cognitiva y del ruido visual innecesario en todas las páginas que componen la aplicación (panel y tienda). Interfaces limpias, jerarquía visual directa y foco despejado en la tarea principal del usuario. |
| **Iconografía funcional** | Los iconos tienen propósito semántico y operativo inequívoco (comunicar estado, filtrar, navegar, disparar acción contextual), no meramente decorativo. |
| **Accesibilidad rigurosa (WCAG 2.2 AA)** | Todo botón o elemento interactivo de solo icono exige etiqueta accesible (`aria-label`, `title` accesible o tooltip descriptivo con textos del catálogo i18n), contraste conforme a norma y área táctil mínima de 44×44 px (`IconButton` de `shared/ui`). En acciones destructivas o críticas se preserva confirmación o texto explícito. |
| **Estandarización en Design System** | Uso coherente de los átomos y moléculas de `shared/ui` (`IconButton`, `Badge`, `Card`, navegación, etc.) sin iconos heterogéneos ni estilos dispersos en las features. |
| **Regla de etiquetas (mixta)** | Acción repetida y universal (editar, cerrar, buscar, filtrar, copiar, acciones por fila): solo icono con `IconButton`, `aria-label` i18n y 44×44 px. Acción primaria de pantalla o formulario (Guardar, Pagar, Publicar): icono + texto. Acción destructiva o crítica (eliminar, revocar, cerrar sesión, cancelar pedido): icono + texto + confirmación. Por debajo de `lg` una acción con texto puede quedar solo con icono si conserva `aria-label`, tooltip y 44×44 px, salvo las destructivas sin confirmación. Un icono ambiguo no va solo. Ningún botón queda solo con texto. `lucide-react` solo se usa dentro de `shared/ui`; las features usan `Icon`/`IconButton`. Detalle operativo en `docs/plan-implementacion-estrategia.md`. |

## 1C. Estrategia responsive global (panel y tienda)

Mobile first desde 360 px. Los cinco rangos usan exclusivamente los prefijos estándar de Tailwind, declarados como tokens en `src/index.css` (`@theme`) y espejados en `src/shared/ui/responsive.constants.ts`. No se inventan breakpoints por pantalla.

| Rango | Prefijo | Comportamiento base |
|---|---|---|
| < 640 px | base | 1 columna; navegación colapsada; acciones apiladas; áreas táctiles de 44×44 px |
| 640–767 px | `sm:` | 2 columnas en formularios y tarjetas; navegación sigue colapsada |
| 768–1023 px | `md:` | 3 columnas en catálogos y listados; las tablas de datos reemplazan a las tarjetas |
| 1024–1279 px | `lg:` | shell de escritorio: barra lateral, header completo, filtros laterales y 4 columnas de catálogo |
| ≥ 1280 px | `xl:` / `2xl:` | contenedor `max-w-7xl`; en `2xl` hasta 5 columnas de catálogo y 4 de listados densos |

**Recetas de rejilla (`RESPONSIVE_GRID`).** Se elige según la densidad; no todas las pantallas usan cinco columnas:

| Receta | Escala | Uso |
|---|---|---|
| `catalog` | 1 → 2 → 3 → 4 → 5 | productos de tienda, catálogo del panel y relacionados. Variación del catálogo del panel: cada persona elige el tope de columnas (3 a 6) con `GridColumnsControl`; `CATALOG_GRID_BY_COLUMNS` solo cambia desde `md`, y 1→2 en móvil no se toca |
| `entity` | 1 → 2 → 3 → 4 | pedidos, contactos, canales, integraciones y equipos |
| `metrics` | 1 → 2 → 4 → 5 | KPIs y resúmenes del dashboard |
| `plans` | 1 → 2 → 3 | planes y comparativas de facturación |
| `form` | 1 → 2 | campos, requisitos y formularios |
| `split` | 1 → 3 (2/3 + 1/3 desde `lg`) | contenido principal con columna lateral: dashboard, detalles de pedido y contacto, carrito; el principal lleva `lg:col-span-2` |
| `filters` | 1 → 2 → 4 | barras de filtros de un listado (catálogo y pedidos) |
| `detail` | 1 → 2 (desde `lg`) | fichas con dos mitades: galería e información (ficha de producto) |
| `options` | 2 → 3 | opciones compactas, como las variantes de un producto |
| `sidebar` | 1 → 4 (desde `lg`) | filtros laterales (1/4) y resultados (3/4) |

**Shell y navegación.** El panel usa barra inferior + hoja «Más» por debajo de `lg` y barra lateral desde `lg`; la tienda usa menú colapsado + hoja lateral por debajo de `lg` y barra de categorías desde `lg`. Los filtros laterales se reemplazan por una hoja desplegable por debajo de `lg`. En Conversaciones, la lista se estrecha en `lg` y la ficha de contacto inline solo aparece en `2xl`; por debajo es una hoja lateral. Los filtros de la bandeja comparten el patrón de las otras listas del panel: una tarjeta con búsqueda, selects, vistas y el limpiado visibles, sin popovers ni hojas intermedias. Todos los contenedores de listados y catálogos usan `APP_CONTAINER_CLASSES` (`max-w-7xl`, padding 4/6/8). Las pantallas de lectura o ajustes pueden limitarse a `max-w-5xl`/`6xl` para conservar la medida de línea, sin cambiar los breakpoints.

**Verificación.** Toda pantalla debe revisarse a 360, 640, 768, 1024, 1280 y 1536 px; la prueba `e2e/storefront-responsive.spec.ts` cubre la tienda y las pruebas de `src/test` cubren los componentes compartidos.

## 1D. Navegación basada en historial (back-stack)

Los controles de retorno («Volver», flecha atrás y retorno de una ficha) usan `useBackNavigation` o el `BackButton` de `shared/ui`, siempre con una ruta padre de respaldo.

- La pila vive en memoria por superficie (`shared/navigation/history`) y se actualiza con los cambios `PUSH`, `REPLACE` y `POP` del router.
- Si existe una entrada anterior dentro de la app, se vuelve a ella y se conservan la query, los filtros y la paginación que ya viajan en la URL.
- La posición de desplazamiento también se guarda por entrada y se restaura al retroceder o avanzar (`useHistoryScrollRestoration`): en el panel sobre su `main` con overflow y en la tienda y las páginas públicas sobre la ventana. Al abrir una pantalla nueva se empieza arriba; un `REPLACE` que solo cambia la query (filtros, orden o paginación) conserva la posición. El foco del `<h1>` se mueve con `preventScroll` para no pisar la restauración.
- Si no hay historial interno (enlace directo, recarga o pestaña nueva), se navega a la ruta padre con `replace`; nunca se usa `navigate(-1)` suelto ni se saca a la persona de la app.
- La pila y las posiciones solo guardan rutas, claves de historial y números: no se persisten ni contienen datos de personas.
- Un enlace con destino explícito («Volver a iniciar sesión», «Ir a pedidos») sigue siendo navegación directa; el historial se reserva para el retorno genérico.

## 1E. Page-level Master-Detail

Regla para las entidades que tienen lista maestra y ficha (pedidos, contactos, productos, equipo, canales…):

- **Maestro:** `/recurso` es la lista. La celda principal de cada fila o tarjeta es un enlace real a la ficha; las acciones por fila siguen siendo de solo icono.
- **Ficha:** `/recurso/:id` es una página propia. Se puede recargar, compartir y volver con el historial; no se abre en un diálogo ni en un panel transitorio.
- **Alta y edición completa:** `/recurso/new` y `/recurso/:id/edit` son páginas propias que reutilizan el mismo formulario. Al guardar navegan a la ficha (o al maestro) y devuelven los filtros que ya viven en la URL. Las ediciones puntuales (etiquetas, notas, estado) pueden quedarse en la ficha.
- **Alcance:** la regla aplica cuando la pantalla permite consultar un registro. Una tarjeta de resumen sin ficha (por ejemplo, un canal conectado) no obliga a inventar una página de detalle; su alta sí es una página.
- **Estados de la ficha:** `BackButton` con ruta padre de respaldo, `h1` enfocado, `document.title`, skeleton, error con `requestId`, distinción 404 frente a error de red y permisos.
- **Excepciones:** los diálogos se reservan para confirmaciones, acciones destructivas, pagos y tareas transitorias sin URL propia. Conversaciones ya no es excepción: sigue el patrón (`/conversations`, `/conversations/:id`, `/conversations/new`). Ayuda mantiene el detalle en diálogo porque es contenido de lectura, no una entidad editable.
- **Documentos legales:** `/terminos` y `/privacidad` son páginas públicas de la superficie de marketing (`PublicDocumentLayout`), no rutas del panel. El panel solo las enlaza con URL absoluta al origen público; el retorno usa el historial y, si no existe, la portada pública.
- **Verificación:** cada ficha y cada alta se prueba por URL directa, recarga, atrás, 404, error con `requestId`, foco al `h1` y título. Una prueba de guardia comprueba que toda entidad con maestro registra sus rutas de ficha y alta.

## 2. Librerías

| Área | Hoy en el front | Se conserva / se adopta la de la guía | Motivo |
|---|---|---|---|
| Estado del servidor | | TanStack Query | |
| Formularios | | React Hook Form + Zod | |
| HTTP | | openapi-fetch | |
| Estilos | | CSS con tokens (sin CSS-in-JS que inyecte `<style>`) | |
| Gráficas | | (ligera y accesible, se aprueba en la Sesión 8) | |
| i18n | | i18next o módulo propio tipado | |

## 3. Páginas

| Página / ruta | ¿Existe hoy? | Estado (funciona / incompleta / falta) | Notas |
|---|---|---|---|
| Login y recuperación | | | |
| Dashboard | | | |
| Conversaciones | | | |
| Pedidos | | | |
| Contactos | | | |
| Bot | | | |
| Canales e integraciones | | | |
| Equipo | | | |
| Plan y consumo | | | |
| Registro / prueba gratuita / onboarding | | | |
| Tienda: inicio, categoría, búsqueda | | | |
| Tienda: ficha y carrito | | | |
| Tienda: checkout y confirmación | | | |
| Tienda: asistente | | | |

## 4. Navegación y roles (Sesión 4 y 7)

| Sección | owner | admin | agent | viewer | En móvil: barra o "Más" |
|---|---|---|---|---|---|
| Inicio | | | | | |
| Chats | | | | | |
| Pedidos | | | | | |
| Contactos | | | | | |
| Bot | | | | | |
| Canales | | | | | |
| Equipo | | | | | |
| Tienda (Mi tienda) | | | | | |
| Plan | | | | | |

Tiempo de inactividad antes de cerrar sesión: ____ · Aviso previo: ____

**Menú lateral de escritorio (decisión 2026-10-29).** Sustituye la lista continua sin encabezados.
- Tres bloques: Operación (Inicio, Chats, Pedidos, Contactos), Negocio (Catálogo, Tienda, Bot, Canales, Equipo) y Sistema (Plan, Ayuda, Estado, Diseño). Se ocultan los bloques sin enlaces visibles para el rol.
- Anchos `w-64` expandido y `w-20` colapsado (`--app-sidebar-width` 16rem / 5rem), `transition-all duration-300`. Colapsado: solo iconos centrados, títulos solo para lectores de pantalla y tooltip flotante (portal) con el nombre.
- Insignias (`useNavBadges`): Chats = no leídos, Pedidos = pendientes de confirmar, Canales = canales que no están conectados, Bot = marca de IA. Expandido van como píldora a la derecha; colapsado, como punto en la esquina del icono. Cuelgan de las claves que invalida el tiempo real y las consultas solo se hacen si el rol ve el enlace. Es guía de UX; el servidor decide el acceso.
- Activo: tokens de marca (`--color-primary-light` / `--color-primary`), no `indigo-*`.
- Equipo usa `ShieldCheck` porque `ShieldUsers` no existe en la versión instalada de lucide. «Diseño» solo aparece con `isDevelopmentMode` y se marca «Solo desarrollo».

## 5. Tienda: pagos, entrega y legal

**Métodos de pago** (marcar los que aplican)

| Método | ¿Se ofrece? | Tipo (`hosted_redirect`, `cash_on_delivery`, `bank_transfer`, `cash_voucher`) | ¿Cuándo el pedido queda "confirmado"? |
|---|---|---|---|
| Tarjeta por pasarela | | hosted_redirect | |
| PSE | | hosted_redirect | |
| Billeteras (Nequi, Daviplata…) | | | |
| Efectivo en corresponsal | | cash_voucher | |
| Transferencia | | bank_transfer | |
| Contra entrega | | cash_on_delivery | |

**Entrega:** métodos, cobertura (departamentos y municipios) y plazos: ____

**Información legal por negocio** (validar con asesor legal; la IA no la redacta)
- [ ] Razón social, NIT, dirección, teléfono y correo de atención
- [ ] Canal de atención / PQR
- [ ] Términos y condiciones
- [ ] Aviso de privacidad y texto de autorización de datos personales (Ley 1581 de 2012)
- [ ] Políticas de envío, devoluciones y garantía
- [ ] Derecho de retracto: procedimiento y plazos vigentes, tomados de la fuente oficial (Ley 1480 de 2011 modificada por la Ley 2439 de 2024)
- [ ] Reversión de pagos
- [ ] Texto de impuestos junto al precio (el precio mostrado es el total con impuestos; aquí solo se decide la redacción, por ejemplo "IVA incluido")

**Catálogos de ejemplo** (2 o 3 reales): ubicación de los archivos ____

## 6. Proveedores externos (para la CSP)

| Proveedor | Elegido | Dominios exactos (script, frame, connect, img) |
|---|---|---|
| Captcha **no interactivo** (sin acertijos, WCAG 2.2 · 3.3.8) | | |
| Analítica (o "no se usa") | | |
| Pasarela de pagos | | |
| CDN de imágenes del catálogo | | |
| Monitoreo de errores | | |

## 7. Prueba gratuita y plan gratuito (Sesión 12B; se usa ya en las sesiones 5 y 6)

| Decisión | Recomendación habitual | Su decisión |
|---|---|---|
| Modelo | Prueba de 14 días sin tarjeta y plan gratuito al terminar | La prueba ES el plan Gratuito y dura máximo 3 días, sin tarjeta (por ahora). No hay plan gratuito permanente: al terminar hay que elegir un plan de pago |
| Acceso durante la prueba | Todas las funciones del plan Pro | Todas las funciones de Pro con los límites del plan Gratuito (decisión 2026-10-29) |
| Extensión | Una sola, de 7 días, a solicitud | Sin prórroga (se eliminó del front, de los mocks y del contrato) |
| Al vencer | Pasa al plan gratuito con límites bajos; datos conservados 60 a 90 días; exportación siempre disponible | Estado `trial_expired`: sin acceso de escritura hasta elegir Pro o Business; datos conservados 60 a 90 días; sin exportación tras vencer la prueba (decisión 2026-10-29, ver «Importaciones y exportaciones»; lo aplica el servidor) |
| Recordatorios | 7, 3 y 1 días antes y el día del vencimiento (correo + dentro de la app) | Aviso un día antes del vencimiento (correo + dentro de la app), más el aviso del último día |
| Tarjeta | No se pide durante la prueba | |
| Antiabuso | Captcha en el registro + una prueba por empresa, dominio o teléfono (lo aplica el backend) | |
| Activación | Canal conectado + catálogo sincronizado + una conversación atendida por el bot | |
| Cobro | Checkout alojado por la pasarela de pagos | |
| Quién gestiona el plan | Solo owner cambia plan y cancela; admin lo ve; agent y viewer no acceden | Owner y admin cambian plan y cancelan; agent y viewer solo ven (decisión 2026-10-29) |

**Mapa de entitlements**

| Clave | Tipo | Prueba (= Gratuito, 3 días) | Gratuito | Pro | Business |
|---|---|---|---|---|---|
| `messages_month` | límite | 500 | 500 | 5.000 | 25.000 |
| `channels` | límite | 1 | 1 | 5 | 20 |
| `seats` | límite | 1 | 1 | 5 | 20 |
| `connectors` | límite | 1 | 1 | 5 | 20 |
| `ai_tokens` | límite | 1.000.000 (propuesta) | 1.000.000 (propuesta) | 10.000.000 (propuesta) | 50.000.000 (propuesta) |
| `channels.instagram` | función | Sí | No | Sí | Sí |
| `bot.simulator` | función | Sí | No | Sí | Sí |
| `bot.simulator.ai` | función | Sí | No | Sí | Sí |
| `analytics.export` | función | Sí | No | Sí | Sí |
| `store.assistant` | función | Sí | No | Sí | Sí |

**Nota `ai_tokens` (propuesta, validar con medición real):** se calcula como `messages_month` × 2.000 tokens por respuesta del bot (supuesto, no medido). La prueba del simulador con IA gasta unos 3.000 a 5.000 tokens y no puede usar más del 15 % del cupo, para no dejar sin respuestas al bot con clientes. Medir el consumo real las dos primeras semanas y ajustar.

**Precios por plan (COP, PROPUESTA 2026-10-29, pendiente de aprobación de negocio):** el precio sale de una regla interna, no de un número fijo.

| Periodo | Regla (interna, no se muestra al cliente) |
|---|---|
| Lanzamiento: meses 1 a 3 desde que el cliente se suscribe | costo × 1,30 |
| Desde el mes 4 | precio de lanzamiento × 1,50 (= costo × 1,95) |

**Costo** = IA + infraestructura y soporte por cliente. **Los mensajes de WhatsApp los cobra Meta aparte, al costo y sin margen.** **No se cobra IVA** (decisión 2026-10-29: el negocio no es responsable de IVA). El precio del plan es el valor final que paga el cliente y el servidor no desglosa impuestos. Si el régimen cambia, hay que revisar precios, facturas y contrato. El margen real es el ×1,30 nominal menos la comisión de la pasarela; el texto legal sobre este punto lo aporta la gente.

**Cálculo con SUPUESTOS que debe validar la gente (la infraestructura y el soporte por cliente NO están medidos; los pongo para poder dar números):**

| Plan | IA (cupo de tokens) | Infra + soporte (supuesto) | Costo | Meses 1–3 (×1,30) | Desde el mes 4 (×1,50 sobre lanzamiento) |
|---|---|---|---|---|---|
| Gratuito (3 días) | ≈ $1.000 | — | lo asume SalePilot | $0 | $0 |
| Pro | ≈ $10.000 | $60.000 | $70.000 | **$91.000/mes** | **$136.500/mes** |
| Business | ≈ $50.000 | $150.000 | $200.000 | **$260.000/mes** | **$390.000/mes** |

Costo de IA con Claude Haiku 5.5 (USD 0,10 por millón de tokens de entrada y 0,50 de salida, hasta 100.000 tokens por petición; TRM ≈ 4.000): 10.000.000 de tokens ≈ USD 2 a 3; 50.000.000 ≈ USD 10 a 15. El cupo `ai_tokens` es 2.000 por mensaje y debe medirse (ver nota arriba). **Pago anual: 20 % de descuento** sobre 12 meses del precio vigente. El primer año se calcula con 3 meses de lanzamiento + 9 regulares, menos 20 % (Pro $1.201.200, Business $3.432.000) y la renovación a 12 meses regulares, menos 20 % (Pro $1.310.400, Business $3.744.000). Lo calcula el servidor (`priceCopYear`, `regularPriceCopYear`); el front muestra «Ahorra 20 %» y el equivalente mensual.

**Qué se muestra al cliente:** solo el valor que se cobra (en pesos, desde la API del servidor); nunca el costo, el margen ni los porcentajes. **El cliente sí debe ver, antes de pagar y en su plan, desde qué fecha cambia el valor y cuánto pasará a cobrarse** (suscripción de 3 meses a $91.000 y luego $136.500): ocultar un aumento ya pactado sería un cargo oculto y va contra las reglas de comercio del proyecto y la protección al consumidor. El servidor decide qué precio aplica a cada suscripción (lleva la cuenta de los 3 meses de cada cliente); el front solo lo refleja.

**Referencia de mercado (investigación del 29/10/2026; fuentes de terceros, confirmar en las páginas oficiales):** respond.io Starter ≈ USD 79, Growth ≈ 159 (por contactos activos y usuarios); ManyChat Pro ≈ 29 a 39 y Business ≈ 69; Botmaker 150 y 250; un proveedor colombiano de chat con IA desde $290.000 COP/mes. Pro a $91.000 (≈ USD 23) y a $136.500 (≈ USD 34) queda en el rango bajo de ManyChat; Business a $260.000 y $390.000 (≈ USD 65 y 97) queda por debajo de Botmaker. Las tarifas de WhatsApp de Meta para Colombia varían mucho según la fuente: confirmar en la tarifa oficial.

**Reglas de límites:** Business se diferencia de Pro solo por cupos (decisión abierta: soporte prioritario, más historial o dejarlo así). Al exceder un límite el servidor bloquea o avisa (`plan_limit_reached`); no hay excedentes automáticos ni cambio de plan sin acción del dueño.

## 7B. Importaciones y exportaciones (decisión 2026-10-29)

| Tema | Decisión |
|---|---|
| Formato | Solo CSV (UTF-8 con BOM). Sin XLSX ni JSON por ahora |
| Motor | Un módulo compartido (`shared/dataTransfer`); cada entidad aporta sus columnas y su validación Zod. Una feature no importa de otra |
| Importación | Subir, validar en seco (el servidor es la fuente de verdad; el navegador solo muestra una vista previa), confirmar y aplicar como trabajo con progreso, `Idempotency-Key` y reporte de errores descargable. Plantilla CSV oficial |
| Exportación tras vencer la prueba | No hay exportación de datos del negocio en `trial_expired`. Los datos se conservan 60 a 90 días (lo aplica el servidor) |
| Reportes de analítica | `analytics.export`, solo Pro y Business |
| Límites por importación (PROPUESTA, sin medir) | Prueba 5.000 filas, Pro 50.000, Business 200.000 |
| Importar contactos | Plantilla: `full_name` y `phone` obligatorias; `email`, `channel`, `tags`, `notes` opcionales. Teléfono en formato internacional (+57…). Si el teléfono ya existe, la fila se omite y se avisa (no es error) |
| Autorización de datos personales (Ley 1581) | Casilla de declaración en el diálogo antes de subir el archivo; el servidor la exige (`authorizationConfirmed`) y la deja en auditoría. **El texto de la declaración es provisional y lo debe aprobar la gente con asesoría legal** |
| Importar pedidos | Solo históricos: una fila por producto, agrupadas por número de pedido. No descuentan inventario, no cobran, no envían mensajes ni activan al bot. El contacto debe existir (se busca por teléfono); un número de pedido que ya existe se omite con aviso |
| Totales de pedidos importados | Los precios unitarios ya incluyen el impuesto indicado; el servidor calcula subtotal (productos − impuesto) y total (productos + envío) |
| Validación | La hace el servidor; el front solo muestra las filas con error (fila 1 = encabezado), los avisos y el reporte descargable. Reglas completas en la descripción de `POST /imports` del contrato |
| Interfaz | Sin pantalla propia: botones Exportar CSV e Importar CSV (`shared/dataTransfer`) en cada lista que los necesita, con un diálogo para el avance y el resultado. Solo propietario y administrador |
| Archivos generados | Se borran a las 24 horas o tras la primera descarga correcta (PROPUESTA). El historial guarda solo metadatos, nunca el contenido |
| Datos personales | Exportar contactos exige `see_full_pii`; las exportaciones y respaldos quedan en auditoría |
| Fórmulas en CSV | Se neutralizan solo los textos; números reales y teléfonos válidos (columna `phone`) se escriben tal cual |

**Riesgo abierto:** impedir exportar tras vencer la prueba puede chocar con obligaciones sobre los datos de los clientes del negocio y con los términos del servicio. La gente debe confirmarlo con asesoría legal antes del lanzamiento; yo no redacto ese texto.

## 8. Contrato

- Versión del contrato OpenAPI acordada: 0.1 acordada
- Revisó negocio: Validado · Revisó técnica: Validado

---

## Registro de decisiones

| Fecha | Sesión | Decisión | Motivo |
|---|---|---|---|
| 2026-10-29 | Planes | Contrato `Plan`: `priceCopMonth` (precio vigente), `regularPriceCopMonth`, `launchMonths`, `priceCopYear`, `regularPriceCopYear`, `annualDiscountPercent`; `Subscription`: `billingInterval`, `priceCop`, `nextPriceCop`, `priceChangesAt`; checkout con `interval` (`month`/`year`). Precios en pesos enteros (se corrigió la unidad: antes los mocks traían centavos y la pantalla mostraba $18.000.000) | Mostrar al cliente el valor cobrado y el cambio programado sin exponer costo ni margen; el servidor decide qué precio aplica. |
| 2026-10-29 | Planes | Sin IVA: el vendedor no es responsable de IVA, el precio del plan es el valor final; anual del primer año = (3 meses de lanzamiento + 9 regulares) × 0,80; la prueba de 3 días da funciones de Pro con límites del Gratuito; owner y admin gestionan el plan; desde la prueba se puede elegir Pro o Business | Decisión de negocio. El anual con 12 meses de lanzamiento dejaba ≈4 % de margen sobre el costo. |
| 2026-10-29 | Planes | Pago anual con 20 % de descuento sobre 12 meses del precio vigente (primer año al precio de lanzamiento, renovación al regular) | Decisión de negocio. |
| 2026-10-29 | Planes | La prueba gratuita es el plan Gratuito y dura máximo 3 días; al terminar hay que elegir Pro o Business (no hay plan gratuito permanente por ahora) | Decisión de negocio. |
| 2026-10-29 | Planes | PROPUESTA: precio = costo (IA + infraestructura y soporte) × 1,30 los 3 primeros meses de cada suscripción y luego × 1,50 sobre ese precio; Meta aparte al costo. Al cliente solo se le muestra el valor cobrado y la fecha y monto del cambio, nunca costo ni porcentajes | Decisión de negocio; los costos de infraestructura son supuestos por validar y el servidor decide qué precio aplica. |
| 2026-10-28 | 19 | La configuración del bot se prueba en una copia del chat real, en vivo y con guardado explícito | Ver cada ajuste respondido por el bot sin alterar al bot de clientes. |
| 2026-10-28 | 19 | Si un dato del bot no está configurado, el chat de prueba lo dice ("Sin configurar") | Nunca se inventan textos que el bot pueda prometer a clientes. |
| 2026-10-28 | 19 | El simulador puede responder con IA mediante `POST /bot-config/simulate` (contrato 0.2.0, propuesta), solo si el plan trae `bot.simulator.ai` | El servidor es la fuente de verdad del plan y del catálogo; el front envía el borrador y refleja. Pendiente de aprobación de negocio y técnica. |
| 2026-10-28 | 19 | La prueba gratuita dura máximo 3 días y no tiene prórroga; se eliminó `POST /billing/trial/extension-requests` y el campo `trialExtensionAvailable` | Decisión de negocio; el servidor informa `trialDays`. |
| 2026-10-28 | 19 | El aviso de fin de prueba es un día antes del vencimiento (correo + aviso fijo en la app) y el último día | Con 3 días de prueba no caben los avisos de 7 y 3 días. |
| 2026-10-28 | Landing | La landing pública de SalePilot se sirve en un host independiente del panel y las tiendas | Mantener las rutas públicas de marketing aisladas de las superficies de administración y comercio. |
| 2026-10-27 | 4 | Aislamiento por host mediante `resolveSurface` (PANEL vs TIENDA) | Garantizar la separación de superficies en local y producción sin acoplar estado de URL. |
| 2026-10-27 | 5 | Contrato OpenAPI 3.1 como única fuente de verdad y cliente tipado con openapi-fetch | Garantizar tipado estricto extremo a extremo, contrato validado por linter y erradicación de fetch/axios manuales. |
| 2026-10-27 | 18 | Los textos legales de la tienda salen solo de `GET /store/config` | La IA no inventa texto legal; si falta un dato no se muestra uno por defecto. |
| 2026-10-27 | 18 | Los totales del checkout los calcula el servidor | El front solo muestra; evita diferencias de impuestos o envío. |
| 2026-10-27 | 18 | Contrato 0.2.0 propone `/store-settings` (leer, guardar, publicar, despublicar) con requisitos calculados por el servidor | Mi tienda no tenía contrato y su lista de requisitos estaba fija en "cumplido". Pendiente de aprobación de negocio y técnica. |
| 2026-10-27 | 18 | Contrato 0.2.0 propone `PATCH /orders/{id}/status` con `fromStatus` | El cambio de estado de pedidos no tenía endpoint y el front fingía guardarlo. Pendiente de aprobación. |
| 2026-10-27 | 18 | Valores por defecto del bot son neutros (vacío, 0, desactivado) | Nunca se inventan políticas, plantillas ni descuentos que el bot pueda prometer a clientes. |
| 2026-10-27 | 18 | Contrato 0.2.0 propone `POST /channels/connect-sessions`: el servidor crea la sesión y el state, el front solo redirige | Sin secretos en el navegador; el state de OAuth deja de generarse en el cliente. Pendiente de aprobación. |
| 2026-10-27 | 18 | Contrato 0.2.0 propone crear/editar/suprimir contactos y gestionar invitaciones del equipo | Los hooks fingian el exito sin llamar al servidor. Pendiente de aprobacion. |
| 2026-10-27 | 18 | La pantalla de contacto no afirma autorizacion de datos si el servidor no la entrega | Mostrar "Autorizado (Habeas Data)" sin dato era una afirmacion legal inventada. |
| 2026-10-27 | 18 | Rol ausente o desconocido = sin permiso en Equipo | Privilegio minimo; antes el valor por defecto dejaba gestionar el equipo. |
| 2026-10-27 | 18 | La ventana de 24 h de WhatsApp la decide el servidor (`whatsappWindowEndsAt`) | El reloj del navegador no decide si se puede responder; el servidor sigue validando el envio. |
| 2026-10-27 | 18 | Las respuestas rapidas del panel no incluyen precios, planes ni ofertas | Eran promesas comerciales inventadas; los textos comerciales los aporta el negocio. |
| 2026-10-27 | 18 | Los planes, precios y límites se muestran solo como los entrega el servidor | El catálogo escrito en el front tenía precios sin decidir; sin respuesta no se asume plan ni funciones. |
| 2026-10-27 | 18 | Rol ausente o desconocido no habilita ninguna acción; propietario y administrador gestionan equipo y plan | El valor por defecto "admin" daba permisos de más y el propietario quedaba fuera. |
| 2026-10-27 | 18 | El front no inicia pruebas ni cambia el plan localmente | Solo el servidor crea la prueba, la extiende o cobra; el front pide y refleja. |
| 2026-10-27 | 18 | El registro no se envía sin token de captcha válido y no promete días de prueba que el servidor no define | Un token inventado anulaba el captcha; las promesas comerciales deben venir del plan. |
| 2026-10-27 | 18 | Las features se componen en la capa de aplicación (slots) y comparten la sesión por `@/shared/session`; una prueba de arquitectura lo vigila | CLAUDE.md prohíbe que una feature importe de otra; el lint solo avisaba y había 10 excepciones. |
| 2026-10-27 | 18 | El front no inventa credenciales ni correos al iniciar sesión | Un valor por defecto de contraseña y un correo fabricado eran un riesgo de seguridad. |
| 2026-10-28 | Acceso | Contrato de acceso 0.2 aprobado (ver `docs/acceso/contrato-acceso.md`): correo primero, código de 6 dígitos, Google, registro en pasos, selector de negocio y métodos de acceso | Aprobación confirmada por la persona responsable del proyecto. Quedan abiertos `GET /legal/documents`, las invitaciones (D10) y los textos legales y de correo. |
| 2026-10-28 | Acceso | En desarrollo local (modo Vite `development`) todas las funciones se ven para control: las banderas VITE_* sin valor se encienden y las de fase 2 (passkey) salen desactivadas con la marca «Solo desarrollo»; fuera de desarrollo rige la bandera explícita | Permite revisar de un vistazo qué falta en la interfaz sin exponer funciones de fases futuras a clientes. Regla en CLAUDE.md. |

| 2026-10-28 | Mocks | Los mocks aplican escenarios de UX en el borde de red (`src/mocks/scenarios.ts`): sin conexión, 403, 500, 429, vacío y lento, globales o por endpoint | Probar los estados de la plantilla de calidad en cualquier pantalla sin ramas "si es mock" en la app. |
| 2026-10-28 | Mocks | Excepción de almacenamiento autorizada: el panel «Modo desarrollo» guarda en sessionStorage (`salepilot.mock.scenarios.v1`) solo la configuración de escenarios y si su disparador está contraído, validada con Zod | Que recargar conserve el escenario; sin datos de personas, tokens ni base simulada, y solo en `pnpm dev`. |
| 2026-10-29 | Mocks | El disparador «Modo desarrollo» flota siempre abajo a la izquierda, igual que en las páginas públicas, en lugar de vivir en el encabezado; el mismo botón se contrae al engranaje de su versión minimizada y se vuelve a expandir desde ahí. El estado contraído se guarda en `sessionStorage` (`salepilot.mock.scenarios.v1`) con el resto de la configuración del panel. En escritorio se aparta del menú lateral (`--app-sidebar-width`) para no tapar la tarjeta de la prueba. El panel se abre centrado con overlay, más ancho en escritorio (46 rem, pestañas en una fila) y a pantalla completa en móvil | Posición estable en toda la app y menos ruido visual; el panel gana espacio para tablas y el disparador deja de estorbar. |
| 2026-10-30 | Mocks | Se elimina el botón flotante amarillo «Modo Testing» y el estado `triggerCollapsed`: el panel de desarrollo se abre con la entrada «Modo Testing» del menú lateral (bloque «Solo desarrollo»), con «Más» en móvil o con Ctrl + Shift + D en cualquier pantalla (también en login y tienda). Con el ambiente simulado en «Producción» se vuelve con el atajo. `--app-sidebar-width` y `hideDevPanelTrigger` desaparecen. Sustituye la decisión del 2026-10-29 sobre el disparador flotante | Menos ruido visual y nada tapando la interfaz que se mide; la entrada ya existía en los menús. |
| 2026-10-30 | Mocks | El panel de desarrollo se ordena por intención (Sesión, Plan, Escenarios, Red, Datos, Registro, Entorno) y suma «Probar como»: un rol de prueba (propietario, administración, agente, solo lectura) que el servidor simulado entrega en `/auth/me`; la app lo relee sin recargar con un evento de desarrollo y se guarda en la misma excepción de sessionStorage | Revisar permisos y estados «sin permiso» por rol sin cerrar sesión. Solo visibilidad: el acceso real lo decide el servidor, y la vista de permisos sale de `can()`, sin copia manual. |
| 2026-10-28 | Mocks | Datos reales en desarrollo con `VITE_DEV_PROXY_TARGET` (proxy de Vite hacia staging, nunca producción); con `VITE_API_MOCKING=true` queda modo híbrido | Verificar integración sin tocar el código de la app; el panel de escenarios solo existe cuando MSW está activo. |
| 2026-10-28 | Mocks | El mock tiene una sola tienda, «La Juguetería» (`la-jugueteria`, `tenant_1`), con 48 productos activos hechos a mano (`src/mocks/fixtures/jugueteria/`); el segundo negocio solo aparece con el interruptor «Persona con dos negocios» del panel | Un solo dato coherente para probar la tienda; el selector de negocio sigue probable sin ensuciar el caso común. |
| 2026-10-28 | Mocks | Las fotos del catálogo mock son URLs de Pexels (licencia libre); la CSP permite `images.pexels.com` solo en desarrollo con mocks (plugin de `vite.config.ts`). La CSP de producción no cambia y la fila «CDN de imágenes del catálogo» de la sec. 6 sigue pendiente | Evita binarios en el repo; el CDN real del catálogo se decide aparte. |
| 2026-10-28 | Mocks | La edad recomendada se guarda como etiqueta `edad:<rango>` en el producto mock; filtrarla en la tienda exige ampliar el contrato (facetas) | El contrato actual solo tiene la faceta de disponibilidad. |
| 2026-10-28 | Tienda | APROBADA: añadir al carrito un producto con más de una variante sin indicar `variantId` responde `422 variant_required`; el listado lleva a la ficha. Documentada en `api/openapi.yaml` (POST /store/carts/{id}/items) | El resumen del listado no trae las variantes; el backend debe implementar el código que el contrato ya define. |
| 2026-10-28 | Tienda | La tienda pública no restaura sesión del panel (`AuthProvider restoreSession={false}`); el departamento y el municipio del checkout se eligen de la lista oficial (ver la fila de la DIVIPOLA) | Evita una espera y un 401 por visita; una lista de municipios exige el catálogo oficial completo. |
| 2026-10-28 | Tienda | APROBADA: una tienda que no está publicada (borrador o suspendida) no se puede visitar: todo `/store/*` responde `404 store_unavailable` y la tienda muestra «Esta tienda no está disponible» sin menú ni catálogo. Publicar sigue exigiendo los requisitos (422 `store_not_ready`) y una tienda publicada que deja de cumplirlos al guardar vuelve a borrador | Una tienda a medio configurar no debe estar abierta al público; el servidor decide el estado y el front lo refleja. Documentada en `api/openapi.yaml` (404 `store_unavailable` en todos los `/store/*`); el backend debe implementarla. |
| 2026-10-28 | Mocks | El estado de la tienda vive solo en los ajustes del panel (`db.storeSettings.status`); se eliminan `devState.storeStatus` y `storeStatus` del tenant. Para ver la tienda en borrador en otra pestaña en desarrollo: interruptor «Mostrar la tienda aunque esté en borrador» del panel o `?mock=storevisible` | Antes había tres fuentes que no coincidían; panel y tienda no comparten estado entre pestañas. En pruebas la tienda arranca visible. |
| 2026-10-28 | Tienda | El departamento y el municipio del checkout se eligen de la DIVIPOLA del DANE (datos abiertos `datos.gov.co/resource/gdxc-w37w`, consulta del 28/10/2026: 33 departamentos y 1.122 entradas, en `features/storefront/hooks/colombia.constants.ts`, archivo generado). El municipio depende del departamento y se borra al cambiarlo; el formulario valida que el par exista. El backend debe validar lo mismo y la cobertura de envío | Evita direcciones inventadas y errores de escritura; la lista puede quedar desactualizada si el DANE cambia la división, por eso se regenera desde la fuente. Bogotá D.C. es departamento y municipio a la vez. |
| 2026-10-28 | Tienda | PROPUESTA: `GET /store/products` añade el campo opcional `didYouMean` (texto corregido, o `null`) cuando `q` no tuvo resultados y hay una escritura cercana con resultados. La tienda lo muestra como enlace «¿Quisiste decir…?»; el servidor no cambia la búsqueda por su cuenta. Documentada en `api/openapi.yaml` y pendiente de aprobación | Antes la búsqueda con un error de tipeo daba cero resultados sin salida; mostrar resultados de otra palabra sin avisar confundiría. |
| 2026-10-29 | Planes | La prueba en curso se muestra con el patrón de Shopify: tarjeta en el pie del menú lateral en escritorio (icono con los días si el menú está colapsado) y pill en el encabezado en móvil (`TrialStatus`, `shared/ui/organisms`). Tono neutro sin cierre; el último día solo cambia el texto. El botón «Elegir plan» sale solo si el rol puede gestionar el plan (`billing:manage`). La franja superior (`TrialBanner`) conserva `trial_expired`, `past_due`, `canceled`, cancelación programada y `free` | Un aviso fijo sin colores de alarma evita la urgencia artificial; el servidor decide el estado y el front lo refleja. |
| 2026-10-29 | Planes | La tarjeta del pie del menú lateral se puede minimizar con un patrón de divulgación (cabecera con `aria-expanded`/`aria-controls` y chevron; al minimizar queda una fila con el icono de estado, el título y los días). La preferencia se recuerda en `localStorage` (`salepilot.ui.trial-status.card`, solo «expanded» o «minimized»), nunca el estado de la suscripción | Quien ya conoce su prueba libera espacio del menú sin perder el acceso al detalle ni al plan; el estado real lo sigue decidiendo el servidor. |
| 2026-10-29 | Herramientas | Se usa Node con npm (y `npx`) como gestor de paquetes; ya no pnpm. Sustituye la decisión del 2026-10-27 (Sesión 17). Los registros de las sesiones 12F a 19 conservan los comandos `pnpm` como historial | Decisión del equipo; `CLAUDE.md` y las guías vivas ya usan npm. Falta generar `package-lock.json` y retirar `pnpm-workspace.yaml` si existe. |
| 2026-10-29 | Mocks | El panel de desarrollo se amplía con pestañas (Red, Escenarios, Datos, Registro, Sesión y Entorno), presets, overrides con código/demora y un registro en vivo de MSW en memoria (100 entradas, sin cuerpos) alimentado por sus eventos de ciclo de vida. El diagnóstico copiable excluye `storeSettings` y no se persiste nada nuevo: sigue valiendo solo `sessionStorage` para la configuración de escenarios | Acelera la verificación de estados de la plantilla de calidad y conserva la regla de no guardar datos de personas ni tokens; el panel sigue existiendo solo con MSW activo en modo desarrollo. |
| 2026-10-29 | Diseño / UI | Diseño basado en iconografía funcional y UI orientada a iconos como estándar global en panel y tienda | Principio rector transversal de Clean UI y minimalismo funcional en todas las páginas de la app, reduciendo sobrecarga cognitiva y ruido visual, y optimizando la ergonomía de acción e interacción, cumpliendo WCAG 2.2 AA. |
| 2026-10-29 | Diseño / UI | Estrategia responsive global única (sección 1C): breakpoints Tailwind `sm` 640, `md` 768, `lg` 1024, `xl` 1280 y `2xl` 1536; navegación colapsada hasta `lg`; contenedor `max-w-7xl`; recetas `catalog`, `entity`, `metrics`, `plans` y `form` en `shared/ui/responsive.constants.ts` | Evitar breakpoints y anchos improvisados por pantalla, garantizar el mismo comportamiento en panel y tienda y hacer verificable la adaptación a los cinco rangos de dispositivo. |
| 2026-10-29 | Diseño / UI | Las estadísticas y proyecciones usan la molécula compartida `StatCard` (`showcase`, `inline`, `centered`) en lugar de tarjetas propias por pantalla | Reutilizar el Design System en landing y dashboard, mantener una sola jerarquía visual para valores, tendencias y descripciones, y evitar duplicar estilos entre marketing y producto. |
| 2026-10-29 | Diseño / UI | El consumo de planes usa la molécula `UsageMeter`, con cabecera apilada para que el título no compita con el porcentaje ni el saldo restante en tarjetas estrechas; `LimitMeter` queda como adaptador de negocio y conserva avisos y límites | Evitar que el medidor se rompa dentro de la rejilla del dashboard y reutilizar el mismo componente en dashboard y facturación. |
| 2026-10-29 | Diseño / UI | Regla de etiquetas mixta para la iconografía funcional (sección 1B): solo icono en acciones repetidas, icono + texto en primarias y en destructivas (estas con confirmación); `lucide-react` solo dentro de `shared/ui` | La estrategia de iconos unificaba iconos pero dejaba botones solo con texto; la regla fija cuándo basta el icono sin perder claridad ni accesibilidad en acciones críticas. |
| 2026-10-29 | Navegación | Navegación basada en historial (back-stack) en toda la app (sección 1D): `NavigationHistoryProvider` por superficie, `useBackNavigation`, `BackButton` y `useHistoryScrollRestoration`; se vuelve a la pantalla anterior y se usa la ruta padre con `replace` solo como respaldo | Conservar filtros, búsqueda, paginación y posición de desplazamiento al volver, evitar que un enlace directo saque a la persona de la app y unificar el comportamiento entre panel y tienda. La restauración es en memoria; sustituye a `ScrollRestoration` de React Router para no depender de `sessionStorage`. |
| 2026-10-30 | Canales | Se aprueba `POST /channels/connect-sessions` y se extiende el contrato de canales e integraciones (conexión de integraciones desde el front, reconexión, eliminación, motivos y errores tipados). Detalle de APIs en `docs/backend/decisiones.md` | La conexión sigue sin secretos en el navegador y el flujo escala a más proveedores sin cambiar el front. El cupo del plan y el acceso los decide el servidor; la UI solo guía (cupo, Instagram bloqueado por plan, confirmación al apagar o eliminar). |
| 2026-10-30 | Diseño / UI | `Card` es un contenedor pasivo (sin `role`, `tabIndex` ni `onClick`); lo pulsable usa `CardButton` (`<button>` real con `pressed`) o un enlace en el título. Nuevas piezas `IconTile` y `SectionHeader`. La página del Design System se divide por pestaña (`src/app/pages/designSystem/`) y suma la pestaña «Inventario» con todos los componentes de `shared/ui`; una prueba (`design-system-guard`) falla si un componente no está inventariado | Una tarjeta con `role="button"` anidaba encabezados y no se comportaba como botón; los bloques de icono y de título de sección estaban copiados 10 veces en Ayuda; 35 componentes no estaban documentados. Sin cambios de contrato ni de permisos |
| 2026-10-30 | Diseño / UI | Se retiran `ProductList` y `ProductLayout` (sin uso). Las columnas responsive propias quedan congeladas con un trinquete en `design-system-guard.test.ts` (32 archivos heredados): los archivos nuevos usan `RESPONSIVE_GRID` y cada migración se quita de la lista. Auditoría del panel en `docs/auditorias/panel-design-system.md` | Evitar que crezca la deuda de rejillas sin bloquear el trabajo en curso. Sin cambios de contrato ni de permisos |
| 2026-10-30 | Diseño / UI | Nuevo `Chip` (molécula) para filtros, interruptores y respuestas rápidas, y `TableRowHeader` en `Table`; los `<button>` crudos del panel se migran a `IconButton`, `BackButton`, `Button` o `Chip`, y las imágenes de contenido a `ProductImage`. Excepciones documentadas en `docs/auditorias/panel-design-system.md` | Quitar duplicación de estilos y garantizar 44 px, foco y respaldo de imagen. Sin cambios de contrato ni permisos |
| 2026-10-30 | Diseño / UI | Nuevas recetas `split` y `filters` en `RESPONSIVE_GRID` (sección 1C) y nuevos `SegmentedControl`, `ListRowButton`, `Chip` y `ColorInput` en `shared/ui`. Las vistas «principal + lateral» de pedido y contacto pasan de `md` a `lg` para coincidir con el resto | Cerrar las excepciones de la auditoría del panel sin rejillas ni botones propios por pantalla. Sin cambios de contrato ni permisos |
| 2026-10-30 | Plan / Facturación | Auditoría de `Subscription`: nuevo bloque «Tu plan» (`CurrentPlanSummary`) sobre la comparación; el cambio entre planes de pago muestra precio, periodo y fecha de vigencia antes de confirmar y conserva el periodo de cobro de la suscripción (el contrato `change-plan` no admite `interval`, por eso el selector de periodo solo se ofrece en el primer pago); cancelar indica la fecha en que termina el acceso y no se cierra al pulsar fuera; precios y cobros con `MoneyText mode="exact"` | Sin cargos ocultos ni intervalos que no se aplican. Si producto quiere cambiar de periodo al cambiar de plan, es tarea de backend (ver `docs/backend/decisiones.md`); sin cambios de contrato ni de permisos |
| 2026-10-30 | Diseño / UI | Tema: claro (por defecto), oscuro y automático en el panel, con tokens semánticos; ambos se prueban. Preferencia en `app_theme_mode` (`localStorage`, solo el modo). Identidad visual: Light SaaS profesional sobre los tokens vigentes; no se cambia la paleta | Cerrar la fila abierta de la sección 1 sin inventar identidad nueva. Sin cambios de contrato ni de permisos |
| 2026-10-30 | Herramientas de desarrollo | El catálogo de componentes (`/ui`) y su vista previa (`/ui/preview`) se registran solo con `isDevelopmentMode` (antes la ruta usaba `import.meta.env.DEV`) y una prueba lo verifica. Nuevo «Banco de pruebas» en el catálogo: ancho real de pantalla (360 a 1536 px) con iframe, porque los breakpoints responden a la ventana y no al contenedor, y estado «Deshabilitado» forzado. No se adopta Storybook: el catálogo ya cubre inventario, temas y muestras. La vista previa no exige sesión porque el iframe no hereda el mock en memoria y solo muestra componentes | Una sola política de entorno y verificación responsive de los componentes sin segunda herramienta. Sin cambios de contrato ni de permisos |
| 2026-10-30 | Herramientas de desarrollo | El panel de escenarios del mock (`src/mocks/panel`) queda como la tercera herramienta, separada del catálogo y del banco de pruebas: usa `Icon` de `shared/ui` (ya no importa `lucide-react`, se cierra el hallazgo 6 de la auditoría del panel), cubre la «sesión vencida» (nuevo escenario `unauthorized` → 401 y preset «Sesión vencida» en la pestaña Red), enlaza al catálogo desde «Entorno» y su disparador se oculta dentro de `/ui/preview`. La ausencia del panel en producción se verificó contra el build (sin `mock-dev-panel` en `dist/`); no hay prueba automática porque `browser.ts` no corre en jsdom | Que lo documentado y lo implementado coincidan. Sin cambios de contrato ni de permisos |
| 2026-10-30 | Herramientas de desarrollo | **Las herramientas de desarrollo no existen en la tienda pública, ni siquiera en desarrollo.** El panel de escenarios no se monta en un host de tienda (`shouldMountDevPanel`) y se retira la entrada «Panel de desarrollo» del menú de la tienda (`CategoryMenu` y `StoreHeader`, sin copiar componentes). Los escenarios de la tienda (checkout, pagos, red, tienda visible) llegan por atajos de URL `?mock=` (`queryFlags.ts`, tabla única que lee y escribe), que el panel arma con «Abrir la tienda con estos escenarios» y la pestaña «Entorno». La página comercial tampoco lo monta (decisión del 2026-10-30; consecuencia: si se entra por `/landing` y se navega dentro de la misma carga al panel, hay que recargar para tener el panel) | Cumplir «no formar parte de las tiendas públicas» sin perder la prueba de pagos y estados: el almacenamiento es por origen y la tienda es otro origen, por eso el estado viaja en la URL. Sin cambios de contrato ni de permisos |
| 2026-10-30 | Herramientas de desarrollo | La pestaña «Entorno» del panel de escenarios añade un ambiente simulado (Desarrollo/Producción): «Producción» oculta el enlace «Design System», la entrada del panel en menús, la vista previa de métodos de acceso y las rutas `/ui` sin recompilar; el disparador «Modo Testing» sigue visible para volver. El valor vive en `shared/config/devEnvironment` (estado reactivo), se persiste en la misma `sessionStorage` del panel y `resetDevState` lo devuelve a «Desarrollo» | Probar la visibilidad de las opciones solo de desarrollo sin cambiar el build; no altera permisos ni datos del servidor |
| 2026-10-30 | Catálogo | Auditoría de `Catalog`: la tabla solo se ofrece desde `xl` (una sola vista montada); la vista vive solo en la URL (`?view=`) y se retira `salepilot.ui.catalog.view` de `localStorage`; un producto con variantes de precio distinto muestra «Desde»; eliminar y archivar con icono + texto + confirmación no descartable | Cumplir las reglas de listados y almacenamiento; evitar un precio engañoso. Sin cambios de contrato ni de permisos |
| 2026-10-30 | Bot | Auditoría de Bots: la pestaña activa de la configuración vive en la URL (`?tab=`) y se retira `salepilot.ui.bot-config.active-tab` de `localStorage`; el resumen enlaza a la pestaña de cada ajuste; si guardar falla por validación, el formulario lleva a la primera pestaña con errores; el error de carga nunca muestra el mensaje crudo del servidor | Preferencias compartibles en la URL, menos pasos y errores visibles. Sin cambios de contrato ni de permisos |
| 2026-10-30 | Calidad | Un solo script Playwright (`e2e/responsive-panel.spec.ts`) mide los seis anchos con un proyecto `chromium-desktop`; el ancho lo fija el test | No repetir la medición por cada proyecto del config. Sin cambios de contrato ni de permisos |
| 2026-10-30 | Equipo | Revocar una invitación pide confirmación simple (reversible volviendo a invitar); sin conexión se deshabilitan las escrituras de Equipo y se ofrece reintento; el servidor sigue validando | Evitar fricción en lo reversible y escrituras inútiles sin red. Sin cambios de contrato ni de permisos |
| 2026-10-30 | Salud | El estado global de Salud se deriva solo de las comprobaciones medidas; nunca de uptime histórico ni de un valor fijo | No afirmar disponibilidad que no se midió. Sin cambios de contrato ni de permisos |
| 2026-10-30 | Onboarding | Las páginas de `app/pages` no reexportan features (el router importa la feature) y se elimina el `SignupPage` muerto; la guía de activación se limita en el front a propietario y administración | Una sola fuente por pantalla; el servidor decide el acceso. Sin cambios de contrato |
| 2026-10-30 | Tienda | Auditoría de la compra: el carrito guardado solo se descarta ante un 404 (otro error se muestra con reintento y lo conserva); el inicio de pago pasa por `useStartCheckout`; el regreso de pago sin pedido no repite el cobro; los totales del carrito usan `MoneyText exact` | Evitar perder el carrito por un fallo transitorio y no inducir pagos duplicados. Sin cambios de contrato ni de permisos |
| 2026-10-30 | Tienda | Inicio, categoría y búsqueda: la portada no inventa rejillas ni muestra políticas vacías; un filtro actualiza la URL con `replace` y conserva los flags de desarrollo; `/search` sin consulta es el catálogo completo; el contador dice «Mostrando N» (página cargada); los chips de filtro muestran el nombre de la faceta y la etiqueta de la opción; `SearchBox` admite `initialValue` | Cumplir las reglas de listados y no confundir la búsqueda vacía con un error. Sin cambios de contrato ni de permisos |
| 2026-10-30 | Tienda / Legal | Las políticas no se completan con texto por defecto (si falta, se muestra el vacío y se enlazan las demás); el documento legal gana índice y anclas sin reescribir el contenido, que aporta la gente | La IA no inventa texto legal. Sin cambios de contrato |
| 2026-10-30 | Diseño / UI | Las acciones que navegan usan `LinkButton` o un enlace real, nunca un botón dentro de un enlace; la pantalla sin conexión no fuerza recarga al volver la red | Accesibilidad y no perder el trabajo en curso. Sin cambios de contrato |
| 2026-10-30 | Acceso | Auditoría de Acceso: el retorno de Google nunca queda en blanco (carga visible y error recuperable con vuelta al inicio de sesión); un enlace de restablecimiento vencido ofrece pedir otro en el mismo aviso; desvincular Google no se cierra por un roce | Resiliencia sin tocar la seguridad (token en memoria, respuesta neutra y captcha intactos). Sin cambios de contrato ni de permisos |
| 2026-10-30 | Herramientas de desarrollo | Los organismos de `shared/ui` tienen muestra en vivo en `/ui` (`Tabs`, `CartLines`, `CartSummary`, `SortSelect`, `FiltersPanel`, `ProductGallery`, `HeroBanner`, `PlanGateModal`) tienen muestra en vivo en `/ui` con los componentes reales y datos sin imágenes externas; los que dependen de la tienda (`StoreHeader`, `StoreFooter`, `LegalNotice`, `ProductCard`…) se muestran dentro de un `StoreThemeProvider` y una caché propia con una configuración de tienda de muestra, y los del plan (`TrialStatus`, `TrialBanner`, `PaymentCheckoutModal`) usan el plan simulado del panel de desarrollo | Cumplir «todo componente entra al catálogo con los mismos componentes reales» sin copias. Sin cambios de contrato ni de permisos |
| 2026-10-30 | Proceso | Ningún pendiente de diseño o de alcance se difiere sin decisión: lo que surge en un sprint se define y se cierra en ese mismo sprint; solo queda abierto lo que depende de otra persona (textos legales, aprobaciones de negocio o backend) y se registra con responsable | Evitar deuda acumulada entre sprints. Sin cambios de contrato ni de permisos |
| 2026-10-30 | Legal y sin conexión | Los Términos dicen prueba de **3 días** (aprobado; coincide con la decisión 19). `OfflinePage` no será ruta y se elimina: sin conexión no se navega, y el aviso lo dan el banner de `Layout` y `ErrorState` | Una sola fuente de verdad para la prueba; sin código muerto. Sin cambios de contrato ni de permisos |
| 2026-10-30 | Diseño / UI | Nuevas recetas `detail`, `options` y `sidebar` en `RESPONSIVE_GRID` (sección 1C); migrados 7 archivos del trinquete (Catálogo, Bots, ProductModal, ficha, selector de variantes, pie y listado de la tienda, Design System) | Menos rejillas propias. Sin cambios de contrato ni de permisos |
| 2026-10-30 | Bots | Salir de la configuración del bot con cambios sin guardar pide confirmación (`useBlocker` + diálogo no descartable con «Seguir editando» y «Salir sin guardar»; `beforeunload` al cerrar o recargar). Cambiar de pestaña (`?tab=`) no cuenta como salir. Las pruebas de pantallas con `useBlocker` usan `TestDataRouter` | Evitar perder trabajo por un roce. Sin cambios de contrato ni de permisos |
| 2026-10-30 | Bots | Segunda pasada de `BotSimulator`: el desplazamiento por rueda y arrastre de la fila de escenarios pasa al hook compartido `useDragScroll` (`shared/hooks`); un fallo de la IA ofrece «Reintentar» (`chat.retry`, vuelve a pedir la respuesta sin repetir el mensaje del cliente); el registro del chat tiene su propia etiqueta accesible | Resiliencia del simulador y componente de presentación sin lógica de punteros. Sin cambios de contrato ni de permisos |
| 2026-10-30 | Catálogo | Segunda pasada de `ProductModal`: el modelo del formulario pasa a `features/orders/model/productForm.ts`; el diálogo no se cierra por un roce (`dismissible={false}`) y cerrar con datos escritos pide confirmación en línea; la variante inicial se llama «Predeterminada» (antes literal «Default»); quitar variante es `IconButton` con nombre accesible; el error de guardado va junto a los botones; «Vista previa en buscadores» es opcional y plegada | Evitar perder trabajo, divulgación progresiva y reglas de iconografía e i18n. Sin cambios de contrato ni de permisos |
| 2026-10-30 | Mi tienda | No se publica con cambios sin guardar (primero se guarda); despublicar no se descarta con Escape ni clic fuera; el checklist enlaza solo los requisitos que se resuelven en la pantalla, y «producto visible» enlaza al Catálogo; entrega y pago son banderas del servidor sin formulario en esta fase (O8, OC13) | El front refleja, el servidor decide. Sin cambios de contrato ni de permisos |
| 2026-10-30 | Mi tienda | Mi tienda se organiza en pestañas con `?tab=` (Resumen, Datos legales, Políticas) y un solo estado de formulario que sobrevive al cambio de pestaña, con un único «Guardar» y el aviso de cambios sin guardar (`UnsavedChangesGuard`, ahora en `shared/ui`); al guardar con errores se salta a la pestaña del primer campo inválido; el checklist muestra avance y enlaza cada requisito a su pestaña; la dirección pública se copia con `IconButton`. Modelo vigente: un tenant, una tienda; varias tiendas por suscripción quedan fuera de alcance y la persona con varios negocios los alterna con el selector de negocio | Menos carga cognitiva a 360 px y sin perder lo escrito. Sin cambios de contrato ni de permisos |
| 2026-10-30 | Pedidos y conversaciones | «Ver conversación» en un pedido solo aparece si el pedido trae `conversationId` y lleva directo a `/conversations/:id`; la ficha del contacto abre `/orders?contactId=` con aviso «Pedidos de …» y botón para ver todos. Ya no se busca por número de pedido ni por nombre. Contrato aprobado en `docs/backend/decisiones.md`; el chat suma un botón de solo icono con contador que abre «Pedidos de este cliente» en una hoja (lee `GET /orders?contactId=`, últimos 10, con estados de carga, vacío y error con reintento; se refresca con el evento `order:created`); los cambios de estado dejan un aviso de sistema en el chat (`order_event`, dibujado con el catálogo de textos y enlace al pedido) y el evento `order:status_changed` refresca pedidos, chat y dashboard | Evita enlaces que llevan a listas vacías y mezclar homónimos. El front refleja, el servidor decide |
| 2026-10-30 | Conversaciones | El «Volver» del chat va al origen real: desde un pedido o un contacto regresa por el historial («Volver al pedido», «Volver al contacto», «Volver a pedidos», «Volver a contactos»; otro origen usa «Volver»); desde la bandeja, un enlace directo o recorriendo chats vecinos sigue yendo a la lista con sus filtros. Los vecinos se abren con `replace`, así que el origen no se pierde. Sin historial interno, cae a la lista | Dos entradas al chat (bandeja y pedidos) necesitan dos retornos distintos. Sin cambios de contrato ni de permisos |
| 2026-10-30 | Registro | La fila del correo (`EmailChip`) es una sola para registro y acceso: icono y texto «Correo verificado» (registro) o «Correo ingresado» (sin afirmar nada más), correo que se parte sin cortarse y botón «Cambiar» de 44 px con nombre accesible «Cambiar correo». Volver a corregir el correo conserva en memoria nombre y negocio (nunca contraseña ni términos). Con Google, si aún no hay correo, no se pinta la fila. Reenviar el código avisa con un estado visible; el paso del código dice que vence a los 10 minutos; la contraseña se puede ver u ocultar; `signup_started` no se cuenta al volver de Google. El aviso legal del paso 3 no cambia (lo aporta el equipo legal) | Menos carga cognitiva y menos pasos perdidos. Sin cambios de contrato ni de permisos |
| 2026-10-30 | Landing | La landing no publica cifras como resultados comprobados: sin fuente verificable se muestran como referencia ilustrativa (las valida negocio); solo el héroe y el simulador conservan rejillas propias; `LinkButton` acepta URLs absolutas (renderiza un `<a>`) y los CTA del héroe lo usan (O6, OC14) | Honestidad de marca y menos botones a mano. Sin cambios de contrato ni de permisos |
| 2026-10-30 | Landing | Las cifras de la sección de métricas salen de Branch (10 de julio de 2026, con datos de la CCCE y PCMI) y se citan con enlace; la calculadora pasa a un escenario de ventas con variables que define la persona (chats al mes, cierre actual, mejora simulada y valor por pedido). El ticket de referencia (`$212.400`) se calcula con las ventas y transacciones de 2025 de esa fuente; cierre y mejora son supuestos del usuario, no datos de la fuente; se retiran las horas ahorradas y «+85 %» por no tener respaldo | Honestidad de marca: nada se presenta como resultado comprobado. Sin cambios de contrato ni de permisos |
| 2026-10-30 | Navegación | Se define el patrón Page-level Master-Detail (sección 1E): maestro en `/recurso`, ficha en `/recurso/:id`, alta en `/recurso/new` y edición en `/recurso/:id/edit`, cada una como página real con URL, historial, 404 y estados propios. Catálogo, Contactos, Equipo y Canales migran sus altas y fichas a páginas; Conversaciones conserva su layout de paneles y Ayuda su diálogo de contenido | Un solo patrón para crear y consultar entidades, enlaces compartibles y menos trabajo perdido en modales. El contrato del catálogo suma `GET /catalog/products/{id}` para la ficha |
| 2026-10-30 | Navegación | Conversaciones adopta el Page-level Master-Detail (sección 1E) y deja de ser excepción: `/conversations` es la lista (tarjetas hasta `xl`; desde `xl` la persona elige tabla compacta o tarjetas con `?layout=`, y la elección se conserva en la URL; filtros, vistas, orden, búsqueda y «pendientes de respuesta» también siguen en la URL), `/conversations/:id` es la ficha con el chat a ancho completo y la ficha del contacto en `?panel=` (en línea desde `2xl`, hoja lateral por debajo) y `/conversations/new` reemplaza el diálogo de alta de contacto. La ficha ofrece «anterior» y «siguiente» sobre la lista con los mismos filtros. La tabla no ordena en el cliente: el orden lo decide el servidor con `?sort=` y la paginación es por cursor | Un solo patrón en todo el panel, enlaces compartibles a un chat y filtros que se conservan al volver. Sin cambios de contrato |
| 2026-10-30 | Navegación | La ficha del chat (`/conversations/:id`) sigue el patrón de WhatsApp Web: chat libre a pantalla completa (sin tarjeta ni borde), cabecera delgada, compositor en una línea con envío solo con icono y barra de acciones solo de iconos a la izquierda desde `md` (en fila sobre la cabecera en móvil) con volver, anterior, siguiente, ver contacto, devolver al bot y cerrar. Se retira el panel lateral del contacto y `?panel=`: el icono de contacto navega al detalle real (`/contacts/:id`, que ya tiene etiquetas, pedidos y datos). Cerrar es el único icono crítico de la barra y siempre abre el diálogo de confirmación con texto, que cumple la regla de acciones destructivas (icono + texto + confirmación). Tomar la conversación sigue con icono y texto en la línea de estado. «Volver» es un enlace directo a la lista con sus filtros y anterior/siguiente reemplazan la entrada del historial, para que volver no recorra los chats vistos | Una sola ficha de contacto, un chat despejado y acciones repetidas con icono; sin cambios de contrato |
| 2026-10-30 | Tienda / Diseño | Se elimina la personalización de tenant (tema por negocio): no hay colores, tipografía ni logo configurables por tienda. Se retiran `BrandingSection`, `useStoreBranding`, `StoreThemeProvider`, `tenant.ts`, `GET/PUT /api/stores/{store_id}/branding`, `logoUrl` y `allowedThemeTokens` de `StoreConfig`, el bloque `[data-store-theme]` y la tarjeta de personalización del catálogo `/ui`. Todas las tiendas usan el tema visual del sistema | Una sola identidad visual, menos superficie de configuración y menos deuda de contraste/tipografía por negocio. Sin cambios de permisos |
| 2026-10-30 | Diseño / UI | Nuevo `ViewModeToggle` (molécula de `shared/ui`) y hook `useGridDensity` (`shared/hooks`) para todos los listados con tabla y tarjetas (catálogo, pedidos, contactos y conversaciones): el icono de tarjetas, ya activo, cambia las columnas de 3 al máximo del ancho (`lg` 4, `xl` 5, `2xl` 6; hasta `md` fijo en 3) y vuelve a «Auto», que conserva la receta de cada listado. Un distintivo con la cifra aparece ~1,4 s tras cada cambio y se anuncia con `role="status"`. Dos preferencias de interfaz por listado (`catalog`, `orders`, `contacts`, `conversations`), sin datos de personas, porque una tarjeta de producto admite más columnas que una de pedido o contacto y cada listado tiene su vista natural: columnas (`salepilot.ui.gridColumns.<listado>`, un número o `auto`) y vista tabla o tarjetas (`salepilot.ui.listView.<listado>`, con `useListViewMode`: `?view=` o `?layout=` en la dirección manda, si no la última elegida en ese listado, y si nunca se eligió, tabla; en el catálogo, tarjetas). Las clases viven en `GRID_COLUMNS_BY_CHOICE` (`responsive.constants.ts`), que recorta por breakpoint; equipo y demás listas sin selector de vista no cambian | Que cada persona ajuste la densidad sin que una pantalla invente columnas ni botones propios, respetando 360 a 1536 px. Sustituye los selectores de vista copiados en cuatro pantallas |
| 2026-10-30 | Catálogo / Diseño / UI | Nuevo `GridColumnsControl` (molécula de `shared/ui`: menos, cifra, más y «volver a automático», con `IconButton` de 44 px) para elegir cuántos productos se ven por fila en la cuadrícula del catálogo del panel (3, 4, 5 o 6; «Automático» conserva la receta `catalog` y parte de 5 al pulsar menos o más). Solo visible desde `md` y con la cuadrícula activa. La elección se recuerda con `usePersistentSelection` (clave `salepilot.ui.catalogColumns`, solo un número: estado de interfaz, nunca datos de personas) y `?cols=` en un enlace manda sobre ella. Entra al inventario y al catálogo `/ui` | Cada persona ajusta la densidad sin que ninguna pantalla invente columnas propias; las clases viven en `responsive.constants.ts`. Regla de preferencias de interfaz de CLAUDE.md actualizada |
| 2026-10-30 | Conversaciones / UI | La ficha del chat deja de ir a sangre y se dibuja como tarjeta: `rounded-2xl`, borde `--color-border` sobre el fondo sutil del panel, con la barra de acciones, la cabecera, el historial y el compositor recortados por el marco (`overflow-hidden`); el esqueleto de carga usa el mismo marco para que la pantalla no salte al llegar los datos. La altura se sigue midiendo con `useFitViewportHeight` y el móvil conserva la barra superior de iconos | Un límite visible separa el chat del resto del panel sin volver a llenarlo de paneles internos; sustituye el «chat libre sin tarjeta ni borde». Sin cambios de contrato ni de permisos |
| 2026-10-30 | Tienda / Diseño | Reemplaza la decisión que retiró el tema por negocio: la tienda vuelve a admitir apariencia, pero acotada a valores curados desde «Mi tienda → Apariencia». Tres plantillas (`essential` catálogo denso, `showcase` vitrina visual, `services` servicios con agenda y reservas, necesaria para probar el chatbot con servicios); color primario y acento con contraste AA validado por el servidor (la tienda es solo clara: no tiene modo oscuro, aunque el panel sí; se fuerza el tema claro en el host de la tienda y en su vista previa del panel); par tipográfico de una lista cerrada y autoalojada en el repo (sin CDN ni paquete nuevo); logo, portada e historia con texto alternativo y punto focal (JPG, PNG o WebP, nunca SVG); radio, densidad y secciones del inicio dentro de lo que admite cada plantilla. Ficha, carrito y checkout conservan su estructura y solo heredan tokens. Se guarda un borrador (`appearance`) y se publica aparte (`publishedAppearance`), para no alterar una tienda en vivo al editar. Contrato propuesto en `api/openapi.yaml`: bloque `appearance` en `StoreSettings`, `StoreSettingsUpdate` y `StoreConfig`, más `POST /store-settings/appearance/images` y `/appearance/publish`, pendiente de aprobación de negocio y backend. Pendiente aparte, con su propio contrato: agenda y reservas de la plantilla `services` | Que cada negocio se vea propio sin CSS libre ni deuda de contraste, y poder probar el bot con servicios. El front refleja, el servidor decide |
| 2026-10-30 | Tienda / Diseño | Núcleo de apariencia en `shared/storefront-theme` (fase 2). Pares tipográficos autoalojados (variables, subconjunto latino, licencias SIL OFL en `fonts/`): `system`, `humanist` (Source Sans 3), `geometric` (Montserrat + Inter), `editorial` (Playfair Display + Source Sans 3), `rounded` (Nunito) y `compact` (Inter); el navegador solo descarga la familia en uso. Contraste: el primario debe dar 4,5:1 como relleno con su texto automático, como texto sobre la superficie `#fcfcfd` y sobre su tinte claro; el acento, 4,5:1 con su texto y 3:1 contra la superficie; el hover y el tinte se derivan del primario, no se eligen. Cada plantilla fija el orden de sus secciones (solo se activan o apagan; hay secciones obligatorias) y cambiar de plantilla conserva colores, fuente, radio, densidad, imágenes y el estado de las secciones comunes. La apariencia se aplica por CSSOM (`applyAppearance`, variables y `data-store-template`/`data-store-density` solo en el raíz de la tienda o de su vista previa); lo que llega de la API pasa por Zod (`resolveAppearance`, solo URLs http(s)) y, si es ilegible, vuelve a los valores del sistema. La tienda no tiene modo oscuro: `ThemeProvider` acepta `forcedTheme` y el host de la tienda lo fija en claro; la vista previa del panel debe hacer lo mismo (fase 5). `primaryDark` se retira del contrato. Sin cambios de permisos | Que la accesibilidad no dependa de la buena voluntad de cada negocio y que ningún color o fuente pueda romper la tienda. El servidor repite las mismas reglas |
| 2026-10-30 | Tienda / Diseño | Variantes de layout del inicio (fase 3). El contrato `appearance` suma `content` con los textos que escribe el negocio (titular y subtítulo de portada, título y texto de la historia, hasta 4 pasos); una sección sin su texto o sin sus datos no se pinta, y la IA no inventa ninguno. `HeroBanner` gana `variant` (`banner` histórico, `compact`, `image` con velo oscuro y `split`; sin imagen `image` cae a `banner`), punto focal por `object-position` y segunda acción; `CategoryCard` gana `chip`; `StoreLogo` muestra el logo del negocio si existe. Nuevos organismos `StoryBlock`, `HowItWorks` y `ContactBlock` (contacto desde «Datos legales», con enlaces `tel:` y `mailto:`) y la plantilla `StoreHomeLayout`, solo presentación, que compone las secciones habilitadas en el orden fijo de la plantilla con las recetas de rejilla existentes (`catalog` en Esencial, `plans` en Vitrina y Servicios; sin columnas nuevas). La densidad cambia la separación entre secciones. Entran al inventario y al catálogo `/ui` con los componentes reales | Tres inicios distintos sin duplicar componentes ni inventar breakpoints. Sin cambios de permisos |
| 2026-10-30 | Tienda / Diseño | Cableado de la apariencia en la tienda (fase 4). `StorefrontRoot` aplica la apariencia publicada (`useStoreAppearanceConfig` + `useStoreAppearance`) solo en el elemento raíz de la tienda y pasa el logo a `StoreHeader`; `StorefrontHome` usa `StoreHomeLayout`, así que cada negocio ve la plantilla que eligió. La referencia de la apariencia es estable mientras la configuración no cambie. Mientras carga la configuración, o si falta `appearance`, es inválida o sus colores no cumplen AA, se usa la apariencia por defecto (el aspecto histórico, sin pantallas rotas). Si el negocio apaga la portada, la página conserva un `h1` oculto a la vista que recibe el foco. El esqueleto de carga del inicio reserva el alto de la portada de su plantilla. La tienda sigue mostrando solo la apariencia publicada, nunca el borrador | Que publicar una apariencia cambie la tienda de verdad, sin saltos de diseño ni riesgo de dejarla ilegible. Sin cambios de contrato ni de permisos |
