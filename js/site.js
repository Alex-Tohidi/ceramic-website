// Shared by every page: basket count in the header, the faded lattice
// background, and (for now) the look picker used to compare the three
// design directions.

import { basket } from "./basket.js";
import { mountBackground } from "./background.js";

const LOOKS = [
  { id: "studio", name: "Studio" },
  { id: "stoneware", name: "Stoneware" },
  { id: "kiln", name: "Kiln" },
];
const LOOK_KEY = "mogharnas-look";
const TINT_KEY = "mogharnas-tint";

function store(key, value) {
  try {
    if (value === undefined) return localStorage.getItem(key);
    localStorage.setItem(key, value);
  } catch { /* private mode */ }
  return null;
}

// --- look -----------------------------------------------------------------
const params = new URLSearchParams(location.search);
const initialLook = params.get("look") || store(LOOK_KEY) || "studio";
export function setLook(id) {
  if (!LOOKS.some((l) => l.id === id)) id = "studio";
  document.documentElement.dataset.look = id;
  store(LOOK_KEY, id);
  for (const b of document.querySelectorAll("[data-look-btn]")) b.setAttribute("aria-pressed", String(b.dataset.lookBtn === id));
  window.dispatchEvent(new CustomEvent("lookchange", { detail: id }));
}

function mountLookPicker() {
  const el = document.createElement("div");
  el.className = "look-picker";
  el.innerHTML = `<span>Design direction</span>${LOOKS.map((l) => `<button type="button" data-look-btn="${l.id}">${l.name}</button>`).join("")}`;
  document.body.append(el);
  el.addEventListener("click", (e) => {
    const b = e.target.closest("[data-look-btn]");
    if (b) setLook(b.dataset.lookBtn);
  });
}

// --- background -----------------------------------------------------------
const setTint = mountBackground(32);
export function setBackgroundTint(hex) {
  setTint(hex);
  store(TINT_KEY, hex);
}
setTint(store(TINT_KEY) || "#2b8a84");

// --- header basket count --------------------------------------------------
basket.subscribe(() => {
  const n = basket.count();
  for (const el of document.querySelectorAll("[data-basket-count]")) {
    el.textContent = n ? `(${n})` : "";
  }
});

// footer year
for (const el of document.querySelectorAll("[data-year]")) el.textContent = new Date().getFullYear();

mountLookPicker();
setLook(initialLook);
