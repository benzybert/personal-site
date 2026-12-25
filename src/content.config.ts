import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

const frontmatter = z.object({
  title: z.string(),
  date: z.coerce.date(),
  summary: z.string().optional(),
  draft: z.boolean().default(false),
  tags: z.array(z.string()).default([]),
  lang: z.enum(["en", "he"]).default("en"),
  ai_assisted: z.boolean().default(false), // true = AI helped write it; the post says so
  visible_to: z.array(z.string()).optional(), // audiences that see it in lists; left out = everyone
});

// Every markdown file in content/<section>/ is a post. id = "<section>/<slug>".
const posts = defineCollection({
  loader: glob({
    base: "./content",
    pattern: ["**/*.md", "!pages/**"],
    generateId: ({ entry }) => entry.replace(/\.md$/, ""),
  }),
  schema: frontmatter,
});

// Standalone pages: home intro, /now, /about …
const pages = defineCollection({
  loader: glob({ base: "./content/pages", pattern: "*.md" }),
  schema: z.object({ title: z.string(), updated: z.coerce.date().optional() }),
});

export const collections = { posts, pages };
