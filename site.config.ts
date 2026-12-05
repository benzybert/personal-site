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
  name: "Your Name",
  url: "https://personal-site-seven-beta-93.vercel.app", // change when you add your own domain, used for RSS + canonical links
  tagline: "I write about what I learn, brew, and fix.",
  email: "you@example.com",
  github: "benzybert",

  // Extra links shown in the footer of every page. Add as many as you like.
  links: [
    { label: "oura dashboard", url: "https://oura-care-platform.vercel.app" },
  ],

  sections: sectionsData as Section[],
};

export const sectionSlugs = site.sections.map((s) => s.slug) as [string, ...string[]];
export const getSection = (slug: string) => site.sections.find((s) => s.slug === slug);
