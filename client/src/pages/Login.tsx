import { useState, type FormEvent } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { ApiError } from "../lib/api";
import { Logo } from "../components/AppHeader";
import { useAuthStatus, useLogin, useMe } from "../lib/auth";

export default function Login() {
  const navigate = useNavigate();
  const { data: user } = useMe();
  const { data: status } = useAuthStatus();
  const mode = status?.registrationOpen ? "register" : "login";
  const login = useLogin(mode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  if (user) return <Navigate to="/" replace />;

  function submit(e: FormEvent) {
    e.preventDefault();
    login.mutate({ email, password }, { onSuccess: () => navigate("/", { replace: true }) });
  }

  const err = login.error instanceof ApiError ? login.error : null;

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-6 py-12">
      <div className="mb-8">
        <Logo className="mb-4 h-10 w-10" />
        <h1 className="text-3xl font-semibold tracking-tight">Telos</h1>
        <p className="mt-1 text-sm text-slate-500">
          {mode === "register" ? "Create your account. Telos has one owner: you." : "Three goals. Weekly review. No excuses."}
        </p>
      </div>

      <form onSubmit={submit} className="space-y-4" noValidate>
        <label className="block">
          <span className="text-sm font-medium">Email</span>
          <input
            type="email"
            inputMode="email"
            autoCapitalize="none"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-base outline-none focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10"
          />
          {err?.fields?.email && <span className="mt-1 block text-sm text-red-600">{err.fields.email}</span>}
        </label>

        <label className="block">
          <span className="text-sm font-medium">Password</span>
          <input
            type="password"
            autoComplete={mode === "register" ? "new-password" : "current-password"}
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-base outline-none focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10"
          />
          {err?.fields?.password && <span className="mt-1 block text-sm text-red-600">{err.fields.password}</span>}
        </label>

        {err && !err.fields && (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            {err.message}
          </p>
        )}

        <button
          type="submit"
          disabled={login.isPending}
          className="w-full rounded-lg bg-slate-900 px-4 py-3 text-base font-medium text-white hover:bg-slate-800 disabled:opacity-60"
        >
          {login.isPending ? "One moment…" : mode === "register" ? "Create account" : "Log in"}
        </button>
      </form>
    </main>
  );
}
