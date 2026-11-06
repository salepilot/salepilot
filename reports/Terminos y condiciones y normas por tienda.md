# Términos y condiciones y normas por tienda

**Cómo lo resuelven Shopify, Tiendanube, WooCommerce, Wix, Squarespace, BigCommerce, Ecwid, Jumpseller, Amazon, Mercado Libre, Etsy y eBay**

*Investigación web con fuentes oficiales. Consulta: 5 de noviembre de 2026. Este informe no es asesoría legal.*

---

## Tesis

Las plataformas de comercio no compiten por “tener los términos y condiciones más largos”. Compiten por resolver tres capas distintas:

1. **Las normas de la plataforma:** qué puede y qué no puede hacer el comerciante, con qué consecuencias.
2. **Los documentos de cada tienda:** términos de compra, privacidad, envíos, devoluciones, retracto, reversión, garantía y PQR.
3. **La evidencia:** qué documento vio el comprador, qué versión aceptó, cuándo y en qué orden.

La mayoría resuelve bien la primera y la segunda como **contenido**. Muy pocas resuelven la tercera como **prueba verificable**. Ahí está el espacio real para SalePilot: no hace falta otro editor de texto legal; hace falta un ciclo de vida documental por tienda, con aceptación trazable.

---

## 1. Las tres capas, en la práctica

| Capa | Quién la redacta | Dónde se acepta | Qué la hace confiable |
|---|---|---|---|
| Normas de plataforma (B2B) | SalePilot / marketplace | Registro del comerciante | Versión, fecha, aceptación y enforcement |
| Documentos de tienda (B2C) | Comerciante, con plantilla y revisión | Checkout y página pública | Contenido completo, vigencia, enlace visible |
| Evidencia | La plataforma | Orden y correo de confirmación | Documento + versión + timestamp + orden |

El error más común es tratar las tres como una sola: se publica un texto en el footer y se asume que eso “cubre” la aceptación. No la cubre. La ley colombiana, por ejemplo, exige prueba de la aceptación de las condiciones generales en contratos a distancia ([Ley 1480, art. 48](https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=44306)).

---

## 2. Plataformas SaaS: del editor de texto al ciclo de vida

### 2.1 Comparación

| Plataforma | Modelo | Documentos | Generación | Aceptación | Evidencia / versionado |
|---|---|---|---|---|---|
| **Shopify** | Módulo `Settings > Policies` | 7 tipos: devoluciones, privacidad, términos, envíos, aviso legal, contacto, suscripciones | Plantillas + **políticas automáticas** + generador gratuito | Enlaces en checkout; casilla vía app/extensión | Historial/exportación; privacidad 2 años; sin consentimiento por orden nativo |
| **Tiendanube** | Páginas de contenido | Páginas libres; prearmadas incluyen devoluciones | Texto/HTML + IA en planes pagos | Enlaces en menú/pie; sin casilla nativa documentada | Sin versionado |
| **WooCommerce** | Páginas WordPress + ajustes | Términos y privacidad; resto libre | Manual / plugins | Checkbox obligatorio (clásico); bloque T&C con “Require checkbox” | Sin registro nativo; plugins |
| **Wix** | `Checkout Settings > Policies` | Predefinidas + personalizada | Texto libre | Casilla opcional, puede estar premarcada | Sin versionado |
| **Squarespace** | `Commerce > Checkout > Store policies` | Solo devoluciones, términos, privacidad | Texto libre / generadores externos | Enlaces en “Review & Purchase”; sin casilla nativa | Sin versionado |
| **BigCommerce** | `Settings > Checkout` + por storefront | Términos (link o texto) + privacidad | Texto libre | Casilla obligatoria; privacidad `none/standard/express` | Configuración por API; sin historial |
| **Ecwid** | `Settings > Legal` | 5 tipos de página legal | Texto libre | Casilla única con enlaces | Sin versionado |
| **Jumpseller** | `Pages > Legal` | 3 plantillas: términos, reembolso, privacidad | Plantillas editables/traducibles | Checkbox obligatorio con enlace | Sin versionado |

### 2.2 Lo que cada modelo enseña

