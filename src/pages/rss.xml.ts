import rss from "@astrojs/rss";
import type { APIContext } from "astro";
import { site } from "../../site.config";
import { getPosts, urlOf } from "../lib/content";

export async function GET(context: APIContext) {
  const posts = await getPosts();
  return rss({
    title: site.name,
    description: site.tagline,
    site: context.site!,
    items: posts.map((p) => ({
      title: p.data.title,
      pubDate: p.data.date,
      description: p.data.summary,
      link: urlOf(p),
    })),
  });
}
