# OC5: Inicio de la tienda (O4, sprint B)

## Plan (5 líneas)
1. Sustituir las rejillas propias de categorías (2→3→4→6) y de políticas por `RESPONSIVE_GRID.catalog` y `plans`.
2. No renderizar tarjetas de política sin texto: hoy puede aparecer el título con el cuerpo vacío.
3. Añadir «Ver todos los productos» junto al destacado y un contador honesto («Mostrando N»).
4. Mantener hero, categorías, destacados, vacío y error con reintento; sin consultas nuevas.
5. Verificar la tienda a 360, 640, 768, 1024, 1280 y 1536 px y las pruebas de escaparate.

## Decisiones abiertas
- «Ver todos» lleva a `/search` sin `q` (catálogo completo); no se crea una ruta nueva.
