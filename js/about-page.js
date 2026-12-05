// The About page: lays out ABOUT (data/about.js).

import "./site.js";
import { ABOUT as A } from "../data/about.js";

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const paras = (list) => list.map((t) => `<p>${esc(t)}</p>`).join("");
const items = (list) => `<ul class="about-list">${list.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>`;

document.getElementById("about").innerHTML = `
  <section class="about-intro section">
    <div class="about-text">
      <p class="label">About</p>
      <h1>${esc(A.name)}</h1>
      <p class="arch-sub">${esc(A.role)}</p>
      <div class="about-lede">${paras(A.intro)}</div>
    </div>
    <figure class="about-figure">
      <img src="${esc(A.image.src)}" alt="${esc(A.image.alt)}" />
      <figcaption${A.image.check ? ' class="check"' : ""}>${esc(A.image.caption)}</figcaption>
    </figure>
  </section>

  <section class="about-quote section" aria-label="In my words">
    <blockquote><p>${esc(A.quote)}</p></blockquote>
  </section>

  <section class="section">
    <div class="about-story">${paras(A.story)}</div>
  </section>

  <section class="section">
    <div class="section-head"><h2>Practice</h2><p>What I bring to each piece.</p></div>
    <div class="about-practice">
      ${A.practice.map((p, i) => `<article><span class="label">${String(i + 1).padStart(2, "0")}</span><h3>${esc(p.title)}</h3><p>${esc(p.text)}</p></article>`).join("")}
    </div>
  </section>

  <section class="section">
    <div class="section-head"><h2>Layer by layer</h2><p>Work so far, newest on top.</p></div>
    <ol class="strata">
      ${A.experience.map((e) => `<li>
        <span class="strata-years">${esc(e.years)}</span>
        <div><h3>${esc(e.role)} <span class="strata-org">${esc(e.org)}</span></h3><p>${esc(e.text)}</p></div>
      </li>`).join("")}
    </ol>
    <p class="more"><a href="architecture.html">See the architecture and computational work →</a></p>
  </section>

  <section class="section about-columns">
    <div>
      <div class="section-head"><h2>Education</h2></div>
      <ul class="about-list">${A.education.map((e) => `<li><strong>${esc(e.what)}</strong><span>${esc(e.where)}, ${esc(e.years)}</span></li>`).join("")}</ul>
      <p class="small muted">I speak ${esc(A.languages)}.</p>
    </div>
    <div>
      <div class="section-head"><h2>Teaching</h2></div>
      ${items(A.teaching)}
    </div>
    <div>
      <div class="section-head"><h2>Talks and workshops</h2></div>
      ${items(A.talks)}
    </div>
    <div>
      <div class="section-head"><h2>Publications</h2></div>
      ${items(A.publications)}
    </div>
  </section>

  <section class="section">
    <div class="section-head"><h2>Get in touch</h2><p>Commissions, collaborations and workshops.</p></div>
    <dl class="about-links">
      ${A.links.map((l) => `<div><dt class="label">${esc(l.label)}</dt><dd><a href="${esc(l.href)}"${/^https?:/.test(l.href) ? ' rel="noopener" target="_blank"' : ""}>${esc(l.text)}</a></dd></div>`).join("")}
    </dl>
  </section>`;
