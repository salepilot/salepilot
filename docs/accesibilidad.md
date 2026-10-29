# Informe de Accesibilidad WCAG 2.2 Nivel AA

## 1. Qué se probó

Se realizó un análisis y refactorización exhaustiva de la aplicación (tienda y panel de administración) para dar cumplimiento estricto a las pautas **WCAG 2.2 Nivel AA**:

1. **Buscador (Combobox)**:
   - Patrón Combobox accesible (`role="combobox"`, `aria-autocomplete="list"`, `aria-expanded`, `aria-controls`, `aria-activedescendant`).
   - Navegación completa por teclado (Flechas Arriba/Abajo, Enter, Escape).

2. **Filtros del catálogo**:
   - Agrupación semántica con `<fieldset>` y `<legend>`.
   - Región dinámica `aria-live="polite"` que anuncia al lector de pantalla la cantidad exacta de resultados tras modificar filtros.
   - Acceso y activación por teclado.

3. **Galería de imágenes de producto**:
   - Atributos `alt` descriptivos para todas las imágenes principales y miniaturas.
   - Visibilidad permanente del foco en botones de imagen anterior/siguiente (eliminada dependencia exclusiva de hover).
   - Navegación lateral por flechas e indicación de estado con `aria-current`.
   - Sin trampas de foco (*no focus traps*).

4. **Selector de variantes**:
   - Anuncio explícito del estado no disponible u agotado para lectores de pantalla mediante `aria-label` dinámico y `aria-disabled`.
   - Selección mediante roles accesibles y min touch targets de 52 px.

5. **Formulario de Checkout**:
   - Vinculación bidireccional de mensajes de error mediante `aria-describedby` y `aria-invalid`.
   - Banner de resumen de errores (`role="alert"`) que recibe foco automáticamente al fallar la validación.
   - Atributos `autoComplete` estándar (`name`, `email`, `tel`, `street-address`, `address-level1`, `address-level2`) y tipos de entrada táctil apropiados.

6. **Asistente virtual de compras**:
   - Posicionamiento sin solapar botones de compra principales ni enlaces de footer.
   - Gestión de foco en el panel flotante (`role="dialog"`, `aria-modal="true"`, captura de foco al abrir y retorno de foco al botón disparador al cerrar con tecla Escape).

7. **Indicadores de estado y notificación**:
   - Anuncio dinámico de cambios en la cuota del carrito mediante `aria-live="polite"`.
   - Toast notifications clasificadas por tipo (`status` para éxito/información con `polite`, `alert` para errores críticos con `assertive`).

8. **Diseño táctil y preferencias de usuario**:
   - Objetivos táctiles (*touch targets*) de al menos 24 px en desktop y mínimo 44 px en acciones principales móviles.
   - Foco visible sin solapamiento por cabeceras fijas (`scroll-padding-top: 5rem` y `focus-visible` offset).
   - Respeto a las preferencias de animación del usuario (`prefers-reduced-motion: reduce`).
   - Compatibilidad con modo de alto contraste (`forced-colors: active`).

---

## 2. Herramientas utilizadas

- **`jest-axe`**: Suite de pruebas automatizadas integradas en Vitest (`src/test/accessibility.test.tsx`) para verificar la conformidad del DOM generado.
- **`eslint-plugin-jsx-a11y`**: Validación estática durante el proceso de build/linting para asegurar atributos ARIA válidos, etiquetas asociadas y roles semánticos.
- **Auditoría manual de foco y teclado**: Verificación de navegación tab por tab y combinaciones de teclas (Esc, Flechas, Space, Enter).

---

## 3. Resultados

- **Pruebas automatizadas con `jest-axe`**: 100% de éxito en todos los componentes evaluados (0 violaciones encontradas).
- **Compilación y Linters**: `npm run typecheck`, `npm run lint`, `npm test` pasan sin advertencias ni errores.
- **Cumplimiento WCAG 2.2 AA**:
  - 2.4.7 Focus Visible: **Pasa**
  - 2.4.11 Focus Not Obscured (Minimum): **Pasa**
  - 2.5.8 Target Size (Minimum - 24px/44px): **Pasa**
  - 3.3.1 Error Identification & 3.3.2 Labels or Instructions: **Pasa**
  - 4.1.2 Name, Role, Value: **Pasa**
  - 4.1.3 Status Messages: **Pasa**

---

## 4. Pendientes

- **Ninguno**: Todos los hallazgos y fallos identificados en las pruebas manuales fueron resueltos en esta sesión.
