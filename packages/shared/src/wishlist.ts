import { z } from 'zod';
import { ProductIdSchema, ProductSchema } from './product';
import { ValidationMessage } from './validation-messages';

export const AddToWishlistSchema = z.strictObject(
  { productId: ProductIdSchema },
  {
    error: (issue) =>
      issue.code === 'unrecognized_keys'
        ? ValidationMessage.unknownField
        : ValidationMessage.jsonObject,
  },
);
export type AddToWishlist = z.infer<typeof AddToWishlistSchema>;

export const ProductIdParamSchema = z
  .string({ error: ValidationMessage.productId })
  .regex(/^[1-9]\d*$/, ValidationMessage.productId)
  .transform(Number)
  .refine(Number.isSafeInteger, ValidationMessage.productId);
export type ProductIdParam = z.infer<typeof ProductIdParamSchema>;

export const WishlistResponseSchema = z.object({
  items: z.array(ProductSchema),
});
export type WishlistResponse = z.infer<typeof WishlistResponseSchema>;

export const WishlistItemResponseSchema = z.object({
  item: ProductSchema,
});
export type WishlistItemResponse = z.infer<typeof WishlistItemResponseSchema>;
