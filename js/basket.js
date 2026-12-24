// The basket, kept in this browser (localStorage). Each item is one
// configured piece: its design code, a small picture, the spec lines, the
// price quoted when it was added, and its settings, so its designer can open
// it again (js/basket-edit.js). Payment is not connected yet, so the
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

// Lines with the same design, request and sketches are one line.
const key = (i) => `${i.code}|${i.request ?? ""}|${(i.attachments ?? []).map((a) => a.id).join(",")}`;

// The product page's request box (js/product-template.js), if filled in.
// The item's own settings keep the design; the request rides along.
function withRequest(item) {
  const box = document.getElementById("special-request");
  const request = box ? box.value.trim().slice(0, 1000) : "";
  const { request: _, ...rest } = item;
  return request ? { ...rest, request, specs: [...item.specs, `Your request: ${request}`] } : rest;
}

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
    item = withRequest(item);
    // sketches attached there (js/attachments.js): the files go to IndexedDB,
    // the basket keeps their names
    const files = pending.list();
    if (files.length) {
      files.forEach(storeFile);
      item = { ...item, attachments: pending.meta() };
    }
    const same = items.find((i) => key(i) === key(item));
    // a one-of-a-kind piece (unique: true) can only be in the basket once
    if (same) same.qty = same.unique ? 1 : same.qty + 1;
    else items.push({ ...item, id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, qty: 1 });
    write();
  },
  // Replaces one line with a changed design, from a designer opened on that
  // line (js/basket-edit.js). Its quantity stays, and so do the sketches it
  // already had, with any new ones added. If the line has gone (removed in
  // another tab), the design goes in as a new line instead.
  update(id, item) {
    const n = items.findIndex((i) => i.id === id);
    if (n < 0) { this.add(item); return; }
    const old = items[n];
    item = withRequest(item);
    const files = pending.list();
    files.forEach(storeFile);
    const attachments = [...(old.attachments ?? [])];
    for (const f of pending.meta()) if (!attachments.some((a) => a.id === f.id)) attachments.push(f);
    const next = { ...item, id: old.id, qty: old.qty };
    if (attachments.length) next.attachments = attachments;
    items[n] = next;
    // now the same as another line: one line, quantities added
    const twin = items.find((i) => i !== next && key(i) === key(next));
    if (twin) {
      next.qty = Math.min(next.qty + twin.qty, 20);
      items = items.filter((i) => i !== twin);
    }
    write();
  },
  setQty(id, qty) {
    const it = items.find((i) => i.id === id);
    if (!it) return;
    if (qty <= 0) items = items.filter((i) => i.id !== id);
    else it.qty = it.unique ? 1 : Math.min(qty, 20);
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
