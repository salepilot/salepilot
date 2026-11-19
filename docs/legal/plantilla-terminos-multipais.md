# Plantilla multi-tenant: Términos y condiciones de uso y venta (Hispanoamérica)

> Borrador de criterio, sujeto a revisión legal humana antes de producción. No sustituye la asesoría de un abogado.

## Supuestos del Paso 0 (ajustables)

- **(a) País sede de la plataforma:** Colombia. Cada negocio declara su propio `{{PAIS_SEDE}}`.
- **(b) Países de venta cubiertos con anexo propio:** CO, MX, CL, PE, AR, EC. El resto de Hispanoamérica usa el anexo genérico (sección 14), sin cifras legales hasta investigarlo.
- **(c) Alcance:** plantilla de la **tienda** de cada negocio (vendedor ↔ consumidor). Los términos del SaaS (SalePilot ↔ negocio) son otro documento.

## Sintaxis de la plantilla

- Variables: `{{NOMBRE_VARIABLE}}`.
- Bloques condicionales: `{{#SI VARIABLE = valor}} ... {{/SI}}` y `{{#SI LISTA CONTIENE valor}} ... {{/SI}}`.
- Marcadores `[VERIFICAR: ...]`: cifras o normas pendientes de contrastar con el texto vigente. No se borran hasta que una persona las valide.

---

# TÉRMINOS Y CONDICIONES DE USO Y VENTA DE {{NOMBRE_COMERCIAL}}

Versión {{VERSION_DOCUMENTO}} · Vigente desde {{FECHA_VIGENCIA}}

## 1. Quién vende
Esta tienda ({{URL_TIENDA}}) es operada por **{{RAZON_SOCIAL}}**, identificación tributaria **{{IDENTIFICACION_TRIBUTARIA}}**, con domicilio legal en {{DOMICILIO_LEGAL}}, {{PAIS_SEDE}} (en adelante, «el Vendedor»).
Contacto: {{CORREO_SOPORTE}} · {{TELEFONO}} · Horario: {{HORARIO_ATENCION}}.
Peticiones, quejas y reclamos: {{CORREO_PQR}}. Notificaciones judiciales: {{CORREO_NOTIFICACIONES_JUDICIALES}}.

## 2. Aceptación
Al navegar, registrarte o comprar en la tienda aceptas estos términos. La aceptación por medios electrónicos tiene plena validez como mensaje de datos. Si no estás de acuerdo, no uses la tienda.

## 3. Productos, precios e impuestos
- Los productos se ofrecen según disponibilidad de inventario.
- El precio mostrado es el **valor total a pagar** en {{MONEDA_BASE}}, con los impuestos aplicables incluidos o discriminados según corresponda. Los costos de envío se informan antes del pago.
- Si un producto se agota después de confirmar el pedido, el Vendedor te avisará de inmediato y te ofrecerá un equivalente o la devolución total de lo pagado.

