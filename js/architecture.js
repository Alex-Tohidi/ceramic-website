// The Architecture pages. Projects come from media/architecture/<project>/
// (photos, clips and about.txt), listed in data/media.js by
// tools/build-media.mjs. architecture.html lists them;
// architecture-project.html?p=<project> shows one.

import "./site.js";
import { renderWorks } from "./works.js";
import { ARCHITECTURE, ARCHITECTURE_COVER } from "../data/media.js";

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const link = (p) => `architecture-project.html?p=${encodeURIComponent(p.id)}`;

const list = document.getElementById("arch-projects");
if (list && ARCHITECTURE_COVER) {
  const fig = document.createElement("figure");
  fig.className = "arch-cover";
  fig.innerHTML = `<img src="${esc(ARCHITECTURE_COVER)}" alt="Earthen buildings and windcatchers" />`;
  list.before(fig);
}
// a few words under each group's heading (groups come from order.txt)
const GROUP_NOTES = {
  "Building in earth": "Domes, walls and printed earth, built by hand, with communities and by robot.",
  "Computation": "Twenty years of writing the tools: geometry, environmental analysis and digital engineering.",
};
const card = (p) => `<a class="product" href="${link(p)}">
        ${p.cover ? `<img src="${esc(p.cover)}" alt="${esc(p.title)}" loading="lazy" />` : `<div class="photo-slot"><span>Photograph to come</span></div>`}
        <div>
          <div class="product-name">${esc(p.title)}</div>
          ${p.subtitle ? `<p class="arch-sub">${esc(p.subtitle)}</p>` : ""}
          ${p.paragraphs[0] ? `<p>${esc(p.paragraphs[0])}</p>` : ""}
          <span class="link">See the project →</span>
        </div>
      </a>`;
if (list) {
  const groups = [];
  for (const p of ARCHITECTURE) {
    const g = p.group ?? "";
    if (!groups.length || groups.at(-1).name !== g) groups.push({ name: g, items: [] });
    groups.at(-1).items.push(p);
  }
  list.innerHTML = !ARCHITECTURE.length
    ? `<p>Projects to come.</p>`
    : groups.map((g) => `${g.name ? `<div class="section-head arch-group"><h2>${esc(g.name)}</h2>${GROUP_NOTES[g.name] ? `<p>${esc(GROUP_NOTES[g.name])}</p>` : ""}</div>` : ""}
      <div class="products arch-projects">${g.items.map(card).join("")}</div>`).join("");
}

const article = document.getElementById("project");
if (article) {
  const id = new URLSearchParams(location.search).get("p");
  const p = ARCHITECTURE.find((x) => x.id === id);
  if (!p) {
    article.innerHTML = `<h1>Project not found</h1><p><a href="architecture.html">See all architecture projects →</a></p>`;
  } else {
    document.title = `${p.title} · Architecture · A.T. 3D Earth`;
    document.getElementById("crumb").textContent = p.title;
    article.innerHTML = `
      <header class="arch-head">
        <h1>${esc(p.title)}</h1>
        ${p.subtitle ? `<p class="arch-sub">${esc(p.subtitle)}</p>` : ""}
      </header>
      <div class="arch-text">${p.paragraphs.map((t) => `<p>${esc(t)}</p>`).join("")}</div>
      <div class="works arch-media" id="arch-media"></div>
      <p class="more"><a href="mailto:alex.tohidi@outlook.com?subject=${encodeURIComponent(p.title)}">Get in touch about this →</a></p>`;
    renderWorks(document.getElementById("arch-media"), { items: p.items, grid: false });
  }
}
