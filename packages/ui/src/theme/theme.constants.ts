/** Identificadores del tema de la aplicación (consulta CSS, atributo del documento y clave de almacenamiento). */
export const DARK_SCHEME_QUERY = '(prefers-color-scheme: dark)';
export const THEME_ATTRIBUTE = 'data-theme';
export const DARK_CLASS = 'dark';
/** Única clave de tema permitida en el navegador (CLAUDE.md, almacenamiento): solo el modo, nunca datos de la cuenta. */
export const THEME_MODE_KEY = 'app_theme_mode';
export const THEME_MISSING_PROVIDER = 'useTheme requiere ThemeProvider';
