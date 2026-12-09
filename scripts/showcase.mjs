import { archive, email, featured, origin, profiles, skills } from "../src/data/showcase.js";

const name = "Asheed Eliyangod";
const role = "Game Developer · Gameplay Programmer · AI Tooling";
const description = "Asheed Eliyangod is an independent game developer and founder of AE Studio, building Unity gameplay systems, interactive 3D web experiences and local-first AI development workflows.";
const projectPath = ({ slug }) => "/projects/" + slug + "/";
const escape = (value) => String(value).replace(/[&<>"']/g, (char) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
})[char]);

function links(items = [], className = "") {
  return items.map(([label, href]) => `<a class="${className}" href="${escape(href)}">${escape(label)}</a>`).join("");
}

function tags(items) {
  return `<ul class="tags" aria-label="Technologies">${items.map((item) => `<li>${escape(item)}</li>`).join("")}</ul>`;
}

function highlights(project) {
  if (!project.highlights?.length) return "";
  return `<dl class="case-highlights" aria-label="Project highlights">${project.highlights.map(([value,label])=>`<div><dt>${escape(label)}</dt><dd>${escape(value)}</dd></div>`).join("")}</dl>`;
}

function media(project) {
  if (project.image) {
    const { file, alt, width, height } = project.image;
    return `<img src="${escape(file)}" alt="${escape(alt)}" width="${width}" height="${height}" loading="lazy" decoding="async">`;
  }
  return `<div class="project-reel ${escape(project.theme ?? "forest")}"><span>${escape(project.type)}</span><strong>${escape(project.name)}</strong><span>${escape((project.stack ?? []).slice(0,2).join(" · "))}</span></div>`;
}

function navigation() {
  return `<a class="skip" href="#main">Skip to content</a>
  <header class="site-header"><div class="wrap header-content">
    <a class="brand" href="/" aria-label="AE Studio home"><span class="monogram" aria-hidden="true">AE</span><span>AE Studio</span></a>
    <nav aria-label="Main navigation">
      ${links([["Quick Portfolio", "/#portfolio"], ["Projects", "/#projects"], ["Contact", "/#contact"]])}
    </nav>
  </div></header>`;
}

function footer() {
  return `<footer class="site-footer"><div class="wrap footer-content"><span>Asheed Eliyangod · AE Studio</span><div>${links(profiles)}</div></div></footer>`;
}

function projectCard(project) {
  return `<article class="project-card">
    <div class="project-media">${media(project)}</div>
    <div class="card-copy">
      <p class="eyebrow">${escape(project.type)}</p>
      <h3><a href="${projectPath(project)}">${escape(project.name)}</a></h3>
      <p class="status">${escape(project.status)}</p>
      <p>${escape(project.summary)}</p>
      ${tags(project.stack)}
      <a class="text-link card-link" href="${projectPath(project)}" aria-label="Read ${escape(project.name)} case study">Read case study</a>
    </div>
  </article>`;
}

