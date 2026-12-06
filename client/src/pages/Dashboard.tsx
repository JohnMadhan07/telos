import { useNavigate } from "react-router-dom";
import { useLogout, useMe } from "../lib/auth";

export default function Dashboard() {
  const navigate = useNavigate();
  const { data: user } = useMe();
  const logout = useLogout();

  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-10 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-2xl items-center justify-between px-4 py-3">
          <span className="text-lg font-semibold tracking-tight">Telos</span>
          <button
            onClick={() => logout.mutate(undefined, { onSuccess: () => navigate("/login", { replace: true }) })}
            className="rounded-lg px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-100"
          >
            Log out
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-4 py-6">
        <p className="text-sm text-slate-500">Signed in as {user?.email}</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">Dashboard</h1>

        <section className="mt-6 rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center">
          <p className="font-medium">No goals yet</p>
          <p className="mt-1 text-sm text-slate-500">
            Goals, the 3-active rule and pace badges arrive over the next few days of the build.
          </p>
        </section>
      </main>
    </div>
  );
}
