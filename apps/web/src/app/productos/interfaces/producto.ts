import type {
  CreateProductDto,
  ListProductsDto,
  Page,
  ProductResponseDto,
  ProductType,
} from '@restaurante/contracts';

export type TipoProducto = ProductType;

export interface Producto extends Omit<ProductResponseDto, 'createdAt' | 'updatedAt'> {
  createdAt: string;
  updatedAt: string;
}

export type PaginaProductos = Page<Producto>;

export type FiltrosProductos = ListProductsDto;

export interface DatosProducto extends CreateProductDto {
  imagen?: File;
}
