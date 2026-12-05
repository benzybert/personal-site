import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import type { Section } from "../../site.config";
import { getLiveSections } from "./sections";
import { env } from "./env";
import type { Signal } from "./sources";

const ideasSchema = (sectionSlugs: [string, ...string[]]) => z.object({
  themes: z.array(z.string()).describe("3-5 short phrases: what seems to be on this person's mind lately"),
  suggestions: z.array(
    z.object({
      section: z.enum(sectionSlugs),
      title: z.string().describe("A plain, specific post title. No clickbait."),
      hook: z.string().describe("One sentence: why a stranger would find this useful"),
      why_now: z.string().describe("Which signals point to this, in general terms (no private details)"),
      outline: z.array(z.string()).describe("3-6 bullet points the post could cover"),
      first_line: z.string().describe("A suggested opening sentence in the author's voice"),
    }),
  ),
});
export type Ideas = z.infer<ReturnType<typeof ideasSchema>>;

const SYSTEM = `You help one person decide what to write next on their personal website.

The site is in the spirit of Derek Sivers' sive.rs: short, direct posts, one idea each, written plainly — the kind of thing you'd tell a friend. Useful to strangers. No fluff, no SEO voice, no listicles for their own sake.

You'll get signals from the person's life (tasks, sent-email subjects, calendar, code activity, their own notes) and the titles they've already published. Find the posts hiding in that activity:
- Things they keep explaining to people → write it once, publicly.
- Problems they just solved → a "problems I solve" write-up.
- Ongoing hobbies and experiments → logs and lessons for the matching section.
- Decisions, changes of mind, surprises.

Rules:
- Every suggestion must fit one of the site's sections.
- Don't repeat topics already published.
- Never put private details in titles or outlines: no names of other people, companies they correspond with, money amounts, health or family matters. Abstract the lesson.
- Prefer specific over general ("Why my kombucha went flat in winter" beats "Fermentation tips").
- Give 6-8 suggestions, best first.`;

export async function suggestIdeas(input: {
  signals: Record<string, Signal[]>;
  notes: string;
  published: string[];
}): Promise<Ideas> {
  const apiKey = env("ANTHROPIC_API_KEY");
  if (!apiKey && env("VERCEL")) throw new Error("Set ANTHROPIC_API_KEY to get writing ideas.");
  const client = new Anthropic(apiKey ? { apiKey } : {});

  const live: Section[] = (await getLiveSections()).sections;
  const IdeasSchema = ideasSchema(live.map((s) => s.slug) as [string, ...string[]]);
  const sections = live.map((s) => `- /${s.slug}: ${s.title} — ${s.description}`).join("\n");
  const signalText = Object.entries(input.signals)
    .map(([src, items]) =>
      `## ${src}\n` + items.map((i) => `- ${i.date ? `[${i.date}] ` : ""}${i.title}${i.detail ? ` — ${i.detail}` : ""}`).join("\n"),
    )
    .join("\n\n");

  const user = `# Site sections
${sections}

# Already published
${input.published.length ? input.published.map((t) => `- ${t}`).join("\n") : "(nothing yet)"}

# What's on my mind (my own notes)
${input.notes.trim() || "(none)"}

# Signals from my life
${signalText || "(no sources connected)"}`;

  const response = await client.beta.messages.parse({
    model: "claude-opus-5-5",
    max_tokens: 16000,
    thinking: { type: "adaptive" },
    output_config: { effort: "medium", format: betaZodOutputFormat(IdeasSchema) },
    // If a safety classifier declines, retry on a fallback model automatically.
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    system: SYSTEM,
    messages: [{ role: "user", content: user }],
  });

  if (response.stop_reason === "refusal") {
    throw new Error("Claude declined this request. Try removing a source or rewording your notes.");
  }
  if (!response.parsed_output) {
    throw new Error(`Couldn't read Claude's answer (stop reason: ${response.stop_reason}).`);
  }
  return response.parsed_output;
}
