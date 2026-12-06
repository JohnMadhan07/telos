import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import type { ReviewWeek, WeekLog } from "./types";

export function useReviewWeek(weekOf?: string) {
  return useQuery({
    queryKey: ["week", weekOf ?? "default"],
    queryFn: () => api<ReviewWeek>(`/logs${weekOf ? `?week_of=${weekOf}` : ""}`),
  });
}

export type LogInput = {
  goalId: string;
  weekOf: string;
  hoursSpent: number;
  finished: string | null;
  blocker: string | null;
  score: number;
};

export function usePutLog() {
  return useMutation({
    mutationFn: async (body: LogInput) => (await api<{ log: WeekLog }>("/logs", { method: "PUT", body })).log,
  });
}

/** After a review step saves, every screen that shows goals or hours may be stale. */
export function useRefreshAfterReview() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ predicate: (q) => q.queryKey[0] !== "me" && q.queryKey[0] !== "auth-status" });
}
