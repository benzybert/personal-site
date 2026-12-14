// Live audiences for the admin and API (reads the store, so changes show up
// before the redeploy finishes). Public pages use ./audience-rules instead.
import { getStore } from "./store";
import { HttpError } from "./errors";
import { audiences as built, withEveryone, AUDIENCES_FILE, EVERYONE, type Audience } from "./audience-rules";

export { AUDIENCES_FILE, EVERYONE, type Audience };

const ID = /^[a-z0-9][a-z0-9-]{0,29}$/;
const HOST = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/;

export async function getLiveAudiences(): Promise<{ audiences: Audience[]; sha?: string }> {
  try {
    const file = await getStore().read(AUDIENCES_FILE);
    if (file) return { audiences: validateAudiences(JSON.parse(file.content)), sha: file.sha };
  } catch { /* fall back to the copy this build was made with */ }
  return { audiences: built };
}

/** Checks an audiences list and returns a clean copy. Throws HttpError(400) if something is wrong. */
export function validateAudiences(input: unknown): Audience[] {
  if (!Array.isArray(input)) throw new HttpError(400, "Audiences must be a list.");
  if (input.length > 12) throw new HttpError(400, "Keep it to 12 audiences or fewer.");
  const seen = new Set<string>();
  const out = input.map((raw, i): Audience => {
    const a = (raw ?? {}) as Record<string, unknown>;
    const id = String(a.id ?? "").trim().toLowerCase();
    const name = String(a.name ?? "").trim();
    const where = `Audience ${i + 1}${name ? ` (${name})` : ""}`;
    if (!ID.test(id)) throw new HttpError(400, `${where}: the link name must be lowercase letters, numbers or - (e.g. "linkedin").`);
    if (seen.has(id)) throw new HttpError(400, `${where}: there are two audiences called "${id}".`);
    seen.add(id);
    if (!name) throw new HttpError(400, `${where}: needs a name.`);
    if (name.length > 40) throw new HttpError(400, `${where}: keep the name under 40 characters.`);

    let sections: string[] | null = null;
    if (Array.isArray(a.sections)) sections = [...new Set(a.sections.map((s) => String(s).trim()).filter(Boolean))];
    else if (a.sections != null) throw new HttpError(400, `${where}: sections must be a list or null.`);

    const tagline = String(a.tagline ?? "").trim();
    if (tagline.length > 160) throw new HttpError(400, `${where}: keep the tagline under 160 characters.`);

    const detect = Array.isArray(a.detect)
      ? [...new Set(a.detect.map((h) => String(h).trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/.*$/, "")).filter(Boolean))]
      : [];
    if (id === EVERYONE && detect.length) throw new HttpError(400, `"Everyone else" can't have referrer sites: it's who's left.`);
    if (detect.length > 10) throw new HttpError(400, `${where}: 10 referrer sites at most.`);
    for (const h of detect) if (!HOST.test(h)) throw new HttpError(400, `${where}: "${h}" doesn't look like a site name (e.g. linkedin.com).`);

    return {
      id, name,
      ...(id === EVERYONE ? {} : { detect }),
      sections,
      ...(tagline ? { tagline } : {}),
    };
  });
  return withEveryone(out);
}

/** A post's visible_to after a change: null = everyone (field removed). */
export function cleanVisibleTo(ids: unknown, live: Audience[]): string[] | null {
  if (ids == null) return null;
  if (!Array.isArray(ids)) throw new HttpError(400, "visibleTo must be a list of audience ids, or null for everyone.");
  const known = new Set(live.map((a) => a.id));
  const list = [...new Set(ids.map(String))];
  const unknown = list.filter((id) => !known.has(id));
  if (unknown.length) throw new HttpError(400, `Unknown audience: ${unknown.join(", ")}. Use one of: ${[...known].join(", ")}`);
  if (list.length === 0) throw new HttpError(400, "Show the post to at least one audience. To hide it from everyone, make it a draft.");
  return list.length === known.size ? null : live.map((a) => a.id).filter((id) => list.includes(id));
}
