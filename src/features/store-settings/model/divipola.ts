export interface Municipality {
  code: string;
  name: string;
}

export interface Department {
  code: string;
  name: string;
  municipalities: Municipality[];
}

export const COLOMBIA_DIVIPOLA: Department[] = [
  {
    code: '11',
    name: 'Bogotá, D.C.',
    municipalities: [
      { code: '11001', name: 'Bogotá, D.C.' },
    ],
  },
  {
    code: '05',
    name: 'Antioquia',
    municipalities: [
      { code: '05001', name: 'Medellín' },
      { code: '05088', name: 'Bello' },
      { code: '05266', name: 'Envigado' },
      { code: '05360', name: 'Itagüí' },
      { code: '05615', name: 'Rionegro' },
      { code: '05631', name: 'Sabaneta' },
    ],
  },
  {
    code: '76',
    name: 'Valle del Cauca',
    municipalities: [
      { code: '76001', name: 'Cali' },
      { code: '76520', name: 'Palmira' },
      { code: '76109', name: 'Buenaventura' },
      { code: '76834', name: 'Tuluá' },
      { code: '76892', name: 'Yumbo' },
      { code: '76147', name: 'Cartago' },
    ],
  },
  {
    code: '08',
    name: 'Atlántico',
    municipalities: [
      { code: '08001', name: 'Barranquilla' },
      { code: '08758', name: 'Soledad' },
      { code: '08433', name: 'Malambo' },
      { code: '08573', name: 'Puerto Colombia' },
    ],
  },
  {
    code: '25',
    name: 'Cundinamarca',
    municipalities: [
      { code: '25175', name: 'Chía' },
      { code: '25754', name: 'Soacha' },
      { code: '25899', name: 'Zipaquirá' },
      { code: '25269', name: 'Facatativá' },
      { code: '25473', name: 'Mosquera' },
      { code: '25430', name: 'Madrid' },
      { code: '25377', name: 'Funza' },
      { code: '25126', name: 'Cajicá' },
    ],
  },
  {
    code: '68',
    name: 'Santander',
    municipalities: [
      { code: '68001', name: 'Bucaramanga' },
      { code: '68276', name: 'Floridablanca' },
      { code: '68307', name: 'Girón' },
      { code: '68547', name: 'Piedecuesta' },
      { code: '68081', name: 'Barrancabermeja' },
    ],
  },
  {
    code: '13',
    name: 'Bolívar',
    municipalities: [
      { code: '13001', name: 'Cartagena de Indias' },
      { code: '13430', name: 'Magangué' },
    ],
  },
  {
    code: '66',
    name: 'Risaralda',
    municipalities: [
      { code: '66001', name: 'Pereira' },
      { code: '66170', name: 'Dosquebradas' },
    ],
  },
  {
    code: '17',
    name: 'Caldas',
    municipalities: [
      { code: '17001', name: 'Manizales' },
      { code: '17873', name: 'Villamaría' },
    ],
  },
  {
    code: '63',
    name: 'Quindío',
    municipalities: [
      { code: '63001', name: 'Armenia' },
      { code: '63130', name: 'Calarcá' },
    ],
  },
];
