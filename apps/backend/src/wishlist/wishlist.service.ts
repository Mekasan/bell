import { Inject, Injectable } from '@nestjs/common';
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
  constructor(
    private readonly productsService: ProductsService,
    @Inject(WISHLIST_REPOSITORY)
    private readonly repository: WishlistRepository,
  ) {}

  list(): Product[] {
    return this.repository
      .list()
      .flatMap((id) => this.productsService.findById(id) ?? []);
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
