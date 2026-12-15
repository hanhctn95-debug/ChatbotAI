import { API } from '../services/api';

export type Category = {
  id: string;
  code: string;
  name: string;
};

export async function getCategories(signal: AbortSignal): Promise<Category[]> {
  const response = await API.get<{ data: Category[] }>('/api/categories', { signal });
  return response.data.data;
}
