# OC7: Búsqueda de la tienda (O4, sprint B)

## Plan (5 líneas)
1. `/search` sin `q` mostraba «Resultados para ""»; pasar a «Todos los productos» con el mismo listado.
2. Añadir un buscador visible en la propia página para corregir o repetir la búsqueda sin volver al encabezado.
3. Vacío sin consulta: estado propio de catálogo vacío, no «sin resultados para ""».
4. Mantener el vacío con «¿Quisiste decir…?», filtros, orden, paginación y `replace` en la URL.
5. Verificar a 6 anchos y no romper las pruebas de búsqueda ni el banco de la tienda.

## Decisiones abiertas
- `SearchBox` no acepta valor inicial; se usa vacío como «buscar de nuevo». Se pide a Claude el valor inicial si se quiere precargar.
