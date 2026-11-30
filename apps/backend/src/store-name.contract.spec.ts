import { Test } from '@nestjs/testing';
import { describe, expect, it } from 'vitest';
import { StoreNameResponseSchema } from '@catalog/shared';
import { AppController } from './app.controller';
import { AppService } from './app.service';

describe('GET /store-name contract', () => {
  it('AC-8: the controller response matches the shared StoreNameResponseSchema', async () => {
    const module = await Test.createTestingModule({
      controllers: [AppController],
      providers: [AppService],
    }).compile();

    const response = module.get(AppController).getStoreName();

    expect(StoreNameResponseSchema.parse(response)).toEqual({
      name: 'The Tech Library',
    });
  });
});
