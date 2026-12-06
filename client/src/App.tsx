import type { ReactNode } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { useMe } from "./lib/auth";
import Dashboard from "./pages/Dashboard";
import Login from "./pages/Login";

function Splash() {
  return <div className="grid min-h-dvh place-items-center text-sm text-slate-500">Loading…</div>;
}

function RequireAuth({ children }: { children: ReactNode }) {
  const { data: user, isLoading } = useMe();
  if (isLoading) return <Splash />;
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route
        path="/"
        element={
          <RequireAuth>
            <Dashboard />
          </RequireAuth>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
