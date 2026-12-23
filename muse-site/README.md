# Ben Zybert — Muse-built personal website

This folder holds the personal website Muse built for Ben Zybert as a Space
(slug `ben-zybert`), exported on 2026-12-23 as a single self-contained file so
Ben and his other AIs can work on it from Git.

## What's here

- `index.html` — the whole site: markup, styles, scripts, and inlined assets
  in one file. Open it in a browser and it just works; no build step.

## How to work on it

- Edit `index.html` directly. Sections include hero, writing/blog, about,
  interests, work stations, projects, health in public, tea, things I love,
  and footer.
- Keep it self-contained: inline CSS/JS, no external fonts or images unless
  Ben approves adding dependencies.
- Content rules: only real facts about Ben; no invented metrics, posts, or
  dates. The newsletter signup does not store emails yet and must keep saying
  so until a real newsletter service is connected. Do not publish Ben's
  personal email address.
- Nothing is published or shared publicly without Ben's explicit approval of
  that specific thing.

## Relationship to the rest of this repo

This lives on the `muse/ben-zybert-site` branch, in its own folder, so the
Astro site on `main` is untouched. If this design becomes the main site, port
it into the Astro structure deliberately rather than replacing files blindly.

## Sync note

This is a snapshot export. Edits made here in Git do not automatically flow
back into the Muse Space, and edits in the Space do not automatically land
here. Whoever changes one side should tell Ben so the other side can be
updated, or agree that Git is now the source of truth.
