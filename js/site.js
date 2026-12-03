// Shared by every page: basket count in the header, the faded lattice
// background.

import { basket } from "./basket.js";
import { mountBackground } from "./background.js";

const TINT_KEY = "mogharnas-tint";

function store(key, value) {
  try {
    if (value === undefined) return localStorage.getItem(key);
    localStorage.setItem(key, value);
  } catch { /* private mode */ }
  return null;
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

