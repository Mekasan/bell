import { Controller, Get, Query } from '@nestjs/common';
import {
  ProductQuerySchema,
  type ProductQuery,
  type ProductsResponse,
} from '@catalog/shared';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { ProductsService } from './products.service';

@Controller('products')
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Get()
  findAll(
    @Query(new ZodValidationPipe(ProductQuerySchema)) query: ProductQuery,
  ): ProductsResponse {
    return { items: this.productsService.findAll(query) };
  }
}
