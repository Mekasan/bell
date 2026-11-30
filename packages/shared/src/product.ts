import { z } from 'zod';
import { ValidationMessage, requiredOr } from './validation-messages';

export const ProductTypeSchema = z.enum(['Electronics', 'Books', 'Clothing'], {
  error: requiredOr(ValidationMessage.productType),
});
export type ProductType = z.infer<typeof ProductTypeSchema>;

export const ProductIdSchema = z
  .number({ error: requiredOr(ValidationMessage.productId) })
  .int(ValidationMessage.productId)
  .positive(ValidationMessage.productId);

export const ProductSchema = z.object({
  id: ProductIdSchema,
  name: z
    .string({ error: requiredOr('Must be text') })
    .min(1, 'Must not be empty'),
  type: ProductTypeSchema,
  price: z
    .number({ error: requiredOr('Must be a number') })
    .nonnegative('Must not be negative'),
  image: z.url({
    protocol: /^https?$/i,
    error: requiredOr(ValidationMessage.imageUrl),
  }),
});
export type Product = z.infer<typeof ProductSchema>;

export const ProductListSchema = z.array(ProductSchema);
export type ProductList = z.infer<typeof ProductListSchema>;
