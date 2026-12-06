import { useNavigate } from "react-router-dom";
import { useLogout, useMe } from "../lib/auth";

export default function AppHeader() {
  const navigate = useNavigate();
  const { data: user } = useMe();
  const logout = useLogout();

  return (
    <header className="sticky top-0 z-10 border-b border-slate-200 bg-white/90 pt-[env(safe-area-inset-top)] backdrop-blur">
      <div className="mx-auto flex max-w-2xl items-center justify-between px-4 py-3">
        <span className="flex items-center gap-2 text-lg font-semibold tracking-tight">
          <Logo /> Telos
        </span>
        <div className="flex items-center gap-1">
          <span className="hidden text-sm text-slate-500 sm:inline">{user?.email}</span>
          <button
            onClick={() => logout.mutate(undefined, { onSuccess: () => navigate("/login", { replace: true }) })}
            className="rounded-lg px-3 py-2 text-sm text-slate-600 hover:bg-slate-100"
          >
            Log out
          </button>
        </div>
      </div>
    </header>
  );
}

export function Logo({ className = "h-6 w-6" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <circle cx="16" cy="16" r="14" className="fill-slate-900" />
      <circle cx="16" cy="16" r="8" fill="none" stroke="white" strokeWidth="3" />
      <circle cx="16" cy="16" r="2.5" fill="white" />
    </svg>
  );
}
