// Bearer-token auth for the assistant API. The token is the PUBLISH_TOKEN env var.
import { createHash, timingSafeEqual } from "node:crypto";
import { env } from "./env";

const digest = (s: string) => createHash("sha256").update(s).digest();

/** Returns an error Response if the request isn't authorized, otherwise null. */
export function checkApiToken(request: Request): Response | null {
  const token = env("PUBLISH_TOKEN");
  if (!token) return Response.json({ error: "The assistant API is off: PUBLISH_TOKEN is not set." }, { status: 503 });
  const sent = (request.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!sent || !timingSafeEqual(digest(sent), digest(token))) {
    return Response.json({ error: "Missing or wrong token. Send: Authorization: Bearer <PUBLISH_TOKEN>" }, { status: 401 });
  }
  return null;
}

export const assistantCanPublish = () => env("ASSISTANT_CAN_PUBLISH") === "true";
