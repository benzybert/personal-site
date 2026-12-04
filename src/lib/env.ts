// Reads server-side env vars both in `astro dev` (import.meta.env, from .env)
// and on Vercel at runtime (process.env).
export function env(name: string): string | undefined {
  const v = process.env[name] ?? (import.meta.env as Record<string, string | undefined>)[name];
  return v && v.trim() !== "" ? v.trim() : undefined;
}
