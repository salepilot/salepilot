# Marco colombiano de términos, políticas y normas por tienda

> Notas de investigación para SalePilot. Fuentes normativas oficiales y guías de la Superintendencia de Industria y Comercio (SIC). Consulta: **5 de noviembre de 2026**. No es asesoría legal; cada tienda debe validar sus textos con un abogado.

---

## 1. Takeaway

Colombia no exige una plantilla única, pero sí exige que el comercio electrónico **informe antes de la compra**, deje **prueba de la aceptación** y permita **consultar, imprimir y descargar** las condiciones antes y después de la transacción. La ley fija mínimos de contenido y plazos; el comerciante decide cómo redactarlos, pero no puede reducirlos ni ocultarlos.

Para SalePilot, eso significa que el documento no es “contenido bonito”: es un requisito funcional del checkout y del correo de confirmación.

---

## 2. Normas relevantes

| Norma | Qué regula | Implicación para la tienda |
|---|---|---|
| **Ley 1480 de 2011 (Estatuto del Consumidor)** | Información, garantía, retracto, comercio electrónico, reversión | Mínimos de información y derechos del comprador |
| **Ley 2439 de 2024** | Modifica la Ley 1480 en comercio electrónico | Refuerza información, canales de atención y plazo de devolución |
| **Decreto 587 de 2016** | Reglamenta la reversión del pago (art. 51 Ley 1480) | Procedimiento y plazos de reversión |
| **Ley 1581 de 2012** | Protección de datos personales | Aviso de privacidad, autorización y derechos del titular |
| **Decreto 1377 de 2013** | Reglamenta la Ley 1581 | Mecanismos de autorización y aviso |
| **Guía de comercio electrónico de la SIC (2021)** | Recomendaciones y obligaciones | Lista de comprobación práctica |
| **Concepto SIC 25-310342 (2025)** | Enlace visible a la SIC | Obligación de enlace en la tienda |

---

## 3. Ley 1480, artículo 50: lo que debe estar antes de pagar

La norma enumera las obligaciones de los proveedores que ofrecen productos por medios electrónicos. En la práctica, se traduce en:

