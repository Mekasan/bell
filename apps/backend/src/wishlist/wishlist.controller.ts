import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
} from '@nestjs/common';
import {
  AddToWishlistSchema,
  ProductIdParamSchema,
  type AddToWishlist,
  type WishlistItemResponse,
  type WishlistResponse,
} from '@catalog/shared';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { WishlistService } from './wishlist.service';

@Controller('wishlist')
export class WishlistController {
  constructor(private readonly wishlistService: WishlistService) {}

  @Get()
  list(): WishlistResponse {
    return { items: this.wishlistService.list() };
  }

  @Post()
  add(
    @Body(new ZodValidationPipe(AddToWishlistSchema)) body: AddToWishlist,
  ): WishlistItemResponse {
    return { item: this.wishlistService.add(body.productId) };
  }

  @Delete(':productId')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(
    @Param(
      'productId',
      new ZodValidationPipe(ProductIdParamSchema, 'productId'),
    )
    productId: number,
  ): void {
    this.wishlistService.remove(productId);
  }
}
