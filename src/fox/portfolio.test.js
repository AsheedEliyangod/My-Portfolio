import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { archive, featured, origin } from "../data/showcase.js";
import { portfolio } from "../data/portfolio.js";
import { filterJournal, journalEntries, projectForPanel } from "./journal.js";
import { landmarks } from "./world.js";
import { documentParts, pages, render, sitemap } from "../../scripts/showcase.mjs";

const root = new URL("../../", import.meta.url);
const read = path=>readFileSync(new URL(path,root),"utf8");
const template=read("index.html");
const additions=["soccer-fc","ae-studio-3d-forge-ai","shadow","fox-adventure"];
const priorCases=["lost-light-1","ae-studio-dev-ai","mythora-legends","curveshot","global-game-jam","glitch","shadow","gravity-garden"];

test("eight featured projects have unique slugs and every old case URL remains available",()=>{
  assert.equal(featured.length,8);
  const slugs=[...featured,...archive].flatMap(p=>p.slug?[p.slug]:[]);
  assert.equal(slugs.length,new Set(slugs).size);
  assert.equal(pages.size,12);
  for(const slug of [...priorCases,...additions]) assert.ok(pages.has(`/projects/${slug}/`),slug);
  assert.equal(portfolio.projects.length,featured.length);
  assert.ok(portfolio.projects.every(p=>p.color));
});

test("all current projects have full, scoped case studies without invented public release links",()=>{
  for(const slug of additions){
    const project=featured.find(p=>p.slug===slug);
    for(const key of ["status","summary","role","systems","challenge","solution","validation","outcome","evidence"])assert.ok(project[key]?.length,`${slug}: ${key}`);
    assert.equal(project.highlights.length,3);
    assert.ok(project.highlights.every(([value,label])=>value&&label));
    assert.match(project.status,/prototype|R&D/i);
    if(slug!=="fox-adventure")assert.equal(project.links,undefined);
  }
  assert.match(projectForPanel("soccer-fc").evidence,/Full-match and Android verification.*pending/);
  assert.match(projectForPanel("ae-studio-3d-forge-ai").outcome,/not yet finished/);
  assert.match(projectForPanel("shadow").outcome,/not a finished autonomous product/);
});

test("the journal exposes all detailed project pages exactly once, aliases retain physical destinations",()=>{
  for(const project of pages.values()){
    if(!project)continue;
    assert.equal(journalEntries.filter(e=>projectForPanel(e.id)===project).length,1,project.slug);
  }
  assert.equal(journalEntries.filter(e=>e.landmark).length,landmarks.length);
  for(const id of additions){
    const entry=journalEntries.find(e=>e.id===id);
    assert.ok(entry.featured);
    assert.equal(entry.landmark,false);
    assert.equal(entry.status,projectForPanel(id).status);
  }
  assert.deepEqual(filterJournal("","Projects").slice(0,8).map(e=>projectForPanel(e.id).slug),featured.map(p=>p.slug));
  assert.ok(filterJournal("3d forge","Projects").some(e=>e.id==="ae-studio-3d-forge-ai"));
  assert.ok(filterJournal("11v11","Projects").some(e=>e.id==="soccer-fc"));
  assert.ok(filterJournal("local assistant","Projects").some(e=>e.id==="shadow"));
});

test("all public case-study routes render actual content and matching SEO metadata",()=>{
  for(const [route,project] of pages){
    const html=render(template,project);
    assert.match(html,/<main id="main"/);
    assert.ok(html.includes(`rel="canonical" href="${origin+route}"`),route);
    assert.ok(sitemap.includes(`<loc>${origin+route}</loc>`),route);
    const metadata=JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1]);
    assert.equal(metadata.url,origin+route);
    if(project){
      assert.equal(metadata.name,project.name);
      assert.ok(html.includes(project.name.replace(/&/g,"&amp;")));
      assert.ok(!html.includes("undefined"),route);
      if(project.evidence)assert.match(html,/Evidence &amp; scope/);
      if(project.highlights)assert.match(html,/aria-label="Project highlights"/);
    }
  }
});

test("the home page highlights current work and every local internal project link resolves",()=>{
  const home=render(template);
  assert.equal((home.match(/class="project-card"/g)||[]).length,8);
  for(const id of additions)assert.ok(home.includes(`/projects/${id}/`));
  for(const [route,project] of pages){
    const html=render(template,project);
    for(const [,href] of html.matchAll(/href="(\/projects\/[^"#]+)"/g))assert.ok(pages.has(href),`${route} -> ${href}`);
  }
});

test("all case-study media exist and are included in the production build asset allowlist",()=>{
  const config=read("vite.config.js");
  for(const project of pages.values()){
    for(const media of [project?.image,project?.video]){
      if(!media)continue;
      assert.ok(existsSync(new URL(`public${media.file}`,root)),media.file);
      assert.ok(config.includes(`"${media.file.slice(1)}"`),media.file);
    }
  }
  assert.match(render(template),/src="\/media\/fox-adventure-2.jpg"/);
  assert.ok(config.includes('"media/fox-adventure-2.jpg"'));
});

test("the new in-world shortcuts lead to existing project panels",()=>{
  const source=read("src/fox/main.jsx");
  const shortcutLists=[...source.matchAll(/<ProjectShortcuts ids=\{(\[[^\]]+\])\}/g)];
  assert.equal(shortcutLists.length,2);
  for(const [,items] of shortcutLists)for(const id of JSON.parse(items))assert.ok(projectForPanel(id),id);
  assert.match(source,/onBrowse=\{browse\}/);
  assert.match(source,/onClick=\{\(\)=>onBrowse\(id\)\}/);
});
