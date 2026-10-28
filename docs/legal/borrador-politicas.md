# Borrador de políticas legales de la tienda (Colombia)

Estado: **borrador de ejemplo**. No sustituye a un abogado. Lo redactó la IA a petición del equipo, con datos ficticios, para que la tienda tenga textos coherentes mientras cada negocio aporta los suyos. Ninguna tienda debe publicarse con estos textos sin revisión de un asesor legal.

Los textos viven en `src/shared/commerce/legal.ts`:
- `EXAMPLE_SELLER`: datos ficticios del vendedor (razón social, NIT, dirección, correos, plazos). Se reemplazan por los reales de cada negocio desde "Mi tienda".
- `buildLegalDocuments(seller)`: genera los 8 documentos a partir de esos datos.
- `getMissingLegalFields(seller)`: mientras devuelva algo, la tienda no se puede publicar.

## Documentos incluidos
1. Términos y condiciones
2. Aviso de privacidad y autorización de datos personales
3. Política de envíos
4. Política de cambios y devoluciones
5. Derecho de retracto
6. Reversión del pago
7. Garantía
8. Peticiones, quejas y reclamos (PQR)

## Normas en las que se apoya el borrador
- Ley 1480 de 2011 (Estatuto del Consumidor): información al consumidor y comercio electrónico (art. 50), retracto (art. 47), reversión del pago (art. 51), garantía legal.
- Ley 1581 de 2012 y sus decretos reglamentarios: protección de datos personales.
- Ley 527 de 1999: comercio electrónico.

## Puntos que el abogado debe confirmar antes de publicar
- Vigencia de las normas citadas y de cualquier modificación posterior. `docs/decisiones.md` menciona la Ley 2439 de 2024 sobre retracto; el borrador **no** la cita y no verifiqué su contenido. Revisar la fuente oficial.
- Plazo de retracto (5 días hábiles desde la entrega) y plazo de reembolso (30 días calendario): configurables en `SellerLegalData`.
- Lista de excepciones al retracto: el borrador usa ejemplos generales; la lista exacta debe tomarse de la norma vigente.
- Plazo de respuesta a PQR (15 días hábiles en el ejemplo): confirmar según el tipo de solicitud.
- Quién asume el costo del transporte en cambios y devoluciones por defecto.
- Si el negocio vende servicios, bienes personalizados o contenido digital: requieren cláusulas propias.
- Autorización de tratamiento de datos: forma de obtener y conservar la prueba del consentimiento.
- Registro Nacional de Bases de Datos (RNBD), si el negocio está obligado a inscribirse.
- Inclusión de factura electrónica y datos tributarios del vendedor.

## Reglas de UX asociadas (ya en CLAUDE.md)
- Precio total con impuestos visible en ficha, carrito y checkout (`buildTaxNotice`).
- Plazo y costo de entrega visibles **antes** de pagar.
- Enlace al retracto, datos del vendedor (razón social, NIT, dirección) y canal PQR en el pie y en el checkout.
- Casilla de autorización de datos **sin marcar** por defecto.
- Si faltan datos legales, el panel muestra qué campos faltan y bloquea "Publicar".

## Pendiente de cablear (Fase 5)
- Reemplazar los textos fijos de `LegalNotice.tsx`, `StoreFooter.tsx`, `CartSummary.tsx` y `es-CO.ts` por estos datos.
- Rutas de la tienda: `/terminos`, `/privacidad`, `/envios`, `/devoluciones`, `/retracto`, `/reversion-de-pago`, `/garantia`, `/pqr`.
- Formulario "Datos legales" en Mi tienda con RHF + Zod.
- Origen real de los datos: `GET /store/config` del contrato OpenAPI (hoy sin campos legales).