## 4. Compra y pago
- El contrato de compraventa a distancia se perfecciona cuando el Vendedor confirma el pedido y el pago.
- Medios de pago: {{PASARELAS_PAGO}}. El Vendedor no almacena datos de tarjeta; los procesa la pasarela.
- {{#SI MONEDA_COBRO != MONEDA_BASE}}El cobro se realiza en {{MONEDA_COBRO}}. La conversión desde {{MONEDA_BASE}} usa la tasa {{TASA_CAMBIO_REGLA}}; las comisiones del banco o la pasarela, si existen, se informan antes de pagar.{{/SI}}

## 5. Envío y entrega
- Operadores logísticos: {{OPERADORES_LOGISTICOS}}.
- El costo y el plazo estimado de entrega se informan **antes** del pago.
- El plazo comienza el primer día hábil siguiente a la confirmación del pago.
- Revisa el paquete al recibirlo; si llega dañado, anótalo en la guía y escribe a {{CORREO_SOPORTE}}.

## 6. Derecho de retracto, revocación o arrepentimiento
Tienes derecho a retractarte de compras a distancia dentro de **{{PLAZO_RETRACTO_DIAS}} días {{TIPO_DIAS_RETRACTO}}** contados desde {{INICIO_PLAZO_RETRACTO}}, según la ley de tu país (ver anexo de tu país, sección 13).
- Para ejercerlo, escribe a {{CORREO_SOPORTE}} indicando tu número de pedido.
- Debes devolver el producto en las condiciones en que lo recibiste. {{ASUME_FLETE_DEVOLUCION}}
- El Vendedor reembolsa el dinero en máximo **{{PLAZO_REEMBOLSO_DIAS}} días** {{TIPO_DIAS_REEMBOLSO}}, por el mismo medio de pago.
- **Excepciones:** no aplica a productos personalizados o confeccionados a tu medida, perecederos o de rápido deterioro, bienes de higiene o uso personal desprecintados, contenido digital descargado o ejecutado con tu consentimiento previo y expreso, y servicios ya iniciados con tu consentimiento, salvo que la ley de tu país disponga otra cosa. Estas excepciones se indican en la ficha del producto antes del pago. Fuera de ellas, el retracto no puede negarse por ninguna cláusula.

## 7. Garantía
Los productos tienen la garantía legal de tu país (ver anexo). {{#SI GARANTIA_EXTRA_DIAS > 0}}Además, el Vendedor ofrece una garantía comercial adicional de {{GARANTIA_EXTRA_DIAS}} días.{{/SI}} Para hacerla efectiva escribe a {{CORREO_SOPORTE}} con tu número de pedido. La garantía no cubre daños por mal uso o intervención no autorizada.

## 8. Cambios y devoluciones
Puedes pedir cambio o devolución por defecto, producto distinto al pedido o información que no corresponda al producto. Para cambios por preferencia, el artículo debe estar sin uso y en su empaque original; el costo de transporte lo asume {{ASUME_FLETE_CAMBIO_PREFERENCIA}}.

## 9. Compras desde otro país (comercio transfronterizo)
{{#SI PAISES_VENTA CONTIENE_DISTINTO_DE PAIS_SEDE}}
- **Aranceles e impuestos de importación en destino:** {{ASUME_ARANCELES}}. Si el pedido es rechazado o no se retira por impuestos impagos, {{POLITICA_PAQUETE_RECHAZADO}}.
- **Divisas:** ver sección 4. El precio informado es el total a pagar.
- **Aduana:** el plazo de entrega incluye el tránsito y el despacho aduanero, que puede tardar {{TIEMPO_ADUANA_ESTIMADO}}. El plazo de retracto se cuenta desde la entrega efectiva al consumidor.
- **Devolución internacional:** {{ASUME_FLETE_DEVOLUCION_INTERNACIONAL}}.
- **Datos personales:** tus datos pueden tratarse fuera de tu país, con las salvaguardas de la sección 10.
{{/SI}}

## 10. Datos personales
El responsable es {{RAZON_SOCIAL}}. Tratamos tus datos para procesar el pedido, entregarlo, emitir comprobantes, atenderte y cumplir obligaciones legales. Tienes derecho a conocer, actualizar, rectificar, suprimir y oponerte al tratamiento, a revocar tu autorización y a presentar quejas ante la autoridad de tu país. Ejerce tus derechos en {{CORREO_PQR}}. La política completa está en {{URL_POLITICA_PRIVACIDAD}}. La casilla de autorización no viene marcada por defecto.

## 11. Peticiones, quejas y reclamos
Escribe a {{CORREO_PQR}}. Respondemos en máximo {{PLAZO_RESPUESTA_PQR_DIAS}} días hábiles. Si no estás conforme, puedes acudir a la autoridad de consumo de tu país (ver anexo).

## 12. Propiedad intelectual, responsabilidad y modificaciones
- Los contenidos de la tienda pertenecen al Vendedor o a sus licenciantes; no puedes reproducirlos sin autorización.
- El Vendedor responde por la idoneidad, calidad y seguridad de lo que vende. No se excluye responsabilidad por dolo, culpa grave ni por derechos irrenunciables del consumidor.
- Podemos modificar estos términos; los cambios aplican a compras posteriores y se publican con su fecha de vigencia.

## 13. Ley aplicable y fuero
Estos términos se rigen por la ley de {{PAIS_SEDE}}, **sin perjuicio de los derechos irrenunciables de protección al consumidor de tu país de residencia**, que prevalecen. {{FUERO}}

---

## 14. Anexos por país
Se incluye solo el anexo de los países presentes en `{{PAISES_VENTA}}`. Cada anexo muestra además los **elementos visibles obligatorios** que debe tener la tienda: no basta con el párrafo.

{{#SI PAISES_VENTA CONTIENE CO}}
### Anexo Colombia
- **Normas:** Ley 1480 de 2011 (Estatuto del Consumidor), Ley 527 de 1999, Ley 1581 de 2012 y Decreto 1377 de 2013. Autoridad: Superintendencia de Industria y Comercio (SIC).
- **Retracto:** 5 días hábiles desde la entrega del producto (art. 47). Reembolso máximo de 15 días calendario desde que ejerces el retracto y devuelves el producto (Ley 2439 de 2024). `[VERIFICAR: vigencia y forma de contar]`
- **Reversión del pago** en pagos electrónicos por fraude, operación no solicitada, producto no recibido o no conforme (art. 51 y Decreto 587 de 2016): debes reclamar al Vendedor y a tu emisor dentro de los 5 días hábiles siguientes.
- **Elemento visible obligatorio:** enlace a la SIC (`{{URL_AUTORIDAD_CONSUMIDOR}}`), datos del vendedor y canal de PQR.
{{/SI}}

{{#SI PAISES_VENTA CONTIENE MX}}
### Anexo México
- **Normas:** Ley Federal de Protección al Consumidor (LFPC; PROFECO) y LFPDPPP.
- **Revocación:** 5 días hábiles `[VERIFICAR: artículo aplicable según tipo de operación y excepciones]`.
- **Elemento visible obligatorio:** **Aviso de Privacidad Integral** (y simplificado donde aplique) accesible antes de recabar datos.
{{/SI}}

{{#SI PAISES_VENTA CONTIENE CL}}
### Anexo Chile
- **Normas:** Ley 19.496 (SERNAC) y Ley 19.628 con su reforma (Ley 21.719) `[VERIFICAR: fecha de entrada en vigor]`.
- **Retracto:** 10 días corridos (art. 3 bis) `[VERIFICAR: desde la recepción o la contratación y excepciones]`. **Garantía legal:** 6 meses.
- **Elemento visible obligatorio:** contacto del proveedor y condiciones antes del pago.
{{/SI}}

{{#SI PAISES_VENTA CONTIENE PE}}
### Anexo Perú
- **Normas:** Ley 29571 (Código de Protección y Defensa del Consumidor; INDECOPI) y Ley 29733.
- **Retracto:** `[VERIFICAR: plazo aplicable a ventas a distancia]`.
- **Elemento visible obligatorio:** **enlace visible al Libro de Reclamaciones Virtual** (`{{URL_LIBRO_RECLAMACIONES}}`).
{{/SI}}

{{#SI PAISES_VENTA CONTIENE AR}}
### Anexo Argentina
- **Normas:** Ley 24.240 (art. 34) y Ley 25.326 (AAIP).
- **Revocación:** 10 días corridos.
- **Elemento visible obligatorio:** **Botón de Arrepentimiento** (`{{URL_BOTON_ARREPENTIMIENTO}}`) `[VERIFICAR: Res. 424/2020 y normativa vigente]`, y datos del proveedor.
{{/SI}}

{{#SI PAISES_VENTA CONTIENE EC}}
### Anexo Ecuador
- **Normas:** Ley Orgánica de Defensa del Consumidor y Ley Orgánica de Protección de Datos Personales (2021).
- **Retracto:** `[VERIFICAR: plazo en ventas a distancia]`.
- **Elemento visible obligatorio:** datos del proveedor y canal de reclamos.
{{/SI}}

{{#SI PAISES_VENTA CONTIENE OTRO}}
### Anexo otros países de habla hispana de América
Guatemala, Honduras, El Salvador, Nicaragua, Costa Rica, Panamá, Venezuela, Bolivia, Uruguay, Paraguay, República Dominicana, Cuba y Puerto Rico **no tienen todavía matriz normativa**. Hasta investigarlos, aplica el piso común de estos términos (precio total, información previa, retracto no menor al más protector de los países con anexo) y `[VERIFICAR: ley de consumo, plazo de retracto, autoridad y ley de datos de cada país]`. No se debe vender activamente a un país sin su anexo validado.
{{/SI}}

---

> Borrador de criterio, sujeto a revisión legal humana antes de producción. No sustituye la asesoría de un abogado.

---

## Listado JSON de variables

Todas las variables de la plantilla, para mapearlas en código. `countries: ["*"]` = aplica a todos los países.

```json
{
  "syntax": {
    "variable": "{{NOMBRE}}",
    "if": "{{#SI VARIABLE = valor}} ... {{/SI}}",
    "if_list": "{{#SI LISTA CONTIENE valor}} ... {{/SI}}"
  },
  "variables": [
    { "name": "NOMBRE_COMERCIAL", "type": "string", "required": true, "countries": ["*"], "description": "Nombre de la tienda." },
    { "name": "RAZON_SOCIAL", "type": "string", "required": true, "countries": ["*"], "description": "Razón social del vendedor." },
    { "name": "IDENTIFICACION_TRIBUTARIA", "type": "string", "required": true, "countries": ["*"], "description": "NIT, RUT, RFC, CUIT u otra." },
    { "name": "DOMICILIO_LEGAL", "type": "string", "required": true, "countries": ["*"], "description": "Dirección, ciudad y región." },
    { "name": "PAIS_SEDE", "type": "country_code", "required": true, "countries": ["*"], "description": "País del domicilio legal." },
    { "name": "PAISES_VENTA", "type": "country_code[]", "required": true, "countries": ["*"], "description": "Países a los que vende; activa anexos y reglas cross-border." },
    { "name": "URL_TIENDA", "type": "url", "required": true, "countries": ["*"], "description": "Dirección pública de la tienda." },
    { "name": "CORREO_SOPORTE", "type": "email", "required": true, "countries": ["*"], "description": "Atención al cliente." },
    { "name": "CORREO_PQR", "type": "email", "required": true, "countries": ["*"], "description": "Peticiones, quejas, reclamos y derechos de datos." },
    { "name": "CORREO_NOTIFICACIONES_JUDICIALES", "type": "email", "required": true, "countries": ["*"], "description": "Notificaciones judiciales." },
    { "name": "TELEFONO", "type": "string", "required": true, "countries": ["*"], "description": "Teléfono de atención." },
    { "name": "HORARIO_ATENCION", "type": "string", "required": true, "countries": ["*"], "description": "Horario y zona horaria." },
    { "name": "MONEDA_BASE", "type": "currency_code", "required": true, "countries": ["*"], "description": "Moneda de los precios publicados." },
    { "name": "MONEDA_COBRO", "type": "currency_code", "required": true, "countries": ["*"], "description": "Moneda en que se cobra." },
    { "name": "TASA_CAMBIO_REGLA", "type": "string", "required": false, "countries": ["*"], "description": "Quién fija la tasa y cuándo; solo si MONEDA_COBRO != MONEDA_BASE." },
    { "name": "PASARELAS_PAGO", "type": "string[]", "required": true, "countries": ["*"], "description": "Pasarelas y medios de pago." },
    { "name": "OPERADORES_LOGISTICOS", "type": "string[]", "required": true, "countries": ["*"], "description": "Transportadoras." },
    { "name": "PLAZO_RETRACTO_DIAS", "type": "integer", "required": true, "countries": ["*"], "description": "Plazo por país; nunca menor al legal." },
    { "name": "TIPO_DIAS_RETRACTO", "type": "enum(habiles|corridos|calendario)", "required": true, "countries": ["*"], "description": "Forma de contar el plazo." },
    { "name": "INICIO_PLAZO_RETRACTO", "type": "string", "required": true, "countries": ["*"], "description": "Hecho que inicia el plazo (entrega o contratación)." },
    { "name": "PLAZO_REEMBOLSO_DIAS", "type": "integer", "required": true, "countries": ["*"], "description": "Plazo máximo de reembolso." },
    { "name": "TIPO_DIAS_REEMBOLSO", "type": "enum(habiles|corridos|calendario)", "required": true, "countries": ["*"], "description": "Forma de contar el reembolso." },
    { "name": "ASUME_FLETE_DEVOLUCION", "type": "string", "required": true, "countries": ["*"], "description": "Quién paga el flete del retracto, según la ley del país." },
    { "name": "ASUME_FLETE_CAMBIO_PREFERENCIA", "type": "string", "required": true, "countries": ["*"], "description": "Quién paga el flete en cambios por preferencia." },
    { "name": "GARANTIA_EXTRA_DIAS", "type": "integer", "required": false, "countries": ["*"], "description": "Garantía comercial adicional; 0 = solo legal." },
    { "name": "PLAZO_RESPUESTA_PQR_DIAS", "type": "integer", "required": true, "countries": ["*"], "description": "Días hábiles para responder una PQR." },
    { "name": "ASUME_ARANCELES", "type": "string", "required": false, "countries": ["*"], "description": "Quién asume aranceles e impuestos de importación; obligatoria si hay cross-border." },
    { "name": "POLITICA_PAQUETE_RECHAZADO", "type": "string", "required": false, "countries": ["*"], "description": "Qué pasa si el paquete se rechaza por impuestos impagos." },
    { "name": "TIEMPO_ADUANA_ESTIMADO", "type": "string", "required": false, "countries": ["*"], "description": "Tiempo estimado de despacho aduanero." },
    { "name": "ASUME_FLETE_DEVOLUCION_INTERNACIONAL", "type": "string", "required": false, "countries": ["*"], "description": "Quién paga la devolución internacional." },
    { "name": "FUERO", "type": "string", "required": true, "countries": ["*"], "description": "Jurisdicción, sin anular derechos irrenunciables." },
    { "name": "URL_POLITICA_PRIVACIDAD", "type": "url", "required": true, "countries": ["*"], "description": "Política de privacidad publicada." },
    { "name": "VERSION_DOCUMENTO", "type": "string", "required": true, "countries": ["*"], "description": "Versión del texto." },
    { "name": "FECHA_VIGENCIA", "type": "date", "required": true, "countries": ["*"], "description": "Fecha de entrada en vigor." },
    { "name": "URL_AUTORIDAD_CONSUMIDOR", "type": "url", "required": true, "countries": ["CO"], "description": "Enlace a la SIC." },
    { "name": "URL_LIBRO_RECLAMACIONES", "type": "url", "required": true, "countries": ["PE"], "description": "Libro de Reclamaciones Virtual." },
    { "name": "URL_BOTON_ARREPENTIMIENTO", "type": "url", "required": true, "countries": ["AR"], "description": "Botón de Arrepentimiento." }
  ]
}
```

## Obligaciones que no se resuelven con texto
La tienda debe mostrar como elementos reales, no solo como párrafos: enlace a la SIC (CO), Libro de Reclamaciones Virtual (PE), Botón de Arrepentimiento (AR) y Aviso de Privacidad Integral (MX).

**Regla de aceptación de clientes por país:** un negocio solo acepta clientes de un país si ese país tiene matriz normativa validada y `getMissingFieldsForCountry` devuelve vacío (`src/shared/commerce/legal.ts`). Los países sin matriz quedan bloqueados (`unsupported_country`). `getCountryAcceptance` entrega `accepted` y `blocked`, y `getMissingLegalFields` reúne lo pendiente de todos los países declarados.
Esto es experiencia en el front; el servidor decide si se acepta un pedido (pendiente en contrato y API).

## Pendientes
1. Cerrar todos los `[VERIFICAR]` contra los textos vigentes (plazo de Perú y Ecuador, artículos de México y Chile, Res. 424/2020, Ley 21.719).
2. Investigar los países del anexo «otros» antes de habilitarlos para venta.
3. Decidir el motor de plantillas: la sintaxis `{{#SI ...}}` es propia y requiere un intérprete simple y seguro. No debe ejecutar código ni HTML.

> Borrador de criterio, sujeto a revisión legal humana antes de producción. No sustituye la asesoría de un abogado.
