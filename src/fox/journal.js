import { archive, featured } from "../data/showcase.js";
import { landmarks } from "./world.js";

// Keep the journal and in-world landmark panels on the same source of truth.
const alias = { lab: "ae-studio-dev-ai", jam: "global-game-jam" };
export function projectForPanel(id) {
  const slug = alias[id] ?? id;
  return featured.find(project => project.slug === slug) ?? archive.find(project =>
    id === "slot" ? project.name === "Unity Slot Game Assignment" : project.slug === slug);
}
const places = {
  camp: ["About the developer", "Profile", "Meet the creator behind AE Studio."],
  skills: ["Technical skills", "Profile", "Gameplay programming, AI workflows and tools."],
  cabin: ["Experience & contact", "Profile", "Experience, resume and professional links."],
  meadow: ["Rabbit Meadow", "Explore", "A timed woodland challenge."],
  ruins: ["Hidden Ruins", "Explore", "Discover the five woodland crystals."],
};
export const journalGroups = ["Projects", "Profile", "Explore"];
export const journalEntries = [
  ...landmarks.map(spot => {
    const project = projectForPanel(spot.id);
    const place = places[spot.id];
    return { id: spot.id, name: place?.[0] ?? project?.name ?? spot.name,
      group: place?.[1] ?? "Projects", summary: place?.[2] ?? project?.summary ?? "",
      type: project?.type ?? spot.name, stack: project?.stack ?? [], image: project?.image, status: project?.status,
      featured: featured.includes(project),
      landmark: true, theme: project?.theme ?? "forest" };
  }),
  ...[...featured, ...archive].filter(project => project.slug &&
    !landmarks.some(spot => projectForPanel(spot.id) === project)).map(project => ({
    id: project.slug, name: project.name, group: "Projects", summary: project.summary,
    type: project.type, stack: project.stack ?? [], image: project.image, status: project.status,
    featured: featured.includes(project), landmark: false, theme: project.theme ?? "violet",
  })),
];
export function filterJournal(query = "", group = "All") {
  const terms = String(query).toLowerCase().trim().split(/\s+/).filter(Boolean);
  return journalEntries.filter(entry => (group === "All" || entry.group === group) &&
    terms.every(term => [entry.name, entry.type, entry.summary, entry.status ?? "", ...entry.stack].join(" ").toLowerCase().includes(term)))
    .sort((a,b)=>journalGroups.indexOf(a.group)-journalGroups.indexOf(b.group) || Number(b.featured)-Number(a.featured) ||
      (featured.indexOf(projectForPanel(a.id))-featured.indexOf(projectForPanel(b.id))));
}
export const journalTitle = id => journalEntries.find(entry => entry.id === id)?.name ?? "Portfolio";
export function pushPanel(stack, id) {
  if (stack.at(-1) === id) return stack;
  const previous = stack.lastIndexOf(id);
  return previous < 0 ? [...stack, id] : stack.slice(0, previous + 1);
}
