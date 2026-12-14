// Shared create/update/list logic for posts, used by the admin editor and the
// assistant API (/api/v1), so both write files the same way.
import { getStore, assertContentPath } from "./store";
import { parseMarkdown, serializeMarkdown, slugify } from "./markdown-file";
import { liveSlugs } from "./sections";
import { getLiveAudiences, cleanVisibleTo } from "./audiences";
import { HttpError } from "./errors";

export { HttpError };

export type SaveInput = {
  originalPath?: string; // set when editing an existing file
  sha?: string;
  section: string;
  slug?: string;
  title: string;
  date?: string;
  summary?: string;
  draft?: boolean;
  tags?: string | string[];
  /** AI helped write this post. Left out = keep what the file already says. */
  aiAssisted?: boolean;
  /** Audience ids that see it in lists. null = everyone. Left out = keep what the file says. */
  visibleTo?: string[] | null;
  body: string;
};

export type SaveResult = { path: string; sha?: string; url: string; draft: boolean };

export const publicUrl = (section: string, slug: string) =>
  section !== "pages" ? `/${section}/${slug}`
    : slug === "home" ? "/"
    : slug.startsWith("home-") ? `/?from=${slug.slice(5)}` // an audience's own intro
    : `/${slug}`;

export async function savePost(b: SaveInput, via: string): Promise<SaveResult> {
  const isPage = b.section === "pages";
  const sectionSlugs = isPage ? [] : await liveSlugs();
  if (!isPage && !sectionSlugs.includes(b.section)) {
    throw new HttpError(400, `Unknown section "${b.section}". Use one of: ${sectionSlugs.join(", ")}`);
  }
  if (!b.title?.trim()) throw new HttpError(400, "A title is required");
  if (typeof b.body !== "string") throw new HttpError(400, "A body (markdown) is required");

  const slug = slugify(b.slug || b.title);
  const path = `content/${b.section}/${slug}.md`;
  assertContentPath(path);
  if (b.originalPath) assertContentPath(b.originalPath);

  const store = getStore();
  const existing = b.originalPath ? await store.read(b.originalPath) : null;
  if (b.originalPath && !existing) throw new HttpError(404, `Not found: ${b.originalPath}`);
  if (!b.originalPath && (await store.read(path))) {
    throw new HttpError(409, `A post already exists at ${path}. Pick another slug.`);
  }

  // Keep any frontmatter keys the editor doesn't know about.
  const prev = existing ? parseMarkdown(existing.content) : ({} as Record<string, unknown>);
  const today = new Date().toISOString().slice(0, 10);
  const tags = Array.isArray(b.tags) ? b.tags : (b.tags ?? "").split(",");
  const visibleTo = b.visibleTo === undefined || isPage
    ? undefined
    : cleanVisibleTo(b.visibleTo, (await getLiveAudiences()).audiences);
  const fields = isPage
    ? { ...prev, title: b.title.trim(), updated: today, body: b.body }
    : {
        ...prev,
        title: b.title.trim(),
        date: b.date || today,
        summary: b.summary?.trim() || undefined,
        draft: !!b.draft,
        tags: tags.map((t) => String(t).trim()).filter(Boolean),
        ai_assisted: b.aiAssisted ?? !!prev.ai_assisted,
        visible_to: visibleTo === undefined ? prev.visible_to : visibleTo ?? undefined,
        body: b.body,
      };
  const content = serializeMarkdown(fields as Parameters<typeof serializeMarkdown>[0]);

  const verb = existing ? "Update" : "Add";
  const moved = b.originalPath && b.originalPath !== path;
  const sha = await store.write(path, content, `${verb} ${path} (via ${via})`, moved ? undefined : b.sha);
  if (moved) await store.remove(b.originalPath!, `Move ${b.originalPath} → ${path} (via ${via})`, b.sha);

  return { path, sha, url: publicUrl(b.section, slug), draft: !isPage && !!b.draft };
}

export type PostSummary = { path: string; section: string; slug: string; title: string; date: string; draft: boolean; visibleTo?: string[] | undefined };

export async function listPosts(): Promise<PostSummary[]> {
  const store = getStore();
  const files = (await store.list("content")).filter((f) => !f.path.startsWith("content/pages/"));
  const rows = await Promise.all(files.map(async (f): Promise<PostSummary | null> => {
    const file = await store.read(f.path);
    if (!file) return null;
    const p = parseMarkdown(file.content);
    const [, section, name] = f.path.split("/");
    return { path: f.path, section, slug: name.replace(/\.md$/, ""), title: p.title, date: p.date, draft: !!p.draft,
      visibleTo: Array.isArray(p.visible_to) ? (p.visible_to as unknown[]).map(String) : undefined };
  }));
  return rows.filter((r): r is PostSummary => !!r).sort((a, b) => b.date.localeCompare(a.date));
}
