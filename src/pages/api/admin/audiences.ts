export const prerender = false;
import type { APIRoute } from "astro";
import { getStore, assertContentPath, type Change } from "../../../lib/store";
import { getLiveAudiences, validateAudiences, cleanVisibleTo, AUDIENCES_FILE } from "../../../lib/audiences";
import { listPosts } from "../../../lib/posts";
import { parseMarkdown, serializeMarkdown } from "../../../lib/markdown-file";
import { HttpError } from "../../../lib/errors";

type Body = {
  audiences: unknown;
  sha?: string;
  /** Posts whose visibility changed: path → audience ids that see it (null = everyone). */
  posts?: Record<string, string[] | null>;
};

const same = (a?: string[] | null, b?: string[] | null) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/** Save the audiences list and any post visibility changes as one commit. */
export const POST: APIRoute = async ({ request }) => {
  try {
    const b = (await request.json()) as Body;
    const next = validateAudiences(b.audiences);
    const current = await getLiveAudiences();
    if (b.sha && current.sha && b.sha !== current.sha) {
      throw new HttpError(409, "Audiences were changed somewhere else since you opened this page. Reload and try again.");
    }
    const nextIds = new Set(next.map((a) => a.id));
    const removed = current.audiences.filter((a) => !nextIds.has(a.id)).map((a) => a.id);

    const store = getStore();
    const posts = await listPosts();
    const asked = b.posts ?? {};
    for (const path of Object.keys(asked)) {
      assertContentPath(path);
      if (!posts.some((p) => p.path === path)) throw new HttpError(404, `No post at ${path}.`);
    }

    const changes: Change[] = [];
    for (const p of posts) {
      let wanted: string[] | null | undefined;
      if (p.path in asked) wanted = cleanVisibleTo(asked[p.path], next);
      else if (p.visibleTo?.some((id) => removed.includes(id))) {
        const left = p.visibleTo.filter((id) => nextIds.has(id));
        if (left.length === 0) throw new HttpError(400, `"${p.title}" is only shown to an audience you're removing. Choose who should see it first.`);
        wanted = cleanVisibleTo(left, next);
      }
      if (wanted === undefined || same(wanted, p.visibleTo)) continue;
      const file = await store.read(p.path);
      if (!file) continue;
      const fields = parseMarkdown(file.content);
      fields.visible_to = wanted ?? undefined;
      changes.push({ path: p.path, content: serializeMarkdown(fields) });
    }

    const json = JSON.stringify(next, null, 2) + "\n";
    const before = await store.read(AUDIENCES_FILE);
    if (!before || before.content !== json) changes.push({ path: AUDIENCES_FILE, content: json });
    if (changes.length === 0) return Response.json({ ok: true, audiences: next, changed: 0, live: store.kind === "github" });

    const added = next.filter((a) => !current.audiences.some((c) => c.id === a.id)).map((a) => a.name);
    const postCount = changes.filter((c) => c.path !== AUDIENCES_FILE).length;
    const summary = [
      added.length && `add ${added.join(", ")}`,
      removed.length && `remove ${removed.join(", ")}`,
      postCount && `visibility of ${postCount} post(s)`,
    ].filter(Boolean).join("; ");
    await store.commit(changes, `Update audiences${summary ? `: ${summary}` : ""} (via admin)`);

    return Response.json({ ok: true, audiences: next, changed: postCount, live: store.kind === "github" });
  } catch (e) {
    const status = e instanceof HttpError ? e.status : 500;
    return Response.json({ error: (e as Error).message }, { status });
  }
};
