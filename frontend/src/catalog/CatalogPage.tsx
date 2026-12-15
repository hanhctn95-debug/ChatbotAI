import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { getCategories, type Category } from './api';

export default function CatalogPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (status !== 'loading') return;

    const controller = new AbortController();
    getCategories(controller.signal)
      .then((items) => {
        if (controller.signal.aborted) return;
        setCategories(items);
        setStatus('ready');
      })
      .catch(() => {
        if (!controller.signal.aborted) setStatus('error');
      });

    return () => controller.abort();
  }, [status]);

  const search = query.trim().toLowerCase();
  const visible = categories.filter(category => category.name.toLowerCase().includes(search));

  return (
    <div className="min-h-screen bg-white text-slate-900">
      <header className="border-b border-slate-200">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4">
          <span className="font-semibold">Cửa hàng công nghệ</span>
          <Link to="/chat" className="text-sm text-blue-700 hover:underline">Trò chuyện</Link>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-5 py-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <h1 className="text-2xl font-semibold">Danh mục sản phẩm</h1>
          <input
            type="search"
            aria-label="Tìm danh mục"
            placeholder="Tìm danh mục"
            className="w-full rounded border border-slate-300 px-3 py-2 sm:w-72"
            value={query}
            onChange={event => setQuery(event.target.value)}
          />
        </div>
        {status === 'loading' && <p role="status">Đang tải danh mục…</p>}
        {status === 'error' && (
          <p role="alert">
            Không tải được danh mục.{' '}
            <button className="text-blue-700 underline" onClick={() => setStatus('loading')}>
              Thử lại
            </button>
          </p>
        )}
        {status === 'ready' && visible.length === 0 && (
          <p role="status">{categories.length ? 'Không tìm thấy danh mục phù hợp.' : 'Chưa có danh mục.'}</p>
        )}
        <ul className="gap-8 sm:columns-2 lg:columns-3">
          {visible.map(category => (
            <li key={category.id} className="break-inside-avoid border-t border-slate-200 py-3">
              {category.name}
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
}
