import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import type { Checkin, Goal, GoalDetail, GoalStatus, Task, TaskStatus } from "./types";

/** Any change can move dashboard numbers, lists and detail pages, so refresh them all. */
function useRefreshAll() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ predicate: (q) => q.queryKey[0] !== "me" && q.queryKey[0] !== "auth-status" });
}

export function useGoals(status?: GoalStatus) {
  return useQuery({
    queryKey: ["goals", status ?? "all"],
    queryFn: async () => (await api<{ goals: Goal[] }>(`/goals${status ? `?status=${status}` : ""}`)).goals,
  });
}

export function useGoal(id: string) {
  return useQuery({
    queryKey: ["goal", id],
    queryFn: async () => (await api<{ goal: GoalDetail }>(`/goals/${id}`)).goal,
  });
}

export type GoalInput = {
  title: string;
  category: Goal["category"];
  why: string;
  trackingType?: "metric" | "habit";
  metric?: string | null;
  targetValue?: number | null;
  currentValue?: number | null;
  dailyAction?: string | null;
  daysPerWeek?: number | null;
  deadline?: string | null;
  nextAction?: string | null;
  nextActionAt?: string | null;
};

export function useCreateGoal() {
  const refresh = useRefreshAll();
  return useMutation({
    mutationFn: async (body: GoalInput) => (await api<{ goal: Goal }>("/goals", { method: "POST", body })).goal,
    onSuccess: refresh,
  });
}

export function useUpdateGoal(id: string) {
  const refresh = useRefreshAll();
  return useMutation({
    mutationFn: async (body: Partial<GoalInput>) =>
      (await api<{ goal: Goal }>(`/goals/${id}`, { method: "PATCH", body })).goal,
    onSuccess: refresh,
  });
}

export type StatusChangeInput = {
  status: GoalStatus;
  reason?: string;
  closeNote?: string;
  deadline?: string;
  nextAction?: string;
  nextActionAt?: string;
};

export function useChangeStatus(id: string) {
  const refresh = useRefreshAll();
  return useMutation({
    mutationFn: async (body: StatusChangeInput) =>
      (await api<{ goal: Goal }>(`/goals/${id}/status`, { method: "POST", body })).goal,
    onSuccess: refresh,
  });
}

export function useCheckins(goalId: string, from: string, to: string, enabled = true) {
  return useQuery({
    queryKey: ["checkins", goalId, from, to],
    queryFn: async () =>
      (await api<{ checkins: Checkin[] }>(`/goals/${goalId}/checkins?from=${from}&to=${to}`)).checkins,
    enabled,
  });
}

export function useToggleCheckin(goalId: string) {
  const refresh = useRefreshAll();
  return useMutation({
    mutationFn: ({ date, done }: { date: string; done: boolean }) =>
      done
        ? api(`/goals/${goalId}/checkins/${date}`, { method: "DELETE" })
        : api(`/goals/${goalId}/checkins`, { method: "POST", body: { date } }),
    onSettled: refresh,
  });
}

export function useTasks(filter: { goalId?: string; status?: TaskStatus } = {}) {
  const qs = new URLSearchParams();
  if (filter.goalId) qs.set("goal_id", filter.goalId);
  if (filter.status) qs.set("status", filter.status);
  return useQuery({
    queryKey: ["tasks", filter.goalId ?? "all", filter.status ?? "all"],
    queryFn: async () => (await api<{ tasks: Task[] }>(`/tasks${qs.size ? `?${qs}` : ""}`)).tasks,
  });
}

export function useCreateTask() {
  const refresh = useRefreshAll();
  return useMutation({
    mutationFn: async (body: { goalId: string; title: string; dueDate: string; estHours?: number | null }) =>
      (await api<{ task: Task }>("/tasks", { method: "POST", body })).task,
    onSuccess: refresh,
  });
}

export function useUpdateTask() {
  const refresh = useRefreshAll();
  return useMutation({
    mutationFn: async ({ id, ...body }: { id: string } & Partial<Pick<Task, "title" | "dueDate" | "status" | "goalId">>) =>
      (await api<{ task: Task }>(`/tasks/${id}`, { method: "PATCH", body })).task,
    onSettled: refresh,
  });
}

export function useDeleteTask() {
  const refresh = useRefreshAll();
  return useMutation({
    mutationFn: (id: string) => api(`/tasks/${id}`, { method: "DELETE" }),
    onSettled: refresh,
  });
}
