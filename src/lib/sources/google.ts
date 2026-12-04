// Gmail + Google Calendar, read-only, via an OAuth refresh token.
// See README → "Connect Google" for how to get the three env vars.
import { env } from "../env";
import { clip, daysAgo, type Source, type Signal } from "./types";

const NEEDS = ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET", "GOOGLE_REFRESH_TOKEN"];
const configured = () => NEEDS.every((n) => !!env(n));

let cached: { token: string; exp: number } | null = null;
async function accessToken(): Promise<string> {
  if (cached && cached.exp > Date.now() + 60_000) return cached.token;
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: env("GOOGLE_CLIENT_ID")!,
      client_secret: env("GOOGLE_CLIENT_SECRET")!,
      refresh_token: env("GOOGLE_REFRESH_TOKEN")!,
      grant_type: "refresh_token",
    }),
  });
  if (!res.ok) throw new Error(`Google auth ${res.status}: ${await res.text()}`);
  const data = (await res.json()) as { access_token: string; expires_in: number };
  cached = { token: data.access_token, exp: Date.now() + data.expires_in * 1000 };
  return data.access_token;
}

async function g<T>(url: string): Promise<T> {
  const res = await fetch(url, { headers: { authorization: `Bearer ${await accessToken()}` } });
  if (!res.ok) throw new Error(`Google ${res.status}: ${await res.text()}`);
  return res.json() as Promise<T>;
}

// What you explain to people by email is often what you should publish.
// Only subject + snippet are used — never recipients or full bodies.
export const gmail: Source = {
  id: "gmail",
  label: "Gmail (subjects + snippets of mail you sent)",
  needs: NEEDS,
  configured,
  async fetch(days) {
    const q = encodeURIComponent(`in:sent newer_than:${days}d`);
    const list = await g<{ messages?: { id: string }[] }>(
      `https://gmail.googleapis.com/gmail/v1/users/me/messages?q=${q}&maxResults=40`,
    );
    const msgs = await Promise.all(
      (list.messages ?? []).map((m) =>
        g<{ snippet: string; internalDate: string; payload: { headers: { name: string; value: string }[] } }>(
          `https://gmail.googleapis.com/gmail/v1/users/me/messages/${m.id}?format=metadata&metadataHeaders=Subject`,
        ),
      ),
    );
    return msgs.map((m): Signal => ({
      title: m.payload.headers.find((h) => h.name.toLowerCase() === "subject")?.value || "(no subject)",
      detail: clip(m.snippet),
      date: new Date(Number(m.internalDate)).toISOString().slice(0, 10),
    }));
  },
};

export const calendar: Source = {
  id: "calendar",
  label: "Google Calendar (what you did recently)",
  needs: NEEDS,
  configured,
  async fetch(days) {
    const params = new URLSearchParams({
      timeMin: daysAgo(days).toISOString(),
      timeMax: new Date().toISOString(),
      singleEvents: "true",
      orderBy: "startTime",
      maxResults: "80",
    });
    const data = await g<{ items?: { summary?: string; description?: string; start?: { date?: string; dateTime?: string } }[] }>(
      `https://www.googleapis.com/calendar/v3/calendars/primary/events?${params}`,
    );
    return (data.items ?? [])
      .filter((e) => e.summary)
      .map((e) => ({ title: e.summary!, detail: clip(e.description, 160), date: (e.start?.dateTime ?? e.start?.date)?.slice(0, 10) }));
  },
};
