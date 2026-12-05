export const prerender = false;
import type { APIRoute } from "astro";
import { checkApiToken, assistantCanPublish } from "../../../lib/api-auth";
import { savePost, listPosts, HttpError } from "../../../lib/posts";

const fail = (e: unknown) =>
  Response.json({ error: (e as Error).message }, { status: e instanceof HttpError ? e.status : 500 });

/** List posts (drafts included), newest first. */
export const GET: APIRoute = async ({ request }) => {
  const denied = checkApiToken(request);
  if (denied) return denied;
  try { return Response.json({ posts: await listPosts() }); } catch (e) { return fail(e); }
};

/** Create a post. Saved as a draft unless publish=true AND ASSISTANT_CAN_PUBLISH=true. */
export const POST: APIRoute = async ({ request, url }) => {
  const denied = checkApiToken(request);
  if (denied) return denied;
  try {
    const b = (await request.json()) as {
      section: string; title: string; body: string;
      summary?: string; tags?: string[] | string; slug?: string; date?: string; publish?: boolean;
    };
    if (b.section === "pages") throw new HttpError(400, "The assistant can't edit pages.");
    const publish = b.publish === true && assistantCanPublish();
    // Anything the assistant writes is labelled as AI-assisted on the site (the owner can change it after rewriting).
    const result = await savePost({ ...b, draft: !publish, aiAssisted: true }, "assistant");
    return Response.json({
      ok: true,
      ...result,
      status: publish ? "published" : "draft",
      note: publish
        ? "Live in about a minute."
        : "Saved as a draft. The owner reviews and publishes it in the admin.",
      admin_url: `${url.origin}/admin/edit?path=${encodeURIComponent(result.path)}`,
      public_url: `${url.origin}${result.url}`,
    }, { status: 201 });
  } catch (e) { return fail(e); }
};
