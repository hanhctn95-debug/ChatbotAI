import { useEffect, useState } from 'react';
import { Check, ChevronRight, ImageOff, ShoppingCart, Star } from 'lucide-react';
import { Link, useParams } from 'react-router';
import { type ProductDetail, getProductDetail } from './api';
import RelatedProducts from './components/RelatedProducts';
import { ApiError } from '../shared/http';

const currency = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' });

export default function ProductDetailPage() {
  const { productCode } = useParams();

  if (!productCode) {
    return <p role="alert">Không tìm thấy sản phẩm</p>;
  }

  return <ProductDetailContent key={productCode} productCode={productCode} />;
}

function ProductDetailContent({ productCode }: { productCode: string }) {
  const [imageFailed, setImageFailed] = useState(false);
  const [product, setProduct] = useState<ProductDetail | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    window.scrollTo(0, 0);
    const controller = new AbortController();

    getProductDetail(productCode, controller.signal)
      .then((response) => {
        if (controller.signal.aborted) return;
        setProduct(response);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        if (err instanceof ApiError) {
          if (err.status === 404) {
            setError('Không tìm thấy sản phẩm');
            return;
          }
          if (err.status === 0) {
            setError('Không thể kết nối đến máy chủ');
            return;
          }
          if (err.status !== undefined && err.status >= 500 && err.status < 600) {
            setError('Lỗi máy chủ');
            return;
          }
        }
        setError('Không thể tải thông tin sản phẩm');
      });

    return () => {
      controller.abort();
    };
  }, [productCode]);

  if (error) {
    return <p role="alert">{error}</p>;
  }
  if (!product) {
    return <p role="status">Đang tải sản phẩm…</p>;
  }

  const { price, original_price: original, category } = product;
  const specifications = Object.entries(product.specifications);

  return (
    <article>
      <nav
        aria-label="Đường dẫn"
        className="flex flex-wrap items-center gap-2 text-sm text-slate-500"
      >
        <Link className="hover:text-blue-700" to="/">
          Trang chủ
        </Link>
        <ChevronRight size={14} />
        <Link className="hover:text-blue-700" to={`/?category=${category.code}`}>
          {category.name}
        </Link>
        <ChevronRight size={14} />
        <span aria-current="page">{product.name}</span>
      </nav>

      <div className="my-6 grid gap-6 md:grid-cols-2 md:gap-10">
        <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200 p-5">
          {imageFailed || !product.image_url ? (
            <div className="flex h-64 flex-col items-center justify-center gap-3 text-sm text-slate-500 sm:h-80">
              <ImageOff size={40} strokeWidth={1.5} aria-hidden="true" />
              Chưa có hình ảnh
            </div>
          ) : (
            <img
              src={product.image_url}
              alt={product.name}
              className="h-64 w-full object-contain sm:h-80"
              onError={() => setImageFailed(true)}
            />
          )}
        </div>

        <div className="self-center py-2">
          <h1 className="text-2xl font-bold sm:text-3xl">{product.name}</h1>
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-600">
            {product.rating > 0 && (
              <span className="flex items-center gap-1">
                <Star size={16} className="fill-amber-400 text-amber-400" />
                <strong>{product.rating}</strong> ({product.rating_count.toLocaleString('vi-VN')}{' '}
                đánh giá)
              </span>
            )}
            {product.sold_text}
          </div>
          <div className="my-5 flex flex-wrap items-center gap-3 border-y border-slate-200 py-5">
            <strong className="text-2xl text-red-700 sm:text-3xl">
              {price == null ? 'Liên hệ' : currency.format(price)}
            </strong>
            {price != null && original != null && original > price && (
              <>
                <del className="text-slate-500">{currency.format(original)}</del>
                <span className="rounded bg-red-50 px-2 py-1 text-sm font-medium text-red-700">
                  -{Math.round(100 * (1 - price / original))}%
                </span>
              </>
            )}
          </div>
          <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-3 text-sm">
            {product.brand && (
              <>
                <dt className="text-slate-500">Thương hiệu</dt>
                <dd>{product.brand.name}</dd>
              </>
            )}
            {product.variant_name && (
              <>
                <dt className="text-slate-500">Phiên bản</dt>
                <dd>{product.variant_name}</dd>
              </>
            )}
            <dt className="text-slate-500">Mã sản phẩm</dt>
            <dd>{product.product_code}</dd>
          </dl>
          <div className="mt-6 grid gap-3 opacity-60 sm:grid-cols-2 md:grid-cols-1 lg:grid-cols-2">
            <button
              disabled
              className="flex cursor-not-allowed items-center justify-center gap-2 rounded-lg border border-blue-600 py-3 font-medium text-blue-700"
            >
              <ShoppingCart size={18} /> Thêm vào giỏ
            </button>
            <button
              disabled
              className="cursor-not-allowed rounded-lg bg-blue-600 py-3 font-medium text-white"
            >
              Mua ngay
            </button>
          </div>
          <p className="mt-2 text-sm text-slate-500">Chưa hỗ trợ đặt hàng trực tuyến.</p>
        </div>
      </div>

      <div className="grid gap-6 border-t border-slate-200 pt-6 empty:hidden md:grid-cols-2 md:gap-10">
        {product.highlights.length > 0 && (
          <section>
            <h2 className="mb-4 text-lg font-semibold">Đặc điểm nổi bật</h2>
            <ul className="space-y-3">
              {product.highlights.map((item, index) => (
                <li className="flex items-start gap-2" key={index}>
                  <Check size={18} className="mt-1 shrink-0 text-blue-600" />
                  {item}
                </li>
              ))}
            </ul>
          </section>
        )}
        {specifications.length > 0 && (
          <section className="only:col-span-full">
            <h2 className="mb-4 text-lg font-semibold">Thông số kỹ thuật</h2>
            <dl className="overflow-hidden rounded-lg text-sm">
              {specifications.map(([name, value]) => (
                <div key={name} className="grid grid-cols-2 gap-3 px-4 py-3 odd:bg-slate-50">
                  <dt className="text-slate-600">{name}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}
      </div>
      <RelatedProducts products={product.related_products} />
    </article>
  );
}
