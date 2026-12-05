export const prerender = false;
import type { APIRoute } from "astro";
import { savePost, HttpError, type SaveInput } from "../../../lib/posts";

export const POST: APIRoute = async ({ request }) => {
  try {
    const result = await savePost((await request.json()) as SaveInput, "admin");
    return Response.json({ ok: true, ...result });
  } catch (e) {
    const status = e instanceof HttpError ? e.status : 500;
    return Response.json({ error: (e as Error).message }, { status });
  }
};
