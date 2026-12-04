import { getCollection, type CollectionEntry } from "astro:content";
import { sectionSlugs } from "../../site.config";

export type Post = CollectionEntry<"posts">;

export const sectionOf = (p: Post) => p.id.split("/")[0];
export const slugOf = (p: Post) => p.id.split("/").slice(1).join("/");
export const urlOf = (p: Post) => `/${p.id}`;

export async function getPosts(section?: string): Promise<Post[]> {
  const all = await getCollection("posts", (p) => {
    if (p.data.draft) return false;
    const s = sectionOf(p);
    if (!sectionSlugs.includes(s)) return false; // folder not declared in site.config
    return section ? s === section : true;
  });
  return all.sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf());
}

export const fmtDate = (d: Date) => d.toISOString().slice(0, 10);
