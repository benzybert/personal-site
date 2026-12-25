// Everything about *you* lives here. Edit freely.
// Sections live in content/sections.json — manage them in the admin at
// /admin/sections (add, rename, reorder, delete), or edit that file by hand.
import sectionsData from "./content/sections.json";

export type Section = {
  slug: string; // URL + folder name: /tea  →  content/tea/
  title: string;
  description: string; // one line, shown on the home page and the section page
};

export const site = {
  name: "Ben Zybert",
  url: "https://personal-site-seven-beta-93.vercel.app", // change when you add your own domain, used for RSS + canonical links
  tagline: "I write here about health, tea, and things I'm figuring out.",
  email: "", // TODO Ben: add an email you want public, or leave empty
  github: "benzybert",

  // Extra links shown in the footer of every page. Add as many as you like.
  links: [],

  sections: sectionsData as Section[],
};

export const sectionSlugs = site.sections.map((s) => s.slug) as [string, ...string[]];
export const getSection = (slug: string) => site.sections.find((s) => s.slug === slug);
