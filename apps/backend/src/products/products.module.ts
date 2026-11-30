import { Module } from '@nestjs/common';
import productsData from '../data/products.json';
import { ProductsController } from './products.controller';
import { ProductsRepository } from './products.repository';
import { ProductsService } from './products.service';

@Module({
  controllers: [ProductsController],
  providers: [
    {
      provide: ProductsRepository,
      useFactory: () => new ProductsRepository(productsData),
    },
    ProductsService,
  ],
  exports: [ProductsService],
})
export class ProductsModule {}
