import z from 'zod';
import type { CreateProductDto as CreateProductContract } from '@restaurante/contracts';
import { ProductType } from '../enums/product-type.enum.js';

export const createProductSchema: z.ZodType<CreateProductContract> = z
  .object({
    nombre: z.string().trim().min(1).max(255),
    descripcion: z.string().trim().min(1).optional(),
    precio: z.string().regex(/^(?:0|[1-9]\d{0,9})(?:\.\d{1,2})?$/),
    tipo: z.enum(ProductType),
  })
  .strict();

export type CreateProductDto = CreateProductContract;
