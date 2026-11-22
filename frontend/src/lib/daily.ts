import { POINTS_CHANGED, request } from "./fanApi";
import type { QuizOption } from "../pages/fanquest/challenges/QuizParts";

// Today on the home page (backend/app/daily.py): tasks that earn points once per day in Davos.

export type LearnKind = "rule" | "hockey_history" | "spengler_history";
export type LearnTopic = { id: string; kind: LearnKind; title: string; paragraphs: string[]; question: string; options: QuizOption[] };
export type LearnResult = { done: true; points: number; your_answer: string | null; correct: boolean; answer: string; explanation: string };
export type DailyGame = {
  match_id: number; home_team: string; away_team: string; starts_at: string;
  open: boolean; finished: boolean; predicted: boolean; points: number | null;
};
export type Daily = {
  day: string;
  learn: ({ done: false; points: null } | LearnResult) & { topic: LearnTopic; read_points: number; right_points: number };
  prediction: { games: DailyGame[] };
  goalscorer: { available: boolean };
};

export const LEARN_KIND_LABEL: Record<LearnKind, string> = {
  rule: "Rule",
  hockey_history: "Hockey history",
  spengler_history: "Spengler Cup history",
};

export function fetchDaily(): Promise<Daily> {
  return request<Daily>("/api/v1/daily");
}

export async function answerLearn(topicId: string, answer: string): Promise<LearnResult> {
  const result = await request<LearnResult>("/api/v1/daily/learn", {
    method: "POST", body: JSON.stringify({ topic_id: topicId, answer }),
  });
  // Points displays reload, like after a challenge answer.
  window.dispatchEvent(new Event(POINTS_CHANGED));
  return result;
}
