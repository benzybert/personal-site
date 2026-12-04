export const prerender = false;
import type { APIRoute } from "astro";
import { checkPassword, startSession } from "../../../lib/auth";

export const POST: APIRoute = async ({ request, cookies, redirect, url }) => {
  const form = await request.formData();
  const pw = String(form.get("password") ?? "");
  // Small delay to slow down guessing.
  await new Promise((r) => setTimeout(r, 400));
  if (!checkPassword(pw)) return redirect("/admin/login?failed=1", 303);
  startSession(cookies, url.protocol === "https:");
  return redirect("/admin", 303);
};
