export const prerender = false;
import type { APIRoute } from "astro";
import { getStore } from "../../../lib/store";
import { slugify } from "../../../lib/markdown-file";

// Photos are shrunk in the browser before upload (see admin/edit.astro), so they
// arrive well under Vercel's 4.5 MB request limit.
const MAX = 4 * 1024 * 1024;
const TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif" };

/** Save one image to public/uploads/YYYY/MM/ (a commit on GitHub). Returns its URL. */
export const POST: APIRoute = async ({ request, url }) => {
  try {
    const type = (request.headers.get("content-type") ?? "").split(";")[0].trim();
    const ext = TYPES[type];
    if (!ext) return Response.json({ error: "Only JPEG, PNG, WebP or GIF images." }, { status: 415 });

    const bytes = new Uint8Array(await request.arrayBuffer());
    if (bytes.length === 0) return Response.json({ error: "The file is empty." }, { status: 400 });
    if (bytes.length > MAX) return Response.json({ error: "That image is over 4 MB, even after shrinking." }, { status: 413 });

    const base = slugify((url.searchParams.get("name") ?? "photo").replace(/\.[a-z0-9]+$/i, "")).slice(0, 40);
    const now = new Date();
    const dir = `${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
    const rand = crypto.getRandomValues(new Uint32Array(1))[0].toString(36);
    const file = `${base}-${rand}.${ext}`;
    const path = `public/uploads/${dir}/${file}`;

    const store = getStore();
    await store.write(path, bytes, `Add image ${dir}/${file} (via admin)`);
    return Response.json({ ok: true, url: `/uploads/${dir}/${file}`, path, live: store.kind === "github" });
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 500 });
  }
};
