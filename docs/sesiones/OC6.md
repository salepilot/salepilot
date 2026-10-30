# OC6: Categoría de la tienda (O4, sprint B)

## Plan (5 líneas)
1. El vacío de categoría usa «Limpiar filtros» aunque no haya filtros; separar vacío real (ir al inicio) de vacío por filtros.
2. Añadir icono al botón de categoría inexistente (ningún botón solo con texto).
3. Orden y filtros deben usar `replace` en la URL y no crear una entrada de historial por clic.
4. «Limpiar filtros» conserva `q`, `sort`, la categoría y los flags `?mock=`; solo quita facetas y cursor.
5. Mantener carga, error con reintento, facets, paginación y foco del h1; verificar a 6 anchos.

## Decisiones abiertas
- El vacío sin filtros lleva al inicio de la tienda; no se ofrece limpiar algo que no existe.
