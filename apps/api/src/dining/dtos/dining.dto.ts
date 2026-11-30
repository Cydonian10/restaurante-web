import { z } from 'zod';
import type {
  CreateTableDto as CreateTableContract,
  CreateZoneDto as CreateZoneContract,
  UpdateTableDto as UpdateTableContract,
} from '@restaurante/contracts';

export const zoneSchema: z.ZodType<CreateZoneContract> = z
  .object({ name: z.string().trim().min(1).max(120) })
  .strict();
export const tableSchema: z.ZodType<CreateTableContract> = z
  .object({
    zoneId: z.uuid(),
    number: z.number().int().positive(),
    capacity: z.number().int().positive(),
  })
  .strict();
export const updateTableSchema: z.ZodType<UpdateTableContract> = z
  .object({
    number: z.number().int().positive().optional(),
    capacity: z.number().int().positive().optional(),
    outOfService: z.boolean().optional(),
    positionX: z.number().int().nonnegative().optional(),
    positionY: z.number().int().nonnegative().optional(),
  })
  .strict()
  .refine((v) => Object.keys(v).length > 0);

export type ZoneDto = CreateZoneContract;
export type CreateTableDto = CreateTableContract;
export type UpdateTableDto = UpdateTableContract;
