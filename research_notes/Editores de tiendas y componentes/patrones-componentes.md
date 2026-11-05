# Editores de tiendas y componentes: inventario transversal y patrones de edición

Notas para el informe. Alcance: Shopify (Dawn/OS 2.0, tema editor, Canvas), Wix, Squarespace, Tiendanube/Nuvemshop, WooCommerce/Elementor, con apoyo de Baymard y NN/g. Fecha de consulta: noviembre 2026.

---

## ¿Qué patrones de edición se repiten entre los editores de tiendas modernos?

### Takeaway
Casi todos convergen en el mismo modelo: **un árbol de secciones/bloques por plantilla + tokens globales + vista previa en vivo + publicar explícito**, con variaciones en cuánta libertad espacial dan (Squarespace Fluid Engine) y en la robustez de autosave/historial (Wix sí, Squarespace no). La IA ya no es un botón aparte: entra como asistente dentro del editor y como generador de tema completo.

### Cited Findings

**Modelo de composición: secciones → bloques → ajustes**
- Una sección es un archivo Liquid reutilizable con `{% schema %}` obligatorio; los bloques permiten al comerciante añadir, quitar y reordenar contenido dentro de la sección — [Shopify: Sections](https://shopify.dev/docs/storefronts/themes/architecture/sections).
- Cada plantilla JSON admite hasta **25 secciones**, y cada sección hasta **50 bloques**; el editor solo puede añadir secciones que declaren `presets` en su schema — [Shopify: JSON templates](https://shopify.dev/docs/storefronts/themes/architecture/templates/json-templates); [Shopify: Sections](https://shopify.dev/docs/storefronts/themes/architecture/sections).
- Límites del lado del comerciante: **25 secciones por plantilla**, **1.250 bloques por plantilla** repartidos entre secciones, y hasta **8 niveles de anidamiento** en bloques anidables — [Shopify Help: Sections and blocks](https://help.shopify.com/en/manual/online-store/themes/theme-structure/sections-and-blocks).
- Tipos de bloque que conviven en un tema: **section blocks** (definidos por y para una sección concreta), **theme blocks** (definidos por el tema, anidables, pueden ser obligatorios o autoinsertados) y **app blocks**; una sección acepta theme blocks **o** section blocks, nunca mezcla — [Shopify Help: Sections and blocks](https://help.shopify.com/en/manual/online-store/themes/theme-structure/sections-and-blocks).
- Ejemplos de restricciones reales citadas por Shopify: el bloque `Slide` solo existe dentro de `Slideshow`; `Email signup` limita a **un** bloque `Email form` para no romper la captura del correo; al añadir un segundo slide aparece un bloque `Slideshow controls` obligatorio que se puede ocultar pero no borrar — [Shopify Help: Sections and blocks](https://help.shopify.com/en/manual/online-store/themes/theme-structure/sections-and-blocks).

**Zonas globales vs. plantilla**
- Shopify agrupa cada plantilla en tres áreas: **Header** (header, announcement bar, apps, Liquid custom), **Template** (cuerpo) y **Footer** (footer, email signup, apps); header y footer se comparten en todas las páginas — [Shopify Help: Customizing sections](https://help.shopify.com/en/manual/online-store/themes/customizing-themes/theme-editor/customizing-sections).

**Estilos globales / tokens**
- Las "Theme settings" viven en `config/settings_schema.json` y se leen con el objeto global `settings`; hay settings de tema, de sección y de bloque — [Shopify: Settings](https://shopify.dev/docs/storefronts/themes/architecture/settings).
- Tipos de setting relevantes para un editor acotado: `color`, `color_scheme`, `font_picker`, `image_picker`, `richtext`, `inline_richtext`, `link_list`, `video`, `video_url`, `text_alignment`, `html`, `liquid` — [Shopify: Settings](https://shopify.dev/docs/storefronts/themes/architecture/settings).
- **Settings condicionales** vía `visible_if` (p. ej. mostrar el selector de imagen solo si el tipo de media es "Imagen"); no todos los tipos lo soportan — [Shopify: Settings](https://shopify.dev/docs/storefronts/themes/architecture/settings).
- Shopify expone además un ajuste de **CSS personalizado** a nivel tema y sección, guardado en `custom_css`, que el desarrollador no debe declarar ni sobrescribir — [Shopify: Settings](https://shopify.dev/docs/storefronts/themes/architecture/settings); [Shopify: JSON templates](https://shopify.dev/docs/storefronts/themes/architecture/templates/json-templates).
- **Fuentes dinámicas**: los settings de secciones/bloques en plantillas JSON pueden conectarse a metafields/metaobjects; el selector permite buscar y filtrar por recurso (producto, página, colección, blog) e incluye category metafields — [Shopify Help: Sections and blocks](https://help.shopify.com/en/manual/online-store/themes/theme-structure/sections-and-blocks).

**Plantillas por página**
- Las plantillas JSON guardan lista de secciones, ajustes y orden; admiten `layout`, `wrapper`, `sections`, `order`, y **plantillas alternativas** (`product.alternate.json`); un tema puede tener hasta **1.000 plantillas JSON** — [Shopify: JSON templates](https://shopify.dev/docs/storefronts/themes/architecture/templates/json-templates).
- El editor incluye un **menú de plantilla** y un **menú de mercado** para previsualizar/customizar por mercado — [Shopify Help: Theme editor features](https://help.shopify.com/en/manual/online-store/themes/customizing-themes/theme-editor/features-overview).
- Tiendanube describe el mismo desacople: "el JSON template define qué se muestra, el schema define qué puede editar el usuario", con secciones y bloques reordenables desde el **Brand Editor** en lugar de templates `.tpl` estáticos — [Tiendanube Docs: Sectionable themes](https://docs.tiendanube.com/help/sectionable-themes).

**Vista previa en vivo**
- El editor de Shopify muestra la tienda en una ventana de preview que **se actualiza automáticamente** al cambiar ajustes — [Shopify Help: Theme editor](https://help.shopify.com/en/manual/online-store/themes/theme-editor); [Shopify Help: Features overview](https://help.shopify.com/en/manual/online-store/themes/customizing-themes/theme-editor/features-overview).
- Detalle técnico clave: al customizar, el HTML de secciones/bloques se **añade, quita o re-renderiza sobre el DOM existente sin recargar la página**, pero **el JavaScript que corre en `load` no se vuelve a ejecutar**; el tema debe escuchar eventos del editor y garantizar que la sección seleccionada quede visible (scroll into view, pausar slideshows) — [Shopify: Sections](https://shopify.dev/docs/storefronts/themes/architecture/sections).
- Existe un **preview inspector** que permite seleccionar y reordenar secciones desde la propia vista previa — [Shopify Help: Features overview](https://help.shopify.com/en/manual/online-store/themes/customizing-themes/theme-editor/features-overview).

**Selector de dispositivo**
- Shopify ofrece **desktop / mobile** con un toggle; no hay tabla de breakpoints ni vista de tablet — [Shopify Help: Features overview](https://help.shopify.com/en/manual/online-store/themes/customizing-themes/theme-editor/features-overview).
- Canvas (el editor nuevo) es **solo desktop** y muestra varias plantillas **lado a lado** — [Shopify Help: Canvas](https://help.shopify.com/en/manual/online-store/themes/canvas).

**Borrador / publicar / guardar**
- El tema publicado muestra estado **Live**; los no publicados, **Draft**. Se guarda con **Save** y se publica con **Publish**; Shopify recomienda **duplicar el tema** como respaldo antes de customizar — [Shopify Help: Theme editor](https://help.shopify.com/en/manual/online-store/themes/theme-editor); [Shopify Help: Customizing sections](https://help.shopify.com/en/manual/online-store/themes/customizing-themes/theme-editor/customizing-sections).
- En el editor de temas de Tiendanube, el comerciante puede crear **secciones personalizadas** combinando bloques (botón, imagen, título, descripción, separador, grupo) más un bloque de **código propio** (HTML/CSS/JS) — [Tiendanube Ayuda: secciones personalizadas](https://ayuda.tiendanube.com/es_ES/diseno-ipanema/como-agregar-secciones-personalizadas-a-mi-tienda-con-el-diseno-ipanema); anuncio del nuevo editor de temas — [Tiendanube Changelog](https://changelog.tiendanube.com/crea-tus-propias-secciones-de-tema-b499c2e2).

**Autoguardado**
- Wix: la tienda "se guarda automáticamente con regularidad" y el autosave **empieza después del primer guardado manual** — [Wix Help: About Autosave](https://support.wix.com/en/article/about-autosave).
- Wix Studio: los sitios **se guardan automáticamente después de cada cambio**, además de permitir guardado manual — [Wix Help: Studio Editor saving](https://support.wix.com/en/article/studio-editor-saving-previewing-and-publishing-your-site).
- Wix Harmony: el icono de **Autosave** en la esquina superior derecha muestra cuándo se guardó por última vez — [Wix Help: Harmony previewing and publishing](https://support.wix.com/en/article/wix-harmony-editor-previewing-and-publishing-your-site).
- Contraejemplo: **Squarespace no tiene autoguardado ni historial de revisiones**; el contenido perdido por cerrar el navegador, un crash o un corte de red no se puede recuperar — [Squarespace Help: Troubleshooting lost content](https://support.squarespace.com/hc/en-us/articles/206543417-Troubleshooting-lost-content).

**Historial / rollback**
- Wix guarda un registro de **cada guardado y cada publicación**, con fecha/hora, permite ver revisiones, **restaurar**, filtrar por guardadas/publicadas/destacadas y renombrar versiones — [Wix Help: Site history](https://support.wix.com/en/article/viewing-and-managing-your-site-history).
- Restaurar **borra los cambios posteriores** a esa versión; algunos elementos no se restauran y las **colecciones CMS no cambian** con el rollback del sitio (tienen historial por ítem) — [Wix Help: Site history](https://support.wix.com/en/article/viewing-and-managing-your-site-history).
- El historial de Wix también funciona como registro de **colaboración**: cada versión incluye el email de quien la guardó — [Wix Help: Site history](https://support.wix.com/en/article/viewing-and-managing-your-site-history).

**Deshacer / rehacer**
- Shopify: undo/redo aplican **solo a cambios sin guardar**; tras guardar, ya no se puede deshacer ni rehacer — [Shopify Help: Features overview](https://help.shopify.com/en/manual/online-store/themes/customizing-themes/theme-editor/features-overview).
- Atajos: `Ctrl/Cmd+Z`, `Ctrl/Cmd+Y`, `Ctrl/Cmd+S`, `Ctrl/Cmd+/` para ver todos; hay atajos para ocultar/mostrar, eliminar, seleccionar anterior/siguiente y expandir/colapsar secciones — [Shopify Help: Features overview](https://help.shopify.com/en/manual/online-store/themes/customizing-themes/theme-editor/features-overview).
- Squarespace: el undo funciona **solo mientras se edita, antes de guardar**; una sección migrada a Fluid Engine no se puede revertir al editor clásico tras guardar — [Squareko (tutorial independiente)](https://www.squareko.com/squarespace-tutorials/how-to-switch-back-to-classic-editor-squarespace) *(fuente secundaria; usar con cautela)*.

**Colaboración**
- Wix expone autoría por versión (email) en el historial; no se encontró en esta sesión documentación primaria de edición simultánea en tiempo real tipo Google Docs — [Wix Help: Site history](https://support.wix.com/en/article/viewing-and-managing-your-site-history).

**IA dentro del editor**
- **Sidekick** (Shopify): planifica pasos, sigue trabajando en segundo plano aunque se cierre el chat, y **presenta los cambios para revisión antes de aplicarlos**; puede escribir/ejecutar código para analizar datos, recuerda preferencias y "skills" guardadas — [Shopify Help: Sidekick](https://help.shopify.com/en/manual/ai-powered-tools/sidekick).
- En el editor de temas, Sidekick puede **mover, quitar u ocultar secciones y bloques** con una frase ("Hide the announcement bar on my home page") y **añadir una sección** que el tema ya incluye — [Shopify Help: Customizing sections](https://help.shopify.com/en/manual/online-store/themes/customizing-themes/theme-editor/customizing-sections); [Shopify Help: Sections and blocks](https://help.shopify.com/en/manual/online-store/themes/theme-structure/sections-and-blocks).
- **Canvas** (early access, solo algunas tiendas): muestra todas las plantillas lado a lado y permite pedirle a Sidekick **construir o cambiar el tema a partir de una descripción de marca**; también se puede editar bloques/ajustes/texto a mano; un tema con badge Canvas **solo abre en Canvas** y no en el editor clásico — [Shopify Help: Canvas](https://help.shopify.com/en/manual/online-store/themes/canvas); [Shopify Help: Theme editor](https://help.shopify.com/en/manual/online-store/themes/theme-editor).

**Divulgación progresiva (principio de diseño del panel)**
- NN/g: mostrar al inicio **solo las opciones más importantes** y ofrecer las especializadas a demanda; el diseño debe hacer **obvio cómo avanzar** al segundo nivel y etiquetarlo con buena "información de olor"; más de **2 niveles** de divulgación suele tener baja usabilidad — [NN/g: Progressive Disclosure](https://www.nngroup.com/articles/progressive-disclosure/).
- NN/g distingue **progressive disclosure** (jerárquico: núcleo → avanzado) de **staged disclosure** (lineal, tipo wizard), útil cuando la tarea se parte en pasos con poca interdependencia — [NN/g: Progressive Disclosure](https://www.nngroup.com/articles/progressive-disclosure/).

### Inferences
- El patrón ganador no es "lienzo libre" sino **árbol acotado + variantes predefinidas**: los topes de 25 secciones/50 bloques/8 niveles de Shopify existen precisamente para que el editor siga siendo usable y el rendimiento predecible.
- Un editor que solo permite deshacer cambios no guardados (Shopify) está incompleto para comerciantes reales; el mínimo defendible es **autosave + historial con restauración** al estilo Wix.
- La omisión de autosave/historial en Squarespace es un riesgo de confianza documentado por el propio proveedor: es un diferenciador barato para un editor nuevo.
- La IA útil en edición es **con propuesta + confirmación** (Sidekick), no aplicación silenciosa; encaja con la divulgación progresiva porque el usuario acepta el cambio en vez de navegar menús.

### Gaps
- No se recuperó documentación primaria sobre edición colaborativa **en tiempo real** en ninguno de los editores (solo autoría por versión en Wix).
- No se verificó si Shopify permite **programar publicación** de cambios de tema (scheduled publish) en 2026.
- No se pudo acceder a `web.dev/articles/vitals` (error de transporte); quedan sin verificar los umbrales numéricos de Core Web Vitals.

---

## Inventario de componentes por zona de la tienda

### Takeaway
El inventario "transversal" se estabiliza en ~35–40 componentes, y la mayoría de los que un comerciante cree "de su tema" son en realidad **composiciones de bloques genéricos** (imagen + texto + botón) o **contenido de app**. La ficha de producto y el checkout concentran la mayor densidad de requisitos UX y son donde menos conviene improvisar.

### Cited Findings

**Globales (header/footer y affines)**
- Shopify: el área **Header** contiene header, **announcement bar**, apps y Liquid custom; el área **Footer** contiene footer, **email signup**, apps y Liquid custom; ambas se comparten en todas las páginas — [Shopify Help: Customizing sections](https://help.shopify.com/en/manual/online-store/themes/customizing-themes/theme-editor/customizing-sections).
- Los bloques genéricos del tema incluyen **texto, botones, imagen individual, collage de imágenes y enlaces** — [Shopify Help: Sections and blocks](https://help.shopify.com/en/manual/online-store/themes/theme-structure/sections-and-blocks).
- Selector de idioma/moneda: en Shopify se resuelve con **mercados** (menú de mercado en el editor) y localización del tema; el editor permite previsualizar y customizar por mercado — [Shopify Help: Features overview](https://help.shopify.com/en/manual/online-store/themes/customizing-themes/theme-editor/features-overview); traducción de settings vía Translate & Adapt — [Shopify: Settings](https://shopify.dev/docs/storefronts/themes/architecture/settings).

**Inicio (home)**
- Secciones de ejemplo documentadas por Shopify: **Slideshow** (con bloques `Slide` anidados y `Slideshow controls`), **Image banner**, **Featured collection**, **Multicolumn** (con bloques `Column`), **Email signup** (con `Email form`, `Heading`, `Subheading`), **Collage**, **Collection list**, **blog posts**, **Custom Liquid** — [Shopify Help: Sections and blocks](https://help.shopify.com/en/manual/online-store/themes/theme-structure/sections-and-blocks); [Shopify Help: Customizing sections](https://help.shopify.com/en/manual/online-store/themes/customizing-themes/theme-editor/customizing-sections).
- "Image with text" es el ejemplo canónico de sección con settings + bloques que usa el propio Shopify para explicar el modelo (imagen y texto lado a lado, con orden configurable) — [Shopify: Sections](https://shopify.dev/docs/storefronts/themes/architecture/sections).
- Los bloques del block picker pueden estar **categorizados** (p. ej. "Collection" para bloques con selector de colección, "Media" para imagen/video) y muestran **una previsualización** antes de añadirse — [Shopify Help: Sections and blocks](https://help.shopify.com/en/manual/online-store/themes/theme-structure/sections-and-blocks).

**Listado / categoría (PLP)**
- Baymard cubre el listado de productos como tema propio de investigación (Product List), separado de PDP y de homepage/categoría — [Baymard: investigación](https://baymard.com/research).
- Componentes de PLP que Baymard trata como área de investigación: navegación/filtros por facetas y orden (dentro de Homepage & Category y Product List) — [Baymard: Homepage & Category](https://baymard.com/research/homepage-and-category-usability); [Baymard: Product List](https://baymard.com/research/ecommerce-product-lists).
- En Shopify, el listado se construye con una plantilla `collection.json` que referencia una sección que usa el objeto `collections` — [Shopify: JSON templates](https://shopify.dev/docs/storefronts/themes/architecture/templates/json-templates).

**Ficha de producto (PDP)** — inventario validado por Baymard como temas de investigación (12 reportes, 110+ guías)
- **Layout**: 4 disposiciones predominantes — *Horizontal Tabs*, *Sticky TOCs*, *Collapsed Sections*, *One Long Page* — y Baymard indica cuál evitar en general (el documento no nombra la descartada en el resumen público) — [Baymard: Product Page](https://baymard.com/research/product-page).
- **Imágenes y galería**: 7 tipos de imagen que los usuarios necesitan, cantidad recomendada, UI de galería, zoom, overlays, tamaño por defecto — [Baymard: Product Page](https://baymard.com/research/product-page).
- **Video y 360°**: 4 guías sobre visuales ricos y los controles necesarios para que el usuario pueda manejarlos — [Baymard: Product Page](https://baymard.com/research/product-page).
- **"Buy" section**: diseño y posición de *Add to cart*, precios y descuentos, campo de cantidad, "Out of stock", "Save to list" — 9 guías — [Baymard: Product Page](https://baymard.com/research/product-page).
- **Envío, devoluciones y regalo**: cómo y cuánto mostrar en PDP, "Free shipping", gifting, "Find in store" — [Baymard: Product Page](https://baymard.com/research/product-page).
- **Variantes**: interfaz de selección color/talla, reutilización de contenido entre variantes, size guides, personalización — [Baymard: Product Page](https://baymard.com/research/product-page).
- **Descripciones y spec sheet**: estructura y estilo del texto, subtítulos, y cómo el post-procesado de datos de proveedor evita malas lecturas de especificaciones — [Baymard: Product Page](https://baymard.com/research/product-page).
- **Reseñas**: 19 guías (formulario, filtros, orden, distribución de ratings) — el bloque más grande del PDP — [Baymard: Product Page](https://baymard.com/research/product-page).
- **Contenido auxiliar**: Q&A, FAQs, manuales, herramientas sociales, contenido de expertos — [Baymard: Product Page](https://baymard.com/research/product-page).
- **Cross-sell y cross-navigation**: relacionados, "Recently viewed", enlaces a padre — [Baymard: Product Page](https://baymard.com/research/product-page).
- Dato de benchmark: solo **49%** de 344 sitios US/EU tienen PDP "decent" o "good"; ningún sitio alcanzó "perfect"/"state of the art" — [Baymard: Product Page](https://baymard.com/research/product-page).
- Escala del problema: en las sesiones de test aparecieron **1.300+ problemas de usabilidad** en PDP de sitios multimillonarios, y "casi todos los usuarios pasan por una ficha antes de comprar" — [Baymard: Product Page](https://baymard.com/research/product-page).

**Carrito y checkout**
- Tipos de paso que Baymard cataloga como inventario de patrones: **Added to cart confirmation, Cart, Cross-sell, Account selection, Customer info & address, Delivery & shipping methods, Address validator, Billing address, Payment, Review order, Receipt/confirmation, Gifting, Store pickup, Date picker, Time booking** — [Baymard: Cart & Checkout](https://baymard.com/research/checkout-usability).
- El drawer/mini-cart entra en "Shopping cart & 'Added to cart' behavior": respuesta al añadir producto (drop-down cart), diseño de la página de carrito, cantidad y guardado — [Baymard: Cart & Checkout](https://baymard.com/research/checkout-usability).
- Cross-sells: 4 guías sobre cuándo usarlos (activos vs. pasivos), adaptarlos al contexto y qué placements/wording evitar — [Baymard: Cart & Checkout](https://baymard.com/research/checkout-usability).
- Datos de benchmark: **70,19%** de abandono de carrito (promedio global, 14 años de seguimiento); **65%** de sitios con checkout "mediocre" o peor, **35%** "decent" o mejor, **2%** "good", ninguno perfecto; el sitio promedio tiene **32 mejoras únicas** pendientes y el potencial agregado es **+35% de conversión** — [Baymard: Cart & Checkout](https://baymard.com/research/checkout-usability).
- Formularios: etiquetas y microcopy (7 guías), diseño de campos (8), valores por defecto y autocompletado (8), errores de validación y persistencia de datos (10) — [Baymard: Cart & Checkout](https://baymard.com/research/checkout-usability).

**Contenido (blog, páginas, políticas, formularios)**
- Shopify: las plantillas `page`, `blog`, `article` y `list-collections` son tipos de plantilla estándar y pueden ser JSON o Liquid — [Shopify: JSON templates](https://shopify.dev/docs/storefronts/themes/architecture/templates/json-templates).
- Políticas y contacto aparecen en los catálogos de secciones de tema (p. ej. `policies`, `contact`) y en el footer compartido — [Shopify Help: Customizing sections](https://help.shopify.com/en/manual/online-store/themes/customizing-themes/theme-editor/customizing-sections).
- Formularios: `Email signup` limita a un bloque `Email form` para proteger el flujo de captura — [Shopify Help: Sections and blocks](https://help.shopify.com/en/manual/online-store/themes/theme-structure/sections-and-blocks).

### Inferences
- El inventario "real" que un editor debe soportar se puede reducir a **~12 primitivas** (media, heading, texto rico, botón/enlace, grupo, colección, producto, formulario, acordeón, separador, embed de video, html restringido) y luego **~25 composiciones** con nombre de negocio (hero, featured, testimonios, FAQ…).
- Las secciones de marketing (countdown, Instagram/UGC, logos, mapa) son las más prescindibles: no aparecen en la documentación de temas de Shopify ni en el temario de Baymard, y sí aparecen en catálogos de apps/widgets de terceros. Señal de que son **territorio de app, no de núcleo**.
- "Sticky add to cart", badges de confianza y acordeones son variantes de presentación de datos que ya existen en la PDP; añadirlos como secciones independientes rompe la consistencia. Mejor: **opciones dentro de la sección de producto**.

### Gaps
- No se pudo verificar un listado primario y completo de bloques de **Squarespace** ni de **BigCommerce** (páginas no recuperadas en esta sesión); el inventario de esas plataformas queda apoyado en conocimiento general, no en fuente citada.
- Baymard no publica gratis el detalle de las 4 variantes de layout ni cuál considera a evitar; solo el resumen.
- No hay cifras públicas de Baymard específicas de **PLP** en las páginas consultadas (solo PDP y checkout).

---

## ¿Qué componentes son nativos y cuáles llegan desde apps? ¿Cómo se insertan?

### Takeaway
Nativo = lo que el tema renderiza con su propio HTML/CSS y cuyos datos viven en el schema. App = lo que aporta un tercero y se inserta en **puntos de inserción declarados** (app blocks, app embeds, widgets, shortcodes). La diferencia práctica es quién controla el layout, el rendimiento y la actualización.

### Cited Findings

**Shopify: tres mecanismos distintos**
- **App blocks**: se declaran en el schema de la sección/bloque con `{ "type": "@app" }`; el tema los renderiza con `{% content_for 'blocks' %}` o `{% render block %}` dentro de un `case` sobre `block.type` — [Shopify: App blocks](https://shopify.dev/docs/storefronts/themes/architecture/blocks/app-blocks).
- **No funcionan en secciones renderizadas estáticamente** (`{% section %}`); solo en secciones de plantillas JSON o section groups — [Shopify: App blocks](https://shopify.dev/docs/storefronts/themes/architecture/blocks/app-blocks).
- **App embeds**: tercera pestaña del editor (junto a Sections y Theme settings), para apps inyectadas en el tema — [Shopify Help: Features overview](https://help.shopify.com/en/manual/online-store/themes/customizing-themes/theme-editor/features-overview).
- **Wrapper**: si el comerciante añade un app block como sección de nivel superior, Shopify lo envuelve en `apps.liquid`; el tema puede sobrescribirlo, o usar `_blocks.liquid` como wrapper genérico; si no existen, Shopify genera uno — [Shopify: App blocks](https://shopify.dev/docs/storefronts/themes/architecture/blocks/app-blocks).
- **Restricción anti-ambigüedad**: una sección que soporta app blocks puede tener **solo un resource setting de cada tipo** (un producto, una colección) para no chocar con el autofill de la app — [Shopify: App blocks](https://shopify.dev/docs/storefronts/themes/architecture/blocks/app-blocks).
- El bloque `@app` **no acepta `limit`** — [Shopify: App blocks](https://shopify.dev/docs/storefronts/themes/architecture/blocks/app-blocks).

**WooCommerce / Elementor: widgets y packs de widgets**
- Elementor trae "docenas" de widgets integrados, **organizados por categorías**, cada uno con sus controles; terceros pueden **registrar y desregistrar widgets** — [Elementor Developers: Widgets](https://developers.elementor.com/docs/widgets/).
- Para tienda, el patrón es un **widget por página/feature**: Woo Builder reconstruye cart, checkout, my account, thank-you y single product con widgets, y añade compare/wishlist/quick-view que WooCommerce no trae — [The Plus Addons: Woo Builder](https://theplusaddons.com/docs/woo-builder-settings-overview/).
- El "Elementor Connector for WooCommerce" añade **widgets dedicados con controles de estilo** para plugins de WooCommerce, en páginas estándar y en single product — [WooCommerce: Elementor Connector](https://woocommerce.com/document/elementor-connector-for-woocommerce/).

**Tiendanube: bloques nativos + bloque de código**
- Secciones personalizadas combinan bloques nativos (botón, imagen, título, descripción, separador, grupo) y opcionalmente un **bloque de código propio** para insertar HTML/CSS/JS sin FTP — [Tiendanube Ayuda: secciones personalizadas](https://ayuda.tiendanube.com/es_ES/diseno-ipanema/como-agregar-secciones-personalizadas-a-mi-tienda-con-el-diseno-ipanema).
- Las colecciones curadas por el comerciante se declaran en `sections.txt` (hasta **40 productos por colección**) y el tema las muestra donde convenga (home, vitrina, banners) — [Tiendanube Docs: Sections](https://docs.tiendanube.com/help/sections).

**Qué suele ser nativo vs. app (patrón observado)**
- Nativo: estructura (header/footer/announcement), hero/banner, rich text, image-with-text, colección destacada, listado, PDP base (galería, título, precio, variantes, cantidad, add-to-cart), carrito, footer, formularios básicos, políticas.
- App/plugin: **reseñas**, **UGC/Instagram feeds**, **countdown**, **upsell/cross-sell avanzado**, **wishlist/compare/quick view**, **filtros y búsqueda facetada**, **email marketing**, **analytics/pixels**, **chat**, **mapas**, **programas de fidelidad**, **bundles/suscripciones**.
- Evidencia indirecta: los catálogos de widgets de WooCommerce venden explícitamente compare/wishlist/quick-view como algo que "WooCommerce no incluye por defecto" — [The Plus Addons: Woo Builder](https://theplusaddons.com/docs/woo-builder-settings-overview/); y Shopify obliga a declarar puntos de inserción para que las apps no editen código del tema — [Shopify: App blocks](https://shopify.dev/docs/storefronts/themes/architecture/blocks/app-blocks).

### Inferences
- El criterio de frontera es **quién posee el estado**: si el componente necesita datos que el comerciante no gestiona en el editor (reseñas verificadas, stock de un feed, eventos de pixel), va a app; si solo necesita contenido + tokens, va nativo.
- Los "shortcodes" son el equivalente WordPress del app block, pero sin contrato de layout: insertan HTML arbitrario en el flujo. Para un editor acotado son peores que un app block porque no se pueden previsualizar ni estilizar.
- Aceptar `custom HTML/JS` (Tiendanube) o CSS por sección (Shopify) es una válvula de escape que **rompe la garantía de consistencia**; si se ofrece, debe ser opt-in y con advertencia.

### Gaps
- No se verificó el mecanismo exacto de inserción de apps en **BigCommerce** (ni widgets/scripts) por falta de fuente recuperada.
- No se documentó aquí el modelo de **Checkout UI extensions** de Shopify (checkout no editable con secciones); requiere verificación aparte.

---

## Tendencias 2025–2026

### Takeaway
La edición asistida por IA pasó de "generar texto" a **generar y reestructurar el tema** (Canvas/Sidekick), mientras el resto de la industria refuerza lo aburrido pero crítico: autosave, historial, mobile, accesibilidad y peso de página. La personalización avanza por **variantes y contenido dinámico**, no por libertad de layout.

### Cited Findings
- **IA que construye el tema**: Canvas permite "build a new theme from a description of your brand" y pedir a Sidekick cambios que no existen como ajuste de bloque — [Shopify Help: Canvas](https://help.shopify.com/en/manual/online-store/themes/canvas).
- **IA que opera el editor**: Sidekick ejecuta tareas multicanal en segundo plano, presenta cambios para revisión, recuerda preferencias y es invocable desde el editor de temas (`Ctrl/Cmd+.`) — [Shopify Help: Sidekick](https://help.shopify.com/en/manual/ai-powered-tools/sidekick); [Shopify Help: Features overview](https://help.shopify.com/en/manual/online-store/themes/customizing-themes/theme-editor/features-overview).
- **IA con estado "early access" y solo desktop**: Canvas no está GA y no es la vía por defecto; los temas con badge Canvas dejan de abrirse en el editor clásico — [Shopify Help: Canvas](https://help.shopify.com/en/manual/online-store/themes/canvas); [Shopify Help: Theme editor](https://help.shopify.com/en/manual/online-store/themes/theme-editor).
- **Mobile-first como modo de previsualización, no como editor aparte**: Shopify ofrece toggle mobile y preview a ancho completo colapsando sidebars; el layout del editor cambia a single/double sidebar según 1.600 px de ancho — [Shopify Help: Features overview](https://help.shopify.com/en/manual/online-store/themes/customizing-themes/theme-editor/features-overview).
- **Accesibilidad como estándar formal**: WCAG 2.2 es **W3C Recommendation del 12 de diciembre de 2024**; añade 9 criterios nuevos, entre ellos *Focus Not Obscured (Minimum)* 2.4.11 (AA), *Dragging Movements* 2.5.7 (AA), *Target Size (Minimum)* 2.5.8 (AA), *Consistent Help* 3.2.6 (A), *Redundant Entry* 3.3.7 (A) y *Accessible Authentication* 3.3.8/3.3.9 — [W3C: WCAG 2.2](https://www.w3.org/TR/WCAG22/).
- Relevancia directa para un editor: **2.5.7 Dragging Movements** exige alternativa a arrastrar (afecta reordenar secciones por drag & drop) y **2.5.8 Target Size** exige tamaños mínimos (afecta controles densos del panel) — [W3C: WCAG 2.2](https://www.w3.org/TR/WCAG22/).
- **Rendimiento**: Core Web Vitals (LCP, INP, CLS) sigue siendo el marco de Google para experience de página — [web.dev: Web Vitals](https://web.dev/articles/vitals) *(página no recuperada en esta sesión; citar con precaución)*.
- **Personalización por contexto**: Shopify permite previsualizar y customizar por **mercado** y conectar metafields/metaobjects a settings, lo que desplaza la personalización de "otro layout" a "mismo layout, otro dato" — [Shopify Help: Features overview](https://help.shopify.com/en/manual/online-store/themes/customizing-themes/theme-editor/features-overview); [Shopify Help: Sections and blocks](https://help.shopify.com/en/manual/online-store/themes/theme-structure/sections-and-blocks).
- **Divulgación progresiva como antídoto a la sobrecarga**: NN/g mantiene la recomendación de 2 niveles y de hacer evidente el salto al nivel avanzado — [NN/g: Progressive Disclosure](https://www.nngroup.com/articles/progressive-disclosure/).

### Inferences
- 2025–2026 no trae "un editor nuevo": trae **un asistente encima del editor existente**. Eso sugiere que un editor acotado puede añadir IA después, sin rediseñar el modelo de datos.
- La accesibilidad deja de ser un checklist del storefront y pasa a ser requisito del **propio editor** (drag alternativo, tamaños de toque, foco visible). Es un diferenciador poco explotado.
- La tendencia real de rendimiento es presupuestar por sección: cada sección añadida es un costo acumulativo; los topes de Shopify funcionan también como presupuesto de performance.

### Gaps
- No se recuperaron changelogs oficiales 2025–2026 de Wix, Squarespace ni BigCommerce; las afirmaciones sobre esas plataformas se limitan a lo documentado arriba.
- No se verificó si existe adopción medible de Canvas/Sidekick (números públicos) ni métricas de impacto.
- No se pudo confirmar la fecha/versión exacta de las mejoras de Fluid Engine en 2025–2026.

---

## Recomendaciones para un editor acotado como SalePilot

### Takeaway
SalePilot ya tiene el esqueleto correcto: **3 plantillas × 7 secciones con `required`/`enabledByDefault`, tokens globales (color, font pair, radius, density) y validación de contraste WCAG AA**. La recomendación es profundizar ese modelo (variantes + estados + historial), no abrirlo hacia lienzo libre.

### Cited Findings (contexto del producto)
- El contrato actual define secciones `hero, categories, featured, story, how_it_works, contact, policies` — `src/shared/storefront-theme/appearance.constants.ts`.
- Cada plantilla declara secciones con `required` y `enabledByDefault`; `essential`, `showcase` y `services` tienen defaults de `fontPairId` y `radius` distintos — `src/shared/storefront-theme/templates.constants.ts`.
- Ya existen límites de contenido por campo (`heroTitle: 80`, `heroSubtitle: 160`, `storyBody: 600`, `steps: 4`), tipos/tamaño de imagen (JPEG/PNG/WebP, 2 MB) y `alt` máximo 160 — `src/shared/storefront-theme/appearance.constants.ts`.
- Ya se aplican umbrales WCAG 2.2 AA: contraste de texto 4,5 y de UI 3 — `src/shared/storefront-theme/appearance.constants.ts`, coherente con [W3C: WCAG 2.2](https://www.w3.org/TR/WCAG22/).

### Inferences (recomendaciones priorizadas)

**P0 — imprescindible para paridad con el mercado**
1. **Global fuera de las secciones de página**: announcement bar + header + footer como capa compartida (modelo Shopify de section groups), no como secciones de home. Hoy no existen en `STORE_SECTION_KEYS`.
2. **Ficha de producto completa como sección "de sistema"**: galería, título, precio, variantes, cantidad, CTA, badges de confianza y acordeones (envío/devoluciones). Es el área con más guías de Baymard (110+) y donde un layout pobre cuesta conversión — [Baymard: Product Page](https://baymard.com/research/product-page).
3. **Carrito drawer + página de carrito + estados**: vacío, con ítems, error, "added to cart" con confirmación y cross-sell contextual — [Baymard: Cart & Checkout](https://baymard.com/research/checkout-usability).
4. **Autosave + borrador/publicar + historial con restauración**. Sin historial, un editor pierde la confianza del comerciante (Wix lo tiene; Squarespace lo admite como carencia) — [Wix Help: Site history](https://support.wix.com/en/article/viewing-and-managing-your-site-history); [Squarespace Help](https://support.squarespace.com/hc/en-us/articles/206543417-Troubleshooting-lost-content).
5. **Undo/redo que sobreviva al guardado** (Shopify solo cubre cambios sin guardar: no repetir esa limitación) — [Shopify Help: Features overview](https://help.shopify.com/en/manual/online-store/themes/customizing-themes/theme-editor/features-overview).

**P1 — alto valor, bajo costo**
6. **Variantes de sección en vez de ajustes infinitos**: `hero: centered | split | full-bleed`; `featured: grid | carousel`. Reduce combinaciones y mantiene consistencia visual.
7. **Settings condicionales** (`visible_if` de Shopify) para no mostrar campos irrelevantes — [Shopify: Settings](https://shopify.dev/docs/storefronts/themes/architecture/settings).
8. **Testimonios, FAQ (acordeón), logos, rich text e image-with-text** como secciones reutilizables.
9. **PLP**: banner de categoría, orden, rejilla/lista y paginación; filtros facetados mejor como app/plugin, no como núcleo.
10. **Selector de idioma/moneda** solo si hay multi-mercado real; si no, es deuda.

**Mantener fuera (deliberadamente)**
- **Slideshow con autoplay y countdown**: costo de rendimiento y accesibilidad (WCAG 2.2.2 pausar/detener), valor marginal — [W3C: WCAG 2.2](https://www.w3.org/TR/WCAG22/).
- **Instagram/UGC, mapas, chat y reseñas**: territorio de app; requieren datos externos y consentimiento.
- **HTML/CSS/JS libre por sección o por bloque**: Tiendanube y Shopify lo permiten, pero es exactamente lo que rompe la garantía de consistencia y de contraste — [Tiendanube Ayuda](https://ayuda.tiendanube.com/es_ES/diseno-ipanema/como-agregar-secciones-personalizadas-a-mi-tienda-con-el-diseno-ipanema); [Shopify: Settings](https://shopify.dev/docs/storefronts/themes/architecture/settings).
- **Rejilla libre tipo Fluid Engine**: multiplica estados, rompe el responsive y exige editor de mobile aparte — [Squarespace Help: Fluid Engine](https://support.squarespace.com/hc/en-us/articles/6421525446541-Edit-your-site-with-Fluid-Engine).
- **Anidamiento profundo**: Shopify permite 8 niveles; un editor acotado no debería pasar de **2** (sección → bloque), porque más niveles degradan la usabilidad (NN/g) — [Shopify Help](https://help.shopify.com/en/manual/online-store/themes/theme-structure/sections-and-blocks); [NN/g](https://www.nngroup.com/articles/progressive-disclosure/).

**Cómo equilibrar flexibilidad y consistencia**
- **Toda la libertad en el contenido, ninguna en los tokens**: el comerciante elige textos, imágenes y orden; colores, tipografía, radios y densidad salen de presets validados. SalePilot ya lo hace con `fontPairId`/`radius`/`density` y contraste AA.
- **Presupuesto de secciones**: replicar el tope de Shopify (25) pero con un número mucho menor (8–10) y `required` por plantilla, que ya está modelado — [Shopify: JSON templates](https://shopify.dev/docs/storefronts/themes/architecture/templates/json-templates).
- **Duplicar antes de romper**: patrón "Duplicate theme" de Shopify para que cualquier cambio grande sea reversible — [Shopify Help: Theme editor](https://help.shopify.com/en/manual/online-store/themes/theme-editor).
- **Preview fiel al DOM final**: si el preview se renderiza con otro componente que el storefront, el editor miente. Shopify re-renderiza sobre el DOM real y advierte que el JS de carga no se reejecuta — [Shopify: Sections](https://shopify.dev/docs/storefronts/themes/architecture/sections).
- **Un solo modelo de datos para preview y publish**: el `StoreAppearance` validado por `appearanceSchema`/`validateAppearance` debería ser el mismo objeto que consume el storefront; si el editor guarda un "draft" con otra forma, aparecen divergencias.
- **Divulgación progresiva en el panel**: por defecto, contenido + 2–3 ajustes; "Avanzado" colapsado con tokens y opciones de layout — [NN/g](https://www.nngroup.com/articles/progressive-disclosure/).
- **Accesibilidad en el editor, no solo en la tienda**: alternativa por botones a drag & drop (WCAG 2.5.7), tamaños de objetivo mínimos (2.5.8) y foco no obstruido (2.4.11) — [W3C: WCAG 2.2](https://www.w3.org/TR/WCAG22/).

### Gaps
- No se evaluó el código del editor de SalePilot (solo el contrato de apariencia); no se verificó si ya existe historial, autosave o preview aislado.
- No hay datos de uso que permitan priorizar por frecuencia real; la priorización P0/P1 es por riesgo UX y paridad competitiva, no por analítica.
- Falta definir el modelo de extensibilidad (¿app blocks propios? ¿solo embeds de analítica?) y su impacto en el contrato `StoreAppearance`.
