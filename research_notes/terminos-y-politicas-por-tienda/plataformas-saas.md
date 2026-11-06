# Términos, políticas y normas por tienda en plataformas SaaS de e-commerce

> Notas de investigación para el informe comparativo de SalePilot. Fuentes primarias: centros de ayuda y documentación oficial de cada plataforma. Documentación consultada el **5 de noviembre de 2026**. Se distingue entre hecho citado e inferencia. No es asesoría legal.

**Alcance:** Shopify, Tiendanube (Nuvemshop), WooCommerce, Wix, Squarespace, BigCommerce, Ecwid y Jumpseller. Los marketplaces (Amazon, Mercado Libre, Etsy y eBay) se tratan en `marketplaces.md`; el marco colombiano, en `marco-colombia.md`.

---

## 1. El patrón común: tres capas, no una

Las plataformas maduras separan lo que muchas veces se presenta junto:

1. **Normas de la plataforma (B2B):** términos de servicio, política de uso aceptable, productos prohibidos, enforcement y suspensión. El comerciante las acepta al registrarse.
2. **Documentos de la tienda (B2C):** términos y condiciones de compra, privacidad, envíos, cambios/devoluciones, retracto, reversión, garantía y PQR. El comerciante es el responsable frente al consumidor.
3. **Evidencia de aceptación:** dónde se muestran los documentos, qué casilla se marca, qué versión se aceptó y qué queda registrado en la orden.

La mayoría de plataformas resuelve bien la capa 1 y la capa 2 como contenido; muy pocas resuelven la capa 3 como evidencia verificable. Ahí está la diferencia competitiva.

---

## 2. Comparación transversal

| Plataforma | Dónde viven las políticas | Documentos que soporta | Generación | Aceptación en checkout | Versionado / evidencia | Multi-tienda |
|---|---|---|---|---|---|---|
| **Shopify** | `Settings > Policies` | Devoluciones, privacidad, términos, envíos, aviso legal, contacto, suscripciones | Plantillas manuales + políticas automáticas + generador gratuito | Enlaces en el pie del checkout; casilla obligatoria requiere app o extensión de checkout | Historial/exportación de políticas; privacidad 2 años; sin registro de consentimiento por orden de forma nativa | Por tienda; mercados/idiomas |
| **Tiendanube** | `Tienda online > Páginas` | Páginas de contenido; prearmadas incluyen política de devolución | Texto libre, HTML y generación con IA (planes pagos) | No documenta casilla nativa; enlaces en menú/pie | Sin versionado ni evidencia documentada | Por tienda |
| **WooCommerce** | Páginas de WordPress + ajustes | Términos y privacidad; el resto son páginas libres | Manual; plugins/generadores externos | Checkout clásico: casilla obligatoria. Checkout por bloques: bloque T&C con “Require checkbox” | Sin versionado nativo; plugins añaden registro | Por instalación WordPress |
| **Wix** | `Checkout Settings > Policies` | Políticas predefinidas + política personalizada | Texto libre; sin generador propio documentado | Enlaces en pie del checkout + casilla opcional; puede venir marcada por defecto | Sin versionado ni evidencia documentada | Por sitio |
| **Squarespace** | `Commerce > Checkout > Store policies` | Solo devoluciones, términos y privacidad | Texto libre; generadores externos | Enlaces en “Review & Purchase”; sin casilla nativa; formulario personalizado puede añadir checkbox sin enlaces | Sin versionado | Por sitio |
| **BigCommerce** | `Settings > Checkout` y por storefront | Términos (enlace o texto) + consentimiento de privacidad | Texto libre | Casilla obligatoria de T&C; privacidad `none` / `standard` / `express` | Configuración por API; sin historial de versiones documentado | **Sí: checkout por storefront** |
| **Ecwid** | `Settings > Legal` | Términos, privacidad, envíos/pagos, devoluciones, “About us” | Texto libre; páginas renombrables | Casilla “Require consent to terms and conditions” con enlaces en popup | Sin versionado | Por tienda |
| **Jumpseller** | `Pages > Legal` | Términos, reembolso, privacidad | Plantillas integradas editables/traducibles | Campo personalizado tipo checkbox obligatorio con enlace | Sin versionado | Por tienda |

