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
    .string({ error: requiredOr(ValidationMessage.nameText) })
    .min(1, ValidationMessage.nameEmpty),
  type: ProductTypeSchema,
  price: z
    .number({ error: requiredOr(ValidationMessage.priceNumber) })
    .nonnegative(ValidationMessage.priceNegative),
  image: z.url({
    protocol: /^https?$/i,
    error: requiredOr(ValidationMessage.imageUrl),
  }),
});
export type Product = z.infer<typeof ProductSchema>;

export const ProductListSchema = z.array(ProductSchema);
export type ProductList = z.infer<typeof ProductListSchema>;
