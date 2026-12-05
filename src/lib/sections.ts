// Sections are stored in content/sections.json. Public pages read that file at
// build time (via site.config.ts). The admin and the API read the live copy from
// the store, so a change shows up there immediately, before the redeploy finishes.
import { site, type Section } from "../../site.config";
import { getStore } from "./store";
import { HttpError } from "./errors";

export const SECTIONS_FILE = "content/sections.json";

/** URLs that already mean something on the site, so they can't be section names. */
export const RESERVED = ["admin", "api", "pages", "now", "human", "uploads", "rss", "rss.xml", "404", "favicon", "assets", "_astro", "tags"];
const SLUG = /^[a-z0-9][a-z0-9_-]{0,39}$/;

export async function getLiveSections(): Promise<{ sections: Section[]; sha?: string }> {
  try {
    const file = await getStore().read(SECTIONS_FILE);
    if (file) return { sections: validateSections(JSON.parse(file.content)), sha: file.sha };
  } catch { /* fall back to the copy this build was made with */ }
  return { sections: site.sections };
}

export const liveSlugs = async () => (await getLiveSections()).sections.map((s) => s.slug);

/** Checks a sections list and returns a clean copy. Throws HttpError(400) if something is wrong. */
export function validateSections(input: unknown): Section[] {
  if (!Array.isArray(input)) throw new HttpError(400, "Sections must be a list.");
  if (input.length === 0) throw new HttpError(400, "Keep at least one section.");
  const seen = new Set<string>();
  return input.map((raw, i) => {
    const s = (raw ?? {}) as Record<string, unknown>;
    const slug = String(s.slug ?? "").trim().toLowerCase();
    const title = String(s.title ?? "").trim();
    const description = String(s.description ?? "").trim();
    const where = `Section ${i + 1}${slug ? ` (/${slug})` : ""}`;
    if (!SLUG.test(slug)) throw new HttpError(400, `${where}: the URL name must be lowercase letters, numbers, - or _ (e.g. "books").`);
    if (RESERVED.includes(slug)) throw new HttpError(400, `${where}: "/${slug}" is already used by the site. Pick another name.`);
    if (seen.has(slug)) throw new HttpError(400, `${where}: there are two sections called /${slug}.`);
    seen.add(slug);
    if (!title) throw new HttpError(400, `${where}: needs a title.`);
    if (title.length > 60) throw new HttpError(400, `${where}: keep the title under 60 characters.`);
    if (description.length > 200) throw new HttpError(400, `${where}: keep the description under 200 characters.`);
    return { slug, title, description };
  });
}