*“No documentado” significa que la fuente consultada no lo confirma ni lo descarta.*

---

## 3. Shopify

### Takeaway

Shopify es el caso más completo en **ciclo de vida del documento**: siete tipos de política, generación automática vinculada a los ajustes de la tienda, edición manual, historial/exportación y URLs estables. Pero no convierte la aceptación en evidencia nativa por orden: la casilla obligatoria se resuelve con app, código de tema o extensión de checkout.

### Cited Findings

- Shopify permite gestionar: **return policy, privacy policy, terms of service, shipping policy, legal notice, contact information y subscription policy** — [Adding store policies](https://help.shopify.com/en/manual/checkout-settings/refund-privacy-tos).
- Para las políticas soportadas se puede usar **automated store policies**: el contenido se genera con datos de la configuración y se actualiza cuando cambian los ajustes; la automatización se gestiona por separado para devoluciones, términos, envíos y contacto — [Adding store policies](https://help.shopify.com/en/manual/checkout-settings/refund-privacy-tos).
- La privacidad tiene ajustes automáticos propios; en tiendas nuevas vienen activados por defecto. Shopify guarda el historial de privacidad **2 años** y permite exportar versiones pasadas de devoluciones, términos, envíos, contacto y aviso legal — [Configuring customer privacy settings](https://help.shopify.com/en/manual/privacy-and-security/privacy/customer-privacy-settings/privacy-settings); [Adding store policies](https://help.shopify.com/en/manual/checkout-settings/refund-privacy-tos).
- Las políticas se enlazan automáticamente en el **pie del checkout**; la de devoluciones también en la revisión de la orden y la de envíos en la ficha de producto y el carrito. Se pueden añadir a menús y existen URLs directas (`/policies/refund-policy`, `/policies/privacy-policy`, `/policies/terms-of-service`, `/policies/shipping-policy`, `/policies/subscription-policy`) — [Adding store policies](https://help.shopify.com/en/manual/checkout-settings/refund-privacy-tos).
- Shopify ofrece un **generador gratuito** de privacidad, devoluciones y términos; el propio texto advierte que la plantilla no es asesoría legal — [Terms and Conditions Generator](https://www.shopify.com/tools/policy-generator/terms-and-conditions); [Privacy Policy Generator](https://www.shopify.com/tools/policy-generator).
- No hay una casilla nativa de aceptación de T&C documentada como ajuste estándar del admin. La comunidad oficial remite a apps, al código del carrito o a la personalización del checkout (Plus); para checkout extensible, Shopify documenta el componente `s-checkbox` con `required` y mensaje de error — [Community: agreement checkbox](https://community.shopify.com/t/how-can-i-add-an-agreement-checkbox-to-my-checkout-page/120317); [Checkout UI extensions: checkbox](https://shopify.dev/docs/api/checkout-ui-extensions/latest/web-components/forms/checkbox).
- Las apps de T&C venden explícitamente el registro de **fecha/hora y versión** del consentimiento en la orden, lo que confirma que no es una capacidad nativa — [Checkbox Assistant](https://apps.shopify.com/checkbox-assistant); [TermCheck Pro](https://apps.shopify.com/termcheck-pro).
- La capa de normas de plataforma está en la **Acceptable Use Policy**: el comerciante es responsable de cumplir la ley, no puede usar Shopify para actividades ilegales, no puede romper el “contrato social del comercio” y puede recibir acciones a nivel de cuenta — [Shopify AUP](https://www.shopify.com/legal/aup).

### Inferences

- Shopify optimiza la **publicación** y la **actualización** del documento, no la **prueba** de aceptación. Para una tienda que necesita defensa probatoria, la casilla es un complemento, no el sistema.
- El modelo de políticas automáticas es trasladable a SalePilot: campos estructurados (NIT, dirección, plazos, régimen tributario) alimentan el texto y reducen el error de dejar placeholders.
- El historial de Shopify es de **contenido**, no de **consentimiento**: sirve para demostrar qué decía la política en una fecha, no qué aceptó un comprador concreto.

### Gaps

- No se verificó si Shopify permite una casilla nativa de T&C en todos los planes y países; la evidencia apunta a que no es un ajuste estándar.
- No se verificó el comportamiento de las políticas automáticas en tiendas multi-idioma/multi-mercado.

---

## 4. Tiendanube (Nuvemshop)

### Takeaway

Tiendanube trata los documentos legales como **páginas de contenido**: simples, editables y visibles en menú/pie, con páginas prearmadas (incluida la política de devolución) y generación de texto con IA en planes pagos. No tiene un módulo dedicado de “políticas” ni documenta una casilla nativa de aceptación en el checkout: el patrón es contenido + enlace.

### Cited Findings

- Las páginas de contenido son secciones de la tienda para “Términos y condiciones”, “Políticas de devolución y cambios”, “Políticas de privacidad”, “Quiénes somos”, etc.; se muestran en el menú o footer — [Página de contenido en Tiendanube](https://ayuda.tiendanube.com/es_ES/123233-paginas/como-crear-una-pagina-de-contenido).
- La tienda admite **hasta 1.000 páginas de contenido**; hay páginas prearmadas (Quiénes somos, Cómo comprar, **Política de Devolución**, Preguntas frecuentes, Guía de talles) y páginas en blanco; se puede editar HTML, añadir PDF, imágenes, video, tabla y SEO — [Página de contenido en Tiendanube](https://ayuda.tiendanube.com/es_ES/123233-paginas/como-crear-una-pagina-de-contenido).
- La generación con IA (“Generar con IA”) está disponible **solo en planes pagos** y produce título/descripción SEO; el contenido se puede editar después — [Página de contenido en Tiendanube](https://ayuda.tiendanube.com/es_ES/123233-paginas/como-crear-una-pagina-de-contenido).
- Las opciones del checkout documentadas incluyen colores, restricción de compras, teléfono/documento, notas, campos personalizados, mensaje de confirmación, factura A y snippets (plan Evolución). **No aparece una opción nativa de “aceptar términos y condiciones”** — [Opciones del checkout](https://ayuda.tiendanube.com/123367-opciones-del-checkout).
- Tiendanube se define como infraestructura tecnológica: el comerciante es responsable de la operación de su tienda, incluyendo stock, entregas y atención. El incumplimiento de los T&C de la plataforma puede generar advertencias, suspensión temporal o cancelación definitiva — [Términos y Condiciones de Tiendanube](https://www.tiendanube.com/co/terminos-de-uso); [Nuvemshop T&C](https://www.nuvemshop.com.br/termos-de-uso).
- Nuvemshop lo dice de forma explícita: “cada tienda es administrada de forma independiente por su respectivo lojista, que define sus propias políticas de ventas, entregas, trocas y atención al cliente” — [Nuvemshop T&C](https://www.nuvemshop.com.br/termos-de-uso).

### Inferences

- Tiendanube es el ejemplo del **mínimo viable**: el comerciante escribe y publica, pero no hay plantilla legal guiada por país, control de vigencia ni evidencia de aceptación.
- La página prearmada de devoluciones y la IA reducen el esfuerzo de redacción, pero no garantizan que el texto cumpla los mínimos legales de cada país.
- Para SalePilot, Tiendanube confirma que el comerciante pequeño valora “una página donde pegar el texto”; el diferencial no es darle un editor, sino darle el documento correcto y la prueba.

### Gaps

- No se encontró documentación oficial sobre una casilla de aceptación en el checkout de Tiendanube; no se pudo verificar si apps de terceros o planes avanzados la ofrecen.
- No se verificó si las páginas de contenido tienen historial de versiones o fecha de vigencia.

---

## 5. WooCommerce

### Takeaway

WooCommerce separa **página de T&C** y **página de privacidad**, y ofrece una casilla obligatoria en el checkout clásico. En el checkout por bloques, el bloque de T&C permite activar “Require checkbox”, pero el mensaje por defecto (“By proceeding with your purchase you agree…”) puede mostrarse sin casilla. No hay versionado ni registro nativo; eso queda en plugins.

### Cited Findings

- En `WooCommerce > Settings > Advanced > Page setup` se asigna la página de **Terms and conditions**; la de privacidad se configura en `Accounts and Privacy` — [Advanced settings](https://woocommerce.com/document/configuring-woocommerce-settings/advanced/); [Checkout](https://woocommerce.com/document/woocommerce-customizer/checkout/).
- En el checkout clásico, los T&C se muestran en línea, se expanden al hacer clic y el cliente debe marcar la casilla; **no se puede realizar el pedido sin aceptar** — [Checkout](https://woocommerce.com/document/woocommerce-customizer/checkout/).
- En el checkout por bloques, el bloque **Terms and Conditions** tiene “Require Checkbox” para hacer obligatoria la aceptación; el mensaje por defecto es “By proceeding with your purchase you agree to our Terms and Conditions and Privacy Policy”, con enlaces a las páginas configuradas — [Checkout block](https://woocommerce.com/document/woocommerce-store-editing/customizing-cart-and-checkout/checkout-block/); [Advanced settings](https://woocommerce.com/document/configuring-woocommerce-settings/advanced/).
- La extensión **Additional Terms Pro** permite checkboxes en carrito, checkout o ambos, posición, texto, casilla premarcada y condiciones; **Terms & Conditions Tracker** añade un registro de consentimiento — [Additional Terms Pro](https://woocommerce.com/document/additional-terms/); [Terms & Conditions Tracker](https://woocommerce.com/document/terms-conditions-tracker).

### Inferences

- WooCommerce da la mecánica de aceptación, pero no la política: el comerciante debe crear, redactar y mantener el documento.
- La diferencia clásico/bloques es relevante para UX: en bloques el mensaje puede leerse como aceptación implícita si no se activa la casilla.
- El registro de consentimiento es de plugin, no de núcleo.

### Gaps

- No se verificó si el bloque de T&C guarda versión del documento o solo el booleano de aceptación.

---

## 6. Wix

### Takeaway

Wix integra las políticas en la configuración del checkout y permite una casilla de aceptación opcional, incluso **premarcada por defecto**. Las políticas personalizadas se muestran como enlaces, pero **no** aparecen junto a la casilla. Es el caso más claro de “comodidad” sin garantía de consentimiento libre.

### Cited Findings

- En `Checkout Settings > Policies` se seleccionan las políticas a crear, se escribe el texto y se muestran como enlaces en el pie del checkout; se puede añadir una **política personalizada** (ej. envíos), que no aparece junto a la casilla — [Customizing the checkout page](https://support.wix.com/en/article/customizing-the-checkout-page).
- La **Policy agreement checkbox** es opcional; se puede configurar “Checked by default: Selected / Deselected”. Si se selecciona, el cliente ya no tiene que marcar nada — [Customizing the checkout page](https://support.wix.com/en/article/customizing-the-checkout-page).
- Las políticas también se pueden mostrar en el footer del sitio; la configuración es la misma — [Adding policies, terms & conditions to your site's footer](https://support.wix.com/en/article/wix-stores-adding-store-policies-terms-conditions-to-your-sites-footer).
- Wix Payments recomienda T&C, privacidad, devoluciones/cancelaciones y envíos, y sugiere “click to accept”, checkbox u otro acknowledgement — [Wix Payments: business ready](https://support.wix.com/en/article/wix-payments-ensuring-your-business-is-ready-for-sales).

### Inferences

- La casilla premarcada resuelve conversión, pero es débil como consentimiento informado; para SalePilot conviene dejarla **desmarcada** y bloquear la orden.
- Que la política personalizada no aparezca junto a la casilla obliga a decidir qué documentos entran en el consentimiento y cuáles son solo informativos.
- Wix no ofrece generación legal guiada; el valor está en la ubicación, no en el contenido.

### Gaps

- No se verificó si Wix guarda evidencia (fecha, versión, orden) de la casilla.

---

## 7. Squarespace

### Takeaway

Squarespace ofrece un módulo muy acotado: solo tres políticas (devoluciones, términos y privacidad), mostradas como enlaces en el paso “Review & Purchase” y abiertas en popup. **No hay casilla obligatoria nativa**; el formulario personalizado del checkout puede añadir un checkbox, pero sin enlaces. La evidencia y el versionado quedan fuera.

### Cited Findings

- En `Commerce > Checkout > Store policies` se añaden y formatean **Return Policy, Terms of Service y Privacy Policy**; al completarlas, el checkout muestra enlaces que abren las políticas en una ventana emergente — [Customizing your checkout experience](https://support.squarespace.com/hc/en-us/articles/360002111987-Customizing-your-checkout-experience).
- Las políticas se muestran en el paso **Review & Purchase** — [TermsFeed: Squarespace checkout policies](https://www.termsfeed.com/videos/squarespace-add-legal-policies-checkout-page).
- No hay una casilla de aceptación nativa. Se puede añadir un **Custom Checkout Form** con un campo obligatorio, pero el formulario no admite enlaces HTML; la comunidad oficial confirma ambas limitaciones — [Creating a custom checkout form](https://support.squarespace.com/hc/en-us/articles/206540907-Creating-a-custom-checkout-form); [Forum: required T&C acceptance](https://forum.squarespace.com/topic/168839-required-terms-conditions-acceptance); [Forum: hyperlinked policy checkbox](https://forum.squarespace.com/topic/224985-hyperlinked-store-policy-checkbox-at-checkout).
- Squarespace no tiene generador legal propio; las guías de terceros muestran cómo pegar el texto de Termly/TermsFeed en los campos — [TermsFeed](https://www.termsfeed.com/videos/squarespace-add-legal-policies-checkout-page).

### Inferences

- Squarespace prioriza no tocar el checkout por seguridad; eso deja un hueco de cumplimiento para quien necesita consentimiento explícito.
- Para SalePilot, el caso muestra que “enlace en el paso final” no equivale a “aceptación”: hace falta una casilla y un registro.

### Gaps

- No se verificó si Squarespace conserva una copia de la política vigente al momento de la compra.

---

## 8. BigCommerce

### Takeaway

BigCommerce es el modelo más cercano a una plataforma **multi-tienda**: el checkout se configura a nivel de tienda y se puede sobrescribir por **storefront**. Distingue el consentimiento de privacidad (`none`, `standard`, `express`) del aceptar términos (`link` o `textarea`) y expone ambos por API. Es la referencia más útil para la arquitectura de SalePilot si aspira a varias tiendas o mercados.

### Cited Findings

- `Settings > Checkout` permite elegir el tipo de checkout, el consentimiento de privacidad del invitado y los términos y condiciones — [Optimized One-Page Checkout](https://support.bigcommerce.com/s/article/Optimized-Single-Page-Checkout).
- Privacidad del invitado: **no consentimiento**, **checkbox manual** (recomendado para GDPR) o **consentimiento automático al introducir el email** — [Optimized One-Page Checkout](https://support.bigcommerce.com/s/article/Optimized-Single-Page-Checkout).
- T&C: “Require customers to accept terms and conditions” muestra un checkbox obligatorio “Yes, I agree with the terms and conditions”; el contenido puede ser un **popup con texto** o un **enlace a una página** — [Optimized One-Page Checkout](https://support.bigcommerce.com/s/article/Optimized-Single-Page-Checkout).
- La API de checkout settings expone `policy_consent` (`none`, `standard`, `express`), `is_order_terms_and_conditions_enabled`, `order_terms_and_conditions_type` (`link` o `textarea`), la URL y el texto — [Get Checkout Settings](https://docs.bigcommerce.com/developer/api-reference/rest/admin/management/checkouts/settings/get-checkout-settings).
- Varias checkout settings se pueden configurar **por storefront**: en Channel Manager se elige el storefront, se desmarca “Use global” y se ajustan los valores regionales — [Checkout and Orders on Multi-Storefront](https://support.bigcommerce.com/s/article/Checkout-and-Orders-on-Multi-Storefront).

### Inferences

- La separación `policy_consent` vs `terms_and_conditions` es una buena idea de modelo de datos: privacidad y contrato de compra no son lo mismo y pueden requerir mecanismos distintos.
- El override por storefront evita que una regla de un país se aplique a todas las tiendas; es el patrón que SalePilot debería copiar si crece a varios mercados.
- BigCommerce tampoco documenta un historial de versiones del documento; la configuración es el estado actual, no la memoria.

### Gaps

- No se verificó si el checkbox de T&C guarda fecha/versión en la orden.

---

## 9. Ecwid

### Takeaway

Ecwid tiene el módulo de páginas legales más “listo para usar” entre las plataformas pequeñas: cinco tipos de página, enlaces automáticos y una casilla única que lista todas las políticas. Es simple y claro, pero sin generación guiada ni versionado.

### Cited Findings

- `Settings > Legal` permite crear **Terms & Conditions, Privacy Policy, Shipping & Payment Info, Return Policy y About Us**; se pueden renombrar para otros documentos — [Legal pages in your Ecwid store](https://support.ecwid.com/hc/en-us/articles/207101219-Legal-pages-in-your-Ecwid-store).
- La opción **Require consent to terms and conditions at checkout** muestra una casilla con todas las páginas legales listadas; cada enlace abre el texto en un popup — [Legal pages](https://support.ecwid.com/hc/en-us/articles/207101219-Legal-pages-in-your-Ecwid-store); [Editing checkout form options](https://support.ecwid.com/hc/en-us/articles/4631048029468-Editing-checkout-form-options-in-Ecwid).
- Las páginas se pueden desactivar sin borrarlas; los enlaces aparecen al pie del Instant Site y tienen URLs propias (`/pages/privacy-policy`, etc.) — [Legal pages](https://support.ecwid.com/hc/en-us/articles/207101219-Legal-pages-in-your-Ecwid-store).
- Ecwid recomienda la casilla para GDPR y considera que, si no se puede pedir sin aceptar, la orden es la confirmación del consentimiento — [GDPR and Ecwid stores](https://support.ecwid.com/hc/en-us/articles/360000608449-General-Data-Protection-Regulation-GDPR-and-Ecwid-stores).

### Inferences

- La casilla única que agrupa todas las políticas es cómoda, pero mezcla consentimientos de distinta naturaleza (contrato, privacidad, cookies). Para Colombia conviene separar al menos la autorización de datos.
- El modelo de “páginas legales” con tipos predefinidos es fácil de trasladar a un panel de tienda.

### Gaps

- No se verificó si Ecwid registra la versión aceptada o solo el hecho de la compra.

---

## 10. Jumpseller

### Takeaway

Jumpseller ofrece tres plantillas legales integradas (términos, reembolso, privacidad), editables y traducibles, y resuelve la aceptación con un **campo personalizado de checkout tipo checkbox obligatorio** que puede llevar un enlace. Es el ejemplo de “plantilla + campo manual”: funcional, pero sin ciclo de vida.

### Cited Findings

- `Pages > Legal` ofrece plantillas para **Terms and Conditions, Refund Policy y Privacy Policy**; se editan en un cuadro de texto, se pueden traducir y se añaden a un menú (normalmente el footer) — [Adding Legal Pages](https://es.jumpseller.com/support/legal-pages).
- Para insertar las políticas en el checkout: copiar el permalink, ir a `Settings > Checkout > Form > Custom Fields`, añadir un campo **Checkbox (mandatory for acceptance)**, elegir la ubicación e insertar el enlace en la etiqueta — [Create and manage Pages](https://jumpseller.com/support/pages/).
- Las plantillas no sustituyen asesoría legal; la plataforma recomienda adaptarlas a la normativa del país o reemplazarlas por documentos propios — [Adding Legal Pages](https://es.jumpseller.com/support/legal-pages).

### Inferences

- El campo personalizado obligatorio es la solución más directa para un SaaS pequeño; el costo es que la evidencia queda en el formulario, no en un registro legal.
- La traducción manual de plantillas es una señal de que el multidioma no está resuelto de forma nativa para documentos legales.

### Gaps

- No se verificó si Jumpseller guarda el valor del checkbox en la orden ni si permite una casilla distinta por idioma/mercado.

---

## 11. Síntesis para SalePilot

1. **La industria converge en contenido + enlace + casilla, pero no en evidencia.** Solo Shopify (historial de políticas), Etsy (copia de políticas en el recibo) y algunos plugins de WooCommerce/Shopify se acercan a la prueba de aceptación.
2. **La generación automática es un diferenciador de Shopify**, pero está atada a la configuración de la tienda y a textos en inglés; en LATAM no resuelve la normativa local.
3. **El multi-storefront de BigCommerce** es la referencia arquitectónica: políticas y consentimiento por tienda/mercado, no solo por plataforma.
4. **Tiendanube, Wix, Squarespace y Jumpseller** demuestran que el comerciante pequeño acepta escribir el texto; lo que no acepta es que le bloqueen la venta. La casilla debe ser clara, no un laberinto.
5. **La capa de normas de plataforma** (AUP, productos prohibidos, enforcement) está separada de los documentos de la tienda en Shopify, Amazon y Tiendanube; mezclarlas confunde al comerciante y diluye la responsabilidad.

---

## 12. Fuentes consultadas

- Shopify: [Adding store policies](https://help.shopify.com/en/manual/checkout-settings/refund-privacy-tos), [Privacy settings](https://help.shopify.com/en/manual/privacy-and-security/privacy/customer-privacy-settings/privacy-settings), [Policy generator](https://www.shopify.com/tools/policy-generator), [AUP](https://www.shopify.com/legal/aup), [Checkout UI checkbox](https://shopify.dev/docs/api/checkout-ui-extensions/latest/web-components/forms/checkbox).
- Tiendanube: [Página de contenido](https://ayuda.tiendanube.com/es_ES/123233-paginas/como-crear-una-pagina-de-contenido), [Opciones del checkout](https://ayuda.tiendanube.com/123367-opciones-del-checkout), [T&C Colombia](https://www.tiendanube.com/co/terminos-de-uso).
- Nuvemshop: [Términos de uso](https://www.nuvemshop.com.br/termos-de-uso).
- WooCommerce: [Checkout](https://woocommerce.com/document/woocommerce-customizer/checkout/), [Advanced settings](https://woocommerce.com/document/configuring-woocommerce-settings/advanced/), [Checkout block](https://woocommerce.com/document/woocommerce-store-editing/customizing-cart-and-checkout/checkout-block/), [Additional Terms Pro](https://woocommerce.com/document/additional-terms/).
- Wix: [Customizing checkout](https://support.wix.com/en/article/customizing-the-checkout-page), [Footer policies](https://support.wix.com/en/article/wix-stores-adding-store-policies-terms-conditions-to-your-sites-footer).
- Squarespace: [Checkout](https://support.squarespace.com/hc/en-us/articles/360002111987-Customizing-your-checkout-experience), [Custom checkout form](https://support.squarespace.com/hc/en-us/articles/206540907-Creating-a-custom-checkout-form).
- BigCommerce: [Optimized One-Page Checkout](https://support.bigcommerce.com/s/article/Optimized-Single-Page-Checkout), [Checkout settings API](https://docs.bigcommerce.com/developer/api-reference/rest/admin/management/checkouts/settings/get-checkout-settings), [Multi-storefront](https://support.bigcommerce.com/s/article/Checkout-and-Orders-on-Multi-Storefront).
- Ecwid: [Legal pages](https://support.ecwid.com/hc/en-us/articles/207101219-Legal-pages-in-your-Ecwid-store), [GDPR](https://support.ecwid.com/hc/en-us/articles/360000608449-General-Data-Protection-Regulation-GDPR-and-Ecwid-stores).
- Jumpseller: [Legal pages](https://es.jumpseller.com/support/legal-pages), [Pages](https://jumpseller.com/support/pages/).
