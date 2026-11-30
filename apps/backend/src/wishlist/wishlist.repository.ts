import { Injectable } from '@nestjs/common';

export const WISHLIST_REPOSITORY = Symbol('WISHLIST_REPOSITORY');

export interface WishlistRepository {
  /** Product ids in insertion order. */
  list(): number[];
  has(id: number): boolean;
  add(id: number): void;
  /** Returns whether the id was in the wishlist. */
  remove(id: number): boolean;
}

@Injectable()
export class InMemoryWishlistRepository implements WishlistRepository {
  private readonly ids = new Set<number>();

  list(): number[] {
    return [...this.ids];
  }

  has(id: number): boolean {
    return this.ids.has(id);
  }

  add(id: number): void {
    this.ids.add(id);
  }

  remove(id: number): boolean {
    return this.ids.delete(id);
  }
}
