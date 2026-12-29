# My personal site

## Write a post in 3 steps

1. Go to `/admin` and log in.
2. Click **New post**, pick a section — **Writing** for a real post, **Notes** for a three-line one — write, add a title and date. Hebrew is fine; set the language so it renders right-to-left.
3. Press **Save**. That's a commit; the site rebuilds and the post is live in about a minute.

Prefer files? Add one markdown file to `content/writing/` (or `content/notes/`), copy the frontmatter from an existing post, commit, push. Same result. **Content I liked:** one file per saved thing in `content/liked/` — paste the link, write your take in a line or two, save. Same 3 steps in the admin, section "Content I liked".

## Two layouts, same content

The header has two buttons: **retro simple** (plain, old-fashioned) and **pretty** (dark, editorial). They are only skins — the same markdown posts, notes, and pages render in both, so you post once and both update. The choice is remembered in the visitor's browser; `?layout=pretty` or `?layout=retro` on any URL picks one directly. Retro styles live in `src/styles/site.css`, pretty in `src/styles/pretty.css`.

The `/now` page is `content/pages/now.md` — edit it whenever life changes, and bump its `updated:` date.

### If you post by file: copy this template

The file name becomes the URL (`content/notes/tea-today.md` → `/notes/tea-today`), so use short English words with dashes. `title` and `date` are required — without them the build fails and nothing goes live. Everything else is optional.

```markdown
---
title: "Your title"
date: 2026-12-25
summary: "One line shown in lists."
lang: en
---

Your text here.
```

- Hebrew post: set `lang: he` and it renders right-to-left.
- Not ready? Add `draft: true` — it stays out of the site and RSS until you remove that line.
- **Content I liked:** same template in `content/liked/`, and put the link in the body: `[Title](https://…) — why you liked it, in a line or two.`

### Forgot the admin password?

It is the `ADMIN_PASSWORD` environment variable in Vercel: project → **Settings → Environment Variables** → edit `ADMIN_PASSWORD`, then **Deployments → ⋯ → Redeploy**. There is no email reset; the password only exists there (and wherever you saved it). Tip: save it in your password manager and bookmark `/admin` on your phone.

