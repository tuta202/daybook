"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { Goal } from "@/lib/types";

export type GoalChoice = Pick<Goal, "id" | "title" | "horizon" | "due_date">;

const GoalChoices = createContext<GoalChoice[]>([]);

/** The goals a task can serve (the active ones), for any menu that needs to pick one. */
export function GoalChoicesProvider({ goals, children }: { goals: GoalChoice[]; children: ReactNode }) {
  return <GoalChoices value={goals}>{children}</GoalChoices>;
}

export const useGoalChoices = () => useContext(GoalChoices);
