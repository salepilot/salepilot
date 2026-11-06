# DICTAMEN LEGAL COMERCIAL Y FISCAL - SALEPILOT COLOMBIA

**Elaborado por:** Asesoría Legal Comercial y Tributaria en Colombia  
**Fecha de emisión:** 29 de octubre de 2026  
**Versión:** 2.1  
**Aprobado para:** Entorno SaaS SalePilot y Tiendas Virtuales de Comerciantes  
**Estatus:** Documento de Referencia Legal Normativa y Fiscal

---

## 1. RESUMEN EJECUTIVO Y MODELO DUAL B2B / B2C CON RÉGIMEN TRIBUTARIO

La arquitectura de SalePilot opera bajo un **modelo dual de suscripciones y comercio digital** con las siguientes precisiones tributarias fijadas por la normativa colombiana (Estatuto Tributario):

### A. Relación SaaS B2B (Creador de SalePilot <-> Comerciante/Merchant)
- **Calidad Jurídica y Tributaria del Prestador:** SalePilot es de propiedad y operación de una **Persona Natural**.
- **Régimen Fiscal del Prestador:** Se encuentra categorizado como **No Responsable de IVA** (anteriormente denominado Régimen Simplificado) conforme al Artículo 437 Parágrafo 3 del Estatuto Tributario de Colombia.
- **Consecuencia Fiscal en la Suscripción SaaS:**
  1. La facturación/cobro de las suscripciones a comerciantes **NO genera cobro de IVA (0% IVA)**.
  2. Los valores cobrados representan tarifas netas directas sin adición de impuestos a las ventas.
  3. SalePilot emite el soporte de cobro correspondiente (cuenta de cobro / documento equivalente) de acuerdo con las obligaciones de su Registro Único Tributario (RUT).

### B. Relación E-Commerce B2C (Comerciante/Merchant <-> Consumidor Final)
- **Régimen Tributario Propio del Comerciante:** Cada tienda que opera sobre SalePilot se rige por la calidad fiscal de su titular inscrita en el RUT. Se identifican tres grandes escenarios:
  1. **Comerciante Persona Natural No Responsables de IVA (Régimen Simplificado - Art. 437 Par. 3 E.T.):**
     - No cobran IVA a sus consumidores finales.
     - Los precios de su catálogo reflejan el valor total bruto a pagar.
  2. **Comerciante Responsables de IVA (Régimen Común / Personas Jurídicas u Obligadas):**
     - Cobran IVA (19% o tarifa específica) en sus productos.
     - Los precios mostrados deben indicar que tienen IVA incluido y emitir factura electrónica de venta exigida por la DIAN.
  3. **Comerciante en Régimen Simple de Tributación (RST):**
     - Facturación simplificada con tarifas unificadas.

---

## 2. MARCO LEGAL Y TRIBUTARIO COLOMBIANO APLICABLE

### A. Estatuto Tributario de Colombia (E.T.)
- **Artículo 437 (Parágrafo 3):** Requisitos de las personas naturales para no ser responsables del impuesto sobre las ventas (IVA).
- **Obligaciones de Facturación Electrónica:** Según el RUT de cada comerciante (Resoluciones DIAN sobre factura electrónica para responsables de IVA).

### B. Estatuto del Consumidor (Ley 1480 de 2011)
- **Artículos 49 y 50 (Comercio Electrónico):** Exige deber de información clara al consumidor sobre:
  1. Identidad total del vendedor (Nombre/Razón social, NIT/Cédula, dirección física, teléfono y correo electrónico).
  2. Régimen tributario aplicable al vendedor y desglose de precios finales en Pesos Colombianos (COP).
  3. Costo y plazo estimado de envío mostrados de forma discriminada antes de confirmar el pago.
  4. Enlace directo a la Superintendencia de Industria y Comercio (`www.sic.gov.co`).
- **Artículo 47 (Derecho de Retracto) & Ley 2439 de 2024:**
  - Facultad del comprador en comercio electrónico para deshacer la compra dentro de los **cinco (5) días hábiles** siguientes a la entrega del producto.
  - El comerciante debe reembolsar la totalidad del dinero sin descuentos indebidos dentro de los **quince (15) días calendario** siguientes al ejercicio del retracto y al cumplimiento de las obligaciones del consumidor (Ley 2439 de 2024).
  - Excepciones legales: bienes a la medida, perecederos, uso personal/higiene desprecintados, bienes con fluctuación bursátil y servicios ejecutados.
