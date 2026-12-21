import { PRODUCT_MEDIA } from "./media.js";

// The products: pieces anyone can order, each with its own configurator and
// price. One-of-a-kind art pieces made to commission go in data/works.js.
//
// The home page lists every product here, in this order. Each product page
// shows its own photographs and films (media) under the configurator.
// Paths are relative to the site root.
//
// Each entry:
//   id, name, href       the product page
//   tagline              one line on the home page card
//   soon                 true: shown as "coming soon", no link
//   status               optional short line on the card, e.g. "Not ready to order online yet"
//
// Photos and clips are NOT listed here: they are the files in
// media/products/<id>/ (see the README, "Changing photos"). The home page
// card uses cover.jpg from that folder, or else its first photo.

export const PRODUCTS = [
  {
    id: "mugs",
    name: "Mugs",
    href: "products/mugs.html",
    tagline: "A printed clay mug whose wall follows a sine wave. Set the width, height, wave and multiplier, then the clay and glaze.",
  },
  {
    id: "candle-holder",
    name: "Candle holder",
    href: "products/candle-holder.html",
    tagline: "Casts a beautiful light at night and keeps tea, coffee and food warm while you serve. Choose the pattern, size, wall shape, clay and glaze.",
    // the home page card picture (the product page keeps its own order)
    cover: "media/products/candle-holder/lit-flower.jpg",
    coverAlt: "Candle holder lit from inside, glowing through the flower pattern",
  },
  {
    id: "wall-pieces",
    name: "Wall pieces",
    href: "products/wall-pieces.html",
    tagline: "Openwork discs printed in clay and glazed by hand, made to hang on the wall. Choose the pattern, diameter, height, clay and glaze.",
    cover: "media/products/wall-pieces/alter-8-cover.jpg",
    coverAlt: "Alter 8, a green openwork wall hanger in front of its pattern drawn in light",
  },
  {
    id: "pendant-light-muqarnas",
    name: "Pendant light Muqarnas",
    href: "products/pendant-light-muqarnas.html",
    tagline: "A stepped Muqarnas shade, printed in porcelain or terracotta. Choose the profile, pattern, size, clay and glaze.",
  },
  {
    id: "babel-in-bloom",
    name: "Babel in Bloom",
    href: "products/babel-in-bloom.html",
    tagline: "A porcelain tower of stepped levels cut with arched openings, glazed like snow on a mountain. Choose the frequency, diameter, height, glaze and light.",
  },
  {
    id: "woven-vessel",
    name: "Woven vessel",
    href: "products/woven-vessel.html",
    tagline: "Two walls of clay, printed together and joined by crossing layers like a weave. Configurator to come.",
    status: "Not ready to order online yet",
    cta: "See it →",
  },
  {
    id: "frequency-flower",
    name: "Frequency Flower",
    href: "products/frequency-flower.html",
    tagline: "The pendant's frequency pattern as a hinged sheet. Choose 3 to 31 petals and watch gravity fold it, live.",
    cta: "Fold yours →",
    status: "Not ready to order online yet",
  },
];

// attach each product's photos and clips from its media folder
for (const p of PRODUCTS) {
  const m = PRODUCT_MEDIA[p.id];
  p.media = p.media ?? m?.items ?? [];
  p.cover = p.cover ?? m?.cover ?? null;
  p.coverAlt = p.coverAlt ?? p.name;
}
