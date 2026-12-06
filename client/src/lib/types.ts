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
    hoursThisWeek: { spent: number; budget: number; weekOf: string };
    tasksDue: { overdue: number; thisWeek: number };
  };
  activeGoals: Goal[];
  parked: ParkedItem[];
  lastReview: { weekOf: string; score: number } | null;
};

export type TaskStatus = "todo" | "doing" | "done";

export type Task = {
  id: string;
  goalId: string;
  title: string;
  dueDate: string;
  status: TaskStatus;
  estHours: number | null;
  notes: string | null;
  completedAt: string | null;
  goal?: { id: string; code: string; title: string; status: GoalStatus };
};

export type StatusEvent = {
  id: string;
  fromStatus: GoalStatus | null;
  toStatus: GoalStatus;
  reason: string | null;
  createdAt: string;
};

export type WeeklyLog = {
  id: string;
  weekOf: string;
  hoursSpent: number;
  finished: string | null;
  blocker: string | null;
  score: number;
};

export type GoalDetail = Goal & {
  hoursUntilActivatable: number | null;
  skipsCoolingOff: boolean;
  closeNote: string | null;
  parkedAt: string | null;
  createdAt: string;
  tasks: Task[];
  weeklyLogs: WeeklyLog[];
  statusEvents: StatusEvent[];
};

export type Checkin = { id: string; goalId: string; checkDate: string; note: string | null };

export type WeekLog = WeeklyLog & {
  goalId: string;
  goal: { id: string; code: string; title: string; status: GoalStatus; trackingType: "metric" | "habit" };
};

export type ReviewGoal = Goal & {
  log: WeekLog | null;
  openTasks: Pick<Task, "id" | "goalId" | "title" | "dueDate" | "status" | "estHours">[];
};

export type ReviewWeek = {
  today: string;
  weekOf: string;
  weekEnd: string;
  defaultWeekOf: string;
  budget: number;
  totalHours: number;
  averageScore: number | null;
  goals: ReviewGoal[];
  otherLogs: WeekLog[];
};
