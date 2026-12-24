import type { Product } from '../api';
import ProductCard from './ProductCard';

export default function RelatedProducts({ products }: { products: Product[] }) {
  if (products.length === 0) return null;

  return (
    <section aria-labelledby="related-products" className="mt-8 border-t border-slate-200 pt-6">
      <h2 id="related-products" className="mb-4 text-xl font-semibold">
        Sản phẩm liên quan
      </h2>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {products.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </div>
    </section>
  );
}
