import { beforeEach, describe, expect, it } from 'vitest';
import { fixtureProducts, idsOf } from '../test-utils/product-fixtures';
import { ProductsRepository } from './products.repository';
import { ProductsService } from './products.service';

describe('ProductsService', () => {
  let service: ProductsService;

  beforeEach(() => {
    service = new ProductsService(new ProductsRepository(fixtureProducts));
  });

  describe('findAll', () => {
    it('AC-2: returns every product in data order for an empty query', () => {
      expect(service.findAll({})).toEqual(fixtureProducts);
    });

    it('AC-3: filters by type, preserving data order', () => {
      expect(idsOf(service.findAll({ type: 'Books' }))).toEqual([3, 7]);
      expect(idsOf(service.findAll({ type: 'Electronics' }))).toEqual([1, 2]);
      expect(idsOf(service.findAll({ type: 'Clothing' }))).toEqual([5]);
    });

    it('AC-4: matches a case-insensitive substring of the name, preserving data order', () => {
      expect(idsOf(service.findAll({ search: 'CODE' }))).toEqual([3, 7, 2]);
      expect(idsOf(service.findAll({ search: 'clean' }))).toEqual([3]);
      expect(idsOf(service.findAll({ search: 'b-c h' }))).toEqual([1]);
    });

    it('AC-4: combines the type filter with the search', () => {
      expect(
        idsOf(service.findAll({ type: 'Electronics', search: 'code' })),
      ).toEqual([2]);
      expect(idsOf(service.findAll({ type: 'Books', search: 'code' }))).toEqual(
        [3, 7],
      );
    });

    it('AC-4: returns an empty list when nothing matches', () => {
      expect(service.findAll({ search: 'keyboard' })).toEqual([]);
      expect(service.findAll({ type: 'Clothing', search: 'code' })).toEqual([]);
    });

    it('AC-4: searches the name only, not the type', () => {
      expect(service.findAll({ search: 'Books' })).toEqual([]);
    });
  });

  describe('findById', () => {
    it('AC-6: returns the product with the given id', () => {
      expect(service.findById(2)).toEqual(fixtureProducts[3]);
    });

    it('AC-8: returns undefined for an unknown id', () => {
      expect(service.findById(999)).toBeUndefined();
    });
  });
});
