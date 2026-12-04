import { parse, stringify } from "yaml";

export type PostFields = {
  title: string;
  date: string; // YYYY-MM-DD
  summary?: string;
  draft?: boolean;
  tags?: string[];
  updated?: string;
  body: string;
  [key: string]: unknown;
};

export function parseMarkdown(src: string): PostFields {
  const m = src.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  const data = (m ? parse(m[1]) : {}) ?? {};
  const toDay = (v: unknown) => (v instanceof Date ? v.toISOString().slice(0, 10) : v ? String(v) : "");
  return {
    ...data,
    title: String(data.title ?? ""),
    date: toDay(data.date),
    updated: data.updated ? toDay(data.updated) : undefined,
    body: (m ? m[2] : src).replace(/^\n+/, ""),
  };
}

export function serializeMarkdown({ body, ...data }: PostFields): string {
  // Drop empty optional fields so files stay clean.
  const clean = Object.fromEntries(
    Object.entries(data).filter(([, v]) =>
      v !== undefined && v !== "" && v !== false && !(Array.isArray(v) && v.length === 0)),
  );
  return `---\n${stringify(clean).trimEnd()}\n---\n\n${body.trim()}\n`;
}

export const slugify = (s: string) =>
  s.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80) || "untitled";
