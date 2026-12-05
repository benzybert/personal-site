export const prerender = false;
import type { APIRoute } from "astro";
import { getStore, type Change } from "../../../lib/store";
import { getLiveSections, validateSections, SECTIONS_FILE } from "../../../lib/sections";
import { HttpError } from "../../../lib/errors";

type Body = {
  sections: unknown;
  sha?: string;
  /** For each removed section that still has posts: the section to move them into. */
  moveTo?: Record<string, string>;
};

/** Save the whole sections list (add / rename / reorder / delete) as one commit. */
export const POST: APIRoute = async ({ request }) => {
  try {
    const b = (await request.json()) as Body;
    const next = validateSections(b.sections);
    const store = getStore();
    const current = await getLiveSections();
    if (b.sha && current.sha && b.sha !== current.sha) {
      throw new HttpError(409, "Sections were changed somewhere else since you opened this page. Reload and try again.");
    }

    const nextSlugs = new Set(next.map((s) => s.slug));
    const removed = current.sections.filter((s) => !nextSlugs.has(s.slug)).map((s) => s.slug);
    const all = await store.list("content");
    const changes: Change[] = [];
    const moved: string[] = [];

    for (const slug of removed) {
      const posts = all.filter((f) => f.path.startsWith(`content/${slug}/`));
      if (posts.length === 0) continue;
      const target = b.moveTo?.[slug];
      if (!target || !nextSlugs.has(target)) {
        throw new HttpError(400, `/${slug} still has ${posts.length} post(s). Choose a section to move them into.`);
      }
      for (const f of posts) {
        const dest = `content/${target}/${f.path.split("/").pop()}`;
        if (all.some((x) => x.path === dest) || changes.some((c) => c.path === dest)) {
          throw new HttpError(409, `Can't move ${f.path}: ${dest} already exists. Rename one of them first.`);
        }
        const file = await store.read(f.path);
        if (!file) continue;
        changes.push({ path: dest, content: file.content }, { path: f.path, content: null });
        moved.push(f.path);
      }
    }

    changes.push({ path: SECTIONS_FILE, content: JSON.stringify(next, null, 2) + "\n" });

    const added = next.filter((s) => !current.sections.some((c) => c.slug === s.slug)).map((s) => `/${s.slug}`);
    const summary = [
      added.length && `add ${added.join(", ")}`,
      removed.length && `remove ${removed.map((s) => `/${s}`).join(", ")}`,
      moved.length && `move ${moved.length} post(s)`,
    ].filter(Boolean).join("; ");
    await store.commit(changes, `Update sections${summary ? `: ${summary}` : ""} (via admin)`);

    return Response.json({ ok: true, sections: next, moved: moved.length, live: store.kind === "github" });
  } catch (e) {
    const status = e instanceof HttpError ? e.status : 500;
    return Response.json({ error: (e as Error).message }, { status });
  }
};
