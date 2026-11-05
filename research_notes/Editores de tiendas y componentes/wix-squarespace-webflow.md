# Editores visuales de tiendas: Wix, Squarespace y Webflow

Notas de investigación para el informe. **Fecha de consulta: 5 de noviembre de 2026.** Todas las fuentes son documentación oficial de cada plataforma salvo que se indique lo contrario; cuando solo se pudo leer el extracto indexado del artículo (no la página completa), se marca como «extracto oficial». Las cifras de planes y precios no se recogen aquí porque cambian con frecuencia y no eran el objeto del encargo.

---

## 1. Paradigmas de edición: lienzo libre, cuadrícula y cajas

### Takeaway
Los tres editores son visuales, pero parten de modelos mentales distintos: **Wix = lienzo libre con secciones** (y en Studio, añade grid/flex y breakpoints), **Squarespace = cuadrícula de 24 columnas sobre secciones** (Fluid Engine), **Webflow = modelo de cajas CSS real con clases y breakpoints**. Esa diferencia explica su curva de aprendizaje, su control responsive y sus límites de personalización.

### Cited Findings
- Wix se define como editor «drag-and-drop» con más de 2.000 plantillas; Wix Studio se dirige a agencias, freelancers y enterprise, con «responsive AI», más de 300 plantillas responsive y animaciones sin código — [Wix vs Wix Studio](https://www.wix.com/compare/hub/wix-studio) (nota del editor: información correcta a septiembre de 2026).
- En el Editor de Wix las **secciones** ocupan todo el ancho del sitio, permiten espaciar y personalizar elementos y «se ajustan al tamaño de pantalla»; se pueden añadir, reordenar y editar tantas como se quiera — [Wix Editor: Adding and Setting Up Sections](https://support.wix.com/en/article/wix-editor-adding-and-setting-up-sections) (extracto oficial).
- Wix Studio permite diseñar un elemento en desktop y luego «elegir un comportamiento responsive» que lo ajusta automáticamente a los distintos breakpoints; para control fino se usan medidas avanzadas de tamaño y posición **por breakpoint** — [Wix Studio: About the Studio Editor](https://support.wix.com/en/article/wix-studio-about-the-studio-editor).
- Wix Studio agrupa elementos con herramientas de layout basadas en **CSS grid o flexbox**: las grids mantienen los elementos en sus celdas y el «stacking» conserva su orden vertical u horizontal — [Wix Studio: About the Studio Editor](https://support.wix.com/en/article/wix-studio-about-the-studio-editor).
- El editor clásico de Wix genera automáticamente una **versión móvil** del sitio («mobile friendly view»), que se edita aparte y se recomienda mantener activada — [Wix Editor: About the Mobile Version of Your Site](https://support.wix.com/en/article/enabling-and-disabling-the-mobile-friendly-view-of-your-site) (extracto oficial).
- Fluid Engine es «la experiencia de edición principal» de los sitios Squarespace **versión 7.1**; se aplica a secciones de bloques en todo tipo de páginas, proyectos de portafolio y al footer. No está disponible en sitios 7.0 — [Edit your site with Fluid Engine](https://support.squarespace.com/hc/en-us/articles/6421525446541-Edit-your-site-with-Fluid-Engine) (actualizado 16 jul 2026).
- Fluid Engine añade al drag-and-drop un **sistema de cuadrícula** con más opciones de disposición de bloques, fondos y personalización que el editor clásico; la cuadrícula se muestra al arrastrar y se fija con la tecla **G** — [Squarespace: Fluid Engine](https://www.squarespace.com/websites/fluid-engine) y [Edit your site with Fluid Engine](https://support.squarespace.com/hc/en-us/articles/6421525446541-Edit-your-site-with-Fluid-Engine).
- Al convertir una sección del editor clásico a Fluid Engine, el layout puede cambiar ligeramente y **no se puede revertir tras guardar**; si la sección clásica supera el límite de **1.000 filas** de la cuadrícula, se divide en varias secciones Fluid Engine — [Edit your site with Fluid Engine](https://support.squarespace.com/hc/en-us/articles/6421525446541-Edit-your-site-with-Fluid-Engine).
- Webflow construye con **cajas**: el elemento «Box» es el bloque base de estructura y layout, permite elegir su etiqueta HTML, cambiar su display y estilizarlo con clases; «Quick Stack» es un layout prehecho que usa **CSS grid** — [Building web layouts](https://help.webflow.com/hc/en-us/articles/33961378749715-Building-web-layouts) (extracto oficial).
- En Webflow todos los elementos siguen el **box model** (margin, border, padding, contenido) y usan `box-sizing: border-box` por defecto — [Intro to the box model](https://help.webflow.com/hc/en-us/articles/33961333856787-Intro-to-the-box-model) (extracto oficial) y [Webflow University: Intro to the box model](https://university.webflow.com/videos/intro-to-the-box-model).
- Webflow tiene breakpoints integrados (también llamados media queries). El **desktop es la base** y los estilos cascada hacia arriba (1280, 1440, 1920 px) y hacia abajo (tablet, móvil horizontal y vertical) — [Breakpoints overview](https://help.webflow.com/hc/en-us/articles/33961300305811-Breakpoints-overview) (actualizado 2 sep 2026).
- Squarespace no usa breakpoints editables como Webflow: la cuadrícula de Fluid Engine se reorganiza y además existe una **vista móvil independiente** para reorganizar, redimensionar y ocultar bloques — [Design mobile page layouts in Fluid Engine](https://support.squarespace.com/hc/en-us/articles/46306741295757-Design-mobile-page-layouts-in-Fluid-Engine) (actualizado 16 jul 2026).
- Wix Studio incorpora IA para generar un **layout responsive** a partir del diseño actual, además de texto (integrando ChatGPT/OpenAI en el editor) e imágenes — [Wix Studio: About the Studio Editor](https://support.wix.com/en/article/wix-studio-about-the-studio-editor).

### Inferences
- **Wix Studio es el único de los tres que combina lienzo libre con primitivas de CSS grid/flexbox y breakpoints editables**, lo que lo acerca conceptualmente a Webflow sin llegar al modelo de clases CSS globales.
- **Fluid Engine es un híbrido posicional**: se parece a Wix en «colocar y soltar», pero la cuadrícula y la vista móvil separada lo acercan a un sistema de rejilla tipo diseñador gráfico. No expone el modelo de cajas al usuario.
- **Webflow es el único que enseña el modelo CSS subyacente** (box model, display, clases, cascada). Eso da control total y también explica su curva de aprendizaje y la necesidad de perfiles con conocimientos de CSS.
- La edición «responsive» no es equivalente: Wix Studio y Webflow permiten decidir **por breakpoint**; Squarespace permite **por dispositivo/vista** (móvil) y por rango de tamaño de navegador para ocultar bloques, pero no define breakpoints personalizados en la interfaz.
- La **edición en vivo** (ver el cambio aplicado al instante en el lienzo) es común a los tres; ninguno publica automáticamente: el cambio vive en el editor hasta que se guarda/publica (ver sección 5).

### Gaps
- No se localizó una cifra oficial del número exacto de columnas de la cuadrícula de Fluid Engine en la documentación de Squarespace; una fuente secundaria (SquareKicker/SquareKo) afirma 24 columnas, pero no se pudo confirmar en soporte oficial.
- No se verificó si Wix Studio permite breakpoints totalmente personalizados (añadir/eliminar) o solo los predefinidos con comportamientos; la documentación habla de «breakpoints» sin detallar su gestión.
- No se comparó el comportamiento de los tres editores con contenido RTL ni con localización de layouts.

---

## 2. Wix: Wix Editor vs Wix Studio vs Harmony (Aria)

### Takeaway
Wix ya no es un único editor: **Wix Editor** (DIY, lienzo libre, versión móvil separada), **Wix Studio** (agencias, responsive con grid/flex, CSS y colaboración en tiempo real) y **Harmony** (constructor con IA y agente Aria). Los sitios **no se pueden transferir** entre Wix Editor y Studio, lo que convierte la elección inicial en una decisión estructural.

### Cited Findings
- Wix ofrece dos soluciones: **Wix** (constructor para no técnicos, drag-and-drop, 2.000+ plantillas, AI website builder) y **Wix Studio** (agencias, freelancers y enterprise; alta gama a escala sobre la infraestructura y soluciones de negocio de Wix) — [Wix vs Wix Studio](https://www.wix.com/compare/hub/wix-studio).
- **No se puede transferir un sitio de Wix Editor a Wix Studio ni viceversa**; sí se pueden tener ambos tipos de sitio en el mismo workspace y editar los existentes en su editor original — [Wix vs Wix Studio](https://www.wix.com/compare/hub/wix-studio) (FAQ).
- Wix Studio comparte con Wix el mismo comercio (omnicanal, POS, 80+ métodos de pago, PCI DSS nivel 1, dropshipping, print-on-demand, tarjetas regalo, loyalty) y las mismas capacidades de plataforma abierta (CSS/JS personalizado, Velo, Headless, Blocks, bases de datos, webhooks, IDE propio, asistentes de código) — [Wix vs Wix Studio](https://www.wix.com/compare/hub/wix-studio).
- Wix Studio añade creación, compartición y despliegue de **apps personalizadas**, un **plugin de Figma** para exportar diseños a Wix Studio, colaboración de agencia y gestión multiproyecto — [Wix vs Wix Studio](https://www.wix.com/compare/hub/wix-studio).
- Wix tiene **500+ apps** en el App Market — [Wix vs Wix Studio](https://www.wix.com/compare/hub/wix-studio).
- El Editor de Wix y el de Studio permiten **colaboración en tiempo real**: varios usuarios editan el mismo sitio simultáneamente y los cambios de otros aparecen «en segundos»; hay panel de comentarios sobre el lienzo — [Wix Studio: About the Studio Editor](https://support.wix.com/en/article/wix-studio-about-the-studio-editor).
- Wix Studio ofrece **5 tipos de animación** según el momento: hover, click, scroll, entrada al cargar y bucle continuo — [Wix Studio: About the Studio Editor](https://support.wix.com/en/article/wix-studio-about-the-studio-editor).
- Wix Studio permite guardar y reutilizar **designed sections** y plantillas propias entre sitios — [Wix Studio: About the Studio Editor](https://support.wix.com/en/article/wix-studio-about-the-studio-editor).
- Wix tiene un CMS sin código con páginas dinámicas y entradas de datos de visitantes; el cliente puede actualizar contenido sin tocar el diseño — [Wix Studio: About the Studio Editor](https://support.wix.com/en/article/wix-studio-about-the-studio-editor).
- **Aria** es el agente de IA de Wix, entrenado para construir, diseñar y hacer crecer el sitio; en el **Harmony Editor** actúa como socio integrado que crea contenido y sugiere ideas — [Wix Blog: Introducing Aria](https://www.wix.com/blog/aria-wix-ai-assistant) y [Wix Harmony Editor: Working With Aria](https://support.wix.com/en/article/wix-harmony-editor-working-with-aria) (extracto oficial).
- En **Studio Two**, Aria puede diseñar el sitio y **escribir código** (componentes React del editor, comportamiento frontend, lógica backend y conexión con colecciones CMS) — [dev.wix.com: About Aria](https://dev.wix.com/docs/overview/ai-the-wix-platform/about-aria) (extracto oficial).
- El constructor de IA de Wix parte de una descripción del negocio y genera un sitio «listo para editar»; el flujo incluye a Aria con asistencia contextual en el lienzo y drag-and-drop disponible después — [Wix AI Website Builder](https://www.wix.com/ai-website-builder) y [Wix vs Wix Studio](https://www.wix.com/compare/hub/wix-studio) (FAQ).
- **Velo** requiere activar **Dev Mode**; el panel de código permite escribir código frontend y CSS, gestionar colecciones, añadir paquetes de código y apps/extensiones personalizadas — [Velo: Getting Oriented](https://dev.wix.com/docs/velo/articles/getting-started/getting-oriented) y [Wix Studio: Working with the Code Panel](https://dev.wix.com/docs/develop-websites/articles/workspace-tools/velo-workspace/workspaces/wix-studio-working-with-the-code-panel) (extractos oficiales).

### Inferences
- La elección **Wix Editor vs Studio** es la decisión más importante y es **irreversible** para un proyecto ya construido; migrar implica reconstruir. Para una tienda con requisitos responsive finos, Studio es la opción coherente; para una pyme que se autogestiona, el Editor clásico reduce complejidad.
- Harmony/Aria no sustituye al editor: genera un borrador y luego se sigue editando. Es una capa de **aceleración del primer borrador**, no un cambio de paradigma de edición.
- La paridad de comercio entre Wix y Studio es total según Wix, por lo que la decisión no debería basarse en «qué editor vende mejor», sino en control de diseño, gobernanza de agencia y flujo de trabajo.
- Velo convierte a Wix en una plataforma **low-code real** (JS cliente/servidor, APIs, webhooks, bases de datos), pero el código vive dentro del editor: no hay acceso al template ni al HTML/CSS generado como en Webflow.

### Gaps
- No se encontró documentación oficial que compare **límites de rendimiento** entre Wix Editor y Studio, ni cifras de Core Web Vitals por editor.
- No se verificó si un sitio de Harmony se puede migrar a Studio o al Editor clásico.
- No se detalló el modelo de permisos/roles de Studio más allá de «colaboración» y «multi-proyecto».

---

## 3. Squarespace: Fluid Engine, bloques, estilos globales y límites

### Takeaway
Squarespace 7.1 edita con **Fluid Engine**: secciones a ancho completo, cuadrícula y bloques arrastrables, con **layout móvil independiente** y **Site Styles** globales. Es el más «editorial» de los tres: muy rápido para maquetar, pero con menos control estructural que Webflow y menos libertad posicional absoluta que Wix.

### Cited Findings
- Los **bloques** son elementos arrastrables que añaden contenido (texto, botones, formularios, imágenes) y «se comportan como ladrillos» del sitio; se añaden con **Add Block** en la esquina superior izquierda de la sección o arrastrando desde el menú — [Add content to your site with blocks](https://support.squarespace.com/hc/en-us/articles/206543757-Add-content-to-your-site-with-blocks) (actualizado 16 jul 2026).
- No todas las secciones admiten bloques: las de tipo **collection, auto layout o gallery** no usan bloques y no muestran «Add Block» — [Add content to your site with blocks](https://support.squarespace.com/hc/en-us/articles/206543757-Add-content-to-your-site-with-blocks).
- Los bloques se pueden añadir en secciones de cualquier página, **entradas de blog, descripciones de eventos, footers y páginas de layout** — [Add content to your site with blocks](https://support.squarespace.com/hc/en-us/articles/206543757-Add-content-to-your-site-with-blocks).
- Fluid Engine permite **Fit o Fill** en bloques de imagen y botón (el contenido cubre toda el área o mantiene un margen) y **efectos de transformación**: opacidad, rotación, escala, desplazamiento, inclinación y ancla — [Add content to your site with blocks](https://support.squarespace.com/hc/en-us/articles/206543757-Add-content-to-your-site-with-blocks).
- La **vista móvil** de Fluid Engine permite organizar, redimensionar, estilizar y ocultar bloques por separado sin afectar al desktop; los cambios de **contenido** (texto, enlaces, ajustes sin opción móvil) sí afectan a ambas vistas — [Design mobile page layouts in Fluid Engine](https://support.squarespace.com/hc/en-us/articles/46306741295757-Design-mobile-page-layouts-in-Fluid-Engine).
- Se pueden ocultar bloques **a tamaños de navegador concretos** con el panel **Layers** (icono del ojo); no es posible ocultarlos a tamaños mayores que los que muestra el dispositivo desde el que se edita, ni existe una forma automática de ocultarlos en todos los tamaños — [Design mobile page layouts in Fluid Engine](https://support.squarespace.com/hc/en-us/articles/46306741295757-Design-mobile-page-layouts-in-Fluid-Engine).
- **Site Styles** cambia ajustes globales de fuentes, colores y espaciado; el flujo recomienda experimentar con «tweaks» — [Make style changes to your site](https://support.squarespace.com/hc/en-us/articles/205815788-Make-style-changes-to-your-site) (extracto oficial).
- El Style Editor de 7.1 incluye fuentes, colores, animaciones, espaciado, botones, bloques de imagen y «product items» — [Studio Seaside: Squarespace Site Styles Walkthrough](https://www.studioseaside.com/blog/squarespace-site-styles-walkthrough) (fuente secundaria; coincide con la documentación oficial).
- Los **product blocks** muestran un artículo de la tienda en cualquier página o post, para promocionar productos o construir un layout de tienda distinto al de la página de tienda integrada — [Feature a product on any page with a product block](https://support.squarespace.com/hc/en-us/articles/205814508-Feature-a-product-on-any-page-with-a-product-block) (extracto oficial).
- La página del carrito sigue los **estilos globales** del sitio y se puede estilizar; el checkout se configura en ajustes y luego se estiliza — [Style your shopping cart page](https://support.squarespace.com/hc/en-us/articles/360002111987-Style-your-shopping-cart-page) (extracto oficial; la página completa no cargó).
- El código personalizado (code injection y code block avanzado) está disponible en los planes **Core, Plus, Advanced, Business, Commerce Basic y Commerce Advanced**, no en el plan básico — [Code-based customizations](https://support.squarespace.com/hc/en-us/articles/216107348-Code-based-customizations) (extracto oficial).
- Existe una **vista de dispositivo** para previsualizar el sitio en distintos tamaños — [Device view](https://support.squarespace.com/hc/en-us/articles/206545667-Device-view) (artículo enlazado desde la documentación de Fluid Engine).

### Inferences
- Fluid Engine prioriza **velocidad de maquetación y consistencia visual** sobre control estructural: no hay clases CSS expuestas al usuario, ni árbol de cajas, ni breakpoints personalizados. La personalización fina se hace con CSS inyectado.
- La **vista móvil separada** es una ventaja para clientes no técnicos (permite ocultar y reordenar sin tocar desktop) y una desventaja para equipos que esperan un único layout responsive que se adapte solo.
- La **cuadrícula con límite de 1.000 filas** y la conversión irreversible de secciones clásicas son restricciones concretas que conviene mencionar en cualquier comparativa de migración.
- Los **Site Styles** funcionan como un sistema de design tokens de facto (fuentes, colores, espaciado, botones, product items), aunque sin la granularidad de variables/clases de Webflow.
- Squarespace se posiciona mejor para **catálogos pequeños/medios y sitios de marca**, y peor para tiendas con lógica de producto o layout muy custom.

### Gaps
- No se pudo acceder al listado completo y categorizado de bloques de Squarespace (la página de Blocks y la de «Add content» solo se leyeron parcialmente). Falta confirmar qué componentes existen de forma nativa: FAQ/acordeón, testimonios, precios, mapa, newsletter, tabla, código, audio, etc.
- No se verificó si Squarespace 7.1 tiene **historial de versiones del sitio** comparable a Wix/Webflow; solo se confirmó la existencia de «Device view» y del editor. No se encontró artículo oficial de «site history» en la investigación.
- No se confirmó el número exacto de columnas de Fluid Engine ni si es configurable.
- No se verificó el límite de bloques por sección ni el impacto de Fluid Engine en rendimiento.

---

## 4. Webflow: Designer, cajas, breakpoints, CMS, interacciones y componentes

### Takeaway
Webflow es un **editor visual de CSS**: el usuario construye con cajas, clases y breakpoints reales, y el resultado es HTML/CSS/JS limpio. Su potencia (CMS, componentes reutilizables, interacciones, ecommerce modelado como colecciones) viene acompañada de una curva de aprendizaje propia de front-end y de más responsabilidad sobre accesibilidad y rendimiento.

### Cited Findings
- El **Box** es el bloque base: se le asigna etiqueta HTML, se cambia su display y se estiliza con clases; **Quick Stack** es un layout prehecho basado en CSS grid — [Building web layouts](https://help.webflow.com/hc/en-us/articles/33961378749715-Building-web-layouts) (extracto oficial).
- Webflow usa `box-sizing: border-box` por defecto, lo que hace que ancho y alto incluyan padding y borde — [Intro to the box model](https://help.webflow.com/hc/en-us/articles/33961333856787-Intro-to-the-box-model) (extracto oficial).
- Breakpoints por defecto y rangos: **1920, 1440 y 1280 px** (se añaden opcionalmente y **no se pueden eliminar**), **Desktop base**, **Tablet ≤991 px**, **Mobile landscape ≤767 px**, **Mobile portrait ≤479 px** — [Breakpoints overview](https://help.webflow.com/hc/en-us/articles/33961300305811-Breakpoints-overview).
- Los estilos cascadean **en ambas direcciones** desde desktop: hacia arriba (1280 → 1440 → 1920) y hacia abajo (tablet → móvil horizontal → vertical); una override corta la herencia — [Breakpoints overview](https://help.webflow.com/hc/en-us/articles/33961300305811-Breakpoints-overview).
- Solo los cambios del **Style panel** cascadean por breakpoint; los cambios de **Element settings**, jerarquía/orden y contenido afectan a **todos** los breakpoints — [Breakpoints overview](https://help.webflow.com/hc/en-us/articles/33961300305811-Breakpoints-overview).
- Para ocultar un elemento en un breakpoint se usa `display: none`; el elemento sigue presente en el HTML publicado — [Breakpoints overview](https://help.webflow.com/hc/en-us/articles/33961300305811-Breakpoints-overview).
- Se puede usar **Expand canvas** para ver y editar todos los breakpoints a la vez — [Breakpoints overview](https://help.webflow.com/hc/en-us/articles/33961300305811-Breakpoints-overview).
- Los **componentes** son bloques reutilizables de elementos, estilos e interacciones: pueden tener contenido idéntico en todas las instancias, contenido único por instancia (props/slots) o variantes de estilo/layout — [Components overview](https://help.webflow.com/hc/en-us/articles/33961303934611-Components-overview) (actualizado 14 oct 2026).
- Existe un **Component Canvas** para diseñar el componente principal y sus variantes fuera de la página; editar el principal afecta a todas las instancias, y se puede **desvincular** una instancia para independizarla — [Components overview](https://help.webflow.com/hc/en-us/articles/33961303934611-Components-overview).
- Los componentes se pueden compartir entre sitios del workspace mediante **Libraries**; también existen **code components** y **AI code components** — [Components overview](https://help.webflow.com/hc/en-us/articles/33961303934611-Components-overview).
- El **CMS** es visual y «composables»: colecciones, plantillas dinámicas (se diseña una vez y cada item la sigue), draft previews, publicación granular, edición en contexto, comentarios, colaboración en tiempo real, importación CSV, campos de referencia, visibilidad condicional y APIs headless MACH — [Webflow CMS](https://webflow.com/cms).
- Webflow genera «clean, semantic code» y sirve el sitio desde **Fastly CDN**; en Enterprise admite cientos de miles de items CMS — [Webflow CMS](https://webflow.com/cms).
- **Preview mode** se abre con el icono de play o `Cmd/Ctrl+Shift+P`; mantiene la top bar para cambiar de breakpoint y probar la responsividad, y permite simular dispositivos con canvas settings — [Preview mode](https://help.webflow.com/hc/en-us/articles/40881969908627-Preview-mode) (actualizado 2 may 2025).
- Por defecto, el **código personalizado no se ejecuta en preview**; al activarlo, el sitio se renderiza en un subdominio aislado `{shortName}.canvas.webflow.com` — [Preview mode](https://help.webflow.com/hc/en-us/articles/40881969908627-Preview-mode).
- Webflow tiene categorías propias de producto para **Diseño y accesibilidad**, **CMS**, **Ecommerce**, **Interacciones**, **Localize**, **Optimize**, **Analyze**, **Apps** y **DevLink** — [Webflow Help Center](https://help.webflow.com/hc/en-us) y [Webflow CMS](https://webflow.com/cms).

### Inferences
- Webflow es el único que ofrece **control total del modelo de cajas y de la cascada CSS** sin salir del editor; también es el único donde un error de clase puede romper muchos elementos a la vez.
- El sistema de **componentes con props/slots/variantes** es el más cercano a un design system de producción de los tres; Wix Studio tiene «designed sections» reutilizables y Squarespace tiene estilos globales, pero ninguno iguala la parametrización por instancia.
- La **cascada bidireccional** de breakpoints es una decisión de diseño potente pero contraintuitiva: obliga a pensar en «dónde» se define cada estilo y explica por qué Webflow requiere formación.
- El CMS como **colección de datos** (también productos) permite tiendas con estructuras complejas y contenido editorial mezclado; a cambio, el equipo necesita entender modelado de datos.
- La separación entre **preview sin código** y **preview con código en subdominio aislado** es un detalle relevante para QA de tiendas con scripts de pago/analítica.

### Gaps
- No se leyó en detalle la documentación de **interacciones** (triggers, animaciones, IX2/IX3) ni la de **Ecommerce** más allá del checkout; falta confirmar el inventario nativo de elementos de tienda (product list, product page, add to cart, buy now, carrito, checkout, order confirmation, downloads).
- No se verificó el número de apps del Marketplace de Webflow ni su modelo de precios/comisión.
- No se comparó el rendimiento real (Core Web Vitals) de sitios equivalentes en las tres plataformas; solo hay afirmaciones de marketing de Webflow.
- No se verificó el modelo de permisos por rol (Marketer, Editor, Site manager) más allá de menciones sueltas.

---

## 5. Flujo de trabajo: borrador, guardar, publicar, historial, deshacer, colaboración y preview

### Takeaway
Los tres separan **editar** de **publicar**, pero con garantías distintas: **Wix** guarda versiones en cada guardado/publicación y permite restaurar (borrando lo posterior); **Webflow** crea backups automáticos y manuales, con preview de la versión y restauración, y solo los Site managers acceden; **Squarespace** guarda y publica, pero no se encontró un historial de versiones del sitio comparable.

### Cited Findings
- **Wix**: el historial registra **cada vez que se guarda o publica** en el editor; permite ver cuándo, quién y qué cambió, filtrar por guardado/publicado/destacado, renombrar versiones y restaurar — [Viewing and Managing Your Site History](https://support.wix.com/en/article/viewing-and-managing-your-site-history).
- **Wix**: restaurar una versión **borra los cambios posteriores**; algunos elementos no se ven afectados y las **colecciones CMS no se revierten** con el historial del sitio (hay historial por item) — [Viewing and Managing Your Site History](https://support.wix.com/en/article/viewing-and-managing-your-site-history).
- **Wix**: el editor tiene **Undo y Redo** para revertir/reinstaurar cambios (color de botón, contenido de texto, etc.) — [Wix Editor: Using Undo and Redo](https://support.wix.com/en/article/wix-editor-using-undo-and-redo) (extracto oficial).
- **Wix**: la versión móvil se edita y **se publica por separado**; los cambios de diseño móvil no llegan al sitio en vivo hasta publicar — [Wix Editor: About the Mobile Version of Your Site](https://support.wix.com/en/article/enabling-and-disabling-the-mobile-friendly-view-of-your-site) (extracto oficial) y [eSEOspace: Wix changes not showing](https://eseospace.com/blog/wix-changes-not-showing/) (fuente secundaria).
- **Wix Studio**: colaboración **en tiempo real** con avatares, cambios de otros visibles en segundos y panel de comentarios sobre el lienzo — [Wix Studio: About the Studio Editor](https://support.wix.com/en/article/wix-studio-about-the-studio-editor).
- **Squarespace**: se edita en la página con **Edit**, se guarda y se publica; existe **vista de dispositivo** para previsualizar tamaños — [Edit your site with Fluid Engine](https://support.squarespace.com/hc/en-us/articles/6421525446541-Edit-your-site-with-Fluid-Engine) y [Device view](https://support.squarespace.com/hc/en-us/articles/206545667-Device-view).
- **Squarespace**: al actualizar una sección clásica a Fluid Engine, se puede **deshacer antes de guardar**; tras guardar, la conversión es irreversible — [Edit your site with Fluid Engine](https://support.squarespace.com/hc/en-us/articles/6421525446541-Edit-your-site-with-Fluid-Engine).
- **Squarespace**: la app móvil no permite añadir ni reordenar bloques en páginas de layout, solo editar los existentes; el editor móvil de blog sí admite línea, texto e imagen — [Add content to your site with blocks](https://support.squarespace.com/hc/en-us/articles/206543757-Add-content-to-your-site-with-blocks).
- **Webflow**: crea backups automáticos mientras se trabaja; los planes de sitio de pago (Basic, CMS, Business, Enterprise) tienen backups **ilimitados**, y el plan Starter gratuito solo permite restaurar los **dos más recientes** salvo que se tenga plan de workspace de pago — [Save and restore backups](https://help.webflow.com/hc/en-us/articles/33961244069395-Save-and-restore-backups) (actualizado 2 jul 2026).
- **Webflow**: los restore points se crean **cada 50 auto-guardados** y al restaurar; también se pueden crear manualmente con `Cmd/Ctrl+Shift+S` — [Save and restore backups](https://help.webflow.com/hc/en-us/articles/33961244069395-Save-and-restore-backups).
- **Webflow**: solo los **Site managers** acceden a los backups; se pueden previsualizar y restaurar desde **Site settings > Backups** o desde el panel Settings del Designer; antes de restaurar se guarda la versión actual — [Save and restore backups](https://help.webflow.com/hc/en-us/articles/33961244069395-Save-and-restore-backups).
- **Webflow**: restaurar afecta a items CMS programados, IDs de colecciones (solo backups anteriores al 25 mar 2024), inventario de ecommerce, claves reCAPTCHA (hay que reañadirlas), bloqueo de bots (se desactiva), comentarios y locales — [Save and restore backups](https://help.webflow.com/hc/en-us/articles/33961244069395-Save-and-restore-backups).
- **Webflow**: el CMS permite **draft previews** y publicación granular; la colaboración incluye edición en contexto, hilos de comentarios y tiempo real — [Webflow CMS](https://webflow.com/cms).
- **Webflow**: el flujo de publicación incluye staging, branching, aprobaciones y one-click publish en Enterprise — [Webflow CMS](https://webflow.com/cms).

### Inferences
- **Wix es el más «versionado» para no técnicos**: cada guardado queda registrado y se restaura con un clic, aunque el modelo es de foto completa (no merge) y no revierte datos CMS.
- **Webflow es el más robusto para equipos**: backups automáticos + manuales, preview de la versión, restauración con saved-current y control de acceso por rol. El coste es que restaurar tiene efectos secundarios documentados (reCAPTCHA, bots, locales, inventario).
- **Squarespace es el más opaco en versionado**: no se encontró un historial de sitio equivalente; el «deshacer» parece local al editor y la conversión a Fluid Engine es irreversible al guardar. Esto es un riesgo real para tiendas.
- La **colaboración en tiempo real** está confirmada en Wix Studio y Webflow; en Squarespace no se verificó (probablemente contribuidores con edición, pero sin cocción en vivo comparable).
- Para una tienda, el flujo crítico no es solo «publicar»: es **previsualizar checkout y pagos** con el código real. Webflow lo resuelve con preview + código en subdominio aislado; Wix/SS no documentan un equivalente en lo consultado.

### Gaps
- **Squarespace**: no se encontró documentación oficial de historial de versiones del sitio, undo/redo global ni colaboración en tiempo real. Es el vacío más importante de esta sección.
- **Wix**: no se verificó si el historial conserva versiones indefinidamente o por ventana temporal, ni cuántas.
- **Webflow**: no se verificó el número exacto de backups retenidos por plan ni la retención en Enterprise.
- No se comparó el flujo de **aprobaciones** de Webflow con el de Wix Studio (roles de agencia) ni con Squarespace.

---

## 6. Inventario de componentes: nativo vs apps

### Takeaway
Los tres cubren lo esencial de una tienda con componentes nativos (secciones, texto, imagen, galería, vídeo, formularios, blog, producto, carrito, checkout). La diferencia está en la **profundidad**: Wix tiene el catálogo más amplio de widgets de negocio y 500+ apps; Webflow tiene el modelo más flexible (todo se compone con cajas/CMS) pero menos «widgets de negocio» listos; Squarespace tiene bloques editoriales muy pulidos y un catálogo más cerrado.

### Cited Findings
- **Wix**: los elementos se organizan en el **Add Elements panel** por categorías y subcategorías, con buscador — [Studio Editor: Adding Elements](https://support.wix.com/en/article/studio-editor-adding-elements-4240855) (extracto oficial).
- **Wix**: el panel de elementos incluye texto, imágenes, galerías y vídeos, entre otros — [Wix Harmony Editor: Adding Elements](https://support.wix.com/en/article/wix-harmony-editor-adding-elements) (extracto oficial).
- **Wix Stores** añade páginas nativas de Category, Product, Cart, Checkout y Thank You, además de **store elements** que se pueden poner en cualquier página: icono de carrito, conversor de divisas, galerías de productos (slider) y widget de producto individual — [Wix Stores: About Your Store Pages](https://support.wix.com/en/article/accessing-your-pages-in-wixstores).
- **Wix**: además de Stores, el ecosistema cubre reservas (Bookings), restaurantes (Orders), donaciones, planes de precios, eventos, miembros, blog, CRM, email marketing, POS y analítica — [Wix vs Wix Studio](https://www.wix.com/compare/hub/wix-studio) y [Wix.com](https://www.wix.com) (navegación de producto).
- **Wix**: 500+ apps de terceros en el App Market — [Wix vs Wix Studio](https://www.wix.com/compare/hub/wix-studio).
- **Squarespace**: los bloques nativos confirmados incluyen texto, botón, formulario, imagen, **product block**, shape, gallery sections, list sections, auto layouts, blog, eventos y portafolio — [Add content to your site with blocks](https://support.squarespace.com/hc/en-us/articles/206543757-Add-content-to-your-site-with-blocks) y [Feature a product on any page with a product block](https://support.squarespace.com/hc/en-us/articles/205814508-Feature-a-product-on-any-page-with-a-product-block).
- **Squarespace**: existen **secciones con layouts preconstruidos** y **Stacks** para layouts multi-bloque — [Add content to your site with blocks](https://support.squarespace.com/hc/en-us/articles/206543757-Add-content-to-your-site-with-blocks) y [Adding page sections with pre-built block layouts](https://support.squarespace.com/hc/articles/360027987711).
- **Squarespace**: el editor de estilos incluye estilos para **product items**, lo que confirma que el comercio está integrado en el sistema de diseño global — [Studio Seaside: Site Styles Walkthrough](https://www.studioseaside.com/blog/squarespace-site-styles-walkthrough) (secundaria, consistente con la doc oficial).
- **Webflow**: el **Add panel** separa Structure (Box, Quick Stack), y el CMS permite **Collection lists** y plantillas dinámicas; los componentes permiten encapsular heroes, navbars, footers, cards, etc. — [Building web layouts](https://help.webflow.com/hc/en-us/articles/33961378749715-Building-web-layouts) y [Components overview](https://help.webflow.com/hc/en-us/articles/33961303934611-Components-overview).
- **Webflow Ecommerce** aporta elementos nativos de **Cart**, **Add to cart**, **Buy now**, **Checkout**, **Order confirmation**, **Order items**, **Order summary**, **Web payments**, **Customer info**, **Shipping method**, **Payment info**, **Additional info** y **Downloads (beta)** — [Customize the shopping cart & checkout experience](https://help.webflow.com/hc/en-us/articles/33961364474643-Customize-the-shopping-cart-checkout-experience) (actualizado 11 oct 2024).
- **Webflow**: los productos de ecommerce son **colecciones CMS**, por lo que se diseñan product pages y listas con el mismo control visual que el resto del sitio — [Webflow Ecommerce](https://webflow.com/feature/ecommerce) (extracto oficial) y [Webflow CMS](https://webflow.com/cms).
- **Webflow**: el Marketplace incluye apps e integraciones (p. ej. HubSpot, Adobe Express) y conexión nativa con Figma — [Webflow CMS](https://webflow.com/cms) (FAQ).

### Matriz de componentes (estado de la evidencia)

| Componente | Wix | Squarespace | Webflow | Evidencia |
|---|---|---|---|---|
| Hero / cabecera | Nativo por composición (sección + elementos; designed sections) | Nativo por composición (sección + bloques; layouts preconstruidos) | Nativo por composición (section/box + componentes) | Wix Studio y Blocks; SS blocks; Webflow components |
| Galería de imágenes | Nativo (galleries) | Nativo (gallery sections) | Nativo (slider/collection list; lightbox) | Wix Add Elements; SS blocks; Webflow Add panel |
| Productos / grid de tienda | Nativo (Category Page, Product Gallery, Product Widget) | Nativo (store page + product block) | Nativo (Ecommerce + Collection list) | Wix Stores; SS product block; Webflow Ecommerce |
| Ficha de producto | Nativo (Product Page dinámica) | Nativo (product page) | Nativo (product template CMS) | Wix Stores; Webflow Ecommerce; SS commerce |
| Carrito | Nativo (Cart Page + cart icon) | Nativo (cart page) | Nativo (Cart element con estados) | Wix Stores; SS cart; Webflow checkout article |
| Checkout | Nativo, **no editable en diseño** | Nativo, **personalización limitada** | Nativo, **editable por componentes** | Wix Stores; SS cart/checkout; Webflow checkout |
| Formularios | Nativo (Forms) | Nativo (form block) | Nativo (Form element) | Wix/SS/Webflow docs |
| Blog | Nativo | Nativo | Nativo (CMS collection) | Wix, SS, Webflow CMS |
| FAQ / acordeón | Probable nativo o app | Probable bloque nativo (no confirmado) | Se compone con interactions/dropdown (no confirmado como elemento único) | **No verificado** |
| Testimonios | Probable app/widget | Probable bloque (no confirmado) | Composición con CMS/componentes | **No verificado** |
| Vídeo | Nativo | Nativo | Nativo | Wix Add Elements; Webflow/SS docs |
| Newsletter | Nativo/app de email marketing | Nativo (newsletter block, no confirmado) | Form + integración/app | **Parcial** |
| Mapa | Nativo (Google Maps) | Probable bloque de mapa | App/embed | **No verificado** |
| Precios / planes | Nativo (Pricing Plans) | Probable bloque (no confirmado) | Composición | Wix producto; resto no verificado |
| Animaciones / interacciones | Nativo (5 tipos en Studio) | Nativo (animaciones en Style Editor) | Nativo (Interactions) | Wix Studio; SS styles; Webflow |

### Inferences
- **Wix es el que más «resuelve» sin apps**: store, bookings, events, members, pricing, email, CRM y POS son primeros productos del ecosistema. Para una tienda que necesita muchas funciones de negocio, reduce integraciones.
- **Squarespace es el más «curado»**: menos piezas, pero muy cohesionadas con los estilos globales; la personalización fuerte acaba en CSS.
- **Webflow es el más «primitivo» en el buen sentido**: da cajas, CMS y componentes, y el equipo construye el hero, la galería o el FAQ. Eso maximiza el ajuste al diseño y exige más trabajo inicial.
- La frontera **nativo/app** no es solo técnica: afecta a rendimiento (scripts de terceros), a la experiencia de edición del cliente y al coste recurrente.

### Gaps
- No se pudo confirmar el listado completo de bloques de Squarespace ni el de elementos de Wix; la matriz marca explícitamente lo no verificado.
- No se verificó qué componentes son **apps de terceros** en Wix (p. ej. FAQ, testimonios, mapa) frente a widgets first-party.
- No se comparó el peso/rendimiento de los componentes nativos frente a los de app.
- No se verificó el catálogo ni el modelo de precios de las apps de Webflow.

---

## 7. Comercio: Wix Stores vs Squarespace Commerce vs Webflow Ecommerce

### Takeaway
Las tres plataformas tienen comercio nativo, pero con filosofías distintas: **Wix Stores** es el más «todo incluido» y el más cerrado en checkout; **Squarespace Commerce** es el más integrado en el diseño editorial, con checkout también limitado; **Webflow Ecommerce** es el más flexible en diseño (productos = CMS, checkout = componentes) pero depende de Stripe para el checkout nativo y exige más montaje.

### Cited Findings
- **Wix Stores** crea automáticamente las páginas **Category, Product, Cart, Checkout y Thank You**; la Product Page es **dinámica**: se personaliza una vez y el contenido cambia según el producto — [Wix Stores: About Your Store Pages](https://support.wix.com/en/article/accessing-your-pages-in-wixstores).
- **Wix**: la **Checkout Page no se puede personalizar en diseño** y por eso no es accesible desde el editor; sí se puede poner logo, políticas y personalizar campos — [Wix Stores: About Your Store Pages](https://support.wix.com/en/article/accessing-your-pages-in-wixstores).
- **Wix**: las páginas Category, Product, Thank You y Cart son esenciales y **no se pueden eliminar**; sí se puede ocultar la Category del menú — [Wix Stores: About Your Store Pages](https://support.wix.com/en/article/accessing-your-pages-in-wixstores).
- **Wix**: la tienda admite **80+ métodos de pago**, PCI DSS nivel 1, POS, dropshipping, print-on-demand, tarjetas regalo y loyalty — [Wix vs Wix Studio](https://www.wix.com/compare/hub/wix-studio).
- **Wix**: el flujo de compra por defecto usa «Add to Cart» y el icono del carrito muestra el número de productos; se puede configurar el paso directo a checkout — [Wix Stores: Customizing Your Customer's Journey to Checkout](https://support.wix.com/en/article/wix-stores-customizing-your-customers-journey-to-checkout) (extracto oficial).
- **Squarespace**: los **product blocks** permiten mostrar un producto en cualquier página y construir un layout de tienda alternativo al integrado — [Feature a product on any page with a product block](https://support.squarespace.com/hc/en-us/articles/205814508-Feature-a-product-on-any-page-with-a-product-block).
- **Squarespace**: el carrito sigue los **estilos globales** y se puede estilizar; el checkout se configura en ajustes y se estiliza después — [Style your shopping cart page](https://support.squarespace.com/hc/en-us/articles/360002111987-Style-your-shopping-cart-page) (extracto oficial).
- **Squarespace**: el checkout **no es totalmente personalizable**; se pueden cambiar colores, fuentes, logo y campos adicionales — [by Crawford: Customize the Squarespace checkout screen](https://bycrawford.com/blog/customize-the-squarespace-checkout-screen) (fuente secundaria; coherente con la doc oficial).
- **Webflow**: el checkout nativo permite **Add to cart** o **Buy now**; el checkout con tarjeta requiere **Stripe**; **Web payments** (Apple Pay/Google Pay) también requiere Stripe; **PayPal** usa una página de checkout separada — [Customize the shopping cart & checkout experience](https://help.webflow.com/hc/en-us/articles/33961364474643-Customize-the-shopping-cart-checkout-experience).
- **Webflow**: se pueden reordenar y estilizar los componentes del checkout, pero **borrar u ocultar componentes con campos obligatorios puede romper el formulario**; Order items, Order summary y Web payments se pueden reañadir desde el Add panel — [Customize the shopping cart & checkout experience](https://help.webflow.com/hc/en-us/articles/33961364474643-Customize-the-shopping-cart-checkout-experience).
- **Webflow**: el carrito tiene **3 estados** (default, empty, error) y se puede estilizar cada uno; el wrapper del carrito es un overlay modal — [Customize the shopping cart & checkout experience](https://help.webflow.com/hc/en-us/articles/33961364474643-Customize-the-shopping-cart-checkout-experience).
- **Webflow**: la **Order confirmation page** es totalmente personalizable y todos sus componentes se pueden quitar y reañadir; incluye order confirmation, order items, customer info, shipping method, payment info, order summary, additional info y downloads (beta) — [Customize the shopping cart & checkout experience](https://help.webflow.com/hc/en-us/articles/33961364474643-Customize-the-shopping-cart-checkout-experience).
- **Webflow**: hay mínimos/máximos por procesador (Stripe, en USD, mínimo 0,50; PayPal mínimo 0,01) y los pedidos gratuitos no se envían al procesador — [Customize the shopping cart & checkout experience](https://help.webflow.com/hc/en-us/articles/33961364474643-Customize-the-shopping-cart-checkout-experience).
- **Webflow**: los productos son **colecciones CMS**, lo que permite diseñar product pages, listas y hasta el carrito/checkout con el mismo control visual — [Webflow Ecommerce](https://webflow.com/feature/ecommerce) (extracto oficial) y [Webflow Ecommerce: Complete Guide](https://www.flowcommander.co.uk/guides/webflow-ecommerce-guide) (secundaria, consistente).

### Inferences
- **Wix Stores gana en «time to market»**: páginas creadas, pagos múltiples, POS y logística; pierde en control de checkout y en personalización profunda del flujo.
- **Squarespace Commerce gana en coherencia visual** con el resto del sitio y en simplicidad; pierde en flexibilidad de checkout y en lógica de tienda compleja.
- **Webflow Ecommerce gana en control de diseño y modelado** (productos como CMS, checkout por componentes); pierde en dependencia de Stripe para el flujo nativo y en que el checkout sigue siendo una página con campos obligatorios que no se puede romper.
- Para una **tienda pequeña/mediana con marca fuerte**, Squarespace o Wix son más rápidas; para una **tienda con catálogo complejo y diseño a medida**, Webflow es más adecuada, asumiendo más mantenimiento.
- El **checkout es el denominador común de los límites**: ninguno de los tres permite rediseñarlo por completo; es el punto donde el «editor visual» deja de serlo.

### Gaps
- No se verificó el **modelo de comisiones** de Wix Payments, Squarespace Payments ni Webflow Ecommerce, ni la disponibilidad por país.
- No se comparó el soporte de **impuestos, envíos, devoluciones, suscripciones y productos digitales** entre las tres.
- No se verificó si Squarespace permite **checkout con campos personalizados** y hasta qué punto.
- No se comprobó el comportamiento de **carrito abandonado** y recuperación en cada plataforma.

---

## 8. Límites: código personalizado, checkout, rendimiento y accesibilidad

### Takeaway
Ninguno es «ilimitado». **Wix** permite mucho código (Velo, CSS, JS, Headless) pero el checkout está cerrado; **Squarespace** limita el código a planes superiores y el checkout es poco configurable; **Webflow** da el mayor control de código y diseño, pero el checkout tiene campos obligatorios y el rendimiento depende de cómo se construya.

### Cited Findings
- **Wix**: CSS y JavaScript personalizados, Velo con «cientos de APIs», Wix Headless, Wix Blocks, bases de datos propias, monitorización, debugging, IDE a elección, webhooks y asistentes de código — [Wix vs Wix Studio](https://www.wix.com/compare/hub/wix-studio).
- **Wix Studio**: se puede añadir CSS propio a los elementos, eligiendo clases globales o creando clases personalizadas — [Wix Studio: About the Studio Editor](https://support.wix.com/en/article/wix-studio-about-the-studio-editor).
- **Wix**: el **checkout no se puede personalizar en diseño** y no es accesible desde el editor — [Wix Stores: About Your Store Pages](https://support.wix.com/en/article/accessing-your-pages-in-wixstores).
- **Squarespace**: el código personalizado (code injection y code block avanzado) requiere planes **Core o superiores** (Business/Commerce en planes legacy); el plan básico no lo incluye — [Code-based customizations](https://support.squarespace.com/hc/en-us/articles/216107348-Code-based-customizations) (extracto oficial).
- **Squarespace**: existe una advertencia de que el código inyectado puede **romper el editor** y que puede ser necesario desactivarlo para editar — [Customize parts of your site with code injection](https://support.squarespace.com/hc/en-us/articles/205815908-Customize-parts-of-your-site-with-code-injection) (extracto oficial).
- **Squarespace**: el checkout no es totalmente personalizable; se limita a colores, fuentes, logo y campos — [by Crawford](https://bycrawford.com/blog/customize-the-squarespace-checkout-screen) (secundaria).
- **Webflow**: el código personalizado se puede añadir al sitio, pero **no se ejecuta en preview por defecto**; al activarlo se usa un subdominio aislado — [Preview mode](https://help.webflow.com/hc/en-us/articles/40881969908627-Preview-mode).
- **Webflow**: el checkout se puede reordenar y estilizar, pero **no se pueden borrar/ocultar componentes con campos obligatorios** sin romper el formulario — [Customize the shopping cart & checkout experience](https://help.webflow.com/hc/en-us/articles/33961364474643-Customize-the-shopping-cart-checkout-experience).
- **Webflow**: el CMS genera código «clean, semantic» y el hosting usa **Fastly CDN**; Enterprise soporta cientos de miles de items — [Webflow CMS](https://webflow.com/cms).
- **Webflow**: existe una categoría de documentación específica de **Design & accessibility**, lo que confirma que la accesibilidad es un área de producto con guías propias — [Webflow Help Center](https://help.webflow.com/hc/en-us).
- **Wix**: tiene una página de **accesibilidad** y una declaración de accesibilidad corporativa — [Wix Accessibility](https://www.wix.com/accessibility) y [Accessibility Statement](https://www.wix.com/about/terms-accessibility).
- **Squarespace**: el Help Center incluye una categoría de **SEO and AI optimization** y guías de solución de problemas de velocidad — [Squarespace Help Center](https://support.squarespace.com/hc/en-us) (navegación).

### Inferences
- **Código**: Webflow es el más abierto (HTML/CSS/JS, export, DevLink, code components), Wix es muy abierto pero dentro de su runtime (Velo/Headless), Squarespace es el más cerrado y con **paywall de plan** para code injection.
- **Checkout**: los tres lo tratan como zona protegida. Wix lo cierra del todo; Squarespace lo limita a estilos y campos; Webflow lo abre a nivel de componentes pero con restricciones funcionales. Cualquier tienda que necesite un checkout muy custom requerirá **headless** o un proveedor externo.
- **Rendimiento**: no hay evidencia pública comparable; Webflow afirma CDN y código limpio, pero un sitio Webflow mal construido (imágenes sin optimizar, interacciones pesadas, muchas apps) puede ser lento. Wix y Squarespace añaden su propio runtime y apps.
- **Accesibilidad**: los tres tienen páginas/guías, pero ninguna documentación consultada ofrece una **certificación WCAG** del editor o de los componentes generados. Es un riesgo que el informe debería señalar, no un «feature» resuelto.
- Para una tienda regulada (UE, ADA), la accesibilidad habrá que **auditarla post-construcción** en las tres plataformas; el editor no la garantiza.

### Gaps
- No se encontraron **datos comparables de Core Web Vitals** ni benchmarks independientes para las tres plataformas; solo afirmaciones de marketing.
- No se verificó el **nivel de conformidad WCAG** declarado por Wix, Squarespace o Webflow, ni si sus componentes nativos (carrusel, formularios, checkout) cumplen.
- No se confirmó si Webflow permite **exportar el sitio** en todos los planes o solo con planes/DevLink específicos.
- No se verificó el límite de **code injection** de Squarespace por plan (el extracto oficial lista planes, pero puede haber cambiado con la nueva estructura de planes).
- No se comparó el impacto de las **apps de terceros** en el rendimiento y la privacidad (GDPR, cookies).

---

## 9. Comparación lado a lado e implicaciones para el informe

### Takeaway
No hay un «mejor editor» universal: **Wix** maximiza facilidad + ecosistema de negocio, **Squarespace** maximiza coherencia editorial + rapidez de maquetación, **Webflow** maximiza control de diseño + escalabilidad de contenido. La elección depende de quién mantiene la tienda, cuánto se va a personalizar y cuánto importa el checkout.

### Cited Findings
- Wix: drag-and-drop + 2.000+ plantillas + AI builder; Studio: responsive AI + 300+ plantillas responsive + CSS/grid/flex + colaboración — [Wix vs Wix Studio](https://www.wix.com/compare/hub/wix-studio) y [Wix Studio: About the Studio Editor](https://support.wix.com/en/article/wix-studio-about-the-studio-editor).
- Squarespace: Fluid Engine como experiencia principal en 7.1, cuadrícula + bloques + vista móvil separada + Site Styles globales — [Edit your site with Fluid Engine](https://support.squarespace.com/hc/en-us/articles/6421525446541-Edit-your-site-with-Fluid-Engine) y [Design mobile page layouts in Fluid Engine](https://support.squarespace.com/hc/en-us/articles/46306741295757-Design-mobile-page-layouts-in-Fluid-Engine).
- Webflow: box model + breakpoints con cascada bidireccional + componentes con props/slots/variantes + CMS + ecommerce por colecciones — [Breakpoints overview](https://help.webflow.com/hc/en-us/articles/33961300305811-Breakpoints-overview), [Components overview](https://help.webflow.com/hc/en-us/articles/33961303934611-Components-overview) y [Webflow CMS](https://webflow.com/cms).
- Wix: checkout cerrado; Squarespace: checkout limitado; Webflow: checkout por componentes con campos obligatorios — [Wix Stores](https://support.wix.com/en/article/accessing-your-pages-in-wixstores), [Squarespace cart](https://support.squarespace.com/hc/en-us/articles/360002111987-Style-your-shopping-cart-page) y [Webflow checkout](https://help.webflow.com/hc/en-us/articles/33961364474643-Customize-the-shopping-cart-checkout-experience).

### Tabla comparativa sintética

| Dimensión | Wix (Editor / Studio) | Squarespace (7.1) | Webflow |
|---|---|---|---|
| Modelo de edición | Lienzo libre + secciones; Studio añade grid/flex | Cuadrícula + bloques sobre secciones | Cajas CSS + clases + componentes |
| Responsive | Editor: vista móvil separada; Studio: breakpoints + comportamientos + IA | Cuadrícula + vista móvil separada; ocultar por tamaño | Breakpoints editables (991/767/479; 1280/1440/1920) con cascada |
| Curva de aprendizaje | Baja (Editor) / media-alta (Studio) | Baja-media | Alta |
| Código | CSS/JS, Velo, Headless, Blocks | Code injection (planes altos), CSS | HTML/CSS/JS, DevLink, code components |
| CMS | Nativo con páginas dinámicas | Nativo (colecciones/blog) | CMS visual + APIs headless |
| Componentes reutilizables | Designed sections, plantillas | Stacks, secciones preconstruidas, estilos globales | Componentes con props/slots/variantes + Libraries |
| Comercio | Wix Stores (páginas + store elements) | Commerce (store page + product blocks) | Ecommerce (productos = CMS + checkout por componentes) |
| Checkout | Nativo, no editable en diseño | Nativo, personalización limitada | Nativo editable con restricciones; Stripe |
| Apps | 500+ App Market | Extensiones/integraciones | Marketplace de apps |
| Historial/backups | Site history (guardados/publicados) | No verificado | Backups automáticos/manuales + preview |
| Colaboración | Tiempo real (Studio) + comentarios | No verificado | Tiempo real + comentarios + staging/branching |
| Accesibilidad | Página/declaración, sin certificación | Guías SEO/velocidad, sin certificación | Categoría Design & accessibility, sin certificación |

### Inferences
- **Para pymes que autogestionan la tienda**: Wix (Editor) o Squarespace. Wix tiene más funciones de negocio; Squarespace tiene mejor acabado editorial y menos configuración.
- **Para agencias que construyen tiendas de marca**: Wix Studio (si el cliente quiere Wix) o Webflow (si el cliente acepta más complejidad y mantenimiento). Squarespace se queda corto en control fino y checkout.
- **Para catálogos grandes o contenido estructurado**: Webflow, por CMS y modelado de productos como colecciones.
- **Para checkout muy personalizado**: ninguna de las tres es suficiente sin headless/checkout externo; conviene decirlo explícitamente en el informe.
- **Para equipos con múltiples editores**: Wix Studio y Webflow tienen colaboración en tiempo real documentada; Squarespace es la incógnita.

### Gaps
- Falta una prueba práctica (no solo documentación) de los tres editores con el mismo caso de tienda: misma home, misma ficha, mismo carrito, mismo checkout. Sin esa prueba, las comparativas de «facilidad» y «rendimiento» son inferencias.
- No se verificó el coste total (plan + apps + pasarela + temas) de un caso tipo.
- No se verificó la disponibilidad geográfica de pagos, impuestos y envíos.
- No se auditó accesibilidad ni rendimiento con herramientas (Lighthouse, axe) en sitios de ejemplo.

---

## Fuentes principales consultadas (con fecha de actualización cuando consta)

- Wix vs Wix Studio — https://www.wix.com/compare/hub/wix-studio (info actualizada a sep 2026)
- Wix Studio: About the Studio Editor — https://support.wix.com/en/article/wix-studio-about-the-studio-editor
- Wix Stores: About Your Store Pages — https://support.wix.com/en/article/accessing-your-pages-in-wixstores
- Wix: Viewing and Managing Your Site History — https://support.wix.com/en/article/viewing-and-managing-your-site-history
- Wix Editor: Adding and Setting Up Sections — https://support.wix.com/en/article/wix-editor-adding-and-setting-up-sections (extracto)
- Wix Editor: Using Undo and Redo — https://support.wix.com/en/article/wix-editor-using-undo-and-redo (extracto)
- Wix Editor: About the Mobile Version of Your Site — https://support.wix.com/en/article/enabling-and-disabling-the-mobile-friendly-view-of-your-site (extracto)
- Wix Velo: Getting Oriented — https://dev.wix.com/docs/velo/articles/getting-started/getting-oriented (extracto)
- Wix Studio: Working with the Code Panel — https://dev.wix.com/docs/develop-websites/articles/workspace-tools/velo-workspace/workspaces/wix-studio-working-with-the-code-panel (extracto)
- Wix: About Aria — https://dev.wix.com/docs/overview/ai-the-wix-platform/about-aria (extracto)
- Wix AI Website Builder — https://www.wix.com/ai-website-builder
- Wix Blog: Introducing Aria — https://www.wix.com/blog/aria-wix-ai-assistant
- Squarespace: Edit your site with Fluid Engine — https://support.squarespace.com/hc/en-us/articles/6421525446541-Edit-your-site-with-Fluid-Engine (act. 16 jul 2026)
- Squarespace: Design mobile page layouts in Fluid Engine — https://support.squarespace.com/hc/en-us/articles/46306741295757-Design-mobile-page-layouts-in-Fluid-Engine (act. 16 jul 2026)
- Squarespace: Add content to your site with blocks — https://support.squarespace.com/hc/en-us/articles/206543757-Add-content-to-your-site-with-blocks (act. 16 jul 2026)
- Squarespace: Fluid Engine — https://www.squarespace.com/websites/fluid-engine
- Squarespace: Make style changes to your site — https://support.squarespace.com/hc/en-us/articles/205815788-Make-style-changes-to-your-site (extracto)
- Squarespace: Feature a product with a product block — https://support.squarespace.com/hc/en-us/articles/205814508-Feature-a-product-on-any-page-with-a-product-block (extracto)
- Squarespace: Style your shopping cart page — https://support.squarespace.com/hc/en-us/articles/360002111987-Style-your-shopping-cart-page (extracto)
- Squarespace: Code-based customizations — https://support.squarespace.com/hc/en-us/articles/216107348-Code-based-customizations (extracto)
- Squarespace: Code injection — https://support.squarespace.com/hc/en-us/articles/205815908-Customize-parts-of-your-site-with-code-injection (extracto)
- Webflow: Breakpoints overview — https://help.webflow.com/hc/en-us/articles/33961300305811-Breakpoints-overview (act. 2 sep 2026)
- Webflow: Components overview — https://help.webflow.com/hc/en-us/articles/33961303934611-Components-overview (act. 14 oct 2026)
- Webflow: Save and restore backups — https://help.webflow.com/hc/en-us/articles/33961244069395-Save-and-restore-backups (act. 2 jul 2026)
- Webflow: Preview mode — https://help.webflow.com/hc/en-us/articles/40881969908627-Preview-mode (act. 2 may 2025)
- Webflow: Customize the shopping cart & checkout experience — https://help.webflow.com/hc/en-us/articles/33961364474643-Customize-the-shopping-cart-checkout-experience (act. 11 oct 2024)
- Webflow: Building web layouts — https://help.webflow.com/hc/en-us/articles/33961378749715-Building-web-layouts (extracto)
- Webflow: Intro to the box model — https://help.webflow.com/hc/en-us/articles/33961333856787-Intro-to-the-box-model (extracto)
- Webflow CMS — https://webflow.com/cms
- Webflow Ecommerce — https://webflow.com/feature/ecommerce (extracto)
- Webflow Help Center — https://help.webflow.com/hc/en-us
