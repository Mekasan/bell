import { Injectable } from '@nestjs/common';
import type { Product, ProductQuery } from '@catalog/shared';
import { ProductsRepository } from './products.repository';

@Injectable()
export class ProductsService {
  constructor(private readonly repository: ProductsRepository) {}

  findAll({ type, search }: ProductQuery): Product[] {
    const needle = search?.trim().toLowerCase();
    return this.repository
      .findAll()
      .filter((product) => !type || product.type === type)
      .filter(
        (product) => !needle || product.name.toLowerCase().includes(needle),
      );
  }

  findById(id: number): Product | undefined {
    return this.repository.findById(id);
  }
}
