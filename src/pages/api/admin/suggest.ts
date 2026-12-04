export const prerender = false;
import type { APIRoute } from "astro";
import { sources, type Signal } from "../../../lib/sources";
import { suggestIdeas } from "../../../lib/suggest";
import { getStore } from "../../../lib/store";
import { parseMarkdown } from "../../../lib/markdown-file";

export const POST: APIRoute = async ({ request }) => {
  try {
    const { use = [], notes = "", days = 21 } = (await request.json()) as {
      use?: string[]; notes?: string; days?: number;
    };
    const window = Math.min(Math.max(Number(days) || 21, 1), 90);

    // 1. Gather signals from every selected, configured source (in parallel).
    const signals: Record<string, Signal[]> = {};
    const errors: Record<string, string> = {};
    await Promise.all(
      sources
        .filter((s) => use.includes(s.id) && s.configured())
        .map(async (s) => {
          try { signals[s.label] = await s.fetch(window); }
          catch (e) { errors[s.label] = (e as Error).message; }
        }),
    );

    // 2. What's already published, so ideas don't repeat.
    const store = getStore();
    const files = (await store.list("content")).filter((f) => !f.path.startsWith("content/pages/"));
    const published = (
      await Promise.all(files.map(async (f) => {
        const file = await store.read(f.path);
        return file ? `/${f.path.split("/")[1]} — ${parseMarkdown(file.content).title}` : null;
      }))
    ).filter((t): t is string => !!t);

    if (!notes.trim() && Object.keys(signals).length === 0) {
      return Response.json({ error: "Connect a source or write a few notes first.", errors }, { status: 400 });
    }

    // 3. Ask Claude.
    const ideas = await suggestIdeas({ signals, notes, published });
    return Response.json({ ideas, signals, errors });
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 500 });
  }
};