function home() {
  return `<main id="main">
    <section class="hero" aria-labelledby="intro">
      <div class="wrap hero-grid">
        <div class="hero-copy">
          <p class="eyebrow"><span class="accent-line"></span> Independent developer · AE Studio</p>
          <h1 id="intro">Asheed<br><em>Eliyangod</em></h1>
          <p class="hero-role">${escape(role)}</p>
          <p class="lede">I build playable games, interactive 3D experiences and local AI development tools. My current work spans 11v11 football, fantasy adventures, asset pipelines and human-reviewed automation.</p>
          <div class="actions">
            ${links([["Start Adventure", "/explore/"]], "button primary")}
            <a class="button" href="/resume.pdf" download>Download Resume</a>
            ${links([["Quick Portfolio", "#portfolio"]], "quiet-link")}
          </div>
        </div>
        <a href="/explore/" class="hero-feature adventure-feature" aria-label="Play Fox Adventure">
          <img class="adventure-cover" src="/media/fox-adventure-2.jpg" alt="The upgraded fox on a woodland trail in the local Fox Adventure build" width="1440" height="730" fetchpriority="high">
          <div class="feature-label"><p class="eyebrow">Playable portfolio</p><span>Fox Adventure</span></div>
        </a>
      </div>
    </section>

    <section class="section wrap split portfolio-intro" id="portfolio" aria-labelledby="about-title"><div><p class="eyebrow">Quick Portfolio</p><h2 id="about-title">About me</h2></div><div><p class="lede">I’m Asheed Eliyangod, an independent Unity developer and founder of AE Studio. My work ranges from 11v11 football simulation in Soccer FC to lantern-driven combat in LOST LIGHT 1. I also develop a local-first 3D asset workflow, experiment with voice assistants and build interactive browser experiences. I distinguish tested results from work still in development.</p><div class="actions"><a class="text-link" href="#projects">Projects</a><a class="text-link" href="#skills">Skills</a><a class="text-link" href="#experience">Experience</a><a class="text-link" href="#evaluation">AI-assisted development</a><a class="text-link" href="#contact">Contact and resume</a></div></div></section>

    <section class="section wrap" id="projects" aria-labelledby="projects-title">
      <div class="section-head"><div><p class="eyebrow">Portfolio</p><h2 id="projects-title">Selected projects</h2></div><p>Current game development, browser experiences and local AI tooling. Each case study describes my role, implementation, and what has been tested.</p></div>
      <div class="project-grid">${featured.map(projectCard).join("")}</div>
      <h3 class="subhead">More projects</h3>
      <div class="archive">${archive.map(({ name, slug, type, summary, links: items }) => `<article class="archive-row"><div><p class="eyebrow">${escape(type)}</p><h4>${escape(name)}</h4></div><p>${escape(summary)}</p><div class="archive-links">${slug ? links([["Project notes","/projects/"+slug+"/"]],"text-link") : ""}${links(items, "text-link")}</div></article>`).join("")}</div>
    </section>

    <section class="band" id="skills" aria-labelledby="skills-title">
      <div class="section wrap split"><div><p class="eyebrow">Technical skills</p><h2 id="skills-title">Tools &amp;<br> disciplines</h2></div>
      <dl class="skill-grid">${skills.map(([label, detail]) => `<div><dt>${escape(label)}</dt><dd>${escape(detail)}</dd></div>`).join("")}</dl></div>
    </section>

    <section class="section wrap split" id="experience" aria-labelledby="experience-title">
      <div><p class="eyebrow">Experience</p><h2 id="experience-title">Independent<br> development</h2></div>
      <div class="timeline">
        <article><p class="eyebrow">July 2026 – Present</p><h3>Founder &amp; Independent Game Developer</h3><p class="status">AE Studio</p><p>I developed combat, quests, equipment and saves across the 11-scene LOST LIGHT 1 Android build. I prepared an ARM64 IL2CPP App Bundle and validated a signed local QA build. My current work includes Soccer FC, local AI-assisted game development, Blender asset workflows and a playable browser portfolio.</p></article>
        <article><p class="eyebrow">2025</p><h3>Independent game development &amp; Global Game Jam</h3><p>At the Kochi Global Game Jam, I contributed level design, gameplay, debugging and playtesting to a 48-hour team submission.</p></article>
      </div>
    </section>

    <section class="band" id="evaluation" aria-labelledby="evaluation-title">
      <div class="section wrap split"><div><p class="eyebrow">AI evaluation &amp; technical testing</p><h2 id="evaluation-title">From expected behavior to playable results</h2></div>
      <div class="timeline">
        <article><h3>Reproduce and specify</h3><p>In CurveShot, vary drag distance and direction with the ball at a repeatable starting position. Define what should happen at launch, on obstacle contact, and when the ball enters the hole, then compare the play-mode result with those expectations.</p></article>
        <article><h3>Review and validate</h3><p>In the AE Studio Dev AI workflow, give the assistant a scoped Unity task with an observable acceptance criterion. Review generated C# and proposed scene changes, check compilation, then play the affected sequence end to end and repeat adjacent behaviors for regressions.</p><a class="text-link" href="/projects/ae-studio-dev-ai/">See the Unity workflow</a></article>
      </div></div>
    </section>

    <section class="section wrap contact" id="contact" aria-labelledby="contact-title">
      <p class="eyebrow">Contact</p><h2 id="contact-title">Let’s talk gameplay.</h2>
      <p class="lede">For Unity, gameplay programming, game QA, and game development AI evaluation opportunities.</p>
      <div class="actions"><a class="button primary" href="mailto:${email}">Email me</a><a class="button" href="/resume.pdf" download>Download Resume</a></div>
      <a class="email" href="mailto:${email}">${email}</a><p><a class="text-link" href="/resume.txt">Read the résumé as plain text</a></p>
      <div class="socials">${links(profiles, "text-link")}</div>
    </section>
  </main>`;
}

