import { StoreNameResponseSchema } from '@catalog/shared';
import { request } from '../shared/api/http';

export async function fetchStoreName(signal?: AbortSignal): Promise<string> {
  const { name } = await request('/store-name', StoreNameResponseSchema, {
    signal,
  });
  return name;
}
