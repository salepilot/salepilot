# Términos, políticas y normas por tienda en marketplaces

> Notas de investigación para el informe comparativo de SalePilot. Fuentes primarias: centros de ayuda y páginas legales oficiales. Documentación consultada el **5 de noviembre de 2026**. No es asesoría legal.

**Alcance:** Amazon, Mercado Libre, Etsy y eBay. El contraste con las plataformas SaaS está en `plataformas-saas.md`.

---

## 1. Takeaway

En un marketplace, el comprador contrata bajo **los términos de la plataforma**, no bajo unos términos propios del vendedor. El vendedor configura condiciones **operativas** (envío, devoluciones, cancelaciones, privacidad en Etsy; envío, pago y devoluciones en eBay), pero no publica un contrato de compraventa independiente. Las normas de conducta y el enforcement son globales y el vendedor las acepta al adherirse.

Eso cambia el diseño del producto: en un marketplace, “políticas por tienda” significa **parámetros dentro de un contrato marco**; en un SaaS de tiendas, significa **documentos jurídicos propios de cada comerciante**.

---

## 2. Comparación

| Marketplace | Contrato de compra | Políticas configurables por vendedor | Normas / enforcement | Evidencia |
|---|---|---|---|---|
| **Amazon** | Conditions of Use de Amazon | No publica T&C propias; el vendedor adhiere al Seller Code of Conduct y a las políticas de venta | Código de conducta, productos restringidos, suspensión/cancelación | La plataforma conserva el historial; el vendedor no genera un documento por tienda |
| **Mercado Libre** | Términos y Condiciones generales + anexos | Condiciones de la publicación (garantía, envío, devolución) dentro de las reglas de la plataforma | T&C, reglas de uso, suspensión; el vendedor responde por producto/legalidad/garantía | “Mi página” es una tienda dentro del ecosistema, no un contrato independiente |
| **Etsy** | Términos de Etsy + políticas de la tienda | Returns & exchanges (por listing), cancellations, privacy, seller details; “fixed policies” no editables | House Rules / Seller Policy; Etsy puede intervenir y abrir casos | El recibo incluye una copia de las políticas vigentes al momento de la compra |
| **eBay** | User Agreement + Money Back Guarantee | Business policies: payment, fulfillment, return; múltiples plantillas por tipo | Selling policies, seller standards, restricciones | Las políticas se aplican a los listings; no hay un T&C legal por tienda |

---

## 3. Amazon

### Cited Findings

