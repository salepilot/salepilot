// @ts-nocheck
import type { StoreCategory, StoreProductDetail, StoreProductSummary } from '@/shared/api';

export const mockCategories: StoreCategory[] = [
  {
    id: 'cat-calzado',
    slug: 'calzado',
    name: 'Calzado',
    description: 'Zapatos y calzado artesanal 100% cuero colombiano',
    productCount: 42,
    children: [
      { id: 'cat-calzado-formal', slug: 'calzado-formal', name: 'Calzado Formal', productCount: 15 },
      { id: 'cat-calzado-casual', slug: 'calzado-casual', name: 'Calzado Casual', productCount: 15 },
      { id: 'cat-botas', slug: 'botas-y-botines', name: 'Botas y Botines', productCount: 12 },
    ],
  },
  {
    id: 'cat-marroquineria',
    slug: 'marroquineria',
    name: 'Marroquinería',
    description: 'Bolsos, morrales y accesorios de marroquinería fina',
    productCount: 45,
    children: [
      { id: 'cat-bolsos', slug: 'bolsos-y-carteras', name: 'Bolsos y Carteras', productCount: 18 },
      { id: 'cat-billeteras', slug: 'billeteras', name: 'Billeteras y Monederos', productCount: 15 },
      { id: 'cat-morrales', slug: 'morrales-maletines', name: 'Morrales y Maletines', productCount: 12 },
    ],
  },
  {
    id: 'cat-accesorios',
    slug: 'accesorios',
    name: 'Accesorios',
    description: 'Complementos elegantes y detalles de estilo',
    productCount: 38,
    children: [
      { id: 'cat-cinturones', slug: 'cinturones', name: 'Cinturones de Cuero', productCount: 14 },
      { id: 'cat-bufandas', slug: 'bufandas-y-chalinas', name: 'Bufandas y Chalinas', productCount: 12 },
      { id: 'cat-relojes', slug: 'relojeria-clasica', name: 'Relojería Clásica', productCount: 12 },
    ],
  },
];

const createSvgPlaceholder = (title: string, color: string) => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" viewBox="0 0 400 400">
    <rect width="400" height="400" fill="#f8fafc"/>
    <rect x="20" y="20" width="360" height="360" rx="16" fill="${color}" fill-opacity="0.08" stroke="${color}" stroke-width="2" stroke-opacity="0.2"/>
    <circle cx="200" cy="180" r="64" fill="${color}" fill-opacity="0.15"/>
    <text x="200" y="190" font-family="system-ui, sans-serif" font-size="28" font-weight="bold" fill="${color}" text-anchor="middle">${title.slice(0, 3).toUpperCase()}</text>
    <text x="200" y="290" font-family="system-ui, sans-serif" font-size="16" font-weight="600" fill="#334155" text-anchor="middle">${title.slice(0, 24)}</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
};

