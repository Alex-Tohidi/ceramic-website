// The basket, kept in this browser (localStorage). Each item is one
// configured pendant: its design code, a small picture, the spec lines and
// the price quoted when it was added. Payment is not connected yet, so the
// basket ends in an order request sent by email.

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
    const same = items.find((i) => i.code === item.code && (i.request ?? "") === (request ?? ""));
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
  },
  remove(id) { items = items.filter((i) => i.id !== id); write(); },
  clear() { items = []; write(); },
  subscribe(fn) { listeners.add(fn); fn(items); return () => listeners.delete(fn); },
};

// keep several open tabs in step
window.addEventListener("storage", (e) => {
  if (e.key === KEY) { items = read(); for (const fn of listeners) fn(items); }
});
