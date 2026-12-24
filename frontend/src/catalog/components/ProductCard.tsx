import { useState } from 'react';
import { ImageOff, Star } from 'lucide-react';
import type { Product } from '../api';
import {Link} from 'react-router';

const currency = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' });

export default function ProductCard({ product }: { product: Product }) {
  const [imageFailed, setImageFailed] = useState(false);
  const { price, original_price: original } = product;

  return (
    <Link to={`/products/${product.product_code}`} className="min-w-0">
      <article className="flex h-full flex-col rounded-lg border border-slate-200 p-3 hover:border-blue-400 sm:p-4">
        <div className="mb-4 grid aspect-square place-items-center">
          {imageFailed || !product.image_url ? (
            <ImageOff aria-label="Không có ảnh" className="text-slate-400" />
          ) : (
            <img
              src={product.image_url}
              alt={product.name}
              loading="lazy"
              className="aspect-square w-full object-contain"
              onError={() => setImageFailed(true)}
            />
          )}
        </div>
        <h2 className="text-sm font-medium leading-5">{product.name}</h2>
        {product.variant_name && (
          <p className="mt-1 text-xs text-slate-500">{product.variant_name}</p>
        )}
        <div className="mt-auto pt-3">
          <p className="font-bold text-red-700 sm:text-lg">
            {price == null ? 'Liên hệ' : currency.format(price)}
          </p>
          <div className="flex min-h-5 flex-wrap items-center gap-x-2 text-xs">
            {price != null && original != null && original > price && (
              <>
                <del className="text-slate-500">{currency.format(original)}</del>
                <span className="text-red-700">-{Math.round(100 * (1 - price / original))}%</span>
              </>
            )}
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-x-2 text-xs text-slate-600">
            {product.rating > 0 && (
              <span className="flex items-center gap-1">
                <Star size={13} className="fill-amber-400 text-amber-400" /> {product.rating}
              </span>
            )}
            {product.sold_text}
          </div>
        </div>
      </article>
    </Link>
  );
}
