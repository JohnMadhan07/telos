import type { ReactNode } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { useMe } from "./lib/auth";
import Dashboard from "./pages/Dashboard";
import GoalDetail from "./pages/GoalDetail";
import GoalEdit from "./pages/GoalEdit";
import GoalNew from "./pages/GoalNew";
import Goals from "./pages/Goals";
import Login from "./pages/Login";
import Review from "./pages/Review";
import Tasks from "./pages/Tasks";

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
      {(
        [
          ["/goals", <Goals />],
          ["/goals/new", <GoalNew />],
          ["/goals/:id", <GoalDetail />],
          ["/goals/:id/edit", <GoalEdit />],
          ["/tasks", <Tasks />],
          ["/review", <Review />],
        ] as const
      ).map(([path, el]) => (
        <Route key={path} path={path} element={<RequireAuth>{el}</RequireAuth>} />
      ))}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
