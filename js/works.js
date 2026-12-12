// Renders WORKS (data/works.js), or a product's photographs and films
// (data/products.js), into a grid. Used on the Works page, the home page and
// under each product's configurator.
//  - photos open larger in a viewer
//  - clips are silent loops that play only while on screen (and not at all
//    when the visitor asks for reduced motion)
//  - YouTube / Vimeo videos load only when clicked, so the page stays fast
//    and nothing is sent to those sites until then

import { WORKS } from "../data/works.js";

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const LABEL = { photo: "Photograph to come", clip: "Clip to come", video: "Film to come" };
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** { provider, id } from a YouTube or Vimeo link, or null. */
export function parseVideo(url) {
  if (!url) return null;
  let m = url.match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/))([\w-]{11})/);
  if (m) return { provider: "youtube", id: m[1] };
  m = url.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  if (m) return { provider: "vimeo", id: m[1] };
  return null;
}
function embedUrl(v) {
  return v.provider === "youtube"
    ? `https://www.youtube-nocookie.com/embed/${v.id}?autoplay=1&rel=0`
    : `https://player.vimeo.com/video/${v.id}?autoplay=1&dnt=1`;
}

function media(w, base) {
  const src = (p) => (p && !/^https?:/.test(p) ? base + p : p);
  if (w.kind === "photo" && w.image) {
    return `<button type="button" class="work-media" data-zoom="${esc(src(w.image))}" aria-label="View larger: ${esc(w.title)}">
      <img src="${esc(src(w.image))}" alt="${esc(w.alt ?? w.title)}" loading="lazy" /></button>`;
  }
  if (w.kind === "clip" && w.clip) {
    return `<button type="button" class="work-media" data-zoom-clip="${esc(src(w.clip))}" ${w.poster ? `data-poster="${esc(src(w.poster))}"` : ""} aria-label="View larger: ${esc(w.title)}">
      <video muted loop playsinline preload="none" ${w.poster ? `poster="${esc(src(w.poster))}"` : ""}
      aria-label="${esc(w.alt ?? w.title)}"><source src="${esc(src(w.clip))}" type="video/mp4" /></video>
      <span class="badge">Clip</span></button>`;
  }
  const v = w.kind === "video" && parseVideo(w.video);
  if (v) {
    const poster = w.poster ? src(w.poster) : v.provider === "youtube" ? `https://i.ytimg.com/vi/${v.id}/hqdefault.jpg` : "";
    return `<button type="button" class="work-media play" data-embed="${esc(embedUrl(v))}" aria-label="Play film: ${esc(w.title)}">
      ${poster ? `<img src="${esc(poster)}" alt="" loading="lazy" onerror="this.remove()" />` : ""}<span class="play-icon" aria-hidden="true"></span></button>`;
  }
  return `<div class="work-media photo-slot"><span>${LABEL[w.kind] ?? LABEL.photo}</span></div>`;
}

export function renderWorks(el, { limit = Infinity, base = "", items: list = WORKS, grid = limit === Infinity } = {}) {
  const items = list.slice(0, limit);
  el.innerHTML = items.map((w, i) => `
    <figure class="work ${w.size && grid ? `work-${w.size}` : ""} ${w.lead ? "work-lead" : ""} kind-${w.kind}">
      ${media(w, base)}
      <figcaption><span class="label">${String(i + 1).padStart(2, "0")}</span> ${esc(w.title)}${w.year ? `, ${esc(w.year)}` : ""}
        ${w.caption ? `<span class="work-caption${w.check ? " check" : ""}"${w.check ? ' title="Written by Claude: to be checked"' : ""}>${esc(w.caption)}</span>` : ""}</figcaption>
    </figure>`).join("");

  // clips: play while visible
  const clips = el.querySelectorAll("video");
  if (!reducedMotion && "IntersectionObserver" in window) {
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.isIntersecting) e.target.play().catch(() => {});
        else e.target.pause();
      }
    }, { threshold: 0.4 });
    clips.forEach((v) => io.observe(v));
  } else {
    clips.forEach((v) => { v.controls = true; v.preload = "metadata"; });
  }

  el.addEventListener("click", (e) => {
    const play = e.target.closest("[data-embed]");
    if (play) {
      const frame = document.createElement("iframe");
      frame.src = play.dataset.embed;
      frame.title = play.getAttribute("aria-label");
      frame.allow = "autoplay; fullscreen; picture-in-picture";
      frame.allowFullscreen = true;
      const box = document.createElement("div");
      box.className = "work-media embed";
      box.append(frame);
      play.replaceWith(box);
      return;
    }
    const zoom = e.target.closest("[data-zoom]");
    if (zoom) openViewer({ image: zoom.dataset.zoom, alt: zoom.querySelector("img")?.alt ?? "" });
    const clip = e.target.closest("[data-zoom-clip]");
    if (clip) openViewer({ clip: clip.dataset.zoomClip, poster: clip.dataset.poster, alt: clip.getAttribute("aria-label") });
  });
}

// One viewer for photos and clips: every piece opens in the same frame,
// fitted whole (never cropped), whatever its shape.
let viewer;
function openViewer({ image, clip, poster, alt = "" }) {
  if (!viewer) {
    viewer = document.createElement("dialog");
    viewer.className = "work-viewer";
    viewer.innerHTML = `<form method="dialog"><button class="close" aria-label="Close">×</button></form><div class="stage"></div>`;
    viewer.addEventListener("click", (e) => { if (e.target === viewer || e.target.classList.contains("stage")) viewer.close(); });
    viewer.addEventListener("close", () => { viewer.querySelector(".stage").innerHTML = ""; });
    document.body.append(viewer);
  }
  const stage = viewer.querySelector(".stage");
  stage.innerHTML = "";
  if (clip) {
    const v = document.createElement("video");
    Object.assign(v, { src: clip, muted: true, loop: true, playsInline: true, autoplay: !reducedMotion, controls: true });
    if (poster) v.poster = poster;
    v.setAttribute("aria-label", alt);
    stage.append(v);
  } else {
    const img = document.createElement("img");
    img.src = image;
    img.alt = alt;
    stage.append(img);
  }
  viewer.showModal();
}
