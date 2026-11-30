import { Module } from '@nestjs/common';
import { ProductsModule } from '../products/products.module';
import { WishlistController } from './wishlist.controller';
import {
  InMemoryWishlistRepository,
  WISHLIST_REPOSITORY,
} from './wishlist.repository';
import { WishlistService } from './wishlist.service';

@Module({
  imports: [ProductsModule],
  controllers: [WishlistController],
  providers: [
    { provide: WISHLIST_REPOSITORY, useClass: InMemoryWishlistRepository },
    WishlistService,
  ],
})
export class WishlistModule {}
