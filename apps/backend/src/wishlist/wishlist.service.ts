import { Inject, Injectable, Logger } from '@nestjs/common';
import type { Product } from '@catalog/shared';
import {
  alreadyInWishlist,
  notInWishlist,
  productNotFound,
} from '../common/app.exception';
import { ProductsService } from '../products/products.service';
import {
  WISHLIST_REPOSITORY,
  type WishlistRepository,
} from './wishlist.repository';

@Injectable()
export class WishlistService {
  private readonly logger = new Logger(WishlistService.name);

  constructor(
    private readonly productsService: ProductsService,
    @Inject(WISHLIST_REPOSITORY)
    private readonly repository: WishlistRepository,
  ) {}

  list(): Product[] {
    return this.repository.list().flatMap((id) => {
      const product = this.productsService.findById(id);
      // Invariant: ids are stored only after `add` found the product, and
      // products are static, so this should never happen. Skip it, but be loud.
      if (!product) this.logger.warn(`Wishlist holds unknown product id ${id}`);
      return product ?? [];
    });
  }

  add(id: number): Product {
    const product = this.productsService.findById(id);
    if (!product) throw productNotFound(id);
    if (this.repository.has(id)) throw alreadyInWishlist(id);
    this.repository.add(id);
    return product;
  }

  remove(id: number): void {
    if (!this.repository.remove(id)) throw notInWishlist(id);
  }
}
