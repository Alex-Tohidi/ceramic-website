// Mugs: a printed clay cup whose profile comes from the studio's Grasshopper
// definition (Design files/testmug.gh). There, each 1 mm layer is a circle
// whose radius is
//   155 × Linear( Sine( t ) )        t = 0 at the foot, 1 at the rim
// where Sine and Linear are its two graph mappers. The site turns the 155 into
// a width (the widest point) and keeps the two graphs:
//   Sine wave   the sine graph itself, drawn as in Grasshopper, with its two
//               grips to drag
//   Multiplier  the slope of the linear graph: 0 is a straight cylinder,
//               higher makes the bulge deeper
// Clays, glazes and price rules are the pendant's (js/config.js). All money
// is AUD, excluding GST.

import { CLAYS, GLAZES, PRICING } from "./config.js";

export { CLAYS, GLAZES };

// The two graph mappers, as saved in testmug.gh.
export const MUG_GRAPHS = {
  // Sine graph: its crest grip and the grip where it crosses its middle line
  sine: { crestX: 0.5019697546958923, crestY: 0.21288394927978516, crossX: 1.0, crossY: 0.03663790225982666 },
  // Linear graph: y = A·x + B
  linear: { A: 1.1533250267533353, B: 0.10990834647103986 },
  baseRadius: 155, // the panel "Minimum length of base radius"
};

export const MUG_LIMITS = {
  // the script's defaults: 90 mm high (its Height slider), and the widest
  // point its radii give (2 × 155 × 0.355 = 110 mm)
  widthMm: { min: 70, max: 130, step: 1, default: 110 }, // widest, outside
  heightMm: { min: 60, max: 130, step: 1, default: 90 }, // foot to rim
  // the sine graph's grips stay inside its 0..1 square, at least this far
  // apart across (a closer pair makes ribs too fine to print)
  sineMinGap: 0.08,
  multiplier: { min: 0, max: 3, step: 0.001, default: Math.round(MUG_GRAPHS.linear.A * 1000) / 1000 },
};

export const MUG_GEOMETRY = {
  wallMm: 4, // printed wall thickness, as the other products
  baseMm: 6, // floor thickness
  footBareMm: 4, // unglazed band at the foot, so it can stand in the kiln
  headroomMm: 10, // filled to this far under the rim, for the capacity
  maxOverhangDeg: 45, // steeper than this from upright and the clay may sag
  // the handle: a flat strap, made separately and joined by hand after printing
  handle: { widthMm: 13, thickMm: 8, top: 0.78, bottom: 0.3, reachMm: 26 },
};

export const MUG_PRICING = {
  ...PRICING,
  glazeSides: 1, // glazeAreaCm2 already counts inside and outside
  print: { ...PRICING.print, setupHours: 0.2 },
  hardware: {},
  labour: [
    { label: "Finishing", detail: "Trimming the rim, sponging, cleaning before bisque", hours: 0.2 },
    { label: "Handle", detail: "Making the handle separately and joining it to the mug by hand", hours: 0.25, handle: true },
    { label: "Glazing", detail: "Glazing inside and out by hand", hours: 0.4 },
    { label: "Packing", hours: 0.2 },
    { label: "Ordering and file prep", detail: "Customer contact, rebuilding the order in Grasshopper, slicing", hours: 0.3 },
  ],
  kiln: { ...PRICING.kiln, piecesPerLoad: 30, pieceName: "mugs" },
  reverseGlazeExtra: 0,
  margin: 0.2, // as the candle holder
};

export const MUG_COPY = {
  handle: "The handle is made separately and attached to the mug by hand, so a mug with a handle costs more than one without.",
  care: "Consider the complex geometry might be difficult to clean and wash for everyday usage. The recommendation is keep it simple.",
  variability:
    "Every mug is printed, glazed and fired by hand. Glaze flow, colour and form vary from kiln to kiln, so your mug will differ slightly from this preview.",
  shipping:
    "Delivery within Australia is quoted at checkout. Outside Australia, shipping is calculated and added to your order.",
};
