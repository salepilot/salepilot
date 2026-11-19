# Documentos legales: dos conjuntos separados

> Borrador de criterio, sujeto a revisión legal humana antes de producción.

SalePilot maneja **dos conjuntos de documentos legales distintos**. No se mezclan: tienen partes, leyes, dueño y lugar de publicación diferentes.

| | **A. Legales de la app (SaaS)** | **B. Legales de las tiendas** |
|---|---|---|
| **Relación** | SalePilot ↔ el negocio (B2B) y sus usuarios del panel | Negocio (vendedor) ↔ su cliente final (B2C) |
| **Quién es el responsable** | SalePilot | Cada negocio |
| **Quién los edita** | El equipo de SalePilot (no los edita un negocio) | El negocio, desde «Mi tienda → Políticas» |
| **Contenido** | Términos del servicio, planes y suscripción, privacidad de la plataforma, tratamiento de datos de los usuarios del panel | Términos de compra, privacidad, envíos, cambios, retracto, garantía, reversión, PQR, cookies |
| **Leyes** | Ley 1581, Ley 527, contrato de servicio, Estatuto Tributario | Ley 1480 y sus equivalentes por país (ver plantilla multi-país) |
| **Dónde se publican** | `/terminos` y `/privacidad` en la superficie de **marketing** (y enlazadas desde el panel y el alta) | `/politicas/:key` en el **host de cada tienda** |
| **Código** | `src/app/pages/LegalDocumentPage.tsx` + catálogo `legalDocs` (`shared/i18n`) | `src/shared/commerce/legal.ts` (`buildLegalDocuments`, validación por país), `features/store-settings`, `features/storefront` |
| **Plantillas** | `plantilla-terminos-saas.md` | `plantilla-documentos-tienda.md` (Colombia) y `plantilla-terminos-multipais.md` (multi-país, variables `{{...}}`) |
| **Contrato de API** | no editable por el negocio | `StoreLegalData`, `StorePolicies` (`api/openapi.yaml`) |

`borrador-politicas.md` es el dictamen de referencia del modelo dual B2B / B2C.

## Reglas de la separación

1. **Ninguna ruta se comparte.** `/terminos` y `/privacidad` nunca se sirven en el host de una tienda (`resolveSurface` lo garantiza); la tienda usa `/politicas/:key`.
2. **Ningún texto se comparte.** Los textos de la app viven en el catálogo i18n `legalDocs`; los de la tienda los genera `buildLegalDocuments` o los escribe el negocio. La tienda no enlaza a los términos de la app como si fueran suyos.
3. **Una tienda no hereda los términos del SaaS.** Si un negocio no ha publicado sus políticas, la tienda no se publica (`getMissingLegalFields`) y el pie no muestra enlaces legales falsos.
4. **Los términos del SaaS no cambian los de las tiendas.** Cambiar el contrato de SalePilot no modifica lo que un negocio ya publicó; las plantillas de la tienda son un punto de partida que la persona revisa y guarda.
5. **El comando `/analizar-legal-ecommerce` pregunta cuál de los dos conjuntos** (Paso 0, alcance) antes de redactar o auditar.
