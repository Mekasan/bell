import { Injectable } from '@nestjs/common';
import type { StoreNameResponse } from '@catalog/shared';

@Injectable()
export class AppService {
  getStoreName(): StoreNameResponse {
    return { name: 'The Tech Library' };
  }
}
