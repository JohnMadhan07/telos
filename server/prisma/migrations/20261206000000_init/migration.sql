-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "goal_category" AS ENUM ('career', 'learning', 'income', 'health', 'personal');

-- CreateEnum
CREATE TYPE "goal_status" AS ENUM ('active', 'parked', 'done', 'dropped');

-- CreateEnum
CREATE TYPE "tracking_type" AS ENUM ('metric', 'habit');

-- CreateEnum
CREATE TYPE "task_status" AS ENUM ('todo', 'doing', 'done');

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "weekly_hours_budget" INTEGER NOT NULL DEFAULT 15,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "goals" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "category" "goal_category" NOT NULL,
    "status" "goal_status" NOT NULL DEFAULT 'parked',
    "tracking_type" "tracking_type" NOT NULL,
    "metric" TEXT,
    "target_value" DECIMAL,
    "current_value" DECIMAL DEFAULT 0,
    "daily_action" TEXT,
    "days_per_week" SMALLINT,
    "start_date" DATE,
    "deadline" DATE,
    "next_action" TEXT,
    "next_action_at" TIMESTAMPTZ(6),
    "why" TEXT NOT NULL,
    "close_note" TEXT,
    "parked_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "goals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tasks" (
    "id" UUID NOT NULL,
    "goal_id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "due_date" DATE NOT NULL,
    "status" "task_status" NOT NULL DEFAULT 'todo',
    "est_hours" DECIMAL,
    "notes" TEXT,
    "completed_at" TIMESTAMPTZ(6),

    CONSTRAINT "tasks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "weekly_logs" (
    "id" UUID NOT NULL,
    "goal_id" UUID NOT NULL,
    "week_of" DATE NOT NULL,
    "hours_spent" DECIMAL NOT NULL DEFAULT 0,
    "finished" TEXT,
    "blocker" TEXT,
    "score" SMALLINT NOT NULL,

    CONSTRAINT "weekly_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "habit_checkins" (
    "id" UUID NOT NULL,
    "goal_id" UUID NOT NULL,
    "check_date" DATE NOT NULL,
    "note" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "habit_checkins_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "goal_status_events" (
    "id" UUID NOT NULL,
    "goal_id" UUID NOT NULL,
    "from_status" "goal_status",
    "to_status" "goal_status" NOT NULL,
    "reason" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "goal_status_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE INDEX "goals_user_id_status_idx" ON "goals"("user_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "goals_user_id_code_key" ON "goals"("user_id", "code");

-- CreateIndex
CREATE INDEX "tasks_goal_id_status_due_date_idx" ON "tasks"("goal_id", "status", "due_date");

-- CreateIndex
CREATE UNIQUE INDEX "weekly_logs_goal_id_week_of_key" ON "weekly_logs"("goal_id", "week_of");

-- CreateIndex
CREATE UNIQUE INDEX "habit_checkins_goal_id_check_date_key" ON "habit_checkins"("goal_id", "check_date");

-- CreateIndex
CREATE INDEX "goal_status_events_goal_id_created_at_idx" ON "goal_status_events"("goal_id", "created_at");

-- AddForeignKey
ALTER TABLE "goals" ADD CONSTRAINT "goals_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_goal_id_fkey" FOREIGN KEY ("goal_id") REFERENCES "goals"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "weekly_logs" ADD CONSTRAINT "weekly_logs_goal_id_fkey" FOREIGN KEY ("goal_id") REFERENCES "goals"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "habit_checkins" ADD CONSTRAINT "habit_checkins_goal_id_fkey" FOREIGN KEY ("goal_id") REFERENCES "goals"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "goal_status_events" ADD CONSTRAINT "goal_status_events_goal_id_fkey" FOREIGN KEY ("goal_id") REFERENCES "goals"("id") ON DELETE CASCADE ON UPDATE CASCADE;