- **Identidad del vendedor:** nombre o razón social, NIT, dirección de notificación judicial, teléfono, correo electrónico y demás datos de contacto — [Ley 1480, art. 50(a)](https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=44306).
- **Información del producto:** cierta, fidedigna, suficiente, clara y actualizada; características, precio, condiciones y restricciones — [Ley 1480, art. 50(b)](https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=44306); modificado por [Ley 2439 de 2024](https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=257116).
- **Medios de pago, tiempo de entrega, derecho de retracto y procedimiento para ejercerlo**, y cualquier información relevante para decidir — [Ley 1480, art. 50(c)](https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=44306).
- **Condiciones generales del contrato** fácilmente accesibles y disponibles para **consulta, impresión y descarga**, antes y después de la transacción — [Ley 1480, art. 50(e)](https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=44306); el texto completo está en la [compilación de la SIC](https://www.sic.gov.co/sites/default/files/files/2021/Gu%C3%ADa%20de%20comercio%20electronico%2020-12-2021(1).pdf).
- **Resumen del pedido antes de finalizar:** descripción completa, precio individual, precio total, costos de envío e impuestos aplicables — [Ley 1480, art. 50(e)](https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=44306).
- **Prueba de la aceptación** de las condiciones generales en contratos a distancia o electrónicos — [Ley 1480, art. 48](https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=44306).
- **Mecanismos de seguridad** para proteger la información personal y de pago — [Ley 1480, art. 50(f)](https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=44306).
- **Enlace visible y fácilmente identificable a la SIC** — [Ley 1480, art. 50, parágrafo](https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=44306); la SIC lo reiteró en el [Concepto 25-310342](https://sedeelectronica.sic.gov.co/publicaciones/boletin-juridico/concepto/titulo-obligacion-de-incluir-enlace-la-superindustria-en-plataformas-de-comercio-electronico).

> **Nota de control interno:** la plantilla `docs/legal/plantilla-documentos-tienda.md` y el ejemplo `src/shared/commerce/legal.ts` fijan el reembolso en **30 días calendario**. La Ley 2439 de 2024 modificó el artículo 47 de la Ley 1480 y fijó **15 días calendario** desde que el consumidor ejerce el retracto y cumple las obligaciones. Es una discrepancia que conviene corregir antes de publicar. Ver [Ley 2439 de 2024, art. 3](https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=257116).

---

## 4. Retracto: qué dice la ley y qué debe decir la tienda

- **Plazo:** cinco (5) días hábiles contados desde la entrega del bien o desde la celebración del contrato, en servicios — [Ley 1480, art. 47](https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=44306).
- **Reembolso:** en comercio electrónico, **máximo 15 días calendario** desde que el consumidor ejerce el derecho y cumple las obligaciones (datos correctos y devolución del producto) — [Ley 2439 de 2024, art. 3](https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=257116).
- **Costos de transporte:** los asume el consumidor, salvo que la ley o la política de la tienda dispongan otra cosa — [Ley 1480, art. 47](https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=44306).
- **Excepciones:** servicios ya iniciados con acuerdo del consumidor; bienes personalizados o a la medida; perecederos; bienes de uso personal o higiene desprecintados; contenidos digitales; y las demás que fije la ley — [Ley 1480, art. 47](https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=44306).
- **Información:** el derecho y el procedimiento deben estar visibles antes de pagar, no solo en una página del footer — [Ley 1480, art. 50(c)](https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=44306).

**Implicación de producto:** el checkout debe mostrar el plazo de retracto junto al resumen del pedido y enlazar a la política completa; la confirmación de la orden debe repetir el derecho y el canal para ejercerlo.

---

## 5. Reversión del pago (Decreto 587 de 2016)

- Aplica a pagos con tarjeta de crédito, débito u otro instrumento electrónico en comercio electrónico; **no** a compras presenciales — [Decreto 587, art. 2.2.2.51.1](https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=69037).
- Causales: fraude, operación no solicitada, producto no recibido, producto defectuoso o que no corresponde a lo solicitado — [Decreto 587, art. 2.2.2.51.2](https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=69037).
- El consumidor debe presentar queja ante el proveedor y notificar al emisor del instrumento de pago dentro de los **cinco (5) días hábiles** siguientes a que tuvo noticia del evento o debió recibir el producto — [Decreto 587, art. 2.2.2.51.5](https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=69037).
- Los participantes del pago tienen **15 días hábiles** para hacer efectiva la reversión — [Decreto 587, art. 2.2.2.51.8](https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=69037).

**Implicación de producto:** la tienda debe explicar la diferencia entre retracto y reversión; son mecanismos distintos y el comprador suele confundirlos.

---

## 6. Privacidad y habeas data (Ley 1581 de 2012)

- La ley desarrolla el derecho a conocer, actualizar y rectificar la información personal; la SIC ejerce la vigilancia — [Ley 1581, arts. 1 y 19](https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=49981).
- El tratamiento requiere **autorización previa, expresa e informada** del titular, salvo excepciones legales — [Ley 1581, arts. 9 y 10](https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=49981).
- El aviso de privacidad debe informar la finalidad, los derechos del titular y el canal para ejercerlos; el Decreto 1377 de 2013 reglamenta los mecanismos — [Decreto 1377 de 2013](https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=53646).
- La autorización debe poder probarse; por eso conviene registrar fecha, hora, versión del documento y canal — [Ley 1581, art. 9](https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=49981).

**Implicación de producto:** no mezclar en una sola casilla el contrato de compra y la autorización de datos si se quiere evidencia separada. La casilla de datos debe estar **desmarcada** y explicar las finalidades.

---

## 7. PQR y autoridad de vigilancia

- La tienda debe ofrecer canales de atención y un procedimiento de PQR; la SIC recomienda respuesta oportuna y trazable — [Guía de comercio electrónico SIC](https://www.sic.gov.co/sites/default/files/files/2021/Gu%C3%ADa%20de%20comercio%20electronico%2020-12-2021(1).pdf).
- El consumidor puede acudir a la SIC cuando no haya respuesta o no esté conforme; la tienda debe tener un **enlace visible** a `www.sic.gov.co` — [Concepto SIC 25-310342](https://sedeelectronica.sic.gov.co/publicaciones/boletin-juridico/concepto/titulo-obligacion-de-incluir-enlace-la-superindustria-en-plataformas-de-comercio-electronico).
- La SIC sancionó casos por no informar adecuadamente el derecho de retracto y por no incluir el enlace visible a la entidad — [Caracol Radio, 16/09/2026](https://caracol.com.co/2026/09/16/compro-en-la-web-de-epa-colombia-la-sic-encontro-fallas-y-la-multo).

---

## 8. Mapa norma → implementación en la tienda

| Requisito legal | Dónde se ve | Cómo se implementa |
|---|---|---|
| Identidad y NIT | T&C, footer, checkout, factura | Campos estructurados del vendedor; no texto libre |
| Información del producto | Ficha, carrito, checkout | Descripción, precio, impuestos, restricciones |
| Costo y plazo de envío | Carrito y checkout | Cotización antes del pago; plazo estimado |
| Derecho de retracto | Checkout, T&C, confirmación | Aviso + enlace + procedimiento + plazo |
| Reversión del pago | T&C y PQR | Página propia y explicación de causales |
| Condiciones consultables/imprimibles/descargables | Página de políticas | HTML accesible + versión imprimible/PDF |
| Prueba de aceptación | Checkout y orden | Casilla + timestamp + versión + orden |
| Autorización de datos | Checkout | Casilla separada, desmarcada, con finalidades |
| Enlace a la SIC | Footer y políticas | Enlace visible y fácil de identificar |
| PQR | Footer, T&C, confirmación | Canal, horario, plazo y trazabilidad |

---

## 9. Brechas detectadas en los documentos internos de SalePilot

1. **Plazo de reembolso:** la plantilla y el ejemplo usan 30 días calendario; la Ley 2439 fija 15 días calendario. Corregir en `docs/legal/plantilla-documentos-tienda.md`, `docs/legal/borrador-politicas.md` y `src/shared/commerce/legal.ts`.
2. **Retracto:** la plantilla lo asocia a “Ley 2439 de 2024 (Retracto)”; la Ley 2439 modifica el artículo 47 (devolución) y el artículo 50 (información), pero el plazo de cinco días hábiles sigue en el artículo 47. Redactar con precisión.
3. **Enlace a la SIC:** la plantilla lo menciona en PQR, pero no está claro que sea un enlace visible en el footer y en el checkout. La SIC lo exige como enlace visible y fácilmente identificable.
4. **Descarga/impresión:** las políticas de la tienda se muestran en HTML, pero no se documenta una versión imprimible/descargable. La ley pide consulta, impresión y descarga.
5. **Evidencia:** el checkout marca `acceptTerms`, pero no se encontró un campo de versión/fecha de aceptación en el contrato de orden. Sin eso no hay prueba de qué texto aceptó el comprador.
6. **Documentos faltantes en la práctica:** el panel expone cuatro políticas (envíos, devoluciones, garantía, retracto) y enlaces externos para términos, privacidad y PQR; no expone páginas propias de términos, privacidad, reversión y PQR, aunque `buildLegalDocuments` ya las redacta para los mocks.
7. **Inconsistencia menor:** la plantilla habla de hasta tres intentos de entrega y `legal.ts` de dos intentos adicionales. Unificar.
8. **Autorización de datos:** la política dice que la casilla no viene premarcada, pero el checkout solo tiene una casilla de T&C/privacidad. Si se quiere autorización separada, hay que añadirla.

---

## 10. Fuentes

- [Ley 1480 de 2011 — Función Pública](https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=44306)
- [Ley 2439 de 2024 — Función Pública](https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=257116)
- [Decreto 587 de 2016 — Función Pública](https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=69037)
- [Ley 1581 de 2012 — Función Pública](https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=49981)
- [Decreto 1377 de 2013 — Función Pública](https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=53646)
- [Guía de comercio electrónico SIC (2021)](https://www.sic.gov.co/sites/default/files/files/2021/Gu%C3%ADa%20de%20comercio%20electronico%2020-12-2021(1).pdf)
- [Concepto SIC 25-310342 sobre enlace a la SIC](https://sedeelectronica.sic.gov.co/publicaciones/boletin-juridico/concepto/titulo-obligacion-de-incluir-enlace-la-superindustria-en-plataformas-de-comercio-electronico)
