import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { ChevronDown, LayoutGrid } from 'lucide-react';
import { getCategories, type Category } from '../api';

export default function CategoryMenu() {
  const [open, setOpen] = useState(false);
  const menu = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [query, setQuery] = useState('');

  function closeMenu() {
    setOpen(false);
    setQuery('');
  }

  useEffect(() => {
    if (!open) return;
    function closeOutside(event: PointerEvent) {
      if (!menu.current?.contains(event.target as Node)) closeMenu();
    }
    document.addEventListener('pointerdown', closeOutside);
    return () => document.removeEventListener('pointerdown', closeOutside);
  }, [open]);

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
  const visible = categories.filter((category) => category.name.toLowerCase().includes(search));

  return (
    <div
      ref={menu}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          closeMenu();
          trigger.current?.focus();
        }
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) closeMenu();
      }}
    >
      <button
        ref={trigger}
        type="button"
        aria-expanded={open}
        aria-controls="categories"
        onClick={() => (open ? closeMenu() : setOpen(true))}
        className="flex cursor-pointer items-center gap-2 rounded-lg bg-blue-50 px-3 py-2.5 text-sm font-semibold text-blue-700 hover:bg-blue-100"
      >
        <LayoutGrid size={18} /> Danh mục <ChevronDown size={16} />
      </button>
      {open && (
        <div
          id="categories"
          className="absolute inset-x-0 top-full z-20 rounded-b-xl border border-slate-200 bg-white p-4 shadow-lg"
        >
          <input
            autoFocus
            type="search"
            aria-label="Tìm danh mục"
            placeholder="Tìm danh mục"
            className="w-full rounded border border-slate-300 px-3 py-2 sm:w-72"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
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
            <p role="status">
              {categories.length ? 'Không tìm thấy danh mục phù hợp.' : 'Chưa có danh mục.'}
            </p>
          )}
          <ul className="mt-3 grid max-h-[50vh] grid-cols-2 gap-x-3 overflow-y-auto text-sm sm:grid-cols-3 lg:grid-cols-4">
            {visible.map((category) => (
              <li key={category.id}>
                <Link
                  className="block rounded p-2 hover:bg-blue-50 hover:text-blue-700"
                  to={'/?category=' + category.code}
                  onClick={closeMenu}
                >
                  {category.name}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
