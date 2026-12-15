import { Outlet } from 'react-router';
import StoreHeader from './StoreHeader';

export default function StoreLayout() {
  return (
    <div className="min-h-screen bg-white text-slate-900">
      <StoreHeader />
      <main className="mx-auto max-w-6xl px-5 py-8">
        <Outlet />
      </main>
    </div>
  );
}
