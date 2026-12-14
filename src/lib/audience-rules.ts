// Audiences: different visitors see a different version of the site.
// A visitor is put in an audience by a special link (/?from=linkedin) or by the
// site they came from (the referrer, e.g. linkedin.com). Each audience can have
// its own intro and tagline, and you choose which sections and posts it sees.
//
// This is curation, not security: the site is public and static, so anything
// hidden from an audience is still reachable by its direct URL.
//
// This file is pure (no store access) so public, prerendered pages can use it.
import data from "../../content/audiences.json";

export type Audience = {
  id: string; // used in links: /?from=<id>
  name: string; // shown only in the admin
  detect?: string[]; // referrer hosts that put a visitor in this audience
  sections?: string[] | null; // section slugs this audience sees; null = all
  tagline?: string; // replaces the site tagline on the home page
};

export const EVERYONE = "everyone";
export const AUDIENCES_FILE = "content/audiences.json";

/** Makes sure "everyone" exists and comes first. Trusts the rest (validated on save). */
export function withEveryone(list: Audience[]): Audience[] {
  const rest = list.filter((a) => a.id !== EVERYONE);
  const everyone = list.find((a) => a.id === EVERYONE) ?? { id: EVERYONE, name: "Everyone else", sections: null };
  return [everyone, ...rest];
}

/** The audiences this build was made with. */
export const audiences = withEveryone(data as Audience[]);

/** Which audiences see a section in lists. */
export function sectionAudiences(slug: string, list: Audience[] = audiences): string[] {
  return list.filter((a) => !a.sections || a.sections.includes(slug)).map((a) => a.id);
}

/** Which audiences see a post in lists: its section must be shown to them, and the post too. */
export function postAudiences(section: string, visibleTo: string[] | undefined | null, list: Audience[] = audiences): string[] {
  const bySection = sectionAudiences(section, list);
  return visibleTo ? bySection.filter((id) => visibleTo.includes(id)) : bySection;
}

/** Value for a data-vis attribute: undefined when every audience sees it (nothing to hide). */
export function visAttr(ids: string[], list: Audience[] = audiences): string | undefined {
  return list.every((a) => ids.includes(a.id)) ? undefined : ids.join(" ") || "none";
}

/** CSS that hides each [data-vis] element from the audiences not listed in it. */
export function audienceCss(list: Audience[] = audiences): string {
  return list.map((a) => {
    const sel = a.id === EVERYONE ? "html:not([data-aud])" : `html[data-aud="${a.id}"]`;
    return `${sel} [data-vis]:not([data-vis~="${a.id}"])`;
  }).join(",\n") + "{display:none !important}";
}

/** What the detection script in <head> needs to know. */
export const detectConfig = (list: Audience[] = audiences) =>
  list.filter((a) => a.id !== EVERYONE).map((a) => ({ id: a.id, name: a.name, detect: a.detect ?? [] }));
