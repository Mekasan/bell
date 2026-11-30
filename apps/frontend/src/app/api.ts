import { StoreNameResponseSchema } from '@catalog/shared';
import { request } from '../shared/api/http';

export async function fetchStoreName(): Promise<string> {
  const { name } = await request('/store-name', StoreNameResponseSchema);
  return name;
}
