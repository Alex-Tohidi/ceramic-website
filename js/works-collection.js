import "./site.js";
import { WORKS_COLLECTIONS } from "../data/media.js";
import { ORDER_EMAIL } from "./config.js";
import { parsePrice } from "./works-price.js";
import { basket } from "./basket.js";

// One Works collection, works-collection.html?c=<folder>. The grid stays
// quiet: a photo, a name and one short price line. A piece's description,
// its other photos, its price and the button to buy or ask are in its card,
// which opens when the piece is chosen (and at works-collection.html?c=..#<piece>).
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const main = document.getElementById("collection");
const list = WORKS_COLLECTIONS.filter((c) => c.items.length);
const id = new URLSearchParams(location.search).get("c");
const c = list.find((x) => x.id === id);

// the photos and clips of one piece, its first one leading; a clip's still has
// the clip's own name, as .jpg
const CLIP = /\.(mp4|webm)$/i;
const slides = (w) => [
  w.kind === "clip" ? { clip: w.clip, poster: w.poster } : { image: w.image },
  ...(w.more ?? []).map((p) => (CLIP.test(p) ? { clip: p, poster: p.replace(CLIP, ".jpg") } : { image: p })),
];
// "2 photos + clip", or nothing for a piece with one photo
const badge = (w) => {
  const all = slides(w);
  const clips = all.filter((s) => s.clip).length;
  const photos = all.length - clips;
  if (all.length < 2) return clips ? "Clip" : "";
  return [photos && `${photos} photo${photos > 1 ? "s" : ""}`, clips && (clips > 1 ? `${clips} clips` : "clip")].filter(Boolean).join(" + ");
};
const thumbOf = (w) => w.image ?? w.poster ?? "";
const priceLine = (p) => (p ? `<span class="piece-price"><span class="dot ${p.status}" aria-hidden="true"></span>${esc(p.label)}</span>` : "");

if (!c) {
  main.innerHTML = `<div class="section-head"><h1>Works</h1><p>That collection is not here. <a href="works.html">See all the collections</a>.</p></div>`;
} else {
  document.title = `${c.title} · Works · A.T. 3D Earth`;
  main.innerHTML = `
    <p class="crumb"><a href="works.html">← Works</a></p>
    <header class="collection-top" data-collection="${esc(c.id)}">
      <div>
        <h1>${esc(c.title)}</h1>
        ${c.subtitle ? `<p class="arch-sub">${esc(c.subtitle)}</p>` : ""}
      </div>
      <div class="collection-text">${c.paragraphs.map((t) => `<p>${esc(t)}</p>`).join("")}</div>
    </header>
    <div class="pieces">${c.items.map((w, i) => `
      <button type="button" class="piece" data-piece="${i}" aria-haspopup="dialog">
        <span class="piece-pic">${thumbOf(w) ? `<img src="${esc(thumbOf(w))}" alt="${esc(w.alt ?? w.title)}" loading="lazy" />` : ""}
          ${badge(w) ? `<span class="badge">${badge(w)}</span>` : ""}</span>
        <span class="piece-name">${esc(w.title)}</span>
        ${priceLine(parsePrice(w.price))}
      </button>`).join("")}</div>
    <nav class="rooms-next" aria-label="Other collections">${list.filter((x) => x !== c).map((x) => `<a href="works-collection.html?c=${encodeURIComponent(x.id)}">${esc(x.title)} →</a>`).join("")}</nav>`;

  main.querySelector(".pieces").addEventListener("click", (e) => {
    const b = e.target.closest("[data-piece]");
    if (b) open(+b.dataset.piece);
  });
}

// ------------------------------------------------------------ piece card
let card;
let piece = 0;
let shot = 0;

