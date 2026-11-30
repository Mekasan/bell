import { ProductListSchema, type Product } from '@catalog/shared';

export class ProductsRepository {
  private readonly products: Product[];

  constructor(rawProducts: unknown) {
    this.products = ProductListSchema.parse(rawProducts).map((product) =>
      Object.freeze(product),
    );
    this.assertUniqueIds();
  }

  findAll(): Product[] {
    return [...this.products];
  }

  findById(id: number): Product | undefined {
    return this.products.find((product) => product.id === id);
  }

  private assertUniqueIds(): void {
    const seen = new Set<number>();
    for (const { id } of this.products) {
      if (seen.has(id)) throw new Error(`Duplicate product id ${id}`);
      seen.add(id);
    }
  }
}
