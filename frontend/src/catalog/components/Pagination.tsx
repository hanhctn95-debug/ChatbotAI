import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Link, useSearchParams } from 'react-router';

export default function Pagination({ page, pages }: { page: number; pages: number }) {
  const [params] = useSearchParams();
  if (pages <= 1) return null;

  function pageUrl(number: number) {
    const next = new URLSearchParams(params);
    next.set('page', String(number));
    return '?' + next.toString();
  }

  const numbers = [1, page - 1, page, page + 1, pages].filter(
    (number) => number >= 1 && number <= pages,
  );
  const visible = [...new Set(numbers)];
  const style = 'grid size-8 place-items-center rounded hover:bg-blue-50 sm:size-10';

  return (
    <nav aria-label="Phân trang" className="mt-8 flex items-center justify-center gap-1 text-sm">
      {page > 1 && (
        <Link className={style} to={pageUrl(page - 1)} aria-label="Trang trước">
          <ChevronLeft size={18} />
        </Link>
      )}
      {visible.map((number, index) => (
        <div key={number} className="flex items-center gap-1">
          {index > 0 && number - visible[index - 1] > 1 && <span>…</span>}
          <Link
            to={pageUrl(number)}
            aria-current={number === page ? 'page' : undefined}
            className={
              number === page
                ? 'grid size-8 place-items-center rounded bg-blue-600 text-white sm:size-10'
                : style
            }
          >
            {number}
          </Link>
        </div>
      ))}
      {page < pages && (
        <Link className={style} to={pageUrl(page + 1)} aria-label="Trang sau">
          <ChevronRight size={18} />
        </Link>
      )}
    </nav>
  );
}
