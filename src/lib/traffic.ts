// Reads visitor stats from Vercel Web Analytics (privacy-friendly: no cookies,
// no names or IP addresses — only counts, pages, where people came from, country, device).
import { env } from "./env";

export const analyticsConfigured = () => !!env("VERCEL_ANALYTICS_TOKEN");
const project = () => env("VERCEL_PROJECT_ID") ?? "personal-site";

type Counts = { visitors: number; pageviews: number };
export type Row = Counts & { key: string };

async function query<T>(path: string, params: Record<string, string>): Promise<T> {
  const q = new URLSearchParams({ projectId: project(), ...params });
  const team = env("VERCEL_TEAM_ID");
  if (team) q.set("teamId", team);
  const res = await fetch(`https://api.vercel.com/v1/query/web-analytics/${path}?${q}`, {
    headers: { authorization: `Bearer ${env("VERCEL_ANALYTICS_TOKEN")}` },
  });
  if (res.status === 401 || res.status === 403) throw new Error("Vercel refused the analytics token. Check VERCEL_ANALYTICS_TOKEN.");
  if (!res.ok) throw new Error(`Vercel analytics: ${res.status} ${await res.text()}`);
  return ((await res.json()) as { data: T }).data;
}

const num = (v: unknown) => Number(v ?? 0) || 0;

export async function counts(since: Date, until = new Date()): Promise<Counts> {
  const d = await query<Partial<Counts>>("visits/count", { since: since.toISOString(), until: until.toISOString() });
  return { visitors: num(d?.visitors), pageviews: num(d?.pageviews) };
}

/** Breakdown by one dimension (day, requestPath, referrerHostname, country, deviceType…). */
export async function breakdown(by: string, since: Date, limit = 10, until = new Date()): Promise<Row[]> {
  const rows = await query<Record<string, unknown>[]>("visits/aggregate", {
    by, since: since.toISOString(), until: until.toISOString(), limit: String(limit),
  });
  const keyOf = (r: Record<string, unknown>) => String(r[by] ?? r.timestamp ?? r.key ?? r.groupId ?? "");
  return (rows ?? []).map((r) => ({ key: keyOf(r), visitors: num(r.visitors), pageviews: num(r.pageviews) }));
}
