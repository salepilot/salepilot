/**
 * Imágenes de La Juguetería: fotos libres de Pexels (https://www.pexels.com/license/) referenciadas por id.
 * Solo se usan en los mocks de `pnpm dev`; la CSP de desarrollo permite este host (vite.config.ts) y la de
 * producción no cambia. Cada id se verificó con una petición real (HTTP 200, image/jpeg).
 */
const PEXELS_HOST = 'https://images.pexels.com';

/** URL comprimida con el ancho y el alto indicados (recorte centrado), para portadas y banners. */
export const pexelsPhotoUrl = (photoId: number, width: number, height: number): string =>
  `${PEXELS_HOST}/photos/${photoId}/pexels-photo-${photoId}.jpeg?auto=compress&cs=tinysrgb&w=${width}&h=${height}&fit=crop`;

/** URL cuadrada y comprimida; `variant` cambia el recorte para tener galerías con fotos distintas del mismo id. */
export const pexelsUrl = (photoId: number, size = 800, variant = 0): string => {
  const height = size - variant * 40;
  return pexelsPhotoUrl(photoId, size, height);
};

export const PHOTOS = {
  rattle: 3875217,
  stackingRings: 35579565,
  xylophone: 6743155,
  toysOnFloor: 6743154,
  blocksChild: 3662635,
  blocksKindergarten: 8612970,
  blocksPlay: 3661450,
  blocksWooden: 3661389,
  blocksGirls: 3662667,
  plushBow: 245914,
  plushShirt: 7842858,
  plushBed: 860882,
  plushPanda: 815491,
  plushPair: 7946392,
  raceTrack: 3567681,
  woodenTrain: 273062,
  dollhouseWood: 8205909,
  dollhouseCardboard: 8243171,
  dollhouseToy: 3933028,
  robotPlastic: 4013157,
  robotPuddle: 5895405,
  robotGray: 8294562,
  robotPink: 8294666,
  robotEyes: 8294568,
  robotWhite: 8294564,
  robotFloor: 8982666,
  crayonsDrawing: 33590129,
  artMaterials: 187334,
  coloredPencils: 286559,
  clayKids: 8422175,
  clayRainbow: 1449934,
  chessBoard: 6114952,
  chessSet: 13056973,
  chessBlack: 5477776,
  puzzlePieces: 4000309,
  puzzleWhite: 9227252,
  puzzleScattered: 1586950,
  puzzleColor: 9227506,
  puzzleMixed: 5142458,
  toyBike: 32314817,
  scooter: 5622337,
  footballKid: 5417313,
  ballPitch: 16826134,
  waterGunShore: 6137955,
  waterGunStreet: 11646241,
  waterGunBoy: 8887539,
  waterGunBeach: 32314835,
  kitchenGirl: 19230218,
  kitchenPlay: 8363784,
  kitchenToy: 4484794,
  kitchenTea: 4484894,
} as const;
