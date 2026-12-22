// Babel in Bloom: a porcelain tower, printed level by level, assembled, cut
// with arched openings and spray-glazed like snow on a mountain.
// Everything here comes from the Babel in Bloom commission quote
// (November 2026). All money is AUD, excluding GST.

export const BABEL_LIMITS = {
  // the frequency is the number of circles in the plan and the number of
  // levels in the tower
  frequency: { min: 5, max: 11, default: 8 },
  // base diameter; the quote is for 37 cm
  diameterMm: { min: 200, max: 370, step: 10, default: 370 },
  // Height, base included. The default and the least is the golden ratio
  // times the diameter; the visitor can make it taller, up to 1.2 m.
  height: { minPerDiameter: (1 + Math.sqrt(5)) / 2, maxMm: 1200, step: 10 },
  // solid base under the tower, no openings
  baseHeightMm: 100,
  // the size the quote was for: 37 cm across, 110 cm tall
  quotedDiameterMm: 370,
  quotedHeightMm: 1100,
};

// Five sprayed glazes, strongest at the base and fading to a white summit.
export const BABEL_GLAZES = [
  { id: "green", name: "Green", note: "Copper oxide", color: "#2f8a5e", surcharge: 0 },
  { id: "brown", name: "Brown", note: "Iron oxide", color: "#7a4422", surcharge: 0 },
  { id: "blue", name: "Blue", note: "Cobalt", color: "#2a46b8", surcharge: 200 },
  { id: "black", name: "Black", note: "Manganese", color: "#1d1c1f", surcharge: 0 },
  { id: "white", name: "White", note: "White glaze", color: "#f2f0ea", surcharge: 0 },
];

// The light sits on the floor under the tower and shines up through it, out
// of the arched openings. Not part of the original quote: the price here is
// the round LED ceiling light (as close to the base diameter as possible)
// plus fitting it. Change it once you have settled on a light.
export const BABEL_LIGHTS = [
  { id: "none", name: "No light", note: "The tower on its own", amount: 0 },
  { id: "round-led", name: "Round LED in the base", note: "Shines up the tower, out of every arch and cell. Not dimmable.", amount: 120 },
];

export const BABEL_PRICING = {
  dayRate: 300, // all work is charged at $300 per day
  // The three quoted options, at the full 37 cm size. Other frequencies are
  // read off straight lines through these points (and extended past them).
  // clay in $, the rest in days of work.
  quoted: {
    8: { clay: 250, printDays: 4, assemblyDays: 2, openingDays: 1.5 },
    10: { clay: 315, printDays: 4.5, assemblyDays: 2.5, openingDays: 2 },
    13: { clay: 315, printDays: 5.5, assemblyDays: 3, openingDays: 3 },
  },
  clayBag: 63, // one bag of porcelain clay, for the detail line
  glazeMaterials: 400,
  sprayDays: 1,
  bisqueFiring: 300, // with delivery to the kiln
  glazeFiring: 500, // a 37 cm tower fills the whole kiln
  // Other sizes: clay, printing, glaze and kiln space go with the surface
  // (diameter × height), assembly, openings and spraying with a linear size.
  // A small tower still takes a share of a kiln load and a minimum of work.
  minKilnShare: 0.4,
  minDays: 0.5,
  // Studio price (owner, December 2026): the quote build-up above came out
  // too high, so every tower is marked down along a straight line through
  // these two set prices. They are for the tower alone; the page adds the
  // LED light ($120) on top, so with the default green glaze it shows $1,225
  // for the smallest standard tower and $3,065 for the largest (both 20% off
  // the tower since 22 December 2026; were $1,500 and $3,800). The blue
  // glaze surcharge and the light are not marked down.
  setPrices: [
    { frequency: 5, diameterMm: 370, heightMm: 600, tower: 1105 }, // was 1380, less 20%
    { frequency: 11, diameterMm: 370, heightMm: 1200, tower: 2945 }, // was 3680, less 20%
  ],
  gstRegistered: false,
  gstRate: 0.1,
};

export const BABEL_COPY = {
  variability:
    "Each tower is printed, assembled, cut and glazed by hand, and the sprayed glaze moves in the kiln. Yours will differ slightly from this preview.",
  timeline: "About six weeks from order to delivery: printing, drying together, assembly, cutting the openings, bisque firing, glazing and the glaze firing.",
  shipping: "Made in Sydney. Delivery is quoted separately. The tower sits directly on the floor for stability.",
};
