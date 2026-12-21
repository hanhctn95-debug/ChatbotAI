import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { ApiError } from '../shared/http';
import { getProducts, type ProductPage } from './api';
import ProductCard from './components/ProductCard';
import ProductSort from './components/ProductSort';
import Pagination from './components/Pagination';

export default function HomePage() {
  const [params] = useSearchParams();
  const search = params.get('search')?.trim() ?? '';
  const category = params.get('category') ?? '';
  const pageNumber = Number(params.get('page'));
  const page = Number.isSafeInteger(pageNumber) && pageNumber > 0 ? pageNumber : 1;
  const sort = params.get('sort') ?? '';

  return <ProductList key={params.toString()} search={search} category={category} page={page} sort={sort} />;
}

type ProductFilters = { search: string; category: string; page: number , sort: string};

function ProductList({ search, category, page, sort }: ProductFilters) {
  const [result, setResult] = useState<ProductPage | null>(null);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    window.scrollTo(0, 0);  
    getProducts({ search, category, page, sort}, controller.signal)
      .then((response) => {
        if (!controller.signal.aborted) setResult(response);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setError(
          err instanceof ApiError && err.status === 404
            ? 'Không tìm thấy danh mục.'
            : 'Không tải được sản phẩm.',
        );
      });
    return () => controller.abort();
  }, [search, category, page, sort, retry]);

  if (error) {
    return (
      <p role="alert">
        {error}{' '}
        <button
          className="cursor-pointer text-blue-700 underline"
          onClick={() => {
            setError('');
            setRetry(retry + 1);
          }}
        >
          Thử lại
        </button>
      </p>
    );
  }
  if (!result) return <p role="status">Đang tải sản phẩm…</p>;

  const { data, pagination } = result;
  const firstPage = new URLSearchParams();
  if (search) firstPage.set('search', search);
  if (category) firstPage.set('category', category);

  return (
    <section>
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <h1 className="min-w-0 break-words text-xl font-semibold">
          {search
            ? `Kết quả tìm kiếm cho “${search}”`
            : (result.category?.name ?? 'Tất cả sản phẩm')}
        </h1>
        <span className="text-sm text-slate-500">
          {pagination.total.toLocaleString('vi-VN')} sản phẩm
        </span>
        {(search || category) && (
          <Link className="text-sm text-blue-700 hover:underline" to="/">
            Xem tất cả
          </Link>
        )}
        <ProductSort />
      </div>
      {pagination.total === 0 ? (
        <p role="status">Không tìm thấy sản phẩm phù hợp.</p>
      ) : data.length === 0 ? (
        <p>
          Trang này không tồn tại.{' '}
          <Link className="text-blue-700" to={'/?' + firstPage}>
            Về trang đầu
          </Link>
        </p>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {data.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
          <Pagination page={page} pages={pagination.pages} />
        </>
      )}
    </section>
  );
}
