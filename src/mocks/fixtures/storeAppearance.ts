import {
  createAppearanceForLayout,
  fromLegacyAppearance,
  type SocialLinkInput,
  type StoreAppearance,
  type StoreAppearanceImage,
  type StoreBanner,
} from '@/shared/storefront-theme';
import { PHOTOS, pexelsPhotoUrl } from './jugueteria/images';

/** Foto de Pexels con el recorte y el texto alternativo que exige la apariencia publicada. */
const appearanceImage = (
  photoId: number,
  alt: string,
  width: number,
  height: number,
  focalX = 0.5,
  focalY = 0.5,
): StoreAppearanceImage => ({
  url: pexelsPhotoUrl(photoId, width, height),
  alt,
  width,
  height,
  focalX,
  focalY,
});

const HERO_IMAGE = appearanceImage(
  PHOTOS.blocksGirls,
  'Dos niñas construyen con bloques de madera sobre una mesa',
  1600,
  900,
  0.5,
  0.45,
);

const STORY_IMAGE = appearanceImage(
  PHOTOS.clayKids,
  'Niños creando figuras de colores con plastilina en un taller',
  1200,
  900,
);

const BANNER_WORKSHOP = appearanceImage(
  PHOTOS.artMaterials,
  'Materiales de arte y manualidades ordenados sobre una mesa',
  1200,
  800,
);

const BANNER_TOYS = appearanceImage(
  PHOTOS.toysOnFloor,
  'Juguetes de madera y de colores sobre una superficie clara',
  1200,
  800,
);

/**
 * Banners de ejemplo con los tres estilos del editor (imagen con texto, solo texto y solo imagen).
 * Sin precios, descuentos ni urgencia artificial: el copy solo describe lo que la tienda ofrece.
 */
const BANNERS: readonly StoreBanner[] = [
  {
    style: 'image_text',
    title: 'Talleres para crear en familia',
    text: 'Manualidades guiadas por edades, con materiales incluidos.',
    ctaLabel: 'Ver talleres',
    ctaTarget: 'catalog',
    image: BANNER_WORKSHOP,
  },
  {
    style: 'text',
    title: 'Armamos tu regalo',
    text: 'Cuéntanos la edad y los gustos; te ayudamos a elegir sin costo.',
    ctaLabel: 'Explorar regalos',
    ctaTarget: 'catalog',
    image: null,
  },
  {
    style: 'image',
    title: null,
    text: null,
    ctaLabel: null,
    ctaTarget: 'catalog',
    image: BANNER_TOYS,
  },
];

/** Redes de ejemplo para mostrar la sección social del motor OS 2.0 en la tienda de desarrollo. */
const SOCIAL_LINKS: readonly SocialLinkInput[] = [
  { network: 'instagram', url: 'https://www.instagram.com/lajugueteria' },
  { network: 'facebook', url: 'https://www.facebook.com/lajugueteria' },
  { network: 'tiktok', url: 'https://www.tiktok.com/@lajugueteria' },
  { network: 'whatsapp', url: 'https://wa.me/573001234567' },
  { network: 'website', url: 'https://lajugueteria.example.com' },
];

/**
 * Apariencia inicial de la tienda de ejemplo: la estructura editorial con todas sus secciones
 * activas, tipografía redondeada y fotos libres de Pexels. Deja ver de una vez la portada, los
 * banners, la historia, las categorías, los destacados, las opiniones, los aliados, las preguntas
 * y el resumen de políticas; el pie cubre los datos de contacto y el centro legal.
 */
