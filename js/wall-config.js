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
  edgeRoundMm: 1.5, // the printed bead rounds the top edges this much
  glazeRunMm: 2, // glaze runs this far down the sides from the front
  // At least this share of the face inside the rim stays open. Calibrated on
  // the owner's pieces: frequency 17 at about 30 cm across is well open (42%);
  // the densest dark green piece is about a third open.
  minOpenShare: 0.35,
  priceWallMm: 4, // the pendant prices clay as surface × this thickness
};

// The candle holder's price rules: same clay, print and firing costs, hand
// work for a piece glazed on its front only.
export const WALL_PRICING = {
  ...CANDLE_PRICING,
  glazeSides: 1,
  labour: [
    { label: "Finishing", detail: "Trimming, sponging, cleaning before bisque", hours: 0.25 },
    { label: "Glazing", detail: "Glazing the front by hand, wiping the sides and back clean", hours: 0.5 },
    { label: "Packing", hours: 0.25 },
    { label: "Ordering and file prep", detail: "Customer contact, rebuilding the order in Grasshopper, slicing", hours: 0.5 },
  ],
  // Pieces lie flat on the kiln shelves, so how many share a load follows
  // their size: as many as candle holders (24) at 18 cm across, fewer as
  // they grow, by shelf area.
  kiln: { ...CANDLE_PRICING.kiln, pieceName: "wall pieces" },
  kilnShare: { refDiameterMm: 180, refPieces: 24, min: 6, max: 30 },
};

/** Pieces sharing one kiln load at this diameter. */
export function wallPiecesPerLoad(diameterMm, P = WALL_PRICING) {
  const k = P.kilnShare;
  const n = Math.floor(k.refPieces * (k.refDiameterMm / diameterMm) ** 2);
  return Math.min(k.max, Math.max(k.min, n));
}

export const WALL_COPY = {
  variability:
    "Every piece is printed, glazed and fired by hand. Glaze flow, colour and form vary from kiln to kiln, so your wall piece will differ slightly from this preview.",
  shipping:
    "Delivery within Australia is quoted at checkout. Outside Australia, shipping is calculated and added to your order.",
  use: "Hang it from a hook or nail in the wall, through one of the openings near the top, or glue it flat to the wall.",
};
