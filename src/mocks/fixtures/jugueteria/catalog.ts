import { PHOTOS, pexelsUrl } from './images';

export type AgeRange = '0-2' | '3-5' | '6-8' | '9+';
export type CategoryId =
  | 'cat_bebes'
  | 'cat_didacticos'
  | 'cat_construccion'
  | 'cat_munecas'
  | 'cat_vehiculos'
  | 'cat_mesa'
  | 'cat_aire_libre'
  | 'cat_arte'
  | 'cat_peluches';

export const AGE_LABELS: Record<AgeRange, string> = {
  '0-2': '0 a 2 años',
  '3-5': '3 a 5 años',
  '6-8': '6 a 8 años',
  '9+': '9 años o más',
};

export const CATEGORY_SEEDS: readonly { id: CategoryId; name: string; slug: string; imagePhoto: number }[] = [
  { id: 'cat_bebes', name: 'Bebés', slug: 'bebes', imagePhoto: 3875217 },
  { id: 'cat_didacticos', name: 'Didácticos y STEM', slug: 'didacticos-y-stem', imagePhoto: 4013157 },
  { id: 'cat_construccion', name: 'Construcción', slug: 'construccion', imagePhoto: 3661389 },
  { id: 'cat_munecas', name: 'Muñecas y casas', slug: 'munecas-y-casas', imagePhoto: 8205909 },
  { id: 'cat_vehiculos', name: 'Vehículos y pistas', slug: 'vehiculos-y-pistas', imagePhoto: 3567681 },
  { id: 'cat_mesa', name: 'Juegos de mesa', slug: 'juegos-de-mesa', imagePhoto: 6114952 },
  { id: 'cat_aire_libre', name: 'Aire libre', slug: 'aire-libre', imagePhoto: 32314817 },
  { id: 'cat_arte', name: 'Arte y manualidades', slug: 'arte-y-manualidades', imagePhoto: 187334 },
  { id: 'cat_peluches', name: 'Peluches', slug: 'peluches', imagePhoto: 245914 },
];

export const COLLECTION_SEEDS = [
  { id: 'col_featured', name: 'Destacados' },
  { id: 'col_new', name: 'Novedades' },
  { id: 'col_gifts', name: 'Regalos por edad' },
  { id: 'col_sale', name: 'Liquidación' },
] as const;

type CollectionId = (typeof COLLECTION_SEEDS)[number]['id'];

export interface VariantSeed {
  label: string;
  stock: number;
  priceCop?: number;
}

export interface ProductSeed {
  slug: string;
  name: string;
  category: CategoryId;
  priceCop: number;
  compareAtPriceCop?: number;
  age: AgeRange;
  summary: string;
  /** Ids de foto de Pexels; vacío = producto sin imagen (caso límite). */
  photos: readonly number[];
  /** Cuántas fotos de la galería usan recortes distintos del primer id (galería larga). */
  galleryExtra?: number;
  stock?: number;
  optionName?: string;
  variants?: readonly VariantSeed[];
  status?: 'draft' | 'active' | 'archived';
  collections?: readonly CollectionId[];
  descriptionHtml?: string;
  /** Servicio que se reserva con cita (sin inventario). Su configuración de agenda vive en `mocks/bookings`. */
  service?: boolean;
}

const P = PHOTOS;

