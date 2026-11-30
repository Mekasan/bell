import { describe, expect, it } from 'vitest';
import { fixtureProducts, idsOf } from '../test-utils/product-fixtures';
import { ProductsRepository } from './products.repository';

describe('ProductsRepository', () => {
  it('AC-12: accepts valid data and returns every product in data order', () => {
    const repository = new ProductsRepository(fixtureProducts);
    expect(repository.findAll()).toEqual(fixtureProducts);
    expect(idsOf(repository.findAll())).toEqual([3, 1, 7, 2, 5]);
  });

  it('AC-12: finds a product by id', () => {
    const repository = new ProductsRepository(fixtureProducts);
    expect(repository.findById(7)).toEqual(fixtureProducts[2]);
  });

  it('AC-12: returns undefined for an unknown id', () => {
    const repository = new ProductsRepository(fixtureProducts);
    expect(repository.findById(999)).toBeUndefined();
  });

  it('AC-12: accepts an empty catalog', () => {
    expect(new ProductsRepository([]).findAll()).toEqual([]);
  });

  it.each([
    ['a product with id 0', [{ ...fixtureProducts[0], id: 0 }]],
    [
      'a product with an unknown type',
      [{ ...fixtureProducts[0], type: 'Toys' }],
    ],
    ['a product without a name', [{ ...fixtureProducts[0], name: undefined }]],
    [
      'a product with a non-http image',
      [{ ...fixtureProducts[0], image: 'javascript:alert(1)' }],
    ],
    ['an object instead of a list', { items: fixtureProducts }],
    ['null', null],
  ])('AC-12: throws on invalid data: %s', (_label, raw) => {
    expect(() => new ProductsRepository(raw)).toThrow();
  });

  it('AC-12: throws on duplicate ids', () => {
    const raw = [
      ...fixtureProducts,
      { ...fixtureProducts[1], name: 'Another Hub' },
    ];
    expect(() => new ProductsRepository(raw)).toThrow(
      new Error(`Duplicate product id ${fixtureProducts[1].id}`),
    );
  });
});
