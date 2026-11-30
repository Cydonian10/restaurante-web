import z from 'zod';

export const setUserActivitySchema = z
  .object({ isActive: z.boolean() })
  .strict();
export type SetUserActivityDto = z.infer<typeof setUserActivitySchema>;
