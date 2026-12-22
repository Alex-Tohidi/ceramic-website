// Parts shared by every product page, added here once so each product gets
// them without its own copy:
//  - under the 3D preview, a note that the render is indicative (under the
//    price card on a phone, where the 3D view is pinned)
//  - in the price card, a box for the visitor's own requests, which goes into
//    the basket and the order email with the design (see js/basket.js), with
//    room to attach a sketch or drawing (see js/attachments.js)
//  - on every product page, a line inviting custom sizes and designs

import { ORDER_EMAIL } from "./config.js";
import { pending, prepare, ACCEPT, LIMITS, kb } from "./attachments.js";

const CUSTOM_NOTE = "For a custom size or design, contact us.";

const RENDER_NOTE =
  "The render is indicative only. Each piece is made by hand, so the finished ceramic will vary in colour, glaze and form.";

const viewer = document.getElementById("viewer");
// the note goes under the view, or under the controls kept right below it
// (the Frequency Flower's "Drop again")
const under = () => viewer.parentElement.querySelector(":scope > .ff-play") || viewer;
if (viewer && !document.getElementById("render-note")) {
  const p = document.createElement("p");
  p.className = "render-note";
  p.id = "render-note";
  p.textContent = RENDER_NOTE;
  under().after(p);
}

// On a phone the 3D view is pinned at the top of the screen, so the note moves
// out of it, to just under the price card, and the view gets the room. On a
// wider screen it goes back under the view.
const note = document.getElementById("render-note");
const pinned = window.matchMedia("(max-width: 900px), (orientation: landscape) and (max-height: 560px)");
function placeNote() {
  const priceCard = document.querySelector(".price-card, .ff-card");
  if (!note || !viewer) return;
  if (pinned.matches && priceCard) priceCard.after(note);
  else under().after(note);
}
placeNote();
pinned.addEventListener("change", placeNote);

const card = document.querySelector(".price-card");
if (card && !document.getElementById("special-request")) {
  const box = document.createElement("div");
  box.className = "request-box";
  box.innerHTML = `
    <label for="special-request">Your requests <span class="optional">optional</span></label>
    <textarea id="special-request" rows="3" maxlength="1000"
      placeholder="Anything else for this piece: a colour you have in mind, a size or a date you need it by…"></textarea>
    <div class="sketch-attach">
      <input type="file" id="sketch-file" accept="${ACCEPT}" multiple hidden />
      <button type="button" class="sketch-pick" id="sketch-pick" aria-describedby="sketch-hint">
        <span class="sketch-plus" aria-hidden="true">+</span> Attach a sketch or drawing
      </button>
      <p class="small" id="sketch-hint">For a special shape, size or glaze. JPG, PNG or PDF, up to ${LIMITS.maxFiles} files. Photos are made smaller here; a PDF must be under ${kb(LIMITS.pdfBytes)}.</p>
      <ul class="sketch-list" id="sketch-list" aria-live="polite"></ul>
      <p class="sketch-error" id="sketch-error" role="alert" hidden></p>
    </div>
    <p class="small">Sent with your order request. We will look at it and reply before anything is made.</p>`;
  card.prepend(box);
  setUpSketches(box);
}

function setUpSketches(box) {
  const input = box.querySelector("#sketch-file");
  const pick = box.querySelector("#sketch-pick");
  const list = box.querySelector("#sketch-list");
  const error = box.querySelector("#sketch-error");
  const urls = new Map();
  const showError = (msg) => { error.textContent = msg; error.hidden = !msg; };

  pick.addEventListener("click", () => input.click());
  input.addEventListener("change", async () => {
    const files = [...input.files];
    input.value = "";
    showError("");
    const messages = [];
    for (const file of files) {
      if (pending.list().length >= LIMITS.maxFiles) {
        messages.push(`Up to ${LIMITS.maxFiles} files for each piece. For more, send them by email.`);
        break;
      }
      try {
        pending.add(await prepare(file));
      } catch (e) {
        messages.push(e.message);
      }
    }
    showError(messages.join(" "));
  });

  list.addEventListener("click", (e) => {
    const b = e.target.closest("button[data-remove]");
    if (b) pending.remove(b.dataset.remove);
  });

  pending.subscribe((files) => {
    for (const [id, url] of urls) if (!files.some((f) => f.id === id)) { URL.revokeObjectURL(url); urls.delete(id); }
    list.replaceChildren(...files.map((f) => {
      const li = document.createElement("li");
      li.className = "sketch-item";
      if (f.type.startsWith("image/")) {
        if (!urls.has(f.id)) urls.set(f.id, URL.createObjectURL(f.blob));
        const img = document.createElement("img");
        img.src = urls.get(f.id);
        img.alt = `Your sketch ${f.name}`;
        li.append(img);
      } else {
        const tag = document.createElement("span");
        tag.className = "sketch-tag";
        tag.textContent = "PDF";
        li.append(tag);
      }
      const name = document.createElement("span");
      name.className = "sketch-name";
      name.textContent = f.name;
      const size = document.createElement("span");
      size.className = "sketch-size";
      size.textContent = kb(f.size);
      const rm = document.createElement("button");
      rm.type = "button";
      rm.className = "link-btn";
      rm.dataset.remove = f.id;
      rm.textContent = "Remove";
      rm.setAttribute("aria-label", `Remove ${f.name}`);
      li.append(name, size, rm);
      return li;
    }));
    pick.hidden = files.length >= LIMITS.maxFiles;
  });
}

// For a custom size or design, contact us: under the price, or under the
// introduction on a page without a configurator.
if (!document.getElementById("custom-note")) {
  const name = document.querySelector("h1")?.textContent.trim() ?? "";
  const p = document.createElement("p");
  p.className = "custom-note";
  p.id = "custom-note";
  const subject = encodeURIComponent(`Custom ${name}`.trim());
  const link = ORDER_EMAIL ? `<a href="mailto:${ORDER_EMAIL}?subject=${subject}">contact us</a>` : "contact us";
  p.innerHTML = CUSTOM_NOTE.replace("contact us", link);
  const anchor = document.querySelector(".price-card .price-row") ?? document.querySelector(".product-intro .section-head");
  if (anchor) anchor.after(p);
}