function open(n) {
  if (!card) {
    card = document.createElement("dialog");
    card.className = "piece-card";
    card.setAttribute("aria-labelledby", "piece-title");
    card.innerHTML = `
      <form method="dialog"><button class="close" aria-label="Close">×</button></form>
      <div class="pc-stage">
        <div class="pc-photo"></div>
        <button type="button" class="pc-arrow prev" data-step="-1" aria-label="Previous photo">‹</button>
        <button type="button" class="pc-arrow next" data-step="1" aria-label="Next photo">›</button>
        <div class="pc-thumbs"></div>
      </div>
      <div class="pc-text"></div>`;
    card.addEventListener("click", (e) => {
      if (e.target === card) return card.close();
      const step = e.target.closest("[data-step]");
      if (step) return show(shot + +step.dataset.step);
      const t = e.target.closest("[data-shot]");
      if (t) return show(+t.dataset.shot);
      const go = e.target.closest("[data-go]");
      if (go) { card.close(); open(piece + +go.dataset.go); return; }
      if (e.target.closest("[data-add]")) addToBasket();
    });
    card.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight") show(shot + 1);
      if (e.key === "ArrowLeft") show(shot - 1);
    });
    card.addEventListener("close", () => {
      card.querySelector(".pc-photo").innerHTML = "";
      history.replaceState(null, "", location.pathname + location.search);
    });
    document.body.append(card);
  }
  piece = (n + c.items.length) % c.items.length;
  const w = c.items[piece];
  const all = slides(w);
  card.classList.toggle("one", all.length < 2);
  card.querySelector(".pc-thumbs").innerHTML = all.length < 2 ? "" : all.map((s, i) =>
    `<button type="button" data-shot="${i}" aria-label="${s.clip ? "Clip" : "Photo"}, ${i + 1} of ${all.length}"><img src="${esc(s.image ?? s.poster ?? "")}" alt="" /></button>`).join("");
  text(w);
  show(0);
  if (!card.open) card.showModal();
  if (w.id) history.replaceState(null, "", `#${encodeURIComponent(w.id)}`);
}

function show(n) {
  const w = c.items[piece];
  const all = slides(w);
  shot = (n + all.length) % all.length;
  const s = all[shot];
  const stage = card.querySelector(".pc-photo");
  stage.innerHTML = "";
  if (s.clip) {
    const v = document.createElement("video");
    Object.assign(v, { src: s.clip, muted: true, loop: true, playsInline: true, autoplay: !reducedMotion, controls: true });
    if (s.poster) v.poster = s.poster;
    v.setAttribute("aria-label", w.alt ?? w.title);
    stage.append(v);
  } else {
    const img = document.createElement("img");
    img.src = s.image;
    img.alt = all.length > 1 ? `${w.alt ?? w.title} (photo ${shot + 1} of ${all.length})` : w.alt ?? w.title;
    stage.append(img);
  }
  card.querySelectorAll("[data-shot]").forEach((b, i) => b.setAttribute("aria-current", i === shot ? "true" : "false"));
}

const inBasket = (w) => basket.items().some((i) => i.code === code(w));
const code = (w) => `work/${c.id}/${w.id}`;

function text(w) {
  const p = parsePrice(w.price);
  const ask = (subject, words) => `<a class="btn ghost" href="mailto:${esc(ORDER_EMAIL)}?subject=${encodeURIComponent(`${subject}: ${w.title}`)}">${words}</a>`;
  const note = { available: "Ready to send. One of a kind.", commission: "Made for you, in your size and glaze.", sold: "A new one can be made to commission.", archive: "Kept by the studio." };
  const buttons = !p || p.status === "archive" ? ask("About", "Ask about this piece")
    : p.status === "available" ? `<button type="button" class="btn" data-add ${inBasket(w) ? "disabled" : ""}>${inBasket(w) ? "In your basket" : "Add to basket"}</button> ${ask("About", "Ask a question")}`
    : ask("Commission enquiry", "Ask about a commission");
  card.querySelector(".pc-text").innerHTML = `
    <p class="label">${esc(c.title)} · ${piece + 1} of ${c.items.length}</p>
    <h2 id="piece-title">${esc(w.title)}</h2>
    ${w.caption ? `<p class="pc-words${w.check ? " check" : ""}"${w.check ? ' title="Written by Claude: to be checked"' : ""}>${esc(w.caption)}</p>` : ""}
    ${p ? `<p class="pc-price"><span class="dot ${p.status}" aria-hidden="true"></span>${esc(p.label)}${p.amount ? ` <span class="pc-aud">AUD</span>` : ""}</p><p class="pc-note">${note[p.status]}</p>` : ""}
    <p class="pc-buttons">${buttons}</p>
    ${p?.status === "available" && inBasket(w) ? `<p class="pc-note"><a href="basket.html">Go to the basket →</a></p>` : ""}
    <p class="pc-step"><button type="button" class="link-btn" data-go="-1">← Previous piece</button><button type="button" class="link-btn" data-go="1">Next piece →</button></p>`;
}

function addToBasket() {
  const w = c.items[piece];
  const p = parsePrice(w.price);
  if (p?.status !== "available" || inBasket(w)) return;
  basket.add({
    code: code(w),
    title: w.title,
    thumb: thumbOf(w),
    specs: [`Works: ${c.title}`, ...(w.caption ? [w.caption] : [])],
    price: p.amount,
    unique: true,
  });
  text(w);
}

// a link straight to one piece (last, once everything above is set up)
if (c) {
  const at = c.items.findIndex((w) => w.id && w.id === decodeURIComponent(location.hash.slice(1)));
  if (at >= 0) open(at);
}