A small, fast, text-first personal website inspired by [sive.rs](https://sive.rs), plus a private admin where you write posts and get writing ideas from your own life (Todoist, Gmail, Calendar, GitHub).

```
/                    home: intro + sections + latest posts
/writing  /notes  /liked  /problems_i_solve  /tea   one folder of markdown each
/now                 what you're focused on now
/rss.xml             feed of everything
/admin               private: write, edit, get ideas
```

## How it works

- **Every post is a markdown file** in `content/<section>/`. The files live in GitHub, so you own your writing, it has full history, and you can edit it anywhere.
- **Public pages are static**, so they load instantly and cost nothing to serve.
- **The admin** (`/admin`, password protected) edits those files through the GitHub API. Each save is a commit, Vercel sees the commit and rebuilds, and the change is live in about a minute.
- **Ideas** (`/admin/ideas`) collects recent signals from the sources you've connected and asks Claude to find the posts hiding in them. Each idea has a "Start a draft" button.

You can write in three ways, and they all end up in the same place:
1. In the admin at `/admin`.
2. In your code editor: edit `content/…/*.md`, then commit and push.
3. On github.com: open a file and click the pencil icon.

## Photos

In the editor, click **📷 Add photo** (on a phone this offers your camera and photo library), drag photos onto the text, or paste them. Each photo is shrunk in your browser to at most 1600px (usually 150–400 KB), which also strips hidden data such as GPS location, then saved to `public/uploads/YYYY/MM/` in your repo. The editor inserts `![Photo](/uploads/…)`; replace "Photo" with a few words describing it.

## Import a post from a zip

In the editor, click **📦 Import** (or drop the file onto the text box). It takes a **.zip** export from Notion, Obsidian, Google Docs (*File → Download → Web page (.html, zipped)*), Bear and similar apps, or a single **.md**, **.txt** or **.html** file. It fills in the title, date, summary and tags (from frontmatter or the first heading), converts HTML to markdown, uploads the photos inside the zip (shrunk, location data removed) and points the text at them. If the zip has several documents, it asks which one. Nothing is published until you press Save; harmful HTML (scripts and the like) is removed on the way in.

## "Written by a human" badge

Every page shows a "Written by a human" badge linking to `/human` (edit it in the admin under Pages). If AI helped write a post, tick **AI helped write this** in the editor and that post shows "Drafted with AI help, edited by me" instead. Posts sent in by an assistant through `/api/v1` are ticked automatically; untick it once you've rewritten one yourself.

## Audiences (a LinkedIn version of the site)

Different visitors can see a different version of the site. In **/admin/audiences** each audience gets:

- **A special link**, e.g. `https://your-site/?from=linkedin`. Put it on your LinkedIn profile. Visitors who come from a listed site (the referrer: `linkedin.com`, `lnkd.in`, the LinkedIn Android app) are recognized automatically too, but LinkedIn's app often hides where people came from, so the link is the reliable way.
- **Its own intro and tagline** on the home page (`content/pages/home-<id>.md`).
- **Which sections and posts it sees** in the menu, on the home page and in lists. Each post can also be set in the editor under "Who sees it". RSS always follows "Everyone else".

A visitor stays in their audience for the rest of their visit; `?from=everyone` switches back. When you're logged in, a small "Viewing as" label tells you which version you're looking at. Settings live in `content/audiences.json` and a post's `visible_to:` frontmatter.

This is curation, not a lock: the site is public, so a hidden post still opens for anyone who has its direct link. Keep anything private as a draft.

## Run it locally

```bash
npm install
```

```bash
cp .env.example .env   # then set ADMIN_PASSWORD at least
```

```bash
npm run dev            # http://localhost:4321, admin at /admin
```

Locally, with no `GITHUB_TOKEN` set, the admin saves straight into `./content`.

## Make it yours

- **Name, tagline, email:** `site.config.ts`
- **Sections:** in the admin at `/admin/sections` (add, rename, reorder, remove). They're stored in `content/sections.json`.
- **Home page intro:** `content/pages/home.md` (or in the admin, under Pages)
- **/now page:** `content/pages/now.md`
- **Look:** `src/styles/site.css` (a single short file)

**Add a section** (for example `/books`): open `/admin/sections`, click **+ Add a section**, then **Save**. It gets a page, a nav link, RSS entries and a place in the editor. Removing a section that still has posts asks where to move them, and everything happens in one commit.

## Deploy (GitHub + Vercel)

1. Push this folder to a new GitHub repo.
2. On vercel.com, choose **Add New → Project** and import the repo. No build settings are needed (it detects Astro).
3. In **Settings → Environment Variables**, add:

| Variable | Required | What |
|---|---|---|
| `ADMIN_PASSWORD` | yes | Your admin password. Make it long. |
| `SESSION_SECRET` | yes | Any random string (`openssl rand -hex 32`). |
| `GITHUB_TOKEN` | yes | [Fine-grained token](https://github.com/settings/personal-access-tokens/new): only this repo, permission **Contents: Read and write**. |
| `GITHUB_REPO` | yes | `your-username/your-repo` |
| `GITHUB_BRANCH` | no | Defaults to `main`. |
| `ANTHROPIC_API_KEY` | for ideas | From [console.anthropic.com](https://console.anthropic.com). |
| `TODOIST_API_TOKEN` | no | Todoist → Settings → Integrations → Developer. |
| `GITHUB_USERNAME` | no | Your public GitHub activity and stars. |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` / `GOOGLE_REFRESH_TOKEN` | no | Gmail and Calendar. See below. |

4. Redeploy, then add your domain under **Settings → Domains** and set `url` in `site.config.ts` to match.

## Connect Google (Gmail + Calendar, read-only)

The admin only reads the **subject and snippet of mail you sent** (the things you keep explaining to people are often the best posts) and the **titles of your recent calendar events**. It never reads recipients or full email bodies.

1. In [Google Cloud Console](https://console.cloud.google.com), create a project, then enable the **Gmail API** and the **Google Calendar API**.
2. Go to **APIs & Services → OAuth consent screen**, choose External, and add yourself as a test user. Then **Publish app**, so the token doesn't expire after 7 days. Google will warn that the app is unverified; that's fine for an app only you use.
3. Go to **Credentials → Create credentials → OAuth client ID**, choose **Web application**, and add `https://developers.google.com/oauthplayground` as an authorized redirect URI. Copy the client ID and secret.
4. Open the [OAuth Playground](https://developers.google.com/oauthplayground). Click ⚙️, tick "Use your own OAuth credentials" and paste the ID and secret. In Step 1, enter these two scopes:
   `https://www.googleapis.com/auth/gmail.readonly https://www.googleapis.com/auth/calendar.readonly`
   Authorize, then click **Exchange authorization code for tokens** and copy the **refresh token**.
5. Set `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` and `GOOGLE_REFRESH_TOKEN`.

## Let an AI assistant write posts

Any assistant that can make HTTP requests (your own AI assistant, Zapier, n8n, a GPT action, a script) can draft posts here.

- **Key:** the `PUBLISH_TOKEN` env var. Send it as `Authorization: Bearer <token>`.
- **Description of the API:** `GET /api/v1/openapi.json` is public, so most tools can import it and set themselves up.
- **Safe by default:** posts are saved as **drafts**, and you publish them from `/admin`. To let the assistant publish directly, set `ASSISTANT_CAN_PUBLISH=true` and send `"publish": true`.
- **Assistants can't** edit or delete existing posts, or touch your pages.

```bash
curl -X POST https://YOUR-SITE/api/v1/posts \
  -H "Authorization: Bearer $PUBLISH_TOKEN" -H "content-type: application/json" \
  -d '{"section":"tea","title":"Cold-brewing oolong","body":"Markdown here…","summary":"One line."}'
```

Other endpoints: `GET /api/v1` returns the sections and the style guide, and `GET /api/v1/posts` lists the posts that already exist, so the assistant doesn't repeat itself.

## Add another life source

Sources live in `src/lib/sources/`. Each one is about 30 lines: a file that exports `{ id, label, needs, configured(), fetch(days) }` and returns a list of `{ title, detail?, date? }`. Add it to `src/lib/sources/index.ts` and it appears on the Ideas page. Good candidates: Notion, Readwise highlights, Strava, Spotify, Pocket, Obsidian (a folder in this repo), and voice memos.

## Privacy

- Sources are **opt-in**: one only runs if you set its env vars, and you can untick it on the Ideas page each time.
- Nothing from your sources is stored. Each run sends a short list of titles and snippets to Claude, and you can see exactly what was sent under "What was sent to Claude".
- Claude is told not to put names, money, health or family details into post ideas.
- `/admin` is marked `noindex`, sessions are signed httpOnly cookies, and POST requests from other origins are rejected.

## Project map

```
site.config.ts           your name, tagline, links
content/sections.json    your sections (edited from /admin/sections)
content/audiences.json   who sees what (edited from /admin/audiences)
content/                 ← your writing (markdown)
src/pages/               public pages + /admin + /api/admin
src/lib/store.ts         saves to GitHub (prod) or ./content (local)
src/lib/sources/         Todoist, Gmail, Calendar, GitHub
src/lib/suggest.ts       the prompt + Claude call for ideas
src/styles/site.css      the whole look
```
