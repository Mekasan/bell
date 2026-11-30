import { Logger } from '@nestjs/common';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ErrorCode } from '@catalog/shared';
import { AppException } from '../common/app.exception';
import { ProductsRepository } from '../products/products.repository';
import { ProductsService } from '../products/products.service';
import { catchError } from '../test-utils/catch-error';
import { fixtureProducts, idsOf } from '../test-utils/product-fixtures';
import { InMemoryWishlistRepository } from './wishlist.repository';
import { WishlistService } from './wishlist.service';

const [cleanCode, usbHub, , barcodeScanner] = fixtureProducts;

describe('WishlistService', () => {
  let repository: InMemoryWishlistRepository;
  let service: WishlistService;

  beforeEach(() => {
    repository = new InMemoryWishlistRepository();
    service = new WishlistService(
      new ProductsService(new ProductsRepository(fixtureProducts)),
      repository,
    );
  });

  describe('list', () => {
    it('AC-5: returns an empty list initially', () => {
      expect(service.list()).toEqual([]);
    });

    it('AC-5: returns the products in insertion order', () => {
      service.add(usbHub.id);
      service.add(cleanCode.id);
      service.add(barcodeScanner.id);
      expect(service.list()).toEqual([usbHub, cleanCode, barcodeScanner]);
    });

    describe('with a stored id whose product no longer exists', () => {
      afterEach(() => {
        vi.restoreAllMocks();
      });

      it('AC-5: skips that id and keeps the other products in order', () => {
        vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
        service.add(usbHub.id);
        repository.add(999);
        service.add(cleanCode.id);

        expect(service.list()).toEqual([usbHub, cleanCode]);
      });

      it('AC-5: logs a warning naming the unknown id', () => {
        const warn = vi
          .spyOn(Logger.prototype, 'warn')
          .mockImplementation(() => undefined);
        service.add(usbHub.id);
        repository.add(999);

        service.list();

        expect(warn).toHaveBeenCalledTimes(1);
        expect(warn).toHaveBeenCalledWith(
          'Wishlist holds unknown product id 999',
        );
      });

      it('AC-5: logs no warning when every stored id is in the catalog', () => {
        const warn = vi
          .spyOn(Logger.prototype, 'warn')
          .mockImplementation(() => undefined);
        service.add(usbHub.id);
        service.add(cleanCode.id);

        service.list();

        expect(warn).not.toHaveBeenCalled();
      });
    });
  });

  describe('add', () => {
    it('AC-6: stores the id and returns the product', () => {
      expect(service.add(cleanCode.id)).toEqual(cleanCode);
      expect(repository.list()).toEqual([cleanCode.id]);
    });

    it('AC-8: throws PRODUCT_NOT_FOUND for an unknown product and stores nothing', () => {
      const error = catchError(() => service.add(999));

      expect(error).toBeInstanceOf(AppException);
      expect(error).toMatchObject({
        statusCode: 404,
        code: ErrorCode.PRODUCT_NOT_FOUND,
        message: 'Product 999 does not exist',
      });
      expect(repository.list()).toEqual([]);
    });

    it('AC-8: throws ALREADY_IN_WISHLIST when adding the same product twice and keeps it once', () => {
      service.add(cleanCode.id);
      const error = catchError(() => service.add(cleanCode.id));

      expect(error).toBeInstanceOf(AppException);
      expect(error).toMatchObject({
        statusCode: 409,
        code: ErrorCode.ALREADY_IN_WISHLIST,
        message: `Product ${cleanCode.id} is already in the wishlist`,
      });
      expect(idsOf(service.list())).toEqual([cleanCode.id]);
    });
  });

  describe('remove', () => {
    it('AC-9: removes a product that is in the wishlist and keeps the others', () => {
      service.add(cleanCode.id);
      service.add(usbHub.id);

      service.remove(cleanCode.id);

      expect(service.list()).toEqual([usbHub]);
    });

    it('AC-9: throws NOT_IN_WISHLIST for a product that is not in the wishlist', () => {
      service.add(usbHub.id);
      const error = catchError(() => service.remove(cleanCode.id));

      expect(error).toBeInstanceOf(AppException);
      expect(error).toMatchObject({
        statusCode: 404,
        code: ErrorCode.NOT_IN_WISHLIST,
        message: `Product ${cleanCode.id} is not in the wishlist`,
      });
      expect(service.list()).toEqual([usbHub]);
    });

    it('AC-9: throws NOT_IN_WISHLIST for an id that is not in the catalog', () => {
      const error = catchError(() => service.remove(999));

      expect(error).toMatchObject({
        statusCode: 404,
        code: ErrorCode.NOT_IN_WISHLIST,
        message: 'Product 999 is not in the wishlist',
      });
    });

    it('AC-9: throws NOT_IN_WISHLIST when removing the same product twice', () => {
      service.add(cleanCode.id);
      service.remove(cleanCode.id);

      expect(catchError(() => service.remove(cleanCode.id))).toMatchObject({
        code: ErrorCode.NOT_IN_WISHLIST,
      });
    });
  });
});
