import React from 'react';

interface JsonLdProps {
  data: Record<string, any>;
}

/**
 * Componente para inyectar datos estructurados (JSON-LD) en el head.
 * Útil para SEO en aplicaciones SPA.
 */
export const JsonLd: React.FC<JsonLdProps> = ({ data }) => {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }}
    />
  );
};