- **Artículo 51 (Reversión del Pago) & Decreto 587 de 2016:**
  - Procedimiento cuando el pago se realiza con tarjeta de crédito, débito u otro instrumento electrónico.
  - Causales: fraude, transacción no solicitada, producto no entregado, o producto defectuoso / no correspondiente a lo pedido.
  - Notificación en **cinco (5) días hábiles** ante el comerciante y el banco emisor.

### C. Protección de Datos Personales y Habeas Data (Ley 1581 de 2012)
- **SalePilot (Plataforma):** Responsable de datos de los Comerciantes; Encargado de datos de compradores finales.
- **Comerciante (Vendedor):** Responsable de datos de sus compradores finales (casilla de consentimiento **no premarcada**).

### D. Régimen y Obligación de Facturación Electrónica en Colombia
1. **Fundamento Legal:** Artículos 615, 616-1, 616-2, 652, 657 y 771-2 del Estatuto Tributario, Decreto Único Reglamentario 1625 de 2016 (modificado por el Decreto 358 de 2020) y Resoluciones DIAN 000042 de 2020, 000165 de 2023 y 000008 de 2024.
2. **Sujetos Obligados por Ley a Expedir Factura Electrónica de Venta:**
   - Todas las personas jurídicas comerciales (sociedades por acciones simplificadas S.A.S., limitadas, etc.).
   - Personas naturales comerciantes que pertenezcan al régimen **Responsable de IVA** (antiguo Régimen Común) o superen ingresos brutos de 3.500 UVT anuales.
   - Contribuyentes inscritos en el **Régimen Simple de Tributación (RST)** (Art. 915 E.T.).
   - Estas entidades y comerciantes deben expedir a sus compradores el archivo contenedor electrónico (XML firmado digitalmente con validación previa de la DIAN y código CUFE) y la representación gráfica en PDF con código QR bidimensional.
3. **Sujetos No Obligados a Facturar (Art. 616-2 E.T. y Art. 1.6.1.4.3 Decreto 1625 de 2016):**
   - Las personas naturales **No Responsables del IVA** (régimen simplificado) que cumplan la totalidad de los requisitos del Art. 437 Par. 3 del E.T.
   - **Aplicación al Creador de SalePilot:** Al ser Persona Natural No Responsable de IVA, la ley **lo exonera de la obligación de expedir factura electrónica**.
   - **Mecanismo de Deducibilidad:** Para deducir el gasto de la suscripción, los comerciantes adquirentes obligados a facturar deben generar el **Documento Soporte en Adquisiciones Efectuadas a Sujetos No Obligados a Expedir Factura de Venta o Documento Equivalente** de forma electrónica y transmitirlo a la DIAN.
4. **Deslinde e Inexistencia de Responsabilidad de SalePilot:**
   - SalePilot no es mandatario, intermediario fiscal ni proveedor tecnológico de facturación electrónica de las transacciones de las tiendas.
   - Las tiendas son las únicas obligadas ante la DIAN por la emisión de la factura electrónica en sus ventas a consumidores finales.

---

## 3. MATRIZ TRIBUTARIA EN LA INTERFAZ DE USUARIO (UI/UX)

| Actor | Calidad Fiscal / Régimen | Impacto en Precios y Checkout | Texto de Aviso Legal |
|---|---|---|---|
| **SalePilot SaaS** | Persona Natural - No Responsable de IVA (Régimen Simplificado) | Suscripción sin cobro de IVA (0% IVA). Tarifas fijas netas. | "Suscripción provista por Persona Natural No Responsable de IVA (Art. 437 E.T.). No genera cobro de IVA." |
| **Tienda Tipo A** | Comerciante No Responsable de IVA (Régimen Simplificado) | Precios finales sin IVA. | "El precio mostrado es el valor total a pagar en COP. Vendedor no responsable de IVA (Art. 437 E.T.)." |
| **Tienda Tipo B** | Comerciante Responsable de IVA (Régimen Común / S.A.S.) | Precios con IVA (19%) incluido. Emite factura electrónica. | "El precio mostrado es el valor total en COP con IVA (19%) e impuestos aplicables incluidos." |
| **Tienda Tipo C** | Comerciante en Régimen Simple (RST) | Precios con tarifa unificada RST. | "El precio mostrado es el valor total en COP bajo el Régimen Simple de Tributación (RST)." |

---

## 4. INSTRUCCIONES DE CONFIGURACIÓN TRIBUTARIA
1. **Configuración en "Mi Tienda":** Cada comerciante selecciona en el panel su tipo de persona (Natural/Jurídica) y su régimen fiscal según el RUT (`taxRegime`).
2. **Generación de Políticas:** La función `buildLegalDocuments(seller)` y el aviso `buildTaxNotice(seller)` adaptar automáticamente las cláusulas legales y tributarias que verá el consumidor final.
