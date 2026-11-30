import { beforeEach, describe, expect, it } from 'vitest';
import {
  InMemoryWishlistRepository,
  WISHLIST_REPOSITORY,
  type WishlistRepository,
} from './wishlist.repository';

describe('InMemoryWishlistRepository', () => {
  let repository: WishlistRepository;

  beforeEach(() => {
    repository = new InMemoryWishlistRepository();
  });

  it('AC-5: starts empty', () => {
    expect(repository.list()).toEqual([]);
    expect(repository.has(1)).toBe(false);
  });

  it('AC-5: lists ids in insertion order', () => {
    repository.add(3);
    repository.add(1);
    repository.add(2);
    expect(repository.list()).toEqual([3, 1, 2]);
  });

  it('AC-5: reports whether an id is present', () => {
    repository.add(3);
    expect(repository.has(3)).toBe(true);
    expect(repository.has(1)).toBe(false);
  });

  it('AC-9: removes an id, returns true and keeps the order of the rest', () => {
    repository.add(3);
    repository.add(1);
    repository.add(2);
    expect(repository.remove(1)).toBe(true);
    expect(repository.list()).toEqual([3, 2]);
    expect(repository.has(1)).toBe(false);
  });

  it('AC-9: returns false when removing an absent id', () => {
    repository.add(3);
    expect(repository.remove(1)).toBe(false);
    expect(repository.list()).toEqual([3]);
  });

  it('AC-5: keeps state per instance', () => {
    repository.add(3);
    expect(new InMemoryWishlistRepository().list()).toEqual([]);
  });

  it('AC-5: exports an injection token for the repository', () => {
    expect(WISHLIST_REPOSITORY).toBeDefined();
    expect(['string', 'symbol']).toContain(typeof WISHLIST_REPOSITORY);
  });
});
