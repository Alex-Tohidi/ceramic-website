import "./site.js";
import { WORKS_COLLECTIONS } from "../data/media.js";
import { parsePrice } from "./works-price.js";

// The Works page: one cover per collection (media/works/<collection>/).
// Each opens on its own page, works-collection.html?c=<folder>, where a
// piece's description and price wait in its card (js/works-collection.js).
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const list = WORKS_COLLECTIONS.filter((c) => c.items.length);

// "14 pieces · 5 available": only what the prices written so far can say
function count(c) {
  const n = c.items.length;
  const p = c.items.map((w) => parsePrice(w.price)?.status);
  const buy = p.filter((s) => s === "available").length;
  const made = p.filter((s) => s === "commission").length;
  return [`${n} ${n === 1 ? "piece" : "pieces"}`, buy ? `${buy} available` : "", !buy && made ? "to commission" : ""].filter(Boolean).join(" · ");
}

document.getElementById("rooms").innerHTML = list.map((c) => `
  <a class="room" href="works-collection.html?c=${encodeURIComponent(c.id)}">
    <span class="room-pic">${c.cover ? `<img src="${esc(c.cover)}" alt="" loading="lazy" />` : ""}</span>
    <span class="room-name">${esc(c.title)}</span>
    <span class="room-count">${esc(count(c))}</span>
  </a>`).join("");