export const PRODUCT_SEEDS: readonly ProductSeed[] = [
  // Bebés
  { slug: 'sonajero-madera-bolitas', name: 'Sonajero de madera con bolitas', category: 'cat_bebes', priceCop: 28900, age: '0-2', summary: 'Sonajero de madera lisa con bolitas de colores, fácil de agarrar para manos pequeñas.', photos: [P.rattle], stock: 40, collections: ['col_gifts'] },
  { slug: 'torre-aros-arcoiris', name: 'Torre de aros apilables arcoíris', category: 'cat_bebes', priceCop: 39900, age: '0-2', summary: 'Seis aros de colores para apilar sobre una base estable.', photos: [P.stackingRings, P.toysOnFloor], stock: 25, collections: ['col_featured', 'col_gifts'] },
  { slug: 'xilofono-8-notas', name: 'Xilófono de colores 8 notas', category: 'cat_bebes', priceCop: 49900, compareAtPriceCop: 59900, age: '0-2', summary: 'Xilófono con ocho teclas de colores y baqueta de madera.', photos: [P.xylophone, P.toysOnFloor], stock: 60, collections: ['col_sale'] },
  { slug: 'bloques-blandos-12-piezas', name: 'Bloques blandos apilables 12 piezas', category: 'cat_bebes', priceCop: 54900, age: '0-2', summary: 'Bloques livianos de espuma con texturas para explorar.', photos: [P.blocksChild], optionName: 'Color', variants: [{ label: 'Pastel', stock: 18 }, { label: 'Primarios', stock: 0 }], collections: ['col_new'] },
  { slug: 'camion-arrastre-madera', name: 'Camión de arrastre de madera', category: 'cat_bebes', priceCop: 34900, age: '0-2', summary: 'Camión con cuerda para arrastrar y tres bloques de carga.', photos: [P.toysOnFloor], stock: 1 },
  { slug: 'gimnasio-actividades-bebe', name: 'Gimnasio de actividades para bebé', category: 'cat_bebes', priceCop: 119900, age: '0-2', summary: 'Manta con arco, espejo y juguetes colgantes.', photos: [P.rattle, P.stackingRings], stock: 0 },

  // Didácticos y STEM
  { slug: 'robot-programable-ninos', name: 'Robot programable para niños', category: 'cat_didacticos', priceCop: 189900, age: '6-8', summary: 'Robot que se programa con tarjetas de colores, sin pantalla.', photos: [P.robotPlastic, P.robotPuddle], stock: 14, collections: ['col_featured'] },
  { slug: 'robot-luces-interactivo', name: 'Robot interactivo con luces', category: 'cat_didacticos', priceCop: 159900, compareAtPriceCop: 199900, age: '6-8', summary: 'Robot blanco con ojos luminosos que responde al tacto.', photos: [P.robotEyes], stock: 9, collections: ['col_sale'] },
  { slug: 'robot-cuerda-clasico', name: 'Robot de cuerda clásico', category: 'cat_didacticos', priceCop: 42900, age: '3-5', summary: 'Robot de cuerda que camina y mueve los brazos.', photos: [P.robotWhite], stock: 33 },
  { slug: 'robot-explorador-espacial', name: 'Robot explorador espacial', category: 'cat_didacticos', priceCop: 129900, age: '9+', summary: 'Robot articulado de acabado gris, ideal para coleccionar.', photos: [P.robotGray], stock: 12, collections: ['col_new'] },
  { slug: 'robot-rosa-bailarin', name: 'Robot bailarín con música', category: 'cat_didacticos', priceCop: 99900, age: '3-5', summary: 'Baila, canta y parpadea con tres modos de juego.', photos: [P.robotPink, P.robotFloor], stock: 20, collections: ['col_gifts'] },
  { slug: 'tablero-formas-montessori', name: 'Tablero de formas y encaje tipo Montessori', category: 'cat_didacticos', priceCop: 64900, age: '3-5', summary: 'Formas de madera para clasificar y encajar por color.', photos: [P.blocksWooden], stock: 17 },
  { slug: 'kit-ciencia-30-experimentos', name: 'Kit de ciencia con 30 experimentos', category: 'cat_didacticos', priceCop: 89900, age: '6-8', summary: 'Guía ilustrada y materiales para experimentos seguros en casa.', photos: [], stock: 22 },

  // Construcción
  { slug: 'bloques-madera-100-piezas', name: 'Bloques de madera 100 piezas', category: 'cat_construccion', priceCop: 79900, age: '3-5', summary: 'Piezas de varias formas y colores en bolsa de tela.', photos: [P.blocksChild, P.blocksPlay, P.blocksGirls], galleryExtra: 3, stock: 45, collections: ['col_featured'] },
  { slug: 'bloques-colores-50-piezas', name: 'Bloques de colores 50 piezas', category: 'cat_construccion', priceCop: 59900, age: '3-5', summary: 'Bloques de madera pintados para torres y puentes.', photos: [P.blocksKindergarten], stock: 30 },
  { slug: 'set-construccion-250-piezas', name: 'Set de construcción 250 piezas', category: 'cat_construccion', priceCop: 139900, compareAtPriceCop: 169900, age: '6-8', summary: 'Piezas de encaje con manual para doce modelos.', photos: [P.blocksPlay], stock: 28, collections: ['col_sale'] },
  { slug: 'bloques-encaje-xl-40-piezas', name: 'Bloques de encaje XL 40 piezas', category: 'cat_construccion', priceCop: 69900, age: '0-2', summary: 'Piezas grandes pensadas para manos pequeñas.', photos: [P.blocksWooden], stock: 3 },
  { slug: 'mega-set-construccion-creativa-500-piezas', name: 'Mega set de construcción creativa para niños y niñas con 500 piezas de colores, base reversible y manual ilustrado de ideas', category: 'cat_construccion', priceCop: 249900, age: '9+', summary: 'Nombre largo a propósito para probar cortes de texto en tarjetas, carrito y checkout.', photos: [P.blocksGirls, P.blocksKindergarten], stock: 8, collections: ['col_new'] },
  { slug: 'ciudad-bloques-300-piezas', name: 'Ciudad de bloques 300 piezas', category: 'cat_construccion', priceCop: 159900, age: '6-8', summary: 'Edificios, calles y vehículos para armar una ciudad.', photos: [P.blocksPlay, P.blocksChild, P.blocksGirls, P.blocksWooden, P.blocksKindergarten, P.toysOnFloor], galleryExtra: 2, stock: 15 },

  // Muñecas y casas
  { slug: 'casa-munecas-madera-3-pisos', name: 'Casa de muñecas de madera 3 pisos', category: 'cat_munecas', priceCop: 389900, age: '3-5', summary: 'Casa de tres pisos con escalera y muebles incluidos.', photos: [P.dollhouseWood, P.dollhouseToy], stock: 6, collections: ['col_featured', 'col_gifts'] },
  { slug: 'casa-carton-armable-pintable', name: 'Casa de cartón armable y pintable', category: 'cat_munecas', priceCop: 74900, age: '3-5', summary: 'Casa de cartón para armar y decorar con marcadores.', photos: [P.dollhouseCardboard], stock: 38 },
  { slug: 'casa-juguete-cocina', name: 'Casa de juguete con cocina', category: 'cat_munecas', priceCop: 219900, age: '3-5', summary: 'Casa de madera con cocina, mesa y dos sillas.', photos: [P.dollhouseToy, P.kitchenToy], stock: 10 },
  { slug: 'muneca-trapo-35-cm', name: 'Muñeca de trapo 35 cm', category: 'cat_munecas', priceCop: 49900, age: '0-2', summary: 'Muñeca de tela suave y lavable.', photos: [], optionName: 'Color de vestido', variants: [{ label: 'Rojo', stock: 12 }, { label: 'Azul', stock: 7 }, { label: 'Verde', stock: 0 }] },
  { slug: 'cocinita-madera-accesorios', name: 'Cocinita de madera con accesorios', category: 'cat_munecas', priceCop: 259900, age: '3-5', summary: 'Cocina con horno, estufa y juego de ollas.', photos: [P.kitchenGirl, P.kitchenPlay, P.kitchenTea], stock: 7, collections: ['col_featured'] },

  // Vehículos y pistas
  { slug: 'pista-carreras-2-autos', name: 'Pista de carreras con 2 autos', category: 'cat_vehiculos', priceCop: 189900, compareAtPriceCop: 229900, age: '6-8', summary: 'Pista con curvas, dos autos y mandos de velocidad.', photos: [P.raceTrack], stock: 19, collections: ['col_featured', 'col_sale'] },
  { slug: 'tren-madera-vagones-numerados', name: 'Tren de madera con vagones numerados', category: 'cat_vehiculos', priceCop: 74900, age: '3-5', summary: 'Locomotora y vagones numerados para aprender a contar.', photos: [P.woodenTrain], stock: 21, collections: ['col_gifts'] },
  { slug: 'tractor-construccion', name: 'Tractor de construcción', category: 'cat_vehiculos', priceCop: 44900, age: '3-5', summary: 'Tractor de plástico resistente con pala móvil.', photos: [P.toysOnFloor], stock: 35 },

  // Juegos de mesa
  { slug: 'ajedrez-madera-infantil', name: 'Ajedrez de madera tamaño infantil', category: 'cat_mesa', priceCop: 84900, age: '6-8', summary: 'Tablero y piezas de madera con reglas ilustradas.', photos: [P.chessBoard], stock: 16, collections: ['col_featured'] },
  { slug: 'ajedrez-magnetico-viaje', name: 'Ajedrez magnético de viaje', category: 'cat_mesa', priceCop: 39900, age: '6-8', summary: 'Tablero plegable con piezas magnéticas.', photos: [P.chessSet], stock: 44 },
  { slug: 'piezas-ajedrez-negras-repuesto', name: 'Piezas de ajedrez negras (repuesto)', category: 'cat_mesa', priceCop: 24900, age: '9+', summary: 'Juego de piezas negras de repuesto.', photos: [P.chessBlack], stock: 0 },
  { slug: 'rompecabezas-colores-100', name: 'Rompecabezas de colores 100 piezas', category: 'cat_mesa', priceCop: 32900, age: '3-5', summary: 'Piezas grandes de cartón grueso con acabado brillante.', photos: [P.puzzleColor, P.puzzleScattered], stock: 29, collections: ['col_gifts'] },
  { slug: 'rompecabezas-geometrico-madera', name: 'Rompecabezas geométrico de madera', category: 'cat_mesa', priceCop: 47900, age: '3-5', summary: 'Piezas de madera para formar figuras de colores.', photos: [P.puzzleMixed, P.puzzleWhite], stock: 18 },
  { slug: 'rompecabezas-piezas-surtidas-300', name: 'Rompecabezas 300 piezas surtidas', category: 'cat_mesa', priceCop: 52900, age: '9+', summary: 'Rompecabezas de 300 piezas con póster de referencia.', photos: [P.puzzlePieces], stock: 11 },

  // Aire libre
  { slug: 'bicicleta-sin-pedales-balance', name: 'Bicicleta de equilibrio sin pedales', category: 'cat_aire_libre', priceCop: 229900, age: '3-5', summary: 'Bicicleta ligera para aprender a mantener el equilibrio.', photos: [P.toyBike], optionName: 'Color', variants: [{ label: 'Amarillo', stock: 9 }, { label: 'Azul', stock: 4 }], collections: ['col_featured'] },
  { slug: 'patineta-scooter-plegable', name: 'Scooter plegable de tres ruedas', category: 'cat_aire_libre', priceCop: 169900, age: '6-8', summary: 'Scooter plegable con manubrio ajustable.', photos: [P.scooter], stock: 13 },
  { slug: 'balon-futbol-infantil', name: 'Balón de fútbol infantil nº 4', category: 'cat_aire_libre', priceCop: 49900, age: '6-8', summary: 'Balón cosido a mano, tamaño recomendado para niños.', photos: [P.footballKid, P.ballPitch], stock: 70 },
  { slug: 'pistola-agua-grande', name: 'Pistola de agua de gran alcance', category: 'cat_aire_libre', priceCop: 29900, compareAtPriceCop: 36900, age: '6-8', summary: 'Depósito de 500 ml y chorro continuo.', photos: [P.waterGunShore, P.waterGunStreet], stock: 55, collections: ['col_sale'] },

  // Arte y manualidades
  { slug: 'crayones-jumbo-24', name: 'Crayones jumbo 24 colores', category: 'cat_arte', priceCop: 18900, age: '3-5', summary: 'Crayones gruesos y lavables.', photos: [P.crayonsDrawing], stock: 120 },
  { slug: 'set-arte-completo', name: 'Set de arte completo en maletín', category: 'cat_arte', priceCop: 69900, age: '6-8', summary: 'Colores, pinceles, pinturas y papel en maletín plástico.', photos: [P.artMaterials], stock: 32, collections: ['col_gifts'] },
  { slug: 'colores-madera-36', name: 'Colores de madera 36 unidades', category: 'cat_arte', priceCop: 34900, age: '6-8', summary: 'Colores de mina suave con tajalápiz.', photos: [P.coloredPencils], stock: 58 },
  { slug: 'plastilina-12-colores', name: 'Plastilina 12 colores con moldes', category: 'cat_arte', priceCop: 24900, age: '3-5', summary: 'Plastilina no tóxica con cuatro moldes.', photos: [P.clayKids], stock: 80 },
  { slug: 'arcilla-arcoiris-modelar', name: 'Arcilla arcoíris para modelar', category: 'cat_arte', priceCop: 31900, age: '6-8', summary: 'Barras de arcilla suave en colores vivos.', photos: [P.clayRainbow], stock: 5 },

  // Peluches
  { slug: 'oso-peluche-lazo-rojo', name: 'Oso de peluche con lazo rojo', category: 'cat_peluches', priceCop: 59900, age: '0-2', summary: 'Peluche suave con lazo de tela.', photos: [P.plushBow], optionName: 'Tamaño', variants: [{ label: '30 cm', stock: 20 }, { label: '60 cm', stock: 6, priceCop: 99900 }], collections: ['col_featured', 'col_gifts'] },
  { slug: 'oso-peluche-camiseta-te-quiero', name: 'Oso de peluche con camiseta «te quiero»', category: 'cat_peluches', priceCop: 64900, age: '3-5', summary: 'Oso con camiseta bordada.', photos: [P.plushShirt], stock: 14 },
  { slug: 'oso-peluche-cama', name: 'Oso de peluche para dormir', category: 'cat_peluches', priceCop: 54900, compareAtPriceCop: 69900, age: '0-2', summary: 'Peluche suave y lavable para la cuna.', photos: [P.plushBed], stock: 27, collections: ['col_sale'] },
  { slug: 'panda-peluche-grande', name: 'Panda de peluche grande', category: 'cat_peluches', priceCop: 89900, age: '3-5', summary: 'Panda grande de 50 cm, ideal para regalo.', photos: [P.plushPanda], stock: 12, collections: ['col_gifts'] },
  { slug: 'peluches-amigos-orangutan-oso', name: 'Pareja de peluches oso y orangután', category: 'cat_peluches', priceCop: 119900, age: '3-5', summary: 'Dos peluches de 40 cm que se venden juntos.', photos: [P.plushPair], stock: 9, collections: ['col_new'] },

  // Casos para el panel y la tienda
  { slug: 'set-descripcion-html-prueba', name: 'Set de prueba con descripción HTML', category: 'cat_didacticos', priceCop: 38900, age: '6-8', summary: 'Caso para probar SafeHtml: la descripción trae etiquetas no permitidas.', photos: [P.puzzleScattered], stock: 10, descriptionHtml: '<p>Descripción con <strong>negrita</strong> y <em>cursiva</em>.</p><ul><li>Primer punto</li><li>Segundo punto</li></ul><script>window.__mockXss = 1</script><p><a href="javascript:void(0)">enlace no permitido</a></p>' },
  { slug: 'borrador-bicicleta-ruedas-auxiliares', name: 'Bicicleta con ruedas auxiliares (borrador)', category: 'cat_aire_libre', priceCop: 279900, age: '6-8', summary: 'Producto aún sin publicar.', photos: [P.toyBike], stock: 0, status: 'draft' },
  { slug: 'borrador-set-pintura-dedos', name: 'Set de pintura de dedos (borrador)', category: 'cat_arte', priceCop: 27900, age: '3-5', summary: 'Producto aún sin publicar.', photos: [P.artMaterials], stock: 40, status: 'draft' },
  { slug: 'borrador-mesa-actividades', name: 'Mesa de actividades (borrador)', category: 'cat_bebes', priceCop: 199900, age: '0-2', summary: 'Producto aún sin publicar.', photos: [], stock: 0, status: 'draft' },
  // Servicios con cita (agenda y reservas)
  { slug: 'taller-manualidades-ninos', name: 'Taller de manualidades para niños', category: 'cat_arte', priceCop: 45000, age: '6-8', summary: 'Taller guiado de 90 minutos con materiales incluidos, en grupos pequeños.', photos: [P.artMaterials], stock: 999, service: true },
  { slug: 'asesoria-personalizada-regalos', name: 'Asesoría personalizada de regalos', category: 'cat_didacticos', priceCop: 25000, age: '3-5', summary: 'Una persona de la tienda te ayuda a elegir el regalo ideal según la edad y los gustos.', photos: [P.puzzleColor], stock: 999, service: true },
  { slug: 'sala-fiestas-infantiles', name: 'Sala de fiestas infantiles', category: 'cat_arte', priceCop: 380000, age: '3-5', summary: 'Alquiler de la sala por 2 horas, con mesas y decoración básica.', photos: [P.clayKids], stock: 999, service: true },
  { slug: 'club-juego-semanal', name: 'Club de juego semanal', category: 'cat_didacticos', priceCop: 18000, age: '6-8', summary: 'Sesiones de una hora de juegos de mesa guiados, en grupo.', photos: [P.puzzleMixed], stock: 999, service: true },
  { slug: 'archivado-pista-vintage', name: 'Pista de carreras vintage (archivado)', category: 'cat_vehiculos', priceCop: 149900, age: '9+', summary: 'Producto retirado del catálogo.', photos: [P.raceTrack], stock: 0, status: 'archived' },
];

export const photoUrls = (seed: ProductSeed): string[] => {
  const base = seed.photos.map((id) => pexelsUrl(id));
  const extra = Array.from({ length: seed.galleryExtra ?? 0 }, (_, index) => {
    const id = seed.photos[index % Math.max(seed.photos.length, 1)];
    return id === undefined ? '' : pexelsUrl(id, 800, index + 1);
  }).filter((url) => url !== '');
  return [...base, ...extra];
};
