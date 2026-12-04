import { env } from "../env";
import { clip, daysAgo, type Source, type Signal } from "./types";

const API = "https://api.todoist.com/api/v1";

async function get<T>(path: string): Promise<T> {
  const res = await fetch(API + path, { headers: { authorization: `Bearer ${env("TODOIST_API_TOKEN")}` } });
  if (!res.ok) throw new Error(`Todoist ${res.status}: ${await res.text()}`);
  return res.json() as Promise<T>;
}

type Task = { content: string; description?: string; due?: { date?: string } | null; completed_at?: string };

export const todoist: Source = {
  id: "todoist",
  label: "Todoist (open + recently completed tasks)",
  needs: ["TODOIST_API_TOKEN"],
  configured: () => !!env("TODOIST_API_TOKEN"),
  async fetch(days) {
    const since = daysAgo(days).toISOString();
    const until = new Date().toISOString();
    const [open, done] = await Promise.all([
      get<{ results: Task[] }>(`/tasks?limit=100`),
      get<{ items: Task[] }>(`/tasks/completed/by_completion_date?since=${since}&until=${until}&limit=100`),
    ]);
    const out: Signal[] = [
      ...done.items.map((t) => ({ title: `Completed: ${t.content}`, detail: clip(t.description), date: t.completed_at?.slice(0, 10) })),
      ...open.results.map((t) => ({ title: `Open: ${t.content}`, detail: clip(t.description), date: t.due?.date })),
    ];
    return out;
  },
};
