import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import type { Dashboard, HabitComputed } from "./types";

export function useDashboard() {
  return useQuery({ queryKey: ["dashboard"], queryFn: () => api<Dashboard>("/dashboard") });
}

/**
 * One-tap "Done today" for a habit goal. Flips the card at once, then calls the API
 * (check in, or undo if already done) and refreshes the dashboard.
 */
export function useToggleToday() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ goalId, done, today }: { goalId: string; done: boolean; today: string }) =>
      done
        ? api(`/goals/${goalId}/checkins/${today}`, { method: "DELETE" })
        : api(`/goals/${goalId}/checkins`, { method: "POST", body: {} }),
    onMutate: async ({ goalId, done, today }) => {
      await qc.cancelQueries({ queryKey: ["dashboard"] });
      const previous = qc.getQueryData<Dashboard>(["dashboard"]);
      if (previous) {
        qc.setQueryData<Dashboard>(["dashboard"], {
          ...previous,
          activeGoals: previous.activeGoals.map((g) => {
            if (g.id !== goalId || g.computed.type !== "habit") return g;
            const c: HabitComputed = g.computed;
            return {
              ...g,
              computed: {
                ...c,
                doneToday: !done,
                currentStreak: Math.max(0, c.currentStreak + (done ? -1 : 1)),
                last14: c.last14.map((d) => (d.date === today ? { ...d, done: !done } : d)),
              },
            };
          }),
        });
      }
      return { previous };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.previous) qc.setQueryData(["dashboard"], ctx.previous);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ["dashboard"] }),
  });
}