export const createStoreAppearanceFixture = (): StoreAppearance => {
  const base = createAppearanceForLayout('editorial_magazine');
  const appearance: StoreAppearance = {
    ...base,
    colors: { primary: '#be123c', accent: '#0f766e' },
    fontPairId: 'rounded',
    radius: 'lg',
    density: 'comfortable',
    sections: base.sections.map((section) => ({ ...section, enabled: true })),
    content: {
      announcement: 'Envíos a todo el país · Armamos tu regalo sin costo',
      heroTitle: 'Juguetes que despiertan la imaginación',
      heroSubtitle: 'Piezas de madera, juegos para compartir y talleres para crear. Elige por edad y recibe en casa.',
      storyTitle: 'Juguetes para crecer jugando',
      storyBody:
        'Creemos en los juguetes que se comparten, se reparan y pasan de una generación a otra. Por eso seleccionamos piezas de madera, juegos de mesa y materiales para crear con las manos.\n\nCada recomendación parte de la edad, los intereses y el momento de la familia. Si tienes dudas, escríbenos: te ayudamos a elegir el regalo que de verdad se va a usar.',
      testimonials: [
        {
          quote: 'Encontré el regalo de cumpleaños en cinco minutos. Me explicaron qué era adecuado para la edad y llegó muy bien empacado.',
          author: 'Laura, mamá de Martín',
        },
        {
          quote: 'Los talleres son el plan favorito de mis hijos. Salen con algo hecho por ellos y con ganas de volver.',
          author: 'Andrés, papá de dos',
        },
        {
          quote: 'La cocinita de madera lleva dos años en casa y sigue como nueva. Se nota que eligieron materiales buenos.',
          author: 'Camila, clienta desde 2023',
        },
      ],
      testimonialsConfirmed: true,
      faq: [
        {
          question: '¿Cómo eligen los juguetes por edad?',
          answer: 'Cada ficha indica el rango recomendado y las habilidades que trabaja. Si estás entre dos edades, escríbenos y te contamos cuál conviene según el niño o la niña.',
        },
        {
          question: '¿Hacen envíos a todo el país?',
          answer: 'Sí. Despachamos a toda Colombia y el plazo estimado aparece antes de pagar. En Medellín también puedes elegir envío express.',
        },
        {
          question: '¿Puedo cambiar o devolver un juguete?',
          answer: 'Sí. Revisa la política de cambios y devoluciones del centro legal; allí están el plazo, las condiciones y cómo iniciar el proceso.',
        },
        {
          question: '¿Los talleres incluyen los materiales?',
          answer: 'Sí. Cada taller indica la duración y los materiales incluidos. Reservas el cupo desde la ficha del servicio y recibes la confirmación de la cita.',
        },
        {
          question: '¿Cómo puedo pagar?',
          answer: 'Puedes pagar con tarjeta, PSE o Nequi mediante la pasarela, por transferencia bancaria o contra entrega, según lo que ofrezca el checkout.',
        },
        {
          question: '¿Puedo pedir ayuda para elegir un regalo?',
          answer: 'Claro. Cuéntanos la edad, los intereses y el presupuesto; te proponemos opciones del catálogo sin costo y sin compromiso.',
        },
      ],
      steps: [
        { title: 'Elige por edad', description: 'Filtra el catálogo por el rango de edad y los intereses del niño o la niña.' },
        { title: 'Confirma los detalles', description: 'Revisa disponibilidad, envío y forma de pago antes de terminar la compra.' },
        { title: 'Recibe y juega', description: 'Sigue el pedido y recibe el paquete en la dirección que indiques.' },
      ],
    },
    product: { showRelated: true },
    cart: { showSuggestions: true },
    heroVariant: 'image',
    listing: { defaultSort: 'popular' },
    partners: [
      { name: 'Feria del Juguete', url: 'https://placehold.co/240x80/fdf2f8/9f1239?text=Feria+del+Juguete', width: 240, height: 80 },
      { name: 'Maderas del Valle', url: 'https://placehold.co/240x80/f0fdfa/115e59?text=Maderas+del+Valle', width: 240, height: 80 },
      { name: 'Taller Creativo', url: 'https://placehold.co/240x80/fff7ed/9a3412?text=Taller+Creativo', width: 240, height: 80 },
    ],
    banners: [...BANNERS],
    logo: null,
    hero: HERO_IMAGE,
    story: STORY_IMAGE,
  };

  return {
    ...appearance,
    document: fromLegacyAppearance(appearance, { socialLinks: SOCIAL_LINKS }),
  };
};
