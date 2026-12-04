// Photographs and films of a product, under its configurator. The product
// is named by data-product on the container; its media list is in
// data/products.js.

import { PRODUCTS } from "../data/products.js";
import { renderWorks } from "./works.js";

for (const el of document.querySelectorAll("[data-product]")) {
  const product = PRODUCTS.find((p) => p.id === el.dataset.product);
  if (product?.media?.length) renderWorks(el, { items: product.media, base: "../", grid: false });
  else el.closest("section")?.remove();
}
