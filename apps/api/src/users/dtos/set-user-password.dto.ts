import z from 'zod';

export const setUserPasswordSchema = z
  .object({ password: z.string().min(8).max(128) })
  .strict();

export type SetUserPasswordDto = z.infer<typeof setUserPasswordSchema>;
