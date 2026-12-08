export const HORIZONS = ["year", "quarter", "month"] as const;
export type Horizon = (typeof HORIZONS)[number];
export type GoalStatus = "active" | "done" | "dropped";

export type Goal = {
  id: string;
  parent_id: string | null;
  horizon: Horizon;
  title: string;
  note: string;
  target_value: number | null;
  current_value: number;
  unit: string;
  due_date: string | null;
  status: GoalStatus;
};

export type Task = {
  id: string;
  goal_id: string | null;
  title: string;
  day: string;
  is_focus: boolean;
  done_at: string | null;
};

export type Habit = {
  id: string;
  goal_id: string | null;
  title: string;
  per_week: number;
  days: number[];
  archived_at: string | null;
};

export type HabitLog = { habit_id: string; day: string };

export type Checkin = { day: string; intention: string; reflection: string; mood: number | null };

export const GOAL_COLUMNS = "id,parent_id,horizon,title,note,target_value,current_value,unit,due_date,status";
export const TASK_COLUMNS = "id,goal_id,title,day,is_focus,done_at";
export const HABIT_COLUMNS = "id,goal_id,title,per_week,days,archived_at";
