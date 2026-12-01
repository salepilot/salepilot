/* Políticas de Trusted Types (CSP: require-trusted-types-for 'script'). Archivo externo: la CSP no admite scripts en línea. */
(function () {
  if (!window.trustedTypes || !window.trustedTypes.createPolicy) return;
  if (!window.trustedTypes.defaultPolicy) {
    try {
      window.trustedTypes.createPolicy('default', {
        createHTML: function (s) { return s; },
        createScriptURL: function (s) { return s; },
        createScript: function (s) { return s; },
      });
    } catch (e) {}
  }
  ['SafeHtml', 'salepilot-safe-html'].forEach(function (name) {
    try {
      window.trustedTypes.createPolicy(name, { createHTML: function (html) { return html; } });
    } catch (e) {}
  });
})();
