/**
 * Fotos usadas na página, servidas pela CDN do Unsplash (licença Unsplash: uso gratuito).
 * São imagens ilustrativas: nenhuma mostra o empreendimento, que é fictício.
 */

export interface Photo {
  /** Identificador do arquivo na CDN (parte depois de "photo-"). */
  file: string;
  /** Identificador da página da foto no Unsplash, para crédito. */
  page: string;
  alt: string;
}

export const PHOTOS = {
  facade: {
    file: '1724652378738-bd6ac3663fa3',
    page: 'AZrkXZO9VDM',
    alt: 'Edifício residencial branco em terraços, com varandas cheias de plantas e um jardim à frente',
  },
  outside: {
    file: '1782814247153-fcbe6193ad38',
    page: 'Nc22USOQ0EU',
    alt: 'Copas de árvores de um parque com prédios baixos ao fundo',
  },
  nursery: {
    file: '1772907952251-09e722aafa6a',
    page: 'z2XL3K7aPWs',
    alt: 'Corredor de uma estufa com mudas e plantas tropicais',
  },
  wood: {
    file: '1615406020658-6c4b805f1f30',
    page: '3cl6impBd_8',
    alt: 'Edifício com fachada de brises verticais de madeira',
  },
  balconies: {
    file: '1758968402852-c2291f3cbb43',
    page: 'eZcqC4Kowvk',
    alt: 'Varandas com plantas iluminadas pelo sol do fim da tarde',
  },
  garden: {
    file: '1788538812851-9aacd4189fa8',
    page: 'FaiU4fRQzzE',
    alt: 'Moradores cuidando de uma horta comunitária com canteiros elevados',
  },
  view: {
    file: '1758194403577-a9e4dbfbade1',
    page: 'nAQmBTv6JWo',
    alt: 'Varanda com poltrona e guarda-corpo de madeira, com vista para um gramado arborizado e para a cidade',
  },
  tower: {
    file: '1565363887715-8884629e09ee',
    page: 'PL7K02i4s9g',
    alt: 'Torre residencial branca de dez andares com varandas, céu azul e árvores na base',
  },
  living: {
    file: '1721932423849-e9033192b190',
    page: '7pvC_d2iXSE',
    alt: 'Sala de estar com janelas amplas, piso de madeira, sofá, poltrona e plantas',
  },
} satisfies Record<string, Photo>;

export const PHOTO_WIDTHS = [640, 960, 1400, 2000, 2560] as const;

/** URL da foto na CDN, redimensionada e em formato automático (WebP/AVIF). */
export function photoUrl(photo: Photo, width: number, quality = 72): string {
  if (!Number.isFinite(width) || width <= 0) throw new Error('Largura inválida');
  return `https://images.unsplash.com/photo-${photo.file}?auto=format&fit=crop&w=${Math.round(width)}&q=${quality}`;
}

/** Atributo srcset com as larguras padrão. */
export function photoSrcset(photo: Photo, widths: readonly number[] = PHOTO_WIDTHS, quality = 72): string {
  return widths.map((w) => `${photoUrl(photo, w, quality)} ${w}w`).join(', ');
}

/** Página da foto no Unsplash (crédito). */
export function photoPage(photo: Photo): string {
  return `https://unsplash.com/photos/${photo.page}`;
}
