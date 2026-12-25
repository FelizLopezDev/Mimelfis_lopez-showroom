export type PropertyStatus = 'Disponible' | 'Reservada' | 'Vendida';

export interface PropertySpecs {
  beds: number;
  baths: number;
  parking: number;
  sqm: number;
}

export interface PropertyPhoto {
  url: string;
  caption: string;
  alt: string;
}

export interface PropertyItem {
  id: string;
  title: string;
  sector: string;
  city: string;
  price: string;
  priceValue: number;
  status: PropertyStatus;
  specs: PropertySpecs;
  /** Identificador registrado en src/spaces/registry.ts */
  spaceId: string;
  /** Galería fotográfica real (coloca tus imágenes en public/spaces/<spaceId>/) */
  photos: PropertyPhoto[];
  summary: string;
  yearBuilt: string;
}

/**
 * Catálogo de propiedades del Showroom — Mimelfis López.
 */
export const propertiesConfig: PropertyItem[] = [
  {
    id: 'casa-prado-oriental',
    title: 'Casa de 2 Niveles + Terraza',
    sector: 'Prado Oriental, San Isidro',
    city: 'Santo Domingo Este',
    price: 'Consultar precio',
    priceValue: 0,
    status: 'Disponible',
    specs: {
      beds: 3,
      baths: 3,
      parking: 2,
      sqm: 230,
    },
    spaceId: 'casa-prado-oriental',
    photos: [
      {
        url: '/spaces/casa-prado-oriental/01-fachada-frontal.jpg',
        caption: 'Fachada frontal — Marquesina doble, balcón y torre de escalera',
        alt: 'Fachada frontal de casa de 2 niveles con terraza en Prado Oriental, San Isidro',
      },
      {
        url: '/spaces/casa-prado-oriental/02-terraza-pergola.jpg',
        caption: 'Tercer nivel — Terraza destechada con área techada y pérgola metálica',
        alt: 'Terraza en tercer nivel con piso tipo madera y pérgola gris oscuro',
      },
      {
        url: '/spaces/casa-prado-oriental/03-terraza-amplitud.jpg',
        caption: 'Azotea — Piso completo en porcelanato tipo madera cálido',
        alt: 'Vista amplia de la terraza en azotea con muros perimetrales blancos',
      },
      {
        url: '/spaces/casa-prado-oriental/04-sala-principal.jpg',
        caption: 'Primer nivel — Sala principal con cielo raso en drywall y vista al comedor',
        alt: 'Sala principal en primer nivel',
      },
      {
        url: '/spaces/casa-prado-oriental/05-comedor.jpg',
        caption: 'Primer nivel — Comedor formal con salida corrediza al patio',
        alt: 'Comedor con acceso a terraza lateral',
      },
      {
        url: '/spaces/casa-prado-oriental/06-cocina.jpg',
        caption: 'Primer nivel — Cocina modular blanca en U con tope de cuarzo',
        alt: 'Cocina modular blanca en primer nivel',
      },
      {
        url: '/spaces/casa-prado-oriental/07-estudio-piso2.jpg',
        caption: 'Segundo nivel — Estudio / Home Office con mobiliario empotrado',
        alt: 'Estudio en segundo nivel',
      },
      {
        url: '/spaces/casa-prado-oriental/08-habitacion-principal.jpg',
        caption: 'Segundo nivel — Habitación principal con balcón, walk-in closet y baño',
        alt: 'Habitación principal en segundo nivel',
      },
      {
        url: '/spaces/casa-prado-oriental/09-bano-principal.jpg',
        caption: 'Segundo nivel — Baño principal con mampara de vidrio y ducha dorada',
        alt: 'Baño principal enchapado en porcelanato gris',
      },
    ],
    summary:
      'Residencia contemporánea de 2 niveles más amplia terraza con pérgola en Prado Oriental, San Isidro (Santo Domingo Este). Cuenta con marquesina doble, sala, comedor, cocina modular en U, área de lavado, patio, sala familiar en 2do nivel, estudio, 3 habitaciones y azotea social.',
    yearBuilt: 'Lista para entrega',
  },
];

export function formatCompactSpecs(specs: PropertySpecs): string {
  const bathsLabel = specs.baths === 1 ? 'Baño' : 'Baños';
  return `${specs.beds} Hab · ${specs.baths} ${bathsLabel} · ${specs.sqm} m²`;
}

export function formatFullSpecs(specs: PropertySpecs): string {
  const bathsLabel = specs.baths === 1 ? 'Baño' : 'Baños';
  return `${specs.beds} Hab · ${specs.baths} ${bathsLabel} · ${specs.parking} Parq. · ${specs.sqm} m²`;
}
