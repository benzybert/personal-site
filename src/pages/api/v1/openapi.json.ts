export const prerender = false;
import type { APIRoute } from "astro";
import { site } from "../../../../site.config";
import { liveSlugs } from "../../../lib/sections";

// Public description of the API so an assistant can configure itself. Contains no secrets.
export const GET: APIRoute = async ({ url }) => {
  const sectionSlugs = await liveSlugs();
  return Response.json({
    openapi: "3.1.0",
    info: {
      title: `${site.name} — writing API`,
      version: "1.0.0",
      description:
        "Lets an assistant draft posts for this personal website. New posts are saved as drafts for the owner to review, unless publishing is enabled.",
    },
    servers: [{ url: url.origin }],
    components: { securitySchemes: { bearer: { type: "http", scheme: "bearer" } } },
    security: [{ bearer: [] }],
    paths: {
      "/api/v1": { get: { operationId: "getSiteInfo", summary: "Site info, sections and style guide", responses: { "200": { description: "OK" } } } },
      "/api/v1/posts": {
        get: { operationId: "listPosts", summary: "List existing posts (to avoid duplicates)", responses: { "200": { description: "OK" } } },
        post: {
          operationId: "createPost",
          summary: "Create a post (saved as a draft by default)",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["section", "title", "body"],
                  properties: {
                    section: { type: "string", enum: sectionSlugs, description: "Which section the post belongs in" },
                    title: { type: "string", description: "Plain, specific title" },
                    body: { type: "string", description: "Markdown. Do not repeat the title as a heading." },
                    summary: { type: "string", description: "One line shown in lists" },
                    tags: { type: "array", items: { type: "string" } },
                    slug: { type: "string", description: "URL slug; defaults to one made from the title" },
                    date: { type: "string", format: "date", description: "YYYY-MM-DD; defaults to today" },
                    publish: { type: "boolean", description: "Publish immediately (only works if the owner enabled it)" },
                  },
                },
              },
            },
          },
          responses: { "201": { description: "Created" }, "401": { description: "Bad token" }, "409": { description: "Slug already exists" } },
        },
      },
    },
  });
};
