import { LogOut, UserRound, UserRoundCheck } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { logout } from './api';

type AccountMenuProps = {
  onLogoutSuccess: () => void;
};

export default function AccountMenu({ onLogoutSuccess }: AccountMenuProps) {
  const [open, setOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [error, setError] = useState('');
  const container = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (!open) return;

    function closeOutside(event: PointerEvent) {
      if (!container.current?.contains(event.target as Node)) setOpen(false);
    }

    document.addEventListener('pointerdown', closeOutside);
    return () => document.removeEventListener('pointerdown', closeOutside);
  }, [open]);

  async function handleLogout() {
    setLoggingOut(true);
    setError('');
    try {
      await logout();
      onLogoutSuccess();
      navigate('/login', { replace: true });
    } catch {
      setError('Đăng xuất thất bại. Vui lòng thử lại.');
      setLoggingOut(false);
    }
  }

  return (
    <div
      ref={container}
      className="relative text-sm"
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          setOpen(false);
          trigger.current?.focus();
        }
      }}
      onBlur={(event) => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) {
          setOpen(false);
        }
      }}
    >
      <button
        ref={trigger}
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex cursor-pointer items-center gap-2 rounded-lg p-2 font-medium text-blue-700 hover:bg-blue-50 aria-expanded:bg-blue-50 sm:px-3"
      >
        <UserRoundCheck size={21} />
        <span className="sr-only sm:not-sr-only">Tài khoản</span>
      </button>
      {open && (
        <div className="absolute right-0 top-full z-30 mt-2 w-56 rounded-lg border border-slate-200 bg-white p-1 shadow-md">
          <button
            type="button"
            disabled
            className="flex w-full cursor-not-allowed items-center gap-2 whitespace-nowrap px-3 py-2.5 text-left text-slate-500"
          >
            <UserRound size={18} className="shrink-0" />
            <span>Thông tin cá nhân</span>
          </button>
          <button
            type="button"
            disabled={loggingOut}
            onClick={handleLogout}
            className="flex w-full cursor-pointer items-center gap-2 rounded-md whitespace-nowrap px-3 py-2.5 text-left text-slate-900 hover:bg-blue-50 hover:text-blue-700 disabled:cursor-wait"
          >
            <LogOut size={18} className="shrink-0" />
            <span>{loggingOut ? 'Đang đăng xuất…' : 'Đăng xuất'}</span>
          </button>
          {error && <p role="alert" className="px-3 py-2 text-red-700">{error}</p>}
        </div>
      )}
    </div>
  );
}