function caseStudy(project) {
  const details = [
    ["My role", project.role],
    ["Gameplay and technical systems", project.systems],
    ["Technical challenge", project.challenge],
    ["Implementation", project.solution],
    ["Debugging and testing", project.validation],
    ["Outcome and status", project.outcome],
  ].filter(([, value]) => value);
  return `<main id="main" class="wrap case-page">
    <a class="text-link back" href="/#projects">All projects</a>
    <header class="case-header">
      <p class="eyebrow">${escape(project.type)}</p>
      <h1>${escape(project.name)}</h1>
      <p class="status">${escape(project.status)}</p>
      <p class="lede">${escape(project.summary)}</p>
      ${tags(project.stack)}
      ${project.links?.length ? `<div class="actions">${links(project.links, "button")}</div>` : ""}
    </header>
    ${highlights(project)}
    ${project.image ? `<figure class="case-media">${media(project)}<figcaption>${escape(project.name)} · gameplay capture</figcaption></figure>` : ""}
    ${project.evidence ? `<aside class="case-evidence"><strong>Evidence &amp; scope</strong><p>${escape(project.evidence)}</p></aside>` : ""}
    ${project.video ? `<figure class="case-media"><video controls playsinline preload="none" ${project.image ? `poster="${escape(project.image.file)}"` : ""} src="${escape(project.video.file)}" aria-label="${escape(project.video.label)}"></video><figcaption>${escape(project.video.label)}</figcaption></figure>` : ""}
    <div class="case-details">${details.map(([heading, value]) => `<section><h2>${escape(heading)}</h2><p>${escape(value)}</p></section>`).join("")}</div>
    <nav class="case-more" aria-label="More featured projects"><strong>Explore more work</strong>${links(featured.filter(item=>item!==project).slice(0,4).map(item=>[item.name,projectPath(item)]),"text-link")}</nav>
  </main>`;
}

export function documentParts(project) {
  const path = project ? projectPath(project) : "/";
  const title = project ? project.name + " | " + name : name + " | Game Developer & AI Tooling";
  const summary = project?.summary ?? description;
  const image = origin + (project?.image?.file ?? "/media/social-card.png");
  const data = project ? {
    "@context": "https://schema.org", "@type": "CreativeWork", name: project.name,
    description: summary, url: origin + path, author: { "@id": origin + "/#person" },
    keywords: project.stack, creativeWorkStatus: project.status,
    ...(project.image && { image }),
    ...(project.links?.find(([,href])=>href.startsWith("https://")) && { sameAs: project.links.find(([,href])=>href.startsWith("https://"))[1] }),
  } : {
    "@context": "https://schema.org", "@type": "Person", "@id": origin + "/#person",
    name, url: origin + "/", jobTitle: "Independent Game Developer",
    sameAs: profiles.map(([, href]) => href),
    knowsAbout: ["Unity", "C#", "Gameplay programming", "AI-assisted game development", "Game testing"],
  };

  return {
    head: `<title>${escape(title)}</title>
    <meta name="description" content="${escape(summary)}">
    <meta name="theme-color" content="#101015">
    <link rel="manifest" href="/manifest.webmanifest">
    <link rel="apple-touch-icon" href="/media/ae-icon.png">
    <link rel="canonical" href="${origin + path}">
    <meta property="og:type" content="${project ? "article" : "website"}">
    <meta property="og:title" content="${escape(title)}">
    <meta property="og:description" content="${escape(summary)}">
    <meta property="og:url" content="${origin + path}">
    <meta property="og:image" content="${image}">
    <meta property="og:image:alt" content="${escape(project?.image?.alt ?? "Asheed Eliyangod, Unity gameplay developer and founder of AE Studio")}">
    <meta name="twitter:card" content="summary_large_image">
    <link rel="icon" type="image/png" href="/media/ae-icon.png">
    <link rel="stylesheet" href="/showcase.css">
    <script type="application/ld+json">${JSON.stringify(data).replace(/</g, "\\u003c")}</script>`,
    body: navigation() + (project ? caseStudy(project) : home()) + footer(),
  };
}

export const pages = new Map([["/", undefined], ...[...featured,...archive.filter(project=>project.slug)].map((project) => [projectPath(project), project])]);

export function render(template, project) {
  const { head, body } = documentParts(project);
  return template.replace("</head>", head + "\n</head>").replace("<body></body>", "<body>" + body + "</body>");
}

export const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${[...pages.keys(), "/explore/"].map((path) => `  <url><loc>${origin + path}</loc></url>`).join("\n")}
</urlset>`;
