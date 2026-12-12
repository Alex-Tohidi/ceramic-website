import "./site.js";
import { renderWorks } from "./works.js";
import { WORKS_COLLECTIONS } from "../data/media.js";

renderWorks(document.getElementById("works"));

// Collections (media/works/<collection>/): a chapter each under the pieces,
// with a row of links to them under the page heading.
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const roman = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"];
const box = document.getElementById("collections");
const nav = document.getElementById("chapters");
const list = WORKS_COLLECTIONS.filter((c) => c.items.length);

if (box && list.length) {
  nav.hidden = false;
  nav.innerHTML = `<span class="label">Collections</span>` + list.map((c, i) =>
    `<a href="#${esc(c.id)}"><span class="chapter-no">${roman[i] ?? i + 1}</span>${esc(c.title)}</a>`).join("");
  box.innerHTML = list.map((c, i) => `
    <section class="collection" id="${esc(c.id)}" aria-labelledby="${esc(c.id)}-title">
      <header class="collection-head">
        <span class="chapter-no" aria-hidden="true">${roman[i] ?? i + 1}</span>
        <div>
          <h2 id="${esc(c.id)}-title">${esc(c.title)}</h2>
          ${c.subtitle ? `<p class="arch-sub">${esc(c.subtitle)}</p>` : ""}
        </div>
        <div class="collection-text">${c.paragraphs.map((t) => `<p>${esc(t)}</p>`).join("")}</div>
      </header>
      <div class="works collection-grid${c.items.length % 2 ? " lead-wide" : ""}" data-collection="${esc(c.id)}"></div>
    </section>`).join("");
  for (const c of list) renderWorks(box.querySelector(`[data-collection="${CSS.escape(c.id)}"]`), { items: c.items, grid: false });
}
