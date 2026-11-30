import { z } from 'zod';
import { ProductSchema, ProductTypeSchema } from './product';
import { ValidationMessage } from './validation-messages';

const blankToUndefined = (value: unknown): unknown =>
  typeof value === 'string' && value.trim() === '' ? undefined : value;

export const ProductQuerySchema = z.object({
  type: z.preprocess(blankToUndefined, ProductTypeSchema.optional()),
  search: z.preprocess(
    (value) =>
      blankToUndefined(typeof value === 'string' ? value.trim() : value),
    z
      .string({ error: ValidationMessage.singleValue })
      .max(100, ValidationMessage.searchTooLong)
      .optional(),
  ),
});
export type ProductQuery = z.infer<typeof ProductQuerySchema>;

export const ProductsResponseSchema = z.object({
  items: z.array(ProductSchema),
});
export type ProductsResponse = z.infer<typeof ProductsResponseSchema>;
