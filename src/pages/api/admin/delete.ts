export const prerender = false;
import type { APIRoute } from "astro";
import { getStore, assertContentPath } from "../../../lib/store";

export const POST: APIRoute = async ({ request }) => {
  try {
    const { path, sha } = (await request.json()) as { path: string; sha?: string };
    assertContentPath(path);
    if (path.startsWith("content/pages/")) throw new Error("Pages can't be deleted from the admin.");
    await getStore().remove(path, `Delete ${path} (via admin)`, sha);
    return Response.json({ ok: true });
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 500 });
  }
};