const baseCatalog = [
  // 1. Calzado Formal (15 items)
  { name: 'Zapato Oxford Clásico En Cuero', cat: 'calzado-formal', price: 249000, compare: 289000, color: '#1e293b' },
  { name: 'Zapato Derby Cuero Graso Miel', cat: 'calzado-formal', price: 235000, compare: undefined, color: '#92400e' },
  { name: 'Mocasín Penny Leather Negro', cat: 'calzado-formal', price: 219000, compare: 259000, color: '#0f172a' },
  { name: 'Zapato Monkstrap Doble Hebilla', cat: 'calzado-formal', price: 269000, compare: 310000, color: '#78350f' },
  { name: 'Zapato Bostonian Elegante Borgoña', cat: 'calzado-formal', price: 255000, compare: undefined, color: '#881337' },
  { name: 'Mocasín Tassel Borlas Cuero Café', cat: 'calzado-formal', price: 229000, compare: 279000, color: '#713f12' },
  { name: 'Zapato Formal Cap Toe Habano', cat: 'calzado-formal', price: 245000, compare: undefined, color: '#854d0e' },
  { name: 'Zapato Ejecutivo Suela Cuero Premium', cat: 'calzado-formal', price: 299000, compare: 349000, color: '#18181b' },
  { name: 'Mocasín Italiano Sin Forro Azul', cat: 'calzado-formal', price: 215000, compare: undefined, color: '#1e3a8a' },
  { name: 'Zapato Brogue Perforado Cognac', cat: 'calzado-formal', price: 259000, compare: 299000, color: '#b45309' },
  { name: 'Zapato Smoking Charol Ceremonia', cat: 'calzado-formal', price: 320000, compare: undefined, color: '#09090b' },
  { name: 'Zapato Blucher Suela Ultraliviana', cat: 'calzado-formal', price: 199000, compare: 239000, color: '#451a03' },
  { name: 'Mocasín Driving Granulado Tabaco', cat: 'calzado-formal', price: 189000, compare: undefined, color: '#78350f' },
  { name: 'Zapato Oxford Charol Gala', cat: 'calzado-formal', price: 285000, compare: 330000, color: '#020617' },
  { name: 'Zapato Confort Plantilla Ortopédica', cat: 'calzado-formal', price: 210000, compare: undefined, color: '#27272a' },

  // 2. Calzado Casual (15 items)
  { name: 'Sneaker Urbano Minimalista Blanco', cat: 'calzado-casual', price: 179000, compare: 219000, color: '#475569' },
  { name: 'Tenis Cuero Napa Suela Gruesa', cat: 'calzado-casual', price: 189000, compare: undefined, color: '#1e293b' },
  { name: 'Sneaker Retro Gamuza Oliva', cat: 'calzado-casual', price: 195000, compare: 235000, color: '#365314' },
  { name: 'Alpargata Cuero Perforado Verano', cat: 'calzado-casual', price: 139000, compare: undefined, color: '#78350f' },
  { name: 'Sneaker Runner Cuero y Malla Gris', cat: 'calzado-casual', price: 209000, compare: 249000, color: '#4b5563' },
  { name: 'Tenis Casual Slip-On Sin Cordones', cat: 'calzado-casual', price: 165000, compare: undefined, color: '#1e1b4b' },
  { name: 'Zapato Náutico Clásico Azul Marino', cat: 'calzado-casual', price: 199000, compare: 239000, color: '#172554' },
  { name: 'Sneaker High Top Bota Cuero', cat: 'calzado-casual', price: 225000, compare: undefined, color: '#262626' },
  { name: 'Tenis Confort Suela EVA Miel', cat: 'calzado-casual', price: 175000, compare: 210000, color: '#a16207' },
  { name: 'Zapatilla Urbana Cuero Nobuk Caramelo', cat: 'calzado-casual', price: 185000, compare: undefined, color: '#b45309' },
  { name: 'Sneaker Monocromático Negro Mate', cat: 'calzado-casual', price: 190000, compare: 220000, color: '#09090b' },
  { name: 'Tenis Skate Suela Vulcanizada Crudo', cat: 'calzado-casual', price: 160000, compare: undefined, color: '#57534e' },
  { name: 'Zapato Casual Deportivo Microfibra', cat: 'calzado-casual', price: 155000, compare: 189000, color: '#334155' },
  { name: 'Tenis Lona y Cuero Arena', cat: 'calzado-casual', price: 149000, compare: undefined, color: '#78716c' },
  { name: 'Mocasín Casual Gamuza Gris Perla', cat: 'calzado-casual', price: 179000, compare: 215000, color: '#64748b' },

  // 3. Botas y Botines (12 items)
  { name: 'Bota Chelsea Clásica Cuero Café', cat: 'botas-y-botines', price: 279000, compare: 329000, color: '#78350f' },
  { name: 'Botín Campero Piel Encerada Negro', cat: 'botas-y-botines', price: 289000, compare: undefined, color: '#171717' },
  { name: 'Bota Militar Suela Track Robusta', cat: 'botas-y-botines', price: 299000, compare: 350000, color: '#0f172a' },
  { name: 'Botín Desert Chukka Nobuk Miel', cat: 'botas-y-botines', price: 239000, compare: undefined, color: '#a16207' },
  { name: 'Bota Montaña Cuero Hidrófugo', cat: 'botas-y-botines', price: 320000, compare: 375000, color: '#451a03' },
  { name: 'Botín Chelsea Suela Crepé Arena', cat: 'botas-y-botines', price: 265000, compare: undefined, color: '#a8a29e' },
  { name: 'Bota Motera Doble Correa Hebilla', cat: 'botas-y-botines', price: 310000, compare: 360000, color: '#09090b' },
  { name: 'Botín Tacón Cubano Cuero Vintage', cat: 'botas-y-botines', price: 275000, compare: undefined, color: '#713f12' },
  { name: 'Bota Caña Media Forro Térmico', cat: 'botas-y-botines', price: 335000, compare: 390000, color: '#292524' },
  { name: 'Botín Urbano Cremallera Lateral', cat: 'botas-y-botines', price: 259000, compare: undefined, color: '#1e293b' },
  { name: 'Bota de Trabajo Trabajo Pesado Certificada', cat: 'botas-y-botines', price: 295000, compare: 340000, color: '#9a3412' },
  { name: 'Botín Chelsea Gamuza Gris Humo', cat: 'botas-y-botines', price: 269000, compare: undefined, color: '#52525b' },

  // 4. Bolsos y Carteras (18 items)
  { name: 'Bolso Tote Bag Cuero Genuino Negro', cat: 'bolsos-y-carteras', price: 285000, compare: 335000, color: '#0f172a' },
  { name: 'Cartera Satchel Estructurada Miel', cat: 'bolsos-y-carteras', price: 265000, compare: undefined, color: '#a16207' },
  { name: 'Bolso Bandolera Crossbody Café', cat: 'bolsos-y-carteras', price: 189000, compare: 229000, color: '#78350f' },
  { name: 'Bolso Hobo Suave Cuero Napa Borgoña', cat: 'bolsos-y-carteras', price: 295000, compare: 350000, color: '#881337' },
  { name: 'Mini Bolso Baguette 90s Vintage', cat: 'bolsos-y-carteras', price: 165000, compare: undefined, color: '#451a03' },
  { name: 'Cartera de Mano Sobre Fiesta Metalizada', cat: 'bolsos-y-carteras', price: 145000, compare: 179000, color: '#d97706' },
  { name: 'Bolso Bucket Tipo Balde Cuero Graso', cat: 'bolsos-y-carteras', price: 235000, compare: undefined, color: '#92400e' },
  { name: 'Bolso Bowling Clásico Doble Asa', cat: 'bolsos-y-carteras', price: 275000, compare: 320000, color: '#1e293b' },
  { name: 'Bolso Shopper Gran Capacidad Verde Oliva', cat: 'bolsos-y-carteras', price: 299000, compare: undefined, color: '#365314' },
  { name: 'Bandolera Media Luna Ajustable Terracota', cat: 'bolsos-y-carteras', price: 179000, compare: 215000, color: '#c2410c' },
  { name: 'Bolso Maletín Documentos Femenino', cat: 'bolsos-y-carteras', price: 310000, compare: undefined, color: '#18181b' },
  { name: 'Clutch Rígido Cuero Graneado Mostaza', cat: 'bolsos-y-carteras', price: 155000, compare: 190000, color: '#ca8a04' },
  { name: 'Bolso Riñonera Premium Cuero Cruzada', cat: 'bolsos-y-carteras', price: 169000, compare: undefined, color: '#27272a' },
  { name: 'Bolso Tote Reversible Bicolor', cat: 'bolsos-y-carteras', price: 289000, compare: 340000, color: '#713f12' },
  { name: 'Bolso Médico Vintage Cuero Rústico', cat: 'bolsos-y-carteras', price: 349000, compare: undefined, color: '#451a03' },
  { name: 'Cartera Solapa Broche Imán Caramelo', cat: 'bolsos-y-carteras', price: 199000, compare: 239000, color: '#b45309' },
  { name: 'Bolso Plegable Viaje Cuero y Lona', cat: 'bolsos-y-carteras', price: 220000, compare: undefined, color: '#1c1917' },
  { name: 'Mini Cartera Porta Celular con Tarjetero', cat: 'bolsos-y-carteras', price: 119000, compare: 149000, color: '#57534e' },

  // 5. Billeteras y Monederos (15 items)
  { name: 'Billetera Bifold Clásica Cuero Negro', cat: 'billeteras', price: 89000, compare: 109000, color: '#09090b' },
  { name: 'Billetera Trifold Tres Cuerpos Café', cat: 'billeteras', price: 95000, compare: undefined, color: '#78350f' },
  { name: 'Tarjetero Minimalista Slim con Clip', cat: 'billeteras', price: 59000, compare: 75000, color: '#1e293b' },
  { name: 'Billetera Monedero Cremallera Miel', cat: 'billeteras', price: 99000, compare: 120000, color: '#a16207' },
  { name: 'Billetera RFID Antirrobo Cuero Graso', cat: 'billeteras', price: 109000, compare: undefined, color: '#451a03' },
  { name: 'Billetera Larga Dama Doble Cierre', cat: 'billeteras', price: 139000, compare: 169000, color: '#881337' },
  { name: 'Tarjetero Desplegable Automático Pop-Up', cat: 'billeteras', price: 79000, compare: undefined, color: '#334155' },
  { name: 'Monedero Tradicional Cuero Repujado', cat: 'billeteras', price: 49000, compare: 65000, color: '#713f12' },
  { name: 'Billetera Porta Pasaporte y Documentos', cat: 'billeteras', price: 119000, compare: undefined, color: '#1c1917' },
  { name: 'Billetera con Cadena Estilo Biker', cat: 'billeteras', price: 105000, compare: 130000, color: '#18181b' },
  { name: 'Billetera Compacta Cero Bulto Azul', cat: 'billeteras', price: 85000, compare: undefined, color: '#1e3a8a' },
  { name: 'Tarjetero Magnético Adhesivo Cuero', cat: 'billeteras', price: 45000, compare: 59000, color: '#475569' },
  { name: 'Billetera Tipo Chequera Ejecutiva', cat: 'billeteras', price: 145000, compare: undefined, color: '#27272a' },
  { name: 'Billetera Monedero Redondo Vintage', cat: 'billeteras', price: 55000, compare: 69000, color: '#92400e' },
  { name: 'Tarjetero Doble Vista 8 Ranuras', cat: 'billeteras', price: 65000, compare: undefined, color: '#52525b' },

  // 6. Morrales y Maletines (12 items)
  { name: 'Morral Ejecutivo Porta Portátil 15 Pulgadas', cat: 'morrales-maletines', price: 349000, compare: 410000, color: '#0f172a' },
  { name: 'Maletín Portafolio Oficina Cuero Italiano', cat: 'morrales-maletines', price: 395000, compare: undefined, color: '#78350f' },
  { name: 'Morral Roll-Top Urbano Impermeable', cat: 'morrales-maletines', price: 310000, compare: 365000, color: '#1e293b' },
  { name: 'Maletín Mensajero Messenger Bag Café', cat: 'morrales-maletines', price: 299000, compare: undefined, color: '#92400e' },
  { name: 'Morral Universitario Cuero Nobuk Miel', cat: 'morrales-maletines', price: 289000, compare: 340000, color: '#a16207' },
  { name: 'Maleta de Viaje Duffel Fin de Semana', cat: 'morrales-maletines', price: 420000, compare: 490000, color: '#451a03' },
  { name: 'Morral Antirrobo Oculto Conector USB', cat: 'morrales-maletines', price: 279000, compare: undefined, color: '#262626' },
  { name: 'Portafolio Delgado Ultraligero iPad', cat: 'morrales-maletines', price: 189000, compare: 229000, color: '#334155' },
  { name: 'Morral Maternal Cuero Elegante Impermeable', cat: 'morrales-maletines', price: 325000, compare: undefined, color: '#78716c' },
  { name: 'Maletín Médico Tradicional Gran Apertura', cat: 'morrales-maletines', price: 450000, compare: 520000, color: '#1c1917' },
  { name: 'Morral Compacto Monocasco Negro Mate', cat: 'morrales-maletines', price: 265000, compare: undefined, color: '#09090b' },
  { name: 'Bolso Porta Trajes Viaje Plegable', cat: 'morrales-maletines', price: 380000, compare: 440000, color: '#1e1b4b' },

  // 7. Cinturones de Cuero (14 items)
  { name: 'Cinturón Formal Hebilla Plateada Satinada', cat: 'cinturones', price: 79000, compare: 95000, color: '#09090b' },
  { name: 'Cinturón Reversible Doble Faz Negro/Café', cat: 'cinturones', price: 89000, compare: undefined, color: '#78350f' },
  { name: 'Cinturón Casual Cuero Trenzado Hecho a Mano', cat: 'cinturones', price: 95000, compare: 115000, color: '#92400e' },
  { name: 'Cinturón Vaquero Repujado Flor de Piel', cat: 'cinturones', price: 99000, compare: undefined, color: '#451a03' },
  { name: 'Cinturón Ancho Mujer Hebilla Ovalada Oro', cat: 'cinturones', price: 85000, compare: 105000, color: '#b45309' },
  { name: 'Cinturón Fino Dama Cuero Napa Suave', cat: 'cinturones', price: 69000, compare: undefined, color: '#881337' },
  { name: 'Cinturón Táctico Hebilla Liberación Rápida', cat: 'cinturones', price: 75000, compare: 90000, color: '#1e293b' },
  { name: 'Cinturón Gamuza Perforada Confort', cat: 'cinturones', price: 82000, compare: undefined, color: '#57534e' },
  { name: 'Cinturón Costura Vista Doble Hilo Miel', cat: 'cinturones', price: 88000, compare: 108000, color: '#a16207' },
  { name: 'Cinturón Elástico y Cuero Combinado', cat: 'cinturones', price: 65000, compare: undefined, color: '#172554' },
  { name: 'Cinturón Estilo Western Grabado Láser', cat: 'cinturones', price: 92000, compare: 110000, color: '#713f12' },
  { name: 'Cinturón Clásico Pasador Cuero Café', cat: 'cinturones', price: 72000, compare: undefined, color: '#3e2723' },
  { name: 'Cinturón Sport Hebilla Pavonada Negro', cat: 'cinturones', price: 78000, compare: 94000, color: '#18181b' },
  { name: 'Cinturón Fino Pantalón Vestir Azul Noche', cat: 'cinturones', price: 80000, compare: undefined, color: '#1e1b4b' },

  // 8. Bufandas y Chalinas (12 items)
  { name: 'Bufanda Tejida Lana Merino Gris Melange', cat: 'bufandas-y-chalinas', price: 85000, compare: 105000, color: '#64748b' },
  { name: 'Chalina Cuadros Tartán Escocés Rojo', cat: 'bufandas-y-chalinas', price: 79000, compare: undefined, color: '#991b1b' },
  { name: 'Pashmina Seda Natural Estampada Elegante', cat: 'bufandas-y-chalinas', price: 119000, compare: 145000, color: '#ca8a04' },
  { name: 'Cuello Térmico Forro Polar Doble Faz', cat: 'bufandas-y-chalinas', price: 55000, compare: undefined, color: '#0f172a' },
  { name: 'Bufanda Cachemira Tacto Pluma Camel', cat: 'bufandas-y-chalinas', price: 149000, compare: 180000, color: '#b45309' },
  { name: 'Chalina Infinita Punto Grueso Mostaza', cat: 'bufandas-y-chalinas', price: 72000, compare: undefined, color: '#eab308' },
  { name: 'Pañuelo Seda Cuello Bandana Paisley', cat: 'bufandas-y-chalinas', price: 65000, compare: 80000, color: '#1e3a8a' },
  { name: 'Bufanda Flecos Largos Alpaca Andina', cat: 'bufandas-y-chalinas', price: 135000, compare: undefined, color: '#57534e' },
  { name: 'Ruana Liviana Algodón y Lino Rayas', cat: 'bufandas-y-chalinas', price: 165000, compare: 199000, color: '#334155' },
  { name: 'Chalina Tejida Calada Palo de Rosa', cat: 'bufandas-y-chalinas', price: 69000, compare: undefined, color: '#fda4af' },
  { name: 'Bufanda Jacquard Geométrica Azul Marino', cat: 'bufandas-y-chalinas', price: 89000, compare: 110000, color: '#172554' },
  { name: 'Pashmina Lisa Bordes Deshilachados Negro', cat: 'bufandas-y-chalinas', price: 75000, compare: undefined, color: '#18181b' },

  // 9. Relojería Clásica (12 items)
  { name: 'Reloj Analógico Correa Cuero Genuino Negro', cat: 'relojeria-clasica', price: 290000, compare: 350000, color: '#09090b' },
  { name: 'Reloj Cronógrafo Deportivo Esfera Azul', cat: 'relojeria-clasica', price: 340000, compare: undefined, color: '#1e3a8a' },
  { name: 'Reloj Minimalista Caja Ultraplana Acero', cat: 'relojeria-clasica', price: 260000, compare: 310000, color: '#475569' },
  { name: 'Reloj Automático Esqueleto Fondo Visto', cat: 'relojeria-clasica', price: 420000, compare: 495000, color: '#78350f' },
  { name: 'Reloj Vintage Esfera Marfil Numerales Romanos', cat: 'relojeria-clasica', price: 275000, compare: undefined, color: '#a16207' },
  { name: 'Reloj Aviador Militar Correa Textil Verde', cat: 'relojeria-clasica', price: 245000, compare: 290000, color: '#365314' },
  { name: 'Reloj Clásico Dama Malla Milanesa Oro Rosa', cat: 'relojeria-clasica', price: 285000, compare: undefined, color: '#f43f5e' },
  { name: 'Reloj Cuadrado Retro Años 70 Cuero Miel', cat: 'relojeria-clasica', price: 299000, compare: 360000, color: '#92400e' },
  { name: 'Reloj Calendario Lunar Fases de la Luna', cat: 'relojeria-clasica', price: 380000, compare: undefined, color: '#1e1b4b' },
  { name: 'Reloj Buceo Sumergible 200m Bisel Giratorio', cat: 'relojeria-clasica', price: 365000, compare: 430000, color: '#0369a1' },
  { name: 'Reloj Titanio Ultraligero Antialérgico', cat: 'relojeria-clasica', price: 395000, compare: undefined, color: '#52525b' },
  { name: 'Reloj de Bolsillo Clásico con Cadena Leontina', cat: 'relojeria-clasica', price: 220000, compare: 265000, color: '#ca8a04' },
];

