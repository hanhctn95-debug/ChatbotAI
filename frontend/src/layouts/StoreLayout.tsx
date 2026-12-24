import { Outlet } from 'react-router';
import StoreHeader from './StoreHeader';

type StoreLayoutProps = {
  isLoggedIn: boolean;
  onLogoutSuccess: () => void;
};

export default function StoreLayout({ isLoggedIn, onLogoutSuccess }: StoreLayoutProps) {
  return (
    <div className="min-h-screen bg-white text-slate-900">
      <StoreHeader isLoggedIn={isLoggedIn} onLogoutSuccess={onLogoutSuccess} />
      <main className="mx-auto max-w-6xl px-5 py-8">
        <Outlet />
      </main>
    </div>
  );
}
