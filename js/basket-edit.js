// Opening a basket item again in its designer, to check or change it.
//
// The basket links each item to its product page with ?edit=<item id>
// (js/basket-page.js). There the designer starts from that item's saved
// settings, its button reads "Update basket item" and changes that same
// basket line, so nobody orders two by mistake. "Add as a new item" puts the
// design in as another line instead, and the page then works as usual.

import { basket } from "./basket.js";

let editId = new URLSearchParams(location.search).get("edit");
let asNew = false;
const addedText = document.getElementById("added")?.innerHTML ?? "";

// The page a basket item came from, without folder or ".html", so the
// designer only opens items of its own kind.
const pageOf = (href) => String(href ?? "").split(/[?#]/)[0].split("/").pop().replace(/\.html$/, "");
const thisPage = pageOf(location.pathname);

/** The basket item this page was opened to change, or null. */
export function editingItem() {
  if (!editId) return null;
  const it = basket.items().find((i) => i.id === editId);
  return it && pageOf(it.href) === thisPage ? it : null;
}

/**
 * The settings to start the designer from: the item's own saved settings,
 * or, for an item put in the basket before settings were kept, read back
 * from its design code by fromCode. Null when not editing.
 */
export function startSettings(product, fromCode) {
  const it = editingItem();
  if (!it) return null;
  if (it.settings?.product === product) return it.settings;
  try {
    return fromCode?.(String(it.code)) ?? null;
  } catch {
    return null;
  }
}

/** A saved number kept inside its slider's range, or the fallback. */
export function within(v, range, fallback) {
  v = Number(v);
  if (!Number.isFinite(v)) return fallback;
  return Math.min(range.max, Math.max(range.min, v));
}

/** The option with this id, or the fallback. */
export const byId = (list, id, fallback) => list.find((x) => x.id === id) ?? fallback;

/** Puts a design in the basket: into the line being changed, or as a new line. */
export function saveToBasket(item) {
  const it = !asNew && editingItem();
  if (it) basket.update(it.id, item);
  else basket.add(item);
  const el = document.getElementById("added");
  if (el) el.innerHTML = it ? `Basket item updated. <a href="../basket.html">View basket</a>` : addedText;
  return it ? "updated" : "added";
}

/** Shows that this page is changing a basket item. Call once the designer is set up. */
export function setUpEdit() {
  const add = document.getElementById("add");
  const it = editingItem();
  if (!add || !it || add.dataset.order === "email") return;
  const label = add.textContent;
  add.textContent = "Update basket item";

  const note = document.createElement("div");
  note.className = "edit-note";
  note.id = "edit-note";
  const n = it.attachments?.length ?? 0;
  note.innerHTML = `<p>You are changing a piece in your basket${it.qty > 1 ? ` (${it.qty} of this design)` : ""}. Your changes update that line.${n ? ` Its ${n === 1 ? "sketch stays" : `${n} sketches stay`} with it.` : ""}</p>
    <p><button type="button" class="link-btn" id="add-new">Add as a new item instead</button> <span aria-hidden="true">·</span> <a href="../basket.html">Back to basket</a></p>`;
  (document.querySelector(".price-card .price-row") ?? add).after(note);

  document.getElementById("add-new").addEventListener("click", () => {
    asNew = true;
    add.click();
    asNew = false;
    // the page now designs a new piece, as when opened from the shop
    editId = null;
    const url = new URL(location.href);
    url.searchParams.delete("edit");
    history.replaceState(history.state, "", url);
    add.textContent = label;
    note.remove();
  });

  // The request box is added by js/product-template.js, after this script.
  const fill = () => {
    const box = document.getElementById("special-request");
    if (box && !box.value) box.value = it.request ?? "";
  };
  if (document.getElementById("special-request")) fill();
  else document.addEventListener("DOMContentLoaded", fill, { once: true });
}
