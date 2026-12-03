import "./site.js";
import { basket } from "./basket.js";
import { PRICING, COPY, ORDER_EMAIL } from "./config.js";

const $ = (id) => document.getElementById(id);
const aud = (x) => "$" + x.toLocaleString("en-AU", { maximumFractionDigits: 0 });
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

$("variability-basket").textContent = COPY.variability;
$("shipping").textContent = COPY.shipping;
$("gst-note").textContent = PRICING.gstRegistered ? "Prices include GST." : "GST is not charged.";

function render(items) {
  $("basket-empty").hidden = items.length > 0;
  $("basket-full").hidden = items.length === 0;
  $("basket-items").innerHTML = items.map((i) => `
    <li class="basket-item" data-id="${esc(i.id)}">
      <img src="${esc(i.thumb || "")}" alt="" width="120" height="120" />
      <div class="bi-main">
        <div class="bi-title">${esc(i.title)}</div>
        <ul class="bi-specs">${i.specs.map((s) => `<li>${esc(s)}</li>`).join("")}</ul>
        <div class="bi-code">${esc(i.code)}</div>
      </div>
      <div class="bi-side">
        <div class="bi-price">${aud(i.price * i.qty)}</div>
        <div class="qty" role="group" aria-label="Quantity">
          <button type="button" data-act="dec" aria-label="One fewer">−</button>
          <span>${i.qty}</span>
          <button type="button" data-act="inc" aria-label="One more">+</button>
        </div>
        <button type="button" class="link-btn" data-act="remove">Remove</button>
      </div>
    </li>`).join("");
  $("subtotal").textContent = `${aud(basket.subtotal())} AUD`;
}
basket.subscribe(render);

$("basket-items").addEventListener("click", (e) => {
  const b = e.target.closest("button[data-act]");
  if (!b) return;
  const id = b.closest(".basket-item").dataset.id;
  const it = basket.items().find((i) => i.id === id);
  if (!it) return;
  if (b.dataset.act === "remove") basket.remove(id);
  else basket.setQty(id, it.qty + (b.dataset.act === "inc" ? 1 : -1));
});

function orderText() {
  const lines = ["A.T. 3D Earth order request", ""];
  basket.items().forEach((i, n) => {
    lines.push(`${n + 1}. ${i.title} × ${i.qty}  ${aud(i.price * i.qty)} AUD`);
    for (const s of i.specs) lines.push(`   ${s}`);
    lines.push(`   Design code: ${i.code}`, "");
  });
  lines.push(`Subtotal: ${aud(basket.subtotal())} AUD${PRICING.gstRegistered ? " incl. GST" : ""}, plus delivery`);
  lines.push("", "Name:", "Delivery address:", "Phone:");
  return lines.join("\n");
}

const dialog = $("order-dialog");
$("request").addEventListener("click", () => {
  const text = orderText();
  $("order-text").textContent = text;
  const mail = $("mail");
  mail.hidden = !ORDER_EMAIL;
  if (ORDER_EMAIL) mail.href = `mailto:${ORDER_EMAIL}?subject=${encodeURIComponent("Order request")}&body=${encodeURIComponent(text)}`;
  dialog.showModal();
});
$("copy").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(orderText());
    $("copy").textContent = "Copied";
  } catch {
    $("copy").textContent = "Select and copy above";
  }
  setTimeout(() => ($("copy").textContent = "Copy details"), 2000);
});
