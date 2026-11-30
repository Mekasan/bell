import { z } from 'zod';
import { ProductSchema } from './product';

export const AddToWishlistSchema = z.strictObject({
  productId: z.number().int().positive(),
});
export type AddToWishlist = z.infer<typeof AddToWishlistSchema>;

export const ProductIdParamSchema = z
  .string()
  .regex(/^[1-9]\d*$/)
  .transform(Number)
  .refine(Number.isSafeInteger);
export type ProductIdParam = z.infer<typeof ProductIdParamSchema>;

export const WishlistResponseSchema = z.object({
  items: z.array(ProductSchema),
});
export type WishlistResponse = z.infer<typeof WishlistResponseSchema>;

export const WishlistItemResponseSchema = z.object({
  item: ProductSchema,
});
export type WishlistItemResponse = z.infer<typeof WishlistItemResponseSchema>;
