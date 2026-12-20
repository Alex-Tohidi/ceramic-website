import "./site.js";
import { renderWorks } from "./works.js";
import { PRODUCTS } from "../data/products.js";

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

document.getElementById("home-products").innerHTML = PRODUCTS.map((p) => p.soon
  ? `<div class="product placeholder"><div class="photo-slot"><span>${esc(p.name)} · coming soon</span></div></div>`
  : `<a class="product" href="${esc(p.href)}">
      ${p.cover ? `<img src="${esc(p.cover)}" alt="${esc(p.coverAlt ?? "")}" loading="lazy" />` : `<div class="photo-slot"><span>Photograph to come</span></div>`}
      <div>
        <div class="product-name">${esc(p.name)}</div>
        <p>${esc(p.tagline)}</p>
        ${p.status ? `<p class="label product-status">${esc(p.status)}</p>` : ""}
        <span class="link">${esc(p.cta ?? "Design yours →")}</span>
      </div>
    </a>`).join("");

renderWorks(document.getElementById("home-works"), { limit: 4 });
