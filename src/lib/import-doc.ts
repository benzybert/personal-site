// Runs in the browser (admin editor). Turns a .zip export (Notion, Obsidian, Google
// Docs "Web page (.html, zipped)", Bear, Medium…) or a single .md/.txt/.html file
// into a post: title, date, summary, tags, markdown body, and the images it uses.
// Nothing here touches the server; the editor uploads the images afterwards.
import { unzipSync, strFromU8 } from "fflate";
import TurndownService from "turndown";
import { parse as parseYaml } from "yaml";

export type ImportedImage = { token: string; name: string; alt: string; bytes: Uint8Array; type: string };
export type ImportedPost = {
  source: string; // the document's path inside the zip
  title: string;
  date?: string;
  summary?: string;
  tags: string[];
  body: string; // markdown; images appear as their token until uploaded
  images: ImportedImage[];
  missing: string[]; // images the document points to that aren't in the zip
};
export type Archive = { name: string; files: Map<string, Uint8Array>; docs: string[] };

const DOC = /\.(md|markdown|mdx|txt|html?)$/i;
const IMAGE_TYPES: Record<string, string> = {
  jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", gif: "image/gif", webp: "image/webp",
  avif: "image/avif", bmp: "image/bmp", heic: "image/heic", heif: "image/heif", svg: "image/svg+xml",
};
const MAX_ZIP = 200 * 1024 * 1024;

const ext = (p: string) => p.split(".").pop()!.toLowerCase();
const base = (p: string) => p.split("/").pop()!;
const dirOf = (p: string) => (p.includes("/") ? p.slice(0, p.lastIndexOf("/") + 1) : "");

