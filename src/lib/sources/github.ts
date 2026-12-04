import { env } from "../env";
import { site } from "../../../site.config";
import { clip, daysAgo, type Source, type Signal } from "./types";

type Ev = {
  type: string;
  created_at: string;
  repo: { name: string };
  payload: {
    commits?: { message: string }[];
    pull_request?: { title?: string };
    issue?: { title?: string };
    action?: string;
    ref_type?: string;
  };
};

const user = () => env("GITHUB_USERNAME") ?? (site.github !== "your-github-username" ? site.github : undefined);

export const github: Source = {
  id: "github",
  label: "GitHub (your recent public activity + stars)",
  needs: ["GITHUB_USERNAME"],
  configured: () => !!user(),
  async fetch(days) {
    const headers: Record<string, string> = { accept: "application/vnd.github+json", "user-agent": "personal-site-admin" };
    const token = env("GITHUB_TOKEN");
    if (token) headers.authorization = `Bearer ${token}`;
    const res = await fetch(`https://api.github.com/users/${user()}/events?per_page=100`, { headers });
    if (!res.ok) throw new Error(`GitHub ${res.status}: ${await res.text()}`);
    const cutoff = daysAgo(days).toISOString();
    const out: Signal[] = [];
    for (const e of (await res.json()) as Ev[]) {
      if (e.created_at < cutoff) continue;
      const date = e.created_at.slice(0, 10);
      const repo = e.repo.name;
      switch (e.type) {
        case "PushEvent":
          out.push({ title: `Pushed to ${repo}`, detail: clip(e.payload.commits?.map((c) => c.message.split("\n")[0]).join(" · ")), date });
          break;
        case "PullRequestEvent":
          out.push({ title: `PR ${e.payload.action} in ${repo}: ${e.payload.pull_request?.title ?? ""}`, date });
          break;
        case "IssuesEvent":
          out.push({ title: `Issue ${e.payload.action} in ${repo}: ${e.payload.issue?.title ?? ""}`, date });
          break;
        case "WatchEvent":
          out.push({ title: `Starred ${repo}`, date });
          break;
        case "CreateEvent":
          if (e.payload.ref_type === "repository") out.push({ title: `Created repo ${repo}`, date });
          break;
      }
    }
    // Collapse repeated pushes to the same repo per day.
    const seen = new Set<string>();
    return out.filter((s) => { const k = s.title + s.date; if (seen.has(k)) return false; seen.add(k); return true; });
  },
};
