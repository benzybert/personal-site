// Everything about *you* lives here. Edit freely.
// To add a new section: add an entry below and create a folder with the same
// name in /content. That's it — it gets an index page, RSS, and admin support.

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

  sections: [
    {
      slug: "blog",
      title: "Writing",
      description: "Thoughts, lessons, and things I'd tell a friend.",
    },
    {
      slug: "tea",
      title: "Tea",
      description: "What I drink, how I brew it, and what I've learned.",
    },
    {
      slug: "fermentations",
      title: "Fermentations",
      description: "Kombucha, kimchi, sourdough — logs of my live cultures.",
    },
    {
      slug: "problems_i_solve",
      title: "Problems I solve",
      description: "Real problems, how I approached them, and what worked.",
    },
  ] satisfies Section[],
};

export const sectionSlugs = site.sections.map((s) => s.slug) as [string, ...string[]];
export const getSection = (slug: string) => site.sections.find((s) => s.slug === slug);