const variantsByCat: Record<string, { sizes: string[]; colors: string[]; materials: string[] }> = {
  calzado: {
    sizes: ['38', '39', '40', '41', '42'],
    colors: ['Negro', 'Café', 'Miel'],
    materials: ['Cuero Vacuno Genuino', 'Suela Caucho'],
  },
  marroquineria: {
    sizes: ['Única', 'Mediano', 'Grande'],
    colors: ['Negro', 'Café', 'Miel', 'Borgoña'],
    materials: ['Cuero Napa 100%', 'Herrajes Zamak'],
  },
  accesorios: {
    sizes: ['30', '32', '34', '36', '38'],
    colors: ['Negro', 'Café', 'Habano'],
    materials: ['Cuero Seleccionado', 'Aleación Metálica'],
  },
};

export const mockProducts: StoreProductDetail[] = baseCatalog.map((item, index) => {
  const id = `prod-${index + 1}`;
  const slug = item.name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

  const rootCat = item.cat.includes('calzado')
    ? 'calzado'
    : item.cat.includes('bolsos') || item.cat.includes('billeteras') || item.cat.includes('morrales')
    ? 'marroquineria'
    : 'accesorios';

  const vInfo = variantsByCat[rootCat]!;
  // Algunos sin stock intencionalmente para pruebas
  const isOutOfStock = index === 4 || index === 22 || index === 48 || index === 85;
  const stock = isOutOfStock ? 0 : (index % 7 === 0 ? 3 : (index % 5 + 1) * 8);

  const imageUrl = createSvgPlaceholder(item.name, item.color);

  const variants = vInfo.sizes.flatMap((size) =>
    vInfo.colors.slice(0, 2).map((col, vIdx) => ({
      id: `${id}-var-${size}-${vIdx}`,
      sku: `SKU-${index + 100}-${size}-${col.slice(0, 3).toUpperCase()}`,
      size,
      color: col,
      stock: isOutOfStock ? 0 : (vIdx === 0 ? Math.floor(stock / 2) : Math.ceil(stock / 2)),
      price: item.price,
    }))
  );

  return {
    id,
    slug,
    name: item.name,
    sku: `SKU-${index + 100}`,
    category: item.cat,
    categoryName: item.cat.replace(/-/g, ' ').toUpperCase(),
    price: item.price,
    compareAtPrice: item.compare,
    taxRate: 0.19, // IVA 19% en Colombia
    currency: 'COP',
    stock,
    description: `El ${item.name} está confeccionado artesanalmente por maestros peleteros colombianos. Emplea materias primas de la más alta calidad con acabados a mano que garantizan durabilidad y comodidad superior.`,
    imageUrl,
    images: [imageUrl],
    variants,
    tags: [rootCat, item.cat, isOutOfStock ? 'agotado' : 'disponible'],
    inStock: !isOutOfStock && stock > 0,
    rating: 4.5 + (index % 5) * 0.1,
    reviewCount: 8 + (index % 25),
  };
});

export const mockProductSummaries: StoreProductSummary[] = mockProducts.map((p) => ({
  id: p.id,
  slug: p.slug,
  name: p.name,
  sku: p.sku,
  category: p.category,
  price: p.price,
  compareAtPrice: p.compareAtPrice,
  currency: p.currency,
  imageUrl: p.imageUrl,
  inStock: p.inStock,
  stock: p.stock,
}));
