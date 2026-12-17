// Parts shared by every product page, added here once so each product gets
// them without its own copy:
//  - under the 3D preview, a note that the render is indicative (under the
//    price card on a phone, where the 3D view is pinned)
//  - in the price card, a box for the visitor's own requests, which goes into
//    the basket and the order email with the design (see js/basket.js)
//  - on every product page, a line inviting custom sizes and designs

import { ORDER_EMAIL } from "./config.js";

const CUSTOM_NOTE = "For a custom size or design, contact us.";

const RENDER_NOTE =
  "The render is indicative only. Each piece is made by hand, so the finished ceramic will vary in colour, glaze and form.";

const viewer = document.getElementById("viewer");
if (viewer && !document.getElementById("render-note")) {
  const p = document.createElement("p");
  p.className = "render-note";
  p.id = "render-note";
  p.textContent = RENDER_NOTE;
  viewer.after(p);
}

// On a phone the 3D view is pinned at the top of the screen, so the note moves
// out of it, to just under the price card, and the view gets the room. On a
// wider screen it goes back under the view.
const note = document.getElementById("render-note");
const pinned = window.matchMedia("(max-width: 900px), (orientation: landscape) and (max-height: 560px)");
function placeNote() {
  const priceCard = document.querySelector(".price-card");
  if (!note || !viewer) return;
  if (pinned.matches && priceCard) priceCard.after(note);
  else viewer.after(note);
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
    <p class="small">Sent with your order request. We will reply before anything is made.</p>`;
  card.prepend(box);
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
