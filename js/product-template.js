// Parts shared by every product page, added here once so each product gets
// them without its own copy:
//  - under the 3D preview, a note that the render is indicative
//  - in the price card, a box for the visitor's own requests, which goes into
//    the basket and the order email with the design (see js/basket.js)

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
