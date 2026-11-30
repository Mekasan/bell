import { Controller, Get } from '@nestjs/common';
import type { StoreNameResponse } from '@catalog/shared';
import { AppService } from './app.service';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get('store-name')
  getStoreName(): StoreNameResponse {
    return this.appService.getStoreName();
  }
}
