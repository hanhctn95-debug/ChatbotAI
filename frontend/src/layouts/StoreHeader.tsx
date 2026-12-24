import {
  Headphones,
  Laptop,
  MessageCircle,
  Monitor,
  Search,
  Smartphone,
  Tablet,
  UserRound,
  Watch,
} from 'lucide-react';
import { Link, useSearchParams, useNavigate } from 'react-router';
import CategoryMenu from '../catalog/components/CategoryMenu';
import AccountMenu from '../auth/AccountMenu';

const shortcuts = [
  { code: '13', name: 'Điện thoại', icon: Smartphone },
  { code: '17', name: 'Laptop', icon: Laptop },
  { code: '18', name: 'Máy tính bảng', icon: Tablet },
  { code: '55', name: 'Đồng hồ thông minh', icon: Watch },
  { code: '68', name: 'Tai nghe', icon: Headphones },
  { code: '46', name: 'Màn hình', icon: Monitor },
];

type StoreHeaderProps = {
  isLoggedIn: boolean;
  onLogoutSuccess: () => void;
};

export default function StoreHeader({ isLoggedIn, onLogoutSuccess }: StoreHeaderProps) {
  const [params] = useSearchParams();
  const search = params.get('search') ?? '';
  const navigate = useNavigate();

  return (
    <header className="border-b border-slate-200">
      <div className="mx-auto max-w-6xl px-3 sm:px-5">
        <div className="relative flex flex-wrap items-center justify-between gap-y-3 py-4 sm:gap-x-3 lg:gap-x-6">
          <Link to="/" className="text-lg font-bold text-blue-600 sm:text-2xl">
            CTNTech
          </Link>
          <CategoryMenu />                                                                                                                                                                                                                                                                                                                                                    
          <form
            role="search"
            className="order-last flex w-full overflow-hidden rounded-lg border border-slate-300 focus-within:border-blue-600 md:order-none md:flex-1"
            onSubmit={(event) => {
              event.preventDefault();
              const query = new FormData(event.currentTarget).get('search')?.toString().trim();

              if (!query) {
                navigate('/');
                return;
              }

              const newParams = new URLSearchParams({ search: query });
              navigate(`/?${newParams.toString()}`);
            }}
          >
            <input
              key={search}
              type="search"
              name="search"
              defaultValue={search}
              maxLength={100}
              className="min-w-0 flex-1 px-4 py-2.5 text-sm outline-none"
              aria-label="Tìm sản phẩm"
              placeholder="Bạn đang tìm sản phẩm gì?"
            />
            <button
              aria-label="Tìm kiếm"
              className="cursor-pointer bg-blue-600 px-5 text-white hover:bg-blue-700"
            >
              <Search size={20} />
            </button>
          </form>
          <Link
            to="/chat"
            aria-label="Trò chuyện"
            className="flex size-9 items-center justify-center gap-2 text-sm font-medium hover:text-blue-700 sm:w-auto"
          >
            <MessageCircle size={21} />
            <span className="hidden sm:inline">Trò chuyện</span>
          </Link>
          {isLoggedIn ? (
            <AccountMenu onLogoutSuccess={onLogoutSuccess} />
          ) : (
            <Link
              to="/login"
              className="flex items-center gap-2 rounded-lg p-2 text-sm font-medium text-blue-700 hover:bg-blue-50 sm:px-3"
            >
              <UserRound size={21} />
              <span className="sr-only sm:not-sr-only">Đăng nhập</span>
            </Link>
          )}
        </div>
        <nav
          aria-label="Danh mục phổ biến"
          className="flex justify-between gap-6 overflow-x-auto border-t border-slate-100"
        >
          {shortcuts.map(({ code, name, icon: Icon }) => (
            <Link
              key={code}
              to={'/?category=' + code}
              aria-current={params.get('category') === code ? 'page' : undefined}
              className="flex shrink-0 items-center gap-2 border-b-2 border-transparent py-3 text-sm font-medium hover:text-blue-700 aria-[current=page]:border-blue-600 aria-[current=page]:text-blue-700"
            >
              <Icon size={18} />
              {name}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