- Las **Conditions of Use** de Amazon regulan el uso de los servicios y la compra; Amazon puede cambiar el sitio, las políticas y los términos, y el uso posterior implica aceptación — [Amazon Conditions of Use](https://www.amazon.com/gp/help/customer/display.html?nodeId=GLSBYFE9MGKKQXXM).
- El **Seller Code of Conduct** exige información precisa, trato justo, no manipular reseñas, no contactar clientes fuera de Buyer-Seller Messaging, no eludir el proceso de venta y no operar más de una cuenta sin necesidad legítima. Las infracciones pueden provocar cancelación de listings, suspensión o retención de pagos y pérdida de privilegios — [Selling policies and seller code of conduct](https://sellercentral.amazon.com/gp/help/external/G1801?locale=en-US).
- Amazon se presenta como **venue**: no es comprador ni vendedor de los productos de terceros; facilita la transacción — [Amazon Conditions of Use (AE)](https://www.amazon.ae/gp/help/customer/display.html?nodeId=201909000).

### Inference

- El vendedor de Amazon no tiene un “T&C de tienda” porque el contrato es con Amazon. Su capa configurable es la ficha, la garantía y la operación; la capa normativa es el código de conducta.
- Para SalePilot, Amazon es el contraejemplo: si SalePilot fuera marketplace, no debería pedir a cada tienda un T&C propio; si es SaaS de tiendas, sí.

---

## 4. Mercado Libre

### Cited Findings

- Para operar hay que aceptar los **Términos y Condiciones, los anexos y la Declaración de Privacidad**; el incumplimiento puede derivar en advertencia, suspensión, restricción o inhabilitación — [Términos y condiciones (MX)](https://www.mercadolibre.com.mx/ayuda/terminos-y-condiciones-uso-del-sitio_2090).
- El vendedor es responsable por la **existencia, calidad, cantidad, legalidad, garantía, integridad y legitimidad** de los productos que ofrece, y debe mantener indemne a Mercado Libre — [Marketplace terms (Global Selling)](https://global-selling.mercadolibre.com/help/27765).
- **Mercado Shops dejó de estar activo el 31/12/2025**; la propuesta que lo reemplaza es “Mi página”, una tienda personalizada dentro del ecosistema de Mercado Libre — [Centro de vendedores](https://mercadoshops.com.co/).
- “Mi página” mantiene la identidad de marca dentro de Mercado Libre, pero no cambia el contrato marco: las reglas de la plataforma siguen aplicando — [Centro de vendedores](https://mercadoshops.com.co/).

### Inference

- Mercado Libre confirma que una “tienda” puede ser solo una capa de presentación dentro de un marketplace; el T&C relevante sigue siendo el de la plataforma.
- El cierre de Mercado Shops deja un espacio para SaaS que sí ofrezcan documentos propios por tienda, como SalePilot.

---

## 5. Etsy

### Takeaway

Etsy es el marketplace que más se acerca a “políticas por tienda”: el vendedor configura devoluciones, cancelaciones, privacidad y datos del vendedor, y Etsy conserva una copia de esas políticas en el recibo. Pero sigue siendo un contrato marco de Etsy con políticas del vendedor **dentro** de ese marco.

### Cited Findings

- Las políticas de la tienda se configuran en `Shop Manager > Settings > Policy Settings`, con pestañas **Returns & exchanges, Cancellations, Privacy y Fixed** — [How to Set Up Your Shop Policies](https://help.etsy.com/hc/en-us/articles/115014372467-How-to-Set-Up-Your-Shop-Policies).
- Las devoluciones se pueden definir **por listing** o de forma global para los listings físicos; fuera de la UE, el vendedor debe fijar una política de devolución al crear/editar un listing físico, incluso si es “no acepto devoluciones” — [How do I Set Return Policies on My Listings](https://help.etsy.com/hc/en-us/articles/7869401615255-How-do-I-Set-Return-Policies-on-My-Listings).
- El vendedor debe crear una **privacy policy** si está en la UE o vende a la UE; Etsy recomienda crearla para todos — [How to Set Up Your Shop Policies](https://help.etsy.com/hc/en-us/articles/115014372467-How-to-Set-Up-Your-Shop-Policies).
- Las **Fixed policies** (fechas estimadas de entrega, aduanas/impuestos de importación, descargas instantáneas) son predefinidas por Etsy y **no editables** por el vendedor — [How to Set Up Your Shop Policies](https://help.etsy.com/hc/en-us/articles/115014372467-How-to-Set-Up-Your-Shop-Policies).
- Etsy muestra la fecha de la última modificación de las políticas y, **cuando el comprador compra, recibe una copia de las políticas vigentes en el recibo** — [How to Set Up Your Shop Policies](https://help.etsy.com/hc/en-us/articles/115014372467-How-to-Set-Up-Your-Shop-Policies).
- Las **House Rules** de Etsy incluyen la Buyer Policy y la Seller Policy; cada vendedor tiene sus propios tiempos de procesamiento, envío y políticas — [Etsy Buyer Policy](https://www.etsy.com/legal/buyers).

### Inference

- La copia de las políticas en el recibo es el mejor patrón de **evidencia** observado: no requiere que el comprador “acepte” una casilla, pero deja constancia de las condiciones aplicables al momento de la compra.
- Para SalePilot, ese patrón es directamente trasladable al correo de confirmación de la orden: incluir un enlace estable a la versión de las políticas aceptadas.

---

## 6. eBay

### Cited Findings

- eBay permite crear **business policies** de tres tipos: **payment, fulfillment y return**. Cada una tiene un nombre, una descripción y detalles; se pueden crear varias plantillas por tipo — [Business policies](https://www.ebay.com/help/policies/business-policy/business-policies?id=4212).
- Las políticas se asignan a los listings y se pueden actualizar; eBay advierte que cada **marketplace** requiere su propio conjunto de políticas (por ejemplo, eBay.de o eBay.ca) — [Business policies](https://www.ebay.com/help/policies/business-policy/business-policies?id=4212).
- La política de devoluciones debe indicar el plazo, quién paga el envío de retorno y las condiciones; si el vendedor acepta devoluciones, debe ser claro — [Selling practices policy](https://www.ebay.com/help/policies/selling-policies/selling-practices-policy?id=4346); [Setting up your return policy](https://www.ebay.com/help/selling/managing-returns-refunds/handling-return-requests/setting-rules-return-requests?id=4368).
- eBay tiene estándares de vendedor y políticas de venta; el incumplimiento puede afectar la visibilidad, las tarifas o el estado de la cuenta — [Seller standards policy](https://www.ebay.com/help/policies/selling-policies/seller-standards-policy?id=4347).

### Inference

- eBay separa la **política operativa** (envío/devolución/pago) del **contrato marco**; no hay un T&C legal por tienda.
- El modelo de “plantillas por marketplace” es una buena idea para SalePilot si vende en varios países: una tienda puede necesitar políticas distintas por mercado.

---

## 7. Lo que los marketplaces enseñan a un SaaS de tiendas

1. **No confundir contrato marco con política de tienda.** Amazon y Mercado Libre no piden al vendedor un T&C propio; Etsy y eBay le permiten configurar reglas operativas dentro de su contrato.
2. **La evidencia puede ser pasiva.** Etsy no obliga a una casilla, pero entrega las políticas vigentes en el recibo. Es un patrón más liviano que el checkbox y más útil para disputas.
3. **El enforcement es parte del producto.** El código de conducta de Amazon y las seller standards de eBay no son anexos legales: son reglas operativas con consecuencias (suspensión, retención de pagos, pérdida de visibilidad).
4. **La tienda dentro del marketplace no es independiente.** “Mi página” de Mercado Libre y las tiendas de Etsy/eBay viven dentro del contrato de la plataforma; un SaaS que promete documentos propios debe asumir esa responsabilidad de forma explícita.

---

## 8. Fuentes consultadas

- Amazon: [Conditions of Use](https://www.amazon.com/gp/help/customer/display.html?nodeId=GLSBYFE9MGKKQXXM), [Seller Code of Conduct](https://sellercentral.amazon.com/gp/help/external/G1801?locale=en-US).
- Mercado Libre: [Términos y condiciones](https://www.mercadolibre.com.mx/ayuda/terminos-y-condiciones-uso-del-sitio_2090), [Marketplace terms](https://global-selling.mercadolibre.com/help/27765), [Mercado Shops](https://mercadoshops.com.co/).
- Etsy: [Shop policies](https://help.etsy.com/hc/en-us/articles/115014372467-How-to-Set-Up-Your-Shop-Policies), [Return policies](https://help.etsy.com/hc/en-us/articles/7869401615255-How-do-I-Set-Return-Policies-on-My-Listings), [Buyer Policy](https://www.etsy.com/legal/buyers).
- eBay: [Business policies](https://www.ebay.com/help/policies/business-policy/business-policies?id=4212), [Selling practices](https://www.ebay.com/help/policies/selling-policies/selling-practices-policy?id=4346), [Return policy](https://www.ebay.com/help/selling/managing-returns-refunds/handling-return-requests/setting-rules-return-requests?id=4368).
