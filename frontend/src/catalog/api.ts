import { API } from '../shared/http';

export type Category = {
  id: string;
  code: string;
  name: string;
};

export type Product = {
  id: string;
  product_code: string;
  name: string;
  variant_name: string | null;
  image_url: string;
  price: number | null;
  original_price: number | null;
  rating: number;
  sold_text: string | null;
};

export type ProductPage = {
  data: Product[];
  category: Category | null;
  pagination: { page: number; per_page: number; total: number; pages: number };
};

export type Brand = {
  id: string,
  code: string,
  name: string
}

export type ProductDetail = Product & {
  model_name: string | null,
  rating_count: number,
  specifications: Record<string, string>,
  highlights: string[],
  category: Category,
  brand: Brand | null,
  related_products: Product[]
}


export async function getCategories(signal: AbortSignal): Promise<Category[]> {
  const response = await API.get<{ data: Category[] }>('/api/categories', { signal });
  return response.data.data;
}

export async function getProducts(
  params: { page: number; search: string; category: string , sort: string},
  signal: AbortSignal,
) {
  const response = await API.get<ProductPage>('/api/products', { params, signal });
  return response.data;
}

export async function getProductDetail(productCode: string, signal: AbortSignal): Promise<ProductDetail>{
  const response = await API.get<{data: ProductDetail}>(`/api/products/${productCode}`, {signal});
  return response.data.data;
}
