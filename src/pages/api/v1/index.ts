export const prerender = false;
import type { APIRoute } from "astro";
import { site } from "../../../../site.config";
import { getLiveSections } from "../../../lib/sections";
import { checkApiToken, assistantCanPublish } from "../../../lib/api-auth";

/** Who am I talking to? Sections, style guide, and what the token may do. */
export const GET: APIRoute = async ({ request, url }) => {
  const denied = checkApiToken(request);
  if (denied) return denied;
  return Response.json({
    site: site.name,
    url: url.origin,
    can_publish: assistantCanPublish(),
    sections: (await getLiveSections()).sections.map(({ slug, title, description }) => ({ slug, title, description })),
    style: "Short, direct posts, one idea each, plain words: what you'd tell a friend. Markdown body, no H1 (the title is the H1).",
    endpoints: {
      "GET /api/v1/posts": "list posts",
      "POST /api/v1/posts": "create a post: {section, title, body, summary?, tags?, slug?, date?, publish?}",
    },
    openapi: `${url.origin}/api/v1/openapi.json`,
  });
};
