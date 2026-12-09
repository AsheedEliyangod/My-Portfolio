import { email, featured, profiles, skills } from "./showcase.js";

export const portfolio = {
  name: "Asheed Eliyangod",
  skills: { technical: skills.map(([name]) => ({ name })) },
  projects: featured.map(({ slug, name, stack }, index) => ({
    id: slug,
    title: name,
    tags: stack,
    color: ["#f0b591", "#c4a5ff", "#8abda8", "#8abda8"][index % 4],
  })),
  contact: [
    ...profiles.map(([label, href], index) => ({ label, href, icon: ["github", "linkedin", "itch"][index] })),
    { label: "Email", href: "mailto:" + email, icon: "email" },
  ],
};
