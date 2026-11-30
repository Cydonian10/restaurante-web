export type ProductType =
  "PLATO_FONDO" | "BEBIDA" | "EXTRA" | "POSTRE" | "MENU" | "BEBIDA_MENU";

export interface ProductResponseDto {
  id: string;
  nombre: string;
  descripcion: string | null;
  precio: string;
  tipo: ProductType;
  principal: boolean;
  disponible: boolean;
  imageUrl: string | null;
  createdAt: Date | string;
  updatedAt: Date | string;
}

export interface CreateProductDto {
  nombre: string;
  descripcion?: string;
  precio: string;
  tipo: ProductType;
}

export interface ListProductsDto {
  page: number;
  limit: number;
  tipo?: ProductType;
  nombre?: string;
}
