import { getCollection, type CollectionEntry } from "astro:content";
import { sectionSlugs } from "../../site.config";
import { postAudiences, audiences, EVERYONE } from "./audience-rules";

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

/** The audiences that see this post in lists (home, section pages, RSS). */
export const audiencesOf = (p: Post) => postAudiences(sectionOf(p), p.data.visible_to);

/** The newest `n` posts for each audience, merged: each audience still gets a full list. */
export function latestPerAudience(posts: Post[], n: number): { post: Post; ids: string[] }[] {
  const picked = new Map<Post, string[]>();
  for (const a of audiences) {
    posts.filter((p) => audiencesOf(p).includes(a.id)).slice(0, n)
      .forEach((p) => picked.set(p, [...(picked.get(p) ?? []), a.id]));
  }
  return posts.filter((p) => picked.has(p)).map((post) => ({ post, ids: picked.get(post)! }));
}

export const forEveryone = (p: Post) => audiencesOf(p).includes(EVERYONE);

export const fmtDate = (d: Date) => d.toISOString().slice(0, 10);
