// The basket, kept in this browser (localStorage). Each item is one
// configured pendant: its design code, a small picture, the spec lines and
// the price quoted when it was added. Payment is not connected yet, so the
// basket ends in an order request sent by email.

import { pending, storeFile, prune } from "./attachments.js";

const KEY = "muqarnas-basket-v1";
const listeners = new Set();

function read() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}
let items = read();

function write() {
  try {
    localStorage.setItem(KEY, JSON.stringify(items));
  } catch {
    // storage full or blocked: the basket still works for this page view
  }
  for (const fn of listeners) fn(items);
}

export const basket = {
  items: () => items,
  count: () => items.reduce((s, i) => s + i.qty, 0),
  subtotal: () => items.reduce((s, i) => s + i.qty * i.price, 0),
  add(item) {
    // the product page's request box (js/product-template.js), if filled in
    const request = document.getElementById("special-request")?.value.trim().slice(0, 1000);
    if (request) item = { ...item, request, specs: [...item.specs, `Your request: ${request}`] };
    // sketches attached there (js/attachments.js): the files go to IndexedDB,
    // the basket keeps their names
    const files = pending.list();
    if (files.length) {
      files.forEach(storeFile);
      item = { ...item, attachments: pending.meta() };
    }
    const key = (i) => `${i.code}|${i.request ?? ""}|${(i.attachments ?? []).map((a) => a.id).join(",")}`;
    const same = items.find((i) => key(i) === key(item));
    if (same) same.qty += 1;
    else items.push({ ...item, id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, qty: 1 });
    write();
  },
  setQty(id, qty) {
    const it = items.find((i) => i.id === id);
    if (!it) return;
    if (qty <= 0) items = items.filter((i) => i.id !== id);
    else it.qty = Math.min(qty, 20);
    write();
    if (qty <= 0) tidy();
  },
  remove(id) { items = items.filter((i) => i.id !== id); write(); tidy(); },
  clear() { items = []; write(); tidy(); },
  subscribe(fn) { listeners.add(fn); fn(items); return () => listeners.delete(fn); },
};

// Forgets stored sketches that no basket item uses any more. Not on a product
// page, where the visitor may still be choosing.
function tidy() {
  if (pending.list().length) return;
  prune(items.flatMap((i) => (i.attachments ?? []).map((a) => a.id)));
}

// keep several open tabs in step
window.addEventListener("storage", (e) => {
  if (e.key === KEY) { items = read(); for (const fn of listeners) fn(items); }
});
