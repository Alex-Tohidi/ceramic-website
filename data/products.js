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
//   cover                picture for the home page card (a photograph)
//   from                 optional "from" price for the card, in AUD
//   soon                 true: shown as "coming soon", no link
//   media                photographs and films of the real piece, newest
//                        first, same format as data/works.js:
//     { kind: "photo", image, title, caption, alt }
//     { kind: "clip", clip, poster, title, caption }  silent loop, ~7 s, under 4 MB
//     { kind: "video", video: "https://youtu.be/...", title }
//   Leave out the file (image / clip / video) to show a placeholder.

export const PRODUCTS = [
  {
    id: "muqarnas",
    name: "Muqarnas pendant light",
    href: "products/muqarnas-pendant-light.html",
    tagline: "A stepped Muqarnas shade, printed in porcelain or terracotta. Choose the profile, pattern, size, clay and glaze.",
    cover: "media/products/muqarnas/lit-from-below.jpg",
    coverAlt: "A Muqarnas pendant light seen from below, lit, the stepped cells glowing around the bulb",
    media: [
      { kind: "clip", clip: "media/products/muqarnas/lit-from-below.mp4", poster: "media/products/muqarnas/lit-from-below.jpg", title: "Lit from below", caption: "Glazed porcelain, the cells catching the light", alt: "Walking under a lit Muqarnas pendant, looking up into it" },
      { kind: "clip", clip: "media/products/muqarnas/printing.mp4", poster: "media/products/muqarnas/printing.jpg", title: "Printing the shade", caption: "Clay printer, layer by layer", alt: "The clay printer building the stepped cells of a pendant" },
      { kind: "photo", title: "Finished pendant, by day", caption: "Photograph to come" },
      { kind: "photo", title: "Glaze colours", caption: "Photograph to come" },
    ],
  },
  {
    id: "babel-in-bloom",
    name: "Babel in Bloom",
    href: "products/babel-in-bloom.html",
    tagline: "A porcelain tower of stepped levels cut with arched openings, glazed like snow on a mountain. Choose the frequency, diameter, height, glaze and light.",
    cover: "media/products/babel-in-bloom/babel-in-bloom-tower.jpg",
    coverAlt: "Babel in Bloom, a white porcelain tower of stepped levels with arched openings",
    media: [
      { kind: "photo", image: "media/products/babel-in-bloom/babel-in-bloom-tower.jpg", title: "Babel in Bloom", caption: "Porcelain, printed level by level, assembled and cut by hand", alt: "A white porcelain tower of stepped levels with arched openings, on a dark background" },
      { kind: "photo", image: "media/products/babel-in-bloom/babel-in-bloom-from-above.jpg", title: "From above", caption: "The plan: circles of the torus, one per level", alt: "The tower seen from above, its levels forming a flower of overlapping circles" },
      { kind: "photo", image: "media/products/babel-in-bloom/babel-in-bloom-lit.jpg", title: "Lit from inside", caption: "The light in the base glows through every arch", alt: "The porcelain tower by a window, warm light shining out through its arched openings" },
      { kind: "clip", clip: "media/products/babel-in-bloom/openings.mp4", poster: "media/products/babel-in-bloom/openings.jpg", title: "The openings", caption: "Arches cut by hand through the printed walls", alt: "Close up along the tower, showing the arched openings cut through the clay walls" },
    ],
  },
  { id: "product-3", name: "Next product", soon: true, tagline: "Coming soon." },
];
