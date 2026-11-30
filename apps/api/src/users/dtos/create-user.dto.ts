import z from 'zod';
import type { CreateUserDto as CreateUserContract } from '@restaurante/contracts';
import { registerSchema } from '../../auth/dtos/register.dto.js';
import { UserRole } from '../enums/user-role.enum.js';

export const createUserSchema: z.ZodType<CreateUserContract> =
  registerSchema.extend({
    lastName: z.string().trim().min(1).max(120).optional(),
    phone: z.string().trim().min(1).max(30).optional(),
    document: z.string().trim().min(1).max(50).optional(),
    birthDate: z.iso.date().optional(),
    residence: z.string().trim().min(1).max(200).optional(),
    role: z.enum(UserRole).optional(),
  });
export type CreateUserDto = CreateUserContract;
