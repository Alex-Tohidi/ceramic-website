import "./site.js";
import { basket } from "./basket.js";
import { PRICING, COPY, ORDER_EMAIL } from "./config.js";
import { loadFile, attachLine, kb } from "./attachments.js";

const $ = (id) => document.getElementById(id);
const aud = (x) => "$" + x.toLocaleString("en-AU", { maximumFractionDigits: 0 });
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

$("variability-basket").textContent = COPY.variability;
$("shipping").textContent = COPY.shipping;
$("gst-note").textContent = PRICING.gstRegistered ? "Prices include GST." : "GST is not charged.";

// Each piece opens back in its designer with the settings it was added with
// (js/basket-edit.js); changes there update this same line.
const editUrl = (i) => (i.href ? `${i.href}?edit=${encodeURIComponent(i.id)}` : "");

function render(items) {
  $("basket-empty").hidden = items.length > 0;
  $("basket-full").hidden = items.length === 0;
  $("basket-items").innerHTML = items.map((i) => {
    const edit = editUrl(i);
    const pic = `<img src="${esc(i.thumb || "")}" alt="" width="120" height="120" />`;
    return `
    <li class="basket-item" data-id="${esc(i.id)}">
      ${edit ? `<a class="bi-pic" href="${esc(edit)}" tabindex="-1" aria-hidden="true">${pic}</a>` : pic}
      <div class="bi-main">
        <div class="bi-title">${edit ? `<a href="${esc(edit)}" title="Open in the designer to check or change it">${esc(i.title)}</a>` : esc(i.title)}</div>
        <ul class="bi-specs">${i.specs.map((s) => `<li>${esc(s)}</li>`).join("")}</ul>
        ${i.attachments?.length ? `<ul class="sketch-list bi-sketches">${i.attachments.map((a) => `
          <li class="sketch-item" data-file="${esc(a.id)}">${a.type.startsWith("image/") ? `<img alt="Your sketch ${esc(a.name)}" />` : `<span class="sketch-tag">PDF</span>`}
            <span class="sketch-name">${esc(a.name)}</span><span class="sketch-size">${esc(kb(a.size))}</span></li>`).join("")}</ul>` : ""}
        <div class="bi-code">${esc(i.code)}</div>
      </div>
      <div class="bi-side">
        <div class="bi-price">${aud(i.price * i.qty)}</div>
        ${i.unique ? "" : `<div class="qty" role="group" aria-label="Quantity">
          <button type="button" data-act="dec" aria-label="One fewer">−</button>
          <span>${i.qty}</span>
          <button type="button" data-act="inc" aria-label="One more">+</button>
        </div>`}
        ${edit ? `<a class="link-btn" href="${esc(edit)}">Change</a>` : ""}
        <button type="button" class="link-btn" data-act="remove">Remove</button>
      </div>
    </li>`;
  }).join("");
  $("subtotal").textContent = `${aud(basket.subtotal())} AUD`;
  showThumbs();
}

// Sketch pictures, read back from where the basket keeps them.
const urls = new Map();
async function fileUrl(id) {
  if (!urls.has(id)) {
    const f = await loadFile(id);
    urls.set(id, f?.blob ? URL.createObjectURL(f.blob) : null);
  }
  return urls.get(id);
}
function showThumbs() {
  document.querySelectorAll("#basket-items .sketch-item[data-file] img").forEach(async (img) => {
    const url = await fileUrl(img.closest("[data-file]").dataset.file);
    if (url) img.src = url;
    else img.replaceWith(Object.assign(document.createElement("span"), { className: "sketch-tag", textContent: "—" }));
  });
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
    if (i.attachments?.length) lines.push(`   ${attachLine(i.attachments)}`);
    lines.push(`   Design code: ${i.code}`, "");
  });
  lines.push(`Subtotal: ${aud(basket.subtotal())} AUD${PRICING.gstRegistered ? " incl. GST" : ""}, plus delivery`);
  if (allFiles().length) lines.push("", "I have attached my sketches to this email.");
  lines.push("", "Name:", "Delivery address:", "Phone:");
  return lines.join("\n");
}

const allFiles = () => basket.items().flatMap((i) => i.attachments ?? []);

// In the order dialog: each sketch with a button to save it, as an email
// link cannot attach files itself.
async function showDialogFiles() {
  const files = allFiles();
  $("order-files").hidden = files.length === 0;
  $("order-file-list").replaceChildren(...await Promise.all(files.map(async (a) => {
    const li = document.createElement("li");
    li.className = "sketch-item";
    const name = document.createElement("span");
    name.className = "sketch-name";
    name.textContent = a.name;
    const size = document.createElement("span");
    size.className = "sketch-size";
    size.textContent = kb(a.size);
    li.append(name, size);
    const url = await fileUrl(a.id);
    if (url) {
      const save = document.createElement("a");
      save.className = "link-btn";
      save.href = url;
      save.download = a.name;
      save.textContent = "Save";
      save.setAttribute("aria-label", `Save ${a.name}`);
      li.append(save);
    } else {
      const gone = document.createElement("span");
      gone.className = "sketch-size";
      gone.textContent = "not found here: attach your own copy";
      li.append(gone);
    }
    return li;
  })));
}

const dialog = $("order-dialog");
$("request").addEventListener("click", () => {
  const text = orderText();
  $("order-text").textContent = text;
  const mail = $("mail");
  mail.hidden = !ORDER_EMAIL;
  if (ORDER_EMAIL) mail.href = `mailto:${ORDER_EMAIL}?subject=${encodeURIComponent("Order request")}&body=${encodeURIComponent(text)}`;
  showDialogFiles();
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
