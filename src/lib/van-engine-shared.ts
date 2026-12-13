export const VAN_MARKETPLACE_CATEGORIES = [
  'Sayuran',
  'Buah',
  'Bibit',
  'Benih',
  'Pupuk',
  'Perkebunan',
  'Hasil Panen',
  'Alat Pertanian',
  'Mesin Pertanian',
  'Peternakan',
  'Hidroponik',
  'Pertanian Modern',
] as const;

export type VanMarketplaceCategory = (typeof VAN_MARKETPLACE_CATEGORIES)[number];
