export type Pace = "on_track" | "slipping" | "behind";
export type GoalStatus = "active" | "parked" | "done" | "dropped";
export type Category = "career" | "learning" | "income" | "health" | "personal";

export type MetricComputed = {
  type: "metric";
  progress: number;
  daysLeft: number | null;
  expected: number | null;
  pace: Pace | null;
};

export type HabitComputed = {
  type: "habit";
  completionRate: number;
  currentStreak: number;
  doneToday: boolean;
  pace: Pace;
  last14: { date: string; done: boolean }[];
};

export type Goal = {
  id: string;
  code: string;
  title: string;
  category: Category;
  status: GoalStatus;
  trackingType: "metric" | "habit";
  metric: string | null;
  targetValue: number | null;
  currentValue: number | null;
  dailyAction: string | null;
  daysPerWeek: number | null;
  startDate: string | null;
  deadline: string | null;
  nextAction: string | null;
  nextActionAt: string | null;
  why: string;
  computed: MetricComputed | HabitComputed;
};

export type ParkedItem = {
  id: string;
  code: string;
  title: string;
  category: Category;
  trackingType: "metric" | "habit";
  why: string;
  parkedAt: string | null;
  hoursUntilActivatable: number;
};

export type Dashboard = {
  today: string;
  weekOf: string;
  headline: {
    activeGoals: { count: number; max: number };
    onTrack: { count: number; of: number };
    hoursThisWeek: { spent: number; budget: number };
    tasksDue: { overdue: number; thisWeek: number };
  };
  activeGoals: Goal[];
  parked: ParkedItem[];
  lastReview: { weekOf: string; score: number } | null;
};
