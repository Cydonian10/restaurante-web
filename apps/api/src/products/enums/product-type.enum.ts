import type { ProductType as ProductTypeContract } from '@restaurante/contracts';

export const ProductType = {
  BEBIDA: 'BEBIDA',
  EXTRA: 'EXTRA',
  PLATO_FONDO: 'PLATO_FONDO',
  POSTRE: 'POSTRE',
  MENU: 'MENU',
  BEBIDA_MENU: 'BEBIDA_MENU',
} as const satisfies Record<ProductTypeContract, ProductTypeContract>;

export type ProductType = ProductTypeContract;
