export const prerender = false;
import type { APIRoute } from "astro";
import { sectionSlugs } from "../../../../site.config";
import { getStore, assertContentPath } from "../../../lib/store";
import { parseMarkdown, serializeMarkdown, slugify } from "../../../lib/markdown-file";

type Body = {
  originalPath?: string;
  sha?: string;
  section: string;
  slug: string;
  title: string;
  date?: string;
  summary?: string;
  draft?: boolean;
  tags?: string;
  body: string;
};

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json" } });

export const POST: APIRoute = async ({ request }) => {
  try {
    const b = (await request.json()) as Body;
    const isPage = b.section === "pages";
    if (!isPage && !sectionSlugs.includes(b.section)) return json({ error: "Unknown section" }, 400);
    if (!b.title?.trim()) return json({ error: "A title is required" }, 400);

    const slug = slugify(b.slug || b.title).replace(/^-|-$/g, "");
    const path = `content/${b.section}/${slug}.md`;
    assertContentPath(path);
    if (b.originalPath) assertContentPath(b.originalPath);

    const store = getStore();
    const existing = b.originalPath ? await store.read(b.originalPath) : null;
    if (!b.originalPath && (await store.read(path))) {
      return json({ error: `A post already exists at ${path}. Pick another slug.` }, 409);
    }

    // Keep any frontmatter keys the editor doesn't know about.
    const prev = existing ? parseMarkdown(existing.content) : ({} as Record<string, unknown>);
    const today = new Date().toISOString().slice(0, 10);
    const fields = isPage
      ? { ...prev, title: b.title.trim(), updated: today, body: b.body }
      : {
          ...prev,
          title: b.title.trim(),
          date: b.date || today,
          summary: b.summary?.trim() || undefined,
          draft: !!b.draft,
          tags: (b.tags ?? "").split(",").map((t) => t.trim()).filter(Boolean),
          body: b.body,
        };
    const content = serializeMarkdown(fields as Parameters<typeof serializeMarkdown>[0]);

    const verb = existing ? "Update" : "Add";
    const moved = b.originalPath && b.originalPath !== path;
    const sha = await store.write(path, content, `${verb} ${path} (via admin)`, moved ? undefined : b.sha);
    if (moved) await store.remove(b.originalPath!, `Move ${b.originalPath} → ${path} (via admin)`, b.sha);

    return json({ ok: true, path, sha, url: isPage ? (slug === "home" ? "/" : `/${slug}`) : `/${b.section}/${slug}` });
  } catch (e) {
    return json({ error: (e as Error).message }, 500);
  }
};
