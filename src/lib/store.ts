// Where content lives. On Vercel: your GitHub repo (each save = a commit, which
// triggers a redeploy). Locally with no GITHUB_TOKEN: the ./content folder.
import { promises as fs } from "node:fs";
import path from "node:path";
import { env } from "./env";

export type FileInfo = { path: string; sha?: string };
export type FileContent = { path: string; content: string; sha?: string };

export interface Store {
  kind: "github" | "local";
  list(dir: string): Promise<FileInfo[]>;
  read(file: string): Promise<FileContent | null>;
  write(file: string, content: string, message: string, sha?: string): Promise<string | undefined>; // returns new sha
  remove(file: string, message: string, sha?: string): Promise<void>;
}

/** Only allow paths like content/<folder>/<name>.md */
export function assertContentPath(p: string) {
  if (!/^content\/[a-z0-9_-]+\/[a-z0-9][a-z0-9_-]*\.md$/.test(p)) {
    throw new Error(`Invalid content path: ${p}`);
  }
}

class GitHubStore implements Store {
  kind = "github" as const;
  constructor(private token: string, private repo: string, private branch: string) {}

  private async gh(url: string, init: RequestInit = {}) {
    const res = await fetch(`https://api.github.com/repos/${this.repo}${url}`, {
      ...init,
      headers: {
        authorization: `Bearer ${this.token}`,
        accept: "application/vnd.github+json",
        "x-github-api-version": "2022-11-28",
        "user-agent": "personal-site-admin",
        ...(init.headers ?? {}),
      },
    });
    return res;
  }

  async list(dir: string) {
    const res = await this.gh(`/git/trees/${encodeURIComponent(this.branch)}?recursive=1`);
    if (!res.ok) throw new Error(`GitHub list failed: ${res.status} ${await res.text()}`);
    const data = (await res.json()) as { tree: { path: string; type: string; sha: string }[] };
    return data.tree
      .filter((t) => t.type === "blob" && t.path.startsWith(dir + "/") && t.path.endsWith(".md"))
      .map((t) => ({ path: t.path, sha: t.sha }));
  }

  async read(file: string) {
    const res = await this.gh(`/contents/${file}?ref=${encodeURIComponent(this.branch)}`);
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`GitHub read failed: ${res.status}`);
    const data = (await res.json()) as { content: string; sha: string };
    return { path: file, sha: data.sha, content: Buffer.from(data.content, "base64").toString("utf8") };
  }

  async write(file: string, content: string, message: string, sha?: string) {
    const res = await this.gh(`/contents/${file}`, {
      method: "PUT",
      body: JSON.stringify({
        message, branch: this.branch, sha,
        content: Buffer.from(content, "utf8").toString("base64"),
      }),
    });
    if (res.status === 409) throw new Error("This file changed on GitHub since you opened it. Reload and try again.");
    if (!res.ok) throw new Error(`GitHub write failed: ${res.status} ${await res.text()}`);
    const data = (await res.json()) as { content?: { sha?: string } };
    return data.content?.sha;
  }

  async remove(file: string, message: string, sha?: string) {
    const current = sha ?? (await this.read(file))?.sha;
    if (!current) return;
    const res = await this.gh(`/contents/${file}`, {
      method: "DELETE",
      body: JSON.stringify({ message, branch: this.branch, sha: current }),
    });
    if (!res.ok) throw new Error(`GitHub delete failed: ${res.status} ${await res.text()}`);
  }
}

class LocalStore implements Store {
  kind = "local" as const;
  private abs = (p: string) => path.join(process.cwd(), p);

  async list(dir: string) {
    const out: FileInfo[] = [];
    const walk = async (d: string) => {
      for (const e of await fs.readdir(this.abs(d), { withFileTypes: true }).catch(() => [])) {
        const rel = `${d}/${e.name}`;
        if (e.isDirectory()) await walk(rel);
        else if (e.name.endsWith(".md")) out.push({ path: rel });
      }
    };
    await walk(dir);
    return out;
  }
  async read(file: string) {
    try { return { path: file, content: await fs.readFile(this.abs(file), "utf8") }; }
    catch { return null; }
  }
  async write(file: string, content: string) {
    await fs.mkdir(path.dirname(this.abs(file)), { recursive: true });
    await fs.writeFile(this.abs(file), content, "utf8");
    return undefined;
  }
  async remove(file: string) {
    await fs.rm(this.abs(file), { force: true });
  }
}

export function getStore(): Store {
  const token = env("GITHUB_TOKEN");
  const repo = env("GITHUB_REPO");
  if (token && repo) return new GitHubStore(token, repo, env("GITHUB_BRANCH") ?? "main");
  if (env("VERCEL")) throw new Error("Set GITHUB_TOKEN and GITHUB_REPO so the admin can save to your repo.");
  return new LocalStore();
}
