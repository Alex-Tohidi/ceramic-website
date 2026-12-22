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
  // The owner's ranges. The page opens on the owner's chosen design (Dec
  // 2026): a near-straight mug 11 cm wide and 10 cm high, depth 0.05 (a gentle curve, so the wave grips visibly move it). The script's
  // own depth is MUG_GRAPHS.linear.A (1.15).
  widthMm: { min: 70, max: 250, step: 1, default: 110 }, // widest, outside
  heightMm: { min: 100, max: 300, step: 1, default: 100 }, // foot to rim
  multiplier: { min: -3, max: 3, step: 0.01, default: 0.05 }, // below 0 the wave turns over: bulges become waists
  // the sine graph's grips stay inside its 0..1 square, at least this far
  // apart across: 0.04 is 12 waves from foot to rim
  sineMinGap: 0.04,
};

export const MUG_GEOMETRY = {
  wallMm: 4, // printed wall thickness, as the other products
  baseMm: 6, // floor thickness
  footBareMm: 4, // unglazed band at the foot, so it can stand in the kiln
  headroomMm: 10, // filled to this far under the rim, for the capacity
  // The wall never leans more than this from upright (the owner's limit, 40
  // to 50 degrees): the depth is held back until it does not.
  maxOverhangDeg: 45,
  // the handle: a flat strap, made separately and joined by hand after
  // printing. Sizes are for a mug 10 cm high; it grows with taller pieces.
  handle: { widthMm: 13, thickMm: 8, top: 0.78, bottom: 0.3, reachMm: 26, growsFromMm: 100, maxScale: 2.2 },
};

// The pendant's price rules, with what is different for a mug:
// - less hand work: a mug is small and is glazed by dipping
// - the kiln share follows the size. A load holds 10 pieces the size of a
//   pendant (about 30 cm across and high); smaller pieces share the load by
//   the room they take, up to 80 small mugs
// - the handle is an extra on the price, as it is made and joined by hand:
//   $25 on the smallest mug up to $40 on the largest (see handleExtraFor)
export const MUG_PRICING = {
  ...PRICING,
  glazeSides: 1, // glazeAreaCm2 already counts inside and outside
  // A mug is dipped: a thin coat, and what runs off goes back in the bucket,
  // so it uses about a third of the glaze per cm² of a brushed pendant.
  glazeMaterialsReference: { ...PRICING.glazeMaterialsReference, areaCm2: PRICING.glazeMaterialsReference.areaCm2 * 3 },
  print: { ...PRICING.print, setupHours: 0.05 },
  // The owner's $70 standard mug was set before the 20% price cut and stays,
  // so the mug keeps the allowance the pendant had then.
  overheadRate: 0.10,
  hardware: {},
  labour: [
    { label: "Finishing", detail: "Trimming the rim, sponging, cleaning before bisque", hours: 0.1 },
    { label: "Glazing", detail: "Dipping and cleaning the foot", hours: 0.1 },
    { label: "Packing", hours: 0.1 },
    { label: "Ordering and file prep", detail: "Customer contact, preparing the print file", hours: 0.05 },
  ],
  kiln: { ...PRICING.kiln, pieceName: "mugs" },
  kilnShare: { pieces: 10, widthMm: 300, heightMm: 300, maxPieces: 100 },
  // added to the customer price as it is: from `min` on the smallest mug
  // (7 × 10 cm) to `max` on the largest (25 × 30 cm), in step with the size
  // (halfway between in width and height is halfway between in price), to
  // the whole dollar
  handleExtra: {
    min: 25,
    max: 40,
    widthMm: [MUG_LIMITS.widthMm.min, MUG_LIMITS.widthMm.max],
    heightMm: [MUG_LIMITS.heightMm.min, MUG_LIMITS.heightMm.max],
  },
  reverseGlazeExtra: 0,
  failureRate: 0.1, // a small, plain-walled piece cracks less often than a pendant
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
