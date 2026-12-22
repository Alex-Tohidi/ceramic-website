// Wall pieces: the Kheper torus loops printed as an openwork disc to hang on
// the wall. Clays, glazes and the price rules are the pendant's
// (js/config.js), with the candle holder's hand work and margin; only what
// is different for a wall piece lives here. All money is AUD, excluding GST.

import { CLAYS, GLAZES } from "./config.js";
import { CANDLE_PRICING } from "./candle-config.js";

export { CLAYS, GLAZES };

export const WALL_LIMITS = {
  // number of loops in the pattern (the Kheper torus frequency). Smaller
  // pieces stop lower, so the face never closes up (see maxFrequency in
  // js/wall-geometry.js and minOpenShare below).
  frequency: { min: 4, max: 17, default: 8 },
  // across the outside of the rim
  diameterMm: { min: 150, max: 350, step: 5, default: 250 },
  // height: from the wall to the glazed front, the height of the print.
  // Never under 1.5 cm: the depth of the candle holder's face, the least
  // that hangs without flexing and shows the pattern's shadows.
  thicknessMm: { min: 15, max: 50, step: 1, default: 25 },
};

// The highest frequency at each diameter, from 15 cm in 5 mm steps: the
// most loops that keep minOpenShare of the face open. Worked out by
// maxFrequency() in js/wall-geometry.js; tests/wall.test.mjs checks that this
// list still matches it, so after changing the geometry, run the tests and
// copy in the list they print.
export const WALL_MAX_FREQUENCY = [9,10,10,10,11,11,12,12,12,13,13,13,14,14,15,15,15,16,16,17,17,17,17,17,17,17,17,17,17,17,17,17,17,17,17,17,17,17,17,17,17];

/** The highest frequency offered at this diameter. */
export function wallMaxFrequency(diameterMm) {
  const L = WALL_LIMITS.diameterMm;
  const i = Math.round((diameterMm - L.min) / L.step);
  return WALL_MAX_FREQUENCY[Math.min(WALL_MAX_FREQUENCY.length - 1, Math.max(0, i))];
}

export const WALL_GEOMETRY = {
  ribWidthMm: 5, // width of each loop of the pattern, one printed bead
  rimMm: 6, // width of the rim around the pattern
  hubRatio: 1.6, // radius of the solid hub, in rib widths
  ribDropMm: 0.3, // the ribs' tops below the hub and rim (drawing only: stops the centre flickering)
  edgeRoundMm: 1.5, // the printed bead rounds the top edges this much
  glazeRunMm: 2, // glaze runs this far down the sides from the front
  // At least this share of the face inside the rim stays open. Calibrated on
  // the owner's pieces: frequency 17 at about 30 cm across is well open (42%);
  // the densest dark green piece is about a third open.
  minOpenShare: 0.35,
  priceWallMm: 4, // the pendant prices clay as surface × this thickness
};

// The candle holder's price rules: same clay, print and firing costs, hand
// work for a piece glazed on its front only. Clay and print time follow the
// volume of the shape, so they double when the height doubles; the hand work
// and the kiln share below follow the size too.
export const WALL_PRICING = {
  ...CANDLE_PRICING,
  glazeSides: 1,
  // Hours marked bySize are for a piece holding up to refClayCm3 of clay
  // (about 25 cm across and 2 cm high) and grow with the clay above that: a
  // piece twice as high has twice the rib sides to sponge and wipe clean.
  labour: [
    { label: "Finishing", detail: "Trimming, sponging, cleaning before bisque", hours: 0.25, bySize: true },
    { label: "Glazing", detail: "Glazing the front by hand, wiping the sides and back clean", hours: 0.5, bySize: true },
    { label: "Packing", hours: 0.25 },
    { label: "Ordering and file prep", detail: "Customer contact, rebuilding the order in Grasshopper, slicing", hours: 0.5 },
  ],
  labourBySize: { refClayCm3: 400, minShare: 1 },
  // Pieces lie flat on the kiln shelves, so how many share a load follows
  // their size: as many as candle holders (24) at 18 cm across and 1.5 cm
  // high (the lowest), fewer as they grow by shelf area, and fewer as they grow higher,
  // since each shelf then needs taller posts and fewer shelves fit in the
  // kiln (shelfMm: the shelf itself and the gap above the piece).
  kiln: { ...CANDLE_PRICING.kiln, pieceName: "wall pieces" },
  kilnShare: { refDiameterMm: 180, refHeightMm: 15, shelfMm: 15, refPieces: 24, min: 4, max: 30 },
  // Owner, 22 December 2026: wall pieces 20% dearer than after the price cut
  // that day. 8.5% margin (the candle holder's) raised so that
  // cost / (1 - margin) is 1.2 times what it was: 1 - 0.915 / 1.2.
  margin: 0.2375,
};

/** Pieces sharing one kiln load at this diameter and height (mm). */
export function wallPiecesPerLoad(diameterMm, heightMm, P = WALL_PRICING) {
  const k = P.kilnShare;
  const h = heightMm ?? k.refHeightMm;
  const n = Math.floor(
    k.refPieces * (k.refDiameterMm / diameterMm) ** 2 * ((k.refHeightMm + k.shelfMm) / (h + k.shelfMm)),
  );
  return Math.min(k.max, Math.max(k.min, n));
}

export const WALL_COPY = {
  variability:
    "Every piece is printed, glazed and fired by hand. Glaze flow, colour and form vary from kiln to kiln, so your wall piece will differ slightly from this preview.",
  shipping:
    "Delivery within Australia is quoted at checkout. Outside Australia, shipping is calculated and added to your order.",
  use: "Hang it from a hook or nail in the wall, through one of the openings near the top, or glue it flat to the wall.",
};
