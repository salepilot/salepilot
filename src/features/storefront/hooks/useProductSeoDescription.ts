import { useEffect } from 'react';

const DESCRIPTION_NAME = 'description';
const DESCRIPTION_META = 'meta[name=description]';

/** Aplica la descripción SEO del producto a la etiqueta meta mientras la ficha está montada y restaura la anterior al salir. */
export function useProductSeoDescription(seoDescription: string | undefined): void {
  useEffect(() => {
    if (!seoDescription) return;
    let descriptionMeta = document.querySelector<HTMLMetaElement>(DESCRIPTION_META);
    const createdMeta = descriptionMeta === null;
    if (!descriptionMeta) {
      descriptionMeta = document.createElement('meta');
      descriptionMeta.name = DESCRIPTION_NAME;
      document.head.append(descriptionMeta);
    }
    const previousDescription = descriptionMeta.content;
    descriptionMeta.content = seoDescription;
    return () => {
      if (createdMeta) descriptionMeta?.remove();
      else if (descriptionMeta) descriptionMeta.content = previousDescription;
    };
  }, [seoDescription]);
}
