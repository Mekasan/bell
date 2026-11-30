import { z } from 'zod';
import { ProductSchema, ProductTypeSchema } from './product';

const blankToUndefined = (value: unknown): unknown =>
  typeof value === 'string' && value.trim() === '' ? undefined : value;

export const ProductQuerySchema = z.object({
  type: z.preprocess(blankToUndefined, ProductTypeSchema.optional()),
  search: z.preprocess(
    (value) =>
      blankToUndefined(typeof value === 'string' ? value.trim() : value),
    z.string().max(100).optional(),
  ),
});
export type ProductQuery = z.infer<typeof ProductQuerySchema>;

export const ProductsResponseSchema = z.object({
  items: z.array(ProductSchema),
});
export type ProductsResponse = z.infer<typeof ProductsResponseSchema>;