/** Read the chosen file. A zip is unpacked; any other file becomes a one-file archive. */
export async function readArchive(file: File): Promise<Archive> {
  if (file.size > MAX_ZIP) throw new Error("That file is over 200 MB. Export without videos, or split it.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const isZip = bytes[0] === 0x50 && bytes[1] === 0x4b; // "PK"
  let files = new Map<string, Uint8Array>();
  if (isZip) {
    let entries: Record<string, Uint8Array>;
    try { entries = unzipSync(bytes); }
    catch { throw new Error("Couldn't open that zip. Is it damaged or password-protected?"); }
    for (const [path, data] of Object.entries(entries)) {
      if (path.endsWith("/") || path.startsWith("__MACOSX/") || base(path).startsWith(".")) continue;
      files.set(path, data);
    }
    // Notion sometimes wraps the export in a second zip.
    const inner = [...files.keys()].filter((p) => ext(p) === "zip");
    if (inner.length === 1 && ![...files.keys()].some((p) => DOC.test(p))) {
      return readArchive(new File([files.get(inner[0])! as Uint8Array<ArrayBuffer>], base(inner[0])));
    }
  } else if (DOC.test(file.name)) {
    files.set(file.name, bytes);
  } else if (ext(file.name) === "docx" || ext(file.name) === "pages") {
    throw new Error("Word and Pages files aren't supported yet. Export as Web Page (.html) or Markdown, then import that.");
  } else {
    throw new Error("Choose a .zip, .md, .txt or .html file.");
  }
  const docs = [...files.keys()].filter((p) => DOC.test(p)).sort((a, b) => a.split("/").length - b.split("/").length || a.localeCompare(b));
  if (!docs.length) throw new Error("No .md, .txt or .html file found in that zip.");
  return { name: file.name, files, docs };
}

/** Build a post from one document in the archive. */
export function buildPost(archive: Archive, docPath: string): ImportedPost {
  const raw = strFromU8(archive.files.get(docPath)!).replace(/^﻿/, "");
  const kind = /\.html?$/i.test(docPath) ? "html" : "md";
  let front: Record<string, unknown> = {};
  let md: string;
  let htmlTitle = "";

  if (kind === "html") {
    const doc = new DOMParser().parseFromString(raw, "text/html"); // parsing never runs scripts
    htmlTitle = doc.querySelector("title")?.textContent?.trim() ?? "";
    md = htmlToMarkdown(doc);
  } else {
    const m = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
    if (m) { try { front = (parseYaml(m[1]) as Record<string, unknown>) ?? {}; } catch { /* not YAML: keep it as text */ } }
    md = m && Object.keys(front).length ? m[2] : raw;
  }

  // Title: frontmatter, else the first "# heading" (removed from the body so it isn't shown twice), else <title>, else file name.
  let title = String(front.title ?? "").trim();
  const h1 = md.match(/^\s*#\s+(.+?)\s*#*\s*$/m);
  if (h1 && md.slice(0, h1.index).trim() === "") {
    if (!title) title = h1[1].trim();
    if (h1[1].trim() === title) md = md.slice(h1.index! + h1[0].length);
  }
  if (!title) title = htmlTitle;
  if (!title) title = base(docPath).replace(DOC, "").replace(/\s+[0-9a-f]{32}$/i, "").replace(/[_-]+/g, " ").trim();

  // Images: ![alt](path), Obsidian ![[file.png]], and leftover <img src>.
  const images: ImportedImage[] = [];
  const missing: string[] = [];
  const byFile = new Map<string, ImportedImage>();
  const attach = (ref: string, alt: string): string | null => {
    const found = resolveImage(archive, docPath, ref);
    if (!found) return null;
    let img = byFile.get(found.key);
    if (!img) {
      img = { token: `IMPORT_IMAGE_${images.length + 1}_`, name: found.name, alt, bytes: found.bytes, type: found.type };
      images.push(img);
      byFile.set(found.key, img);
    }
    return img.token;
  };
  // Drop placeholder descriptions like "image 3" or a bare file name ("photo 1.jpg").
  const altText = (alt: string, _ref?: string) => {
    const t = alt.trim();
    return !t || /^(image|img|untitled|photo|screenshot)\s*\d*$/i.test(t) || /\.(jpe?g|png|gif|webp|heic|avif|bmp|svg)$/i.test(t) ? "" : t;
  };

  md = md.replace(/!\[\[([^\]|]+?)(?:\|[^\]]*)?\]\]/g, (all, ref: string) => {
    const t = attach(ref.trim(), "");
    if (t) return `![](${t})`;
    missing.push(ref.trim());
    return all;
  });
  md = md.replace(/!\[([^\]]*)\]\(\s*<?([^)>\s]+?)>?(?:\s+["'][^"']*["'])?\s*\)/g, (all, alt: string, ref: string) => {
    if (/^https?:\/\//i.test(ref) || ref.startsWith("IMPORT_IMAGE_")) return all; // online already, or handled above
    const t = attach(ref, altText(alt, ref));
    if (t) return `![${altText(alt, ref)}](${t})`;
    missing.push(ref);
    return all;
  });
  md = md.replace(/<img\b[^>]*\bsrc=["']([^"']+)["'][^>]*>/gi, (_all, ref: string) => {
    if (/^https?:\/\//i.test(ref)) return `![](${ref})`;
    const t = attach(ref, "");
    if (t) return `![](${t})`;
    missing.push(ref);
    return "";
  });

  const tags = (Array.isArray(front.tags) ? front.tags : typeof front.tags === "string" ? front.tags.split(/[,\s]+/) : [])
    .map((t) => String(t).replace(/^#/, "").trim()).filter(Boolean);

  return {
    source: docPath,
    title: title.slice(0, 200),
    date: toDay(front.date ?? front.created ?? front.published),
    summary: String(front.summary ?? front.description ?? front.excerpt ?? "").trim() || undefined,
    tags,
    body: sanitize(md).replace(/\n{3,}/g, "\n\n").trim() + "\n",
    images,
    missing: [...new Set(missing)].map((m) => safeDecode(m)),
  };
}

function toDay(v: unknown): string | undefined {
  if (!v) return undefined;
  const d = v instanceof Date ? v : new Date(String(v));
  return isNaN(d.getTime()) ? undefined : d.toISOString().slice(0, 10);
}

const safeDecode = (s: string) => { try { return decodeURIComponent(s); } catch { return s; } };

function normalize(path: string) {
  const out: string[] = [];
  for (const part of path.split("/")) {
    if (part === "..") out.pop();
    else if (part && part !== ".") out.push(part);
  }
  return out.join("/");
}

function resolveImage(archive: Archive, docPath: string, ref: string) {
  const dataUri = ref.match(/^data:(image\/[a-z+.-]+);base64,(.+)$/i);
  if (dataUri) {
    const bin = atob(dataUri[2]);
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    return { key: `data:${bytes.length}:${dataUri[2].slice(0, 64)}`, name: `image.${dataUri[1].split("/")[1].replace("jpeg", "jpg")}`, bytes, type: dataUri[1] };
  }
  const clean = safeDecode(ref.split(/[?#]/)[0]);
  if (!IMAGE_TYPES[ext(clean)]) return null;
  const candidates = [normalize(dirOf(docPath) + clean), normalize(clean)];
  let key = candidates.find((c) => archive.files.has(c));
  if (!key) {
    const lower = new Map([...archive.files.keys()].map((k) => [k.toLowerCase(), k]));
    key = candidates.map((c) => lower.get(c.toLowerCase())).find(Boolean);
  }
  if (!key) { // Obsidian-style: match by file name anywhere in the zip
    const same = [...archive.files.keys()].filter((k) => base(k).toLowerCase() === base(clean).toLowerCase());
    if (same.length) key = same[0];
  }
  if (!key) return null;
  return { key, name: base(key), bytes: archive.files.get(key)!, type: IMAGE_TYPES[ext(key)] };
}

function htmlToMarkdown(doc: Document): string {
  doc.querySelectorAll("script, style, noscript, iframe, object, embed, form, nav, header > nav, meta, link").forEach((n) => n.remove());
  // Google Docs wraps every link: https://www.google.com/url?q=REAL&sa=...
  doc.querySelectorAll<HTMLAnchorElement>("a[href]").forEach((a) => {
    try {
      const u = new URL(a.getAttribute("href")!, "https://x.invalid/");
      if (u.hostname.endsWith("google.com") && u.pathname === "/url" && u.searchParams.get("q")) a.setAttribute("href", u.searchParams.get("q")!);
    } catch { /* leave it */ }
  });
  const td = new TurndownService({ headingStyle: "atx", codeBlockStyle: "fenced", bulletListMarker: "-", emDelimiter: "*" });
  // Google Docs marks bold/italic with inline styles instead of <b>/<i>.
  td.addRule("styledBold", {
    filter: (n) => n.nodeName === "SPAN" && /font-weight:\s*(bold|[6-9]00)/i.test(n.getAttribute("style") ?? ""),
    replacement: (c) => (c.trim() ? `**${c.trim()}** ` : c),
  });
  td.addRule("styledItalic", {
    filter: (n) => n.nodeName === "SPAN" && /font-style:\s*italic/i.test(n.getAttribute("style") ?? ""),
    replacement: (c) => (c.trim() ? `*${c.trim()}* ` : c),
  });
  const root = doc.querySelector("article") ?? doc.querySelector("main") ?? doc.body;
  return td.turndown(root?.innerHTML ?? "");
}

/** Strip HTML that could run code if this post is ever published (imported files come from elsewhere). */
export function sanitize(md: string): string {
  return md
    .replace(/<(script|style|iframe|object|embed|form)\b[\s\S]*?<\/\1\s*>/gi, "")
    .replace(/<(script|style|iframe|object|embed|form|meta|link|base)\b[^>]*>/gi, "")
    .replace(/\s+on[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/(href|src)\s*=\s*(["']?)\s*javascript:[^"'>\s]*\2/gi, '$1="#"')
    .replace(/\]\(\s*javascript:(?:[^()\s]|\([^()]*\))*\)/gi, "](#)");
}
