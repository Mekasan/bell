import { z } from 'zod';

export const StoreNameResponseSchema = z.object({ name: z.string() });
export type StoreNameResponse = z.infer<typeof StoreNameResponseSchema>;