**Shopify: el ciclo de vida.** Es la plataforma que más lejos lleva la **actualización** del documento. Las políticas automáticas usan los datos de la tienda (nombre, dirección, plazos, zonas de envío) y se actualizan cuando cambia la configuración. Además, permite exportar versiones pasadas y guarda el historial de privacidad durante dos años ([Adding store policies](https://help.shopify.com/en/manual/checkout-settings/refund-privacy-tos); [Privacy settings](https://help.shopify.com/en/manual/privacy-and-security/privacy/customer-privacy-settings/privacy-settings)).

Pero Shopify no resuelve la evidencia por orden: la casilla de T&C se añade con app o extensión de checkout, y las apps venden explícitamente el “timestamp + versión” como valor agregado ([Checkbox Assistant](https://apps.shopify.com/checkbox-assistant)). Es una señal clara: **publicar no es probar**.

**Tiendanube: el mínimo viable.** El comerciante crea una página de contenido, la pone en el menú o en el pie y listo. Hay páginas prearmadas —incluida la política de devolución— y generación con IA en planes pagos ([Página de contenido](https://ayuda.tiendanube.com/es_ES/123233-paginas/como-crear-una-pagina-de-contenido)). Las opciones del checkout documentadas no incluyen una casilla nativa de aceptación ([Opciones del checkout](https://ayuda.tiendanube.com/123367-opciones-del-checkout)).

Es el modelo que más se parece a lo que hace un comerciante pequeño hoy: escribir, pegar y enlazar. SalePilot no debería competir por tener “más campos”, sino por evitar que ese texto esté incompleto o desactualizado.

**WooCommerce y Jumpseller: la mecánica de la casilla.** WooCommerce tiene la casilla obligatoria en el checkout clásico y un bloque de T&C con “Require checkbox” en el checkout por bloques ([Checkout](https://woocommerce.com/document/woocommerce-customizer/checkout/); [Checkout block](https://woocommerce.com/document/woocommerce-store-editing/customizing-cart-and-checkout/checkout-block/)). Jumpseller resuelve lo mismo con un campo personalizado obligatorio que puede llevar un enlace ([Pages](https://jumpseller.com/support/pages/)). Son buenas pruebas de que la casilla no necesita ser un módulo complejo: necesita estar **antes del botón de pago** y **bloquear la orden**.

**Wix: la trampa de la casilla premarcada.** Wix permite elegir si la casilla viene marcada o desmarcada por defecto ([Customizing checkout](https://support.wix.com/en/article/customizing-the-checkout-page)). Es cómodo para convertir, pero débil como consentimiento informado. Para SalePilot, la decisión correcta es **desmarcada por defecto** y bloqueo de la orden, no una casilla que el comprador puede ignorar.

**Squarespace: el enlace no es aceptación.** Muestra las políticas en el paso “Review & Purchase” y las abre en popup, pero no tiene casilla nativa; el formulario personalizado permite un checkbox obligatorio, aunque sin enlaces ([Checkout](https://support.squarespace.com/hc/en-us/articles/360002111987-Customizing-your-checkout-experience); [Custom checkout form](https://support.squarespace.com/hc/en-us/articles/206540907-Creating-a-custom-checkout-form)). Es el ejemplo perfecto de por qué “enlace visible” y “aceptación” son requisitos distintos.

**BigCommerce: el modelo multi-tienda.** Permite configurar el checkout a nivel de tienda y **sobrescribirlo por storefront**, con consentimiento de privacidad `none/standard/express` y T&C con enlace o texto ([Optimized One-Page Checkout](https://support.bigcommerce.com/s/article/Optimized-Single-Page-Checkout); [Checkout settings API](https://docs.bigcommerce.com/developer/api-reference/rest/admin/management/checkouts/settings/get-checkout-settings); [Multi-storefront](https://support.bigcommerce.com/s/article/Checkout-and-Orders-on-Multi-Storefront)). Es la referencia arquitectónica si SalePilot crece a varios países o varias tiendas por cuenta.

**Ecwid: la casilla única.** Agrupa términos, privacidad, envíos/pagos, devoluciones y “about us” en una sola casilla con enlaces en popup ([Legal pages](https://support.ecwid.com/hc/en-us/articles/207101219-Legal-pages-in-your-Ecwid-store)). Es simple, pero mezcla consentimientos de naturaleza distinta.

---

## 3. Marketplaces: el contrato es de la plataforma

| Marketplace | Contrato de compra | Políticas del vendedor | Normas |
|---|---|---|---|
| **Amazon** | Conditions of Use | No publica T&C propias; adhiere al Seller Code of Conduct | Código de conducta, productos restringidos, suspensión |
| **Mercado Libre** | T&C generales + anexos | Condiciones de la publicación dentro de las reglas | T&C, reglas de uso, suspensión |
| **Etsy** | Términos de Etsy | Devoluciones por listing, cancelaciones, privacidad, seller details | House Rules / Seller Policy |
| **eBay** | User Agreement | Payment, fulfillment y return policies | Selling policies, seller standards |

**Amazon** no pide al vendedor un T&C de tienda: el comprador contrata bajo las Conditions of Use y el vendedor acepta un código de conducta con consecuencias claras —cancelación de listings, suspensión, retención de pagos— ([Conditions of Use](https://www.amazon.com/gp/help/customer/display.html?nodeId=GLSBYFE9MGKKQXXM); [Seller Code of Conduct](https://sellercentral.amazon.com/gp/help/external/G1801?locale=en-US)). **Mercado Libre** opera igual: el vendedor acepta T&C, anexos y privacidad, y responde por producto, legalidad y garantía; “Mi página” es una tienda dentro del ecosistema, no un contrato independiente ([T&C](https://www.mercadolibre.com.mx/ayuda/terminos-y-condiciones-uso-del-sitio_2090); [Marketplace terms](https://global-selling.mercadolibre.com/help/27765)).

**Etsy** es el marketplace que más se acerca a “políticas por tienda”: el vendedor configura devoluciones, cancelaciones y privacidad, y Etsy guarda una **copia de las políticas vigentes en el recibo** de compra ([Shop policies](https://help.etsy.com/hc/en-us/articles/115014372467-How-to-Set-Up-Your-Shop-Policies)). Es el mejor patrón de evidencia pasiva que aparece en esta investigación.

**eBay** separa las políticas operativas (payment, fulfillment, return) del contrato marco, y exige un conjunto por marketplace ([Business policies](https://www.ebay.com/help/policies/business-policy/business-policies?id=4212)). Es una lección de multi-mercado: la misma tienda puede necesitar políticas distintas según el país.

**Conclusión:** en un marketplace, “términos por tienda” significa **parámetros dentro de un contrato marco**. En un SaaS de tiendas, significa **documentos jurídicos propios del comerciante**. SalePilot está en el segundo caso y debe asumir esa diferencia de forma explícita.

---

## 4. El estándar que emerge: siete piezas

1. **Perfil legal estructurado.** Nombre/razón social, NIT, dirección, teléfono, correo, régimen tributario, plazos y canales de PQR. Sin esto, cualquier plantilla nace con placeholders.
2. **Biblioteca de documentos por país.** No un texto único: un conjunto mínimo (Colombia: 8 documentos) con variables y cláusulas obligatorias.
3. **Página pública canónica.** HTML accesible, URL estable, fecha de vigencia, versión imprimible/descargable, enlace desde footer y checkout.
4. **Consentimiento explícito en checkout.** Casilla desmarcada, texto claro, enlaces a los documentos y bloqueo de la orden si no se acepta.
5. **Evidencia por orden.** Documento, versión, timestamp, orden, canal y usuario; copia en el correo de confirmación.
6. **Ciclo de vida.** Borrador, revisión, publicación, historial, cambios materiales y reaceptación.
7. **Normas separadas del contrato.** AUP de la plataforma, productos prohibidos, enforcement y apelación; no mezclarlas con el T&C de la tienda.

---

## 5. Colombia: lo que no es opcional

La Ley 1480 de 2011, modificada por la Ley 2439 de 2024, fija el estándar mínimo. Para una tienda colombiana, el checkout y la página de políticas deben cubrir:

| Requisito | Fuente | Implementación |
|---|---|---|
| Identidad y NIT del vendedor | Ley 1480, art. 50(a) | Perfil legal + footer + T&C + factura |
| Información cierta del producto | Ley 1480, art. 50(b) | Ficha, precio, impuestos, restricciones |
| Medios de pago y tiempo de entrega | Ley 1480, art. 50(c) | Checkout y política de envíos |
| Derecho de retracto y procedimiento | Ley 1480, art. 47 y 50(c) | Aviso antes de pagar + página + confirmación |
| Condiciones consultables, imprimibles y descargables | Ley 1480, art. 50(e) | HTML + versión imprimible/PDF |
| Resumen del pedido antes de finalizar | Ley 1480, art. 50(e) | Checkout con descripción, precio y envío |
| Prueba de aceptación | Ley 1480, art. 48 | Casilla + timestamp + versión + orden |
| Enlace visible a la SIC | Ley 1480, art. 50, parágrafo; Concepto SIC 25-310342 | Footer y página de PQR |
| Reversión del pago | Decreto 587 de 2016 | Página propia + explicación de causales |
| Autorización de datos | Ley 1581 de 2012; Decreto 1377 de 2013 | Casilla separada, desmarcada, con finalidades |

**Dos datos que cambian el diseño:**

- El retracto sigue siendo de **5 días hábiles** desde la entrega ([Ley 1480, art. 47](https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=44306)).
- El reembolso en comercio electrónico es de máximo **15 días calendario** desde que el consumidor ejerce el derecho y cumple las obligaciones ([Ley 2439 de 2024, art. 3](https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=257116)). La plantilla interna de SalePilot dice 30 días: hay que corregirlo.

---

## 6. SalePilot: lo que ya está y lo que falta

SalePilot ya tiene una base mejor de lo que parece:

- Cuatro políticas con texto propio: **envíos, devoluciones, garantía y retracto** (`policies` en la configuración de tienda).
- Tres enlaces externos: **términos, privacidad y PQR** (`termsUrl`, `privacyUrl`, `pqrChannelUrl`).
- Una **casilla obligatoria de aceptación** en el checkout, desmarcada por defecto (`acceptTerms`), que bloquea la orden.
- Un **perfil legal** con nombre, NIT, dirección, teléfono, correo, régimen tributario, RUT y fecha de revisión.
- Un **generador interno de 8 documentos** (`buildLegalDocuments`) que ya redacta términos, privacidad, envíos, devoluciones, retracto, reversión, garantía y PQR, aunque hoy se usa sobre todo para los mocks.

### Matriz de madurez

| Capacidad | Estado | Comentario |
|---|---|---|
| Perfil legal estructurado | ✅ | Campos y validación existen |
| Cuatro políticas propias | ✅ | Envíos, devoluciones, garantía, retracto |
| Términos y privacidad como páginas propias | ⚠️ | Solo enlaces externos; el generador interno no está conectado al panel |
| Reversión y PQR como páginas propias | ⚠️ | Reversión solo en el generador; PQR solo enlace externo |
| Casilla obligatoria en checkout | ✅ | Desmarcada y con validación |
| Evidencia por orden | ❌ | No se encontró versión/fecha de aceptación en el contrato de orden |
| Versionado de documentos | ❌ | No hay historial ni vigencia por versión |
| Reaceptación por cambio material | ❌ | No existe |
| Plantillas por país | ❌ | El generador es Colombia; no hay selección de jurisdicción |
| Enlace visible a la SIC | ⚠️ | Está en el texto de PQR, no necesariamente como enlace de footer/checkout |
| Descarga/impresión de políticas | ⚠️ | HTML, sin versión imprimible/PDF documentada |
| Normas de plataforma separadas | ⚠️ | Hay documentos legales SaaS, pero no una AUP operativa con enforcement |
| Multi-tienda / multi-mercado | ❌ | La configuración es por tienda, sin herencia ni override |

### Brechas que conviene corregir ya

1. **Plazo de reembolso:** 30 → **15 días calendario** en la plantilla, el borrador y `src/shared/commerce/legal.ts`.
2. **Términos y privacidad:** dejar de depender de una URL externa y renderizarlos como páginas de la tienda, con versión y fecha.
3. **Reversión y PQR:** publicar páginas propias; hoy el comprador no tiene el documento completo en la tienda.
4. **Evidencia:** guardar `policyVersion`, `acceptedAt`, `orderId` y `channel` cuando se marca `acceptTerms`.
5. **Enlace a la SIC:** añadirlo como enlace visible en footer y checkout, no solo mencionarlo en un párrafo.
6. **Descarga:** ofrecer “Imprimir/Descargar PDF” en cada política.
7. **Autorización de datos:** separar la casilla de privacidad de la de T&C si se quiere consentimiento granular.
8. **Inconsistencia menor:** unificar “dos intentos adicionales” vs “tres intentos” de entrega.

---

## 7. Recomendaciones para SalePilot

### P0 — Cumplimiento y confianza

- **Corregir el plazo de reembolso a 15 días calendario** y revisar todas las referencias legales de la plantilla.
- **Publicar los 8 documentos** de la tienda como páginas propias: términos, privacidad, envíos, devoluciones, retracto, reversión, garantía y PQR.
- **Registrar la aceptación** en la orden: documento, versión, fecha/hora, canal, orden y, si aplica, IP.
- **Añadir enlace visible a la SIC** en footer, checkout y página de PQR.
- **Habilitar impresión/descarga** de cada política.

### P1 — Ciclo de vida

- **Versionado inmutable:** cada publicación crea una versión con fecha de vigencia; la orden referencia la versión, no el texto actual.
- **Reaceptación:** si cambia una cláusula material, pedir aceptación de nuevo en el siguiente checkout.
- **Borrador/revisión/publicación:** permiso de publicación solo para owner/admin; fecha de última revisión legal visible.
- **Recordatorios:** aviso anual o cuando cambie la ley; checklist de documentos faltantes.
- **Plantillas por país:** Colombia como base; si se expande, añadir reglas de UE (14 días de retracto), México y Argentina.

### P2 — Diferenciación

- **Copia de políticas en el correo de confirmación** (patrón Etsy): enlace estable a la versión aceptada.
- **Herencia multi-tienda:** una cuenta con varias tiendas puede copiar políticas, pero cada tienda mantiene su versión y su aceptación.
- **Panel de cumplimiento:** porcentaje de tiendas con documentos completos, políticas vencidas, enlaces roto, checkouts sin casilla.
- **AUP y enforcement:** separar las normas de la plataforma (productos prohibidos, suspensión, apelación) del contrato de la tienda; versionarlas y registrarlas al alta del comerciante.
- **Analítica de fricción:** medir cuántos compradores abandonan en la casilla y si el texto es claro; no usar la fricción como excusa para premarcar.

---

## 8. Modelo de datos sugerido

```
StoreLegalProfile
  legalName, tradeName, nit, address, city, department,
  phone, supportEmail, pqrEmail, supportHours,
  taxRegime, rutFile, pqrResponseDays,
  withdrawalDays, refundDays, extraWarrantyDays

PolicyDocument
  id, storeId, key (terms|privacy|shipping|returns|withdrawal|
  paymentReversal|warranty|pqr), country, version,
  status (draft|in_review|published|archived),
  effectiveAt, contentHtml, contentHash,
  templateId, reviewedBy, reviewedAt

PolicyAcceptance
  id, orderId, storeId, documentKey, documentVersion,
  acceptedAt, channel (checkout|account|email),
  userId/contactId, ip, userAgent

PlatformPolicy
  key (terms_saas|privacy_saas|aup|dpa),
  version, effectiveAt, content, acceptedByMerchantAt
```

La clave es que `PolicyAcceptance` apunte a `documentVersion`, no al documento vivo. Así se puede demostrar qué texto leyó el comprador aunque la tienda lo haya cambiado después.

---

## 9. UX: cómo debería verse en el panel

**“Mi tienda > Políticas”** con una lista de 8 documentos y un semáforo:

- **Completo:** texto publicado, fecha de vigencia, enlace público.
- **Incompleto:** falta un campo obligatorio (NIT, dirección, plazo, canal PQR).
- **Vencido:** pasó la fecha de revisión o cambió una norma.
- **Borrador:** editado pero no publicado.

Cada documento tendría:

- Vista previa con el diseño real de la tienda.
- “Insertar plantilla” y “Usar mis datos”.
- Historial de versiones y “Ver diferencias”.
- “Publicar” con confirmación y fecha de vigencia.
- “Imprimir/Descargar PDF”.
- Enlace público copiable.

En el checkout:

- Resumen del pedido antes de pagar.
- Costo y plazo de envío.
- Aviso de retracto con enlace.
- Casilla **desmarcada**: “He leído y acepto los Términos y Condiciones y la Política de Privacidad”.
- Si el documento no está publicado, la tienda no debería poder vender (o debería mostrar un aviso de configuración incompleta).

---

## 10. Riesgos y límites

- **No es asesoría legal.** Las plantillas son un punto de partida; cada tienda debe validar su caso (régimen tributario, categoría, país de destino).
- **No premarcar.** Una casilla premarcada puede convertir una venta en un consentimiento discutible; el patrón correcto es desmarcada + bloqueo.
- **No ocultar los documentos.** El enlace debe ser visible antes y después de la compra; la ley colombiana pide consulta, impresión y descarga.
- **No mezclar contrato y datos.** El consentimiento de compra y la autorización de datos personales tienen finalidades distintas; conviene separarlos.
- **No confundir marketplace con SaaS.** Si SalePilot actúa como portal de contacto, debe declarar su rol de intermediación; si actúa como vendedor, asume las obligaciones del proveedor. La SIC ha advertido sobre la transparencia en la intermediación ([Guía de comercio electrónico](https://www.sic.gov.co/sites/default/files/files/2021/Gu%C3%ADa%20de%20comercio%20electronico%2020-12-2021(1).pdf)).

---

## 11. Fuentes principales

- **Shopify:** [Adding store policies](https://help.shopify.com/en/manual/checkout-settings/refund-privacy-tos) · [Privacy settings](https://help.shopify.com/en/manual/privacy-and-security/privacy/customer-privacy-settings/privacy-settings) · [Policy generator](https://www.shopify.com/tools/policy-generator) · [AUP](https://www.shopify.com/legal/aup)
- **Tiendanube:** [Página de contenido](https://ayuda.tiendanube.com/es_ES/123233-paginas/como-crear-una-pagina-de-contenido) · [Opciones del checkout](https://ayuda.tiendanube.com/123367-opciones-del-checkout) · [T&C Colombia](https://www.tiendanube.com/co/terminos-de-uso)
- **WooCommerce:** [Checkout](https://woocommerce.com/document/woocommerce-customizer/checkout/) · [Checkout block](https://woocommerce.com/document/woocommerce-store-editing/customizing-cart-and-checkout/checkout-block/)
- **Wix:** [Customizing checkout](https://support.wix.com/en/article/customizing-the-checkout-page) · [Footer policies](https://support.wix.com/en/article/wix-stores-adding-store-policies-terms-conditions-to-your-sites-footer)
- **Squarespace:** [Checkout](https://support.squarespace.com/hc/en-us/articles/360002111987-Customizing-your-checkout-experience) · [Custom form](https://support.squarespace.com/hc/en-us/articles/206540907-Creating-a-custom-checkout-form)
- **BigCommerce:** [Checkout](https://support.bigcommerce.com/s/article/Optimized-Single-Page-Checkout) · [API](https://docs.bigcommerce.com/developer/api-reference/rest/admin/management/checkouts/settings/get-checkout-settings) · [Multi-storefront](https://support.bigcommerce.com/s/article/Checkout-and-Orders-on-Multi-Storefront)
- **Ecwid:** [Legal pages](https://support.ecwid.com/hc/en-us/articles/207101219-Legal-pages-in-your-Ecwid-store)
- **Jumpseller:** [Legal pages](https://es.jumpseller.com/support/legal-pages) · [Pages](https://jumpseller.com/support/pages/)
- **Amazon:** [Conditions of Use](https://www.amazon.com/gp/help/customer/display.html?nodeId=GLSBYFE9MGKKQXXM) · [Seller Code of Conduct](https://sellercentral.amazon.com/gp/help/external/G1801?locale=en-US)
- **Mercado Libre:** [T&C](https://www.mercadolibre.com.mx/ayuda/terminos-y-condiciones-uso-del-sitio_2090) · [Marketplace terms](https://global-selling.mercadolibre.com/help/27765)
- **Etsy:** [Shop policies](https://help.etsy.com/hc/en-us/articles/115014372467-How-to-Set-Up-Your-Shop-Policies)
- **eBay:** [Business policies](https://www.ebay.com/help/policies/business-policy/business-policies?id=4212)
- **Colombia:** [Ley 1480](https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=44306) · [Ley 2439](https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=257116) · [Decreto 587](https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=69037) · [Ley 1581](https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=49981) · [Guía SIC](https://www.sic.gov.co/sites/default/files/files/2021/Gu%C3%ADa%20de%20comercio%20electronico%2020-12-2021(1).pdf)

---

*Notas de investigación: `research_notes/terminos-y-politicas-por-tienda/`.*
