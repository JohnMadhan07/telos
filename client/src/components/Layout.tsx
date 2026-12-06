import type { ReactNode } from "react";
import AppHeader from "./AppHeader";
import BottomNav from "./BottomNav";

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh pb-[calc(5rem+env(safe-area-inset-bottom))]">
      <AppHeader />
      <main className="mx-auto max-w-2xl space-y-6 px-4 py-5">{children}</main>
      <BottomNav />
    </div>
  );
}
