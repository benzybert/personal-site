import { defineMiddleware } from "astro:middleware";
import { isLoggedIn } from "./lib/auth";

const PUBLIC = new Set(["/admin/login", "/api/admin/login"]);

export const onRequest = defineMiddleware(async (ctx, next) => {
  const path = ctx.url.pathname.replace(/\/$/, "") || "/";
  const isAdmin = path.startsWith("/admin") || path.startsWith("/api/admin");
  if (!isAdmin || ctx.isPrerendered) return next();

  // CSRF: state-changing requests must come from this site.
  if (ctx.request.method !== "GET") {
    const origin = ctx.request.headers.get("origin");
    if (origin && origin !== ctx.url.origin) return new Response("Bad origin", { status: 403 });
  }

  if (PUBLIC.has(path) || isLoggedIn(ctx.cookies)) {
    const res = await next();
    res.headers.set("x-robots-tag", "noindex");
    res.headers.set("cache-control", "no-store");
    return res;
  }
  if (path.startsWith("/api/")) return new Response("Unauthorized", { status: 401 });
  return ctx.redirect("/admin/login");
});
