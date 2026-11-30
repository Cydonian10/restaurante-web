import z from 'zod';
import type { UpdateUserDto as UpdateUserContract } from '@restaurante/contracts';
import { registerSchema } from '../../auth/dtos/register.dto.js';
import { UserRole } from '../enums/user-role.enum.js';

export const updateUserSchema: z.ZodType<UpdateUserContract> = registerSchema
  .pick({ name: true, email: true })
  .extend({
    role: z.enum(UserRole),
    lastName: z.string().trim().min(1).max(120).nullable().optional(),
    phone: z.string().trim().min(1).max(30).nullable().optional(),
    document: z.string().trim().min(1).max(50).nullable().optional(),
    birthDate: z.iso.date().nullable().optional(),
    residence: z.string().trim().min(1).max(200).nullable().optional(),
  })
  .strict();

export type UpdateUserDto = UpdateUserContract;
