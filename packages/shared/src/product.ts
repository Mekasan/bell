import { z } from 'zod';

export const ProductTypeSchema = z.enum(['Electronics', 'Books', 'Clothing']);
export type ProductType = z.infer<typeof ProductTypeSchema>;

export const ProductSchema = z.object({
  id: z.number().int().positive(),
  name: z.string().min(1),
  type: ProductTypeSchema,
  price: z.number().nonnegative(),
  image: z.url({ protocol: /^https?$/i }),
});
export type Product = z.infer<typeof ProductSchema>;

export const ProductListSchema = z.array(ProductSchema);
export type ProductList = z.infer<typeof ProductListSchema>;
