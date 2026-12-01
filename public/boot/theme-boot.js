/* Tema antes del primer pintado: evita el destello claro con el tema oscuro. Solo en el panel y en marketing
   (la tienda es siempre clara); misma clave y misma regla que ThemeProvider. Sin host reconocido no hace nada.
   Los hosts los inyecta la construcción en <meta name="theme-boot-hosts"> (vite.config.ts, plugin theme-boot-hosts):
   así este archivo es estático y la CSP no necesita scripts en línea. */
(function () {
  try {
    var meta = document.querySelector('meta[name="theme-boot-hosts"]');
    var hosts = JSON.parse((meta && meta.getAttribute('content')) || '[]');
    if (hosts.indexOf(location.hostname.toLowerCase()) === -1) return;
    var mode = localStorage.getItem('app_theme_mode');
    if (mode !== 'light' && mode !== 'dark' && mode !== 'auto') mode = 'auto';
    var dark = mode === 'dark' || (mode === 'auto' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    var root = document.documentElement;
    root.setAttribute('data-theme', mode);
    if (dark) root.classList.add('dark');
  } catch (e) {}
})();
