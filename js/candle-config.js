// Candle holder: a patterned face of torus circles on a printed clay wall.
// Clays, glazes and the price rules are the pendant's (js/config.js); only
// what is different for a candle holder lives here. All money is AUD,
// excluding GST.

import { CLAYS, GLAZES, PRICING } from "./config.js";

export { CLAYS, GLAZES };

export const CANDLE_LIMITS = {
  // number of circles in the face pattern (the Kheper torus frequency)
  frequency: { min: 4, max: 8, default: 7 },
  // across the patterned face
  diameterMm: { min: 110, max: 200, step: 5, default: 180 },
  // floor to the top of the face
  heightMm: { min: 60, max: 160, step: 5, default: 100 },
};

// The wall, as the two graph mappers in the Grasshopper script: a bell curve
// that pushes the wall out, and a straight line that leans it.
export const CANDLE_WALL = {
  // Curve: 0 is a straight wall, 1 the deepest bulge, this share of the radius
  bulgeMaxRatio: 0.18,
  bulgeWidth: 0.2, // width of the bell, as a share of the wall height
  // Curve height: where the widest point sits, as a share of the wall height
  bulgeAt: { min: 0.2, max: 0.7, default: 0.45 },
  // Lean: -1 narrower at the base, +1 wider at the base, by this share
  leanMaxRatio: 0.12,
  // Shallow lobes, one per circle of the pattern, deeper on a curved wall
  lobeRatio: 0.02,
  lobeCurveRatio: 0.05,
  // Printed face down, so the wall grows upward from the face. Clay holds
  // an overhang up to about this angle from vertical; steeper curves are
  // eased back automatically so every design can be printed.
  maxOverhangDeg: 35,
};

// One-tap starting points; the sliders fine-tune from there.
export const CANDLE_PRESETS = [
  { id: "straight", name: "Straight", bulge: 0, bulgeAt: 0.45, lean: 0 },
  { id: "gentle", name: "A little curve", bulge: 0.35, bulgeAt: 0.45, lean: 0.15 },
  { id: "bell", name: "Bell", bulge: 0.75, bulgeAt: 0.42, lean: 0.2 },
  { id: "tapered", name: "Tapered", bulge: 0, bulgeAt: 0.45, lean: 0.8 },
];

export const CANDLE_GEOMETRY = {
  faceDepthMm: 15, // depth of the patterned face, as printed in 9 layers
  ribWidthMm: 5, // width of each circle of the pattern
  wallMm: 4, // wall thickness
};

// Where the glaze goes
export const CANDLE_GLAZE_ON = [
  { id: "face", name: "Face", note: "glaze on the pattern, the wall stays bare clay", rec: "Recommended: the pattern stands out", hours: 0 },
  { id: "all", name: "All over", note: "the face and the outside of the wall", hours: 0.5 },
];

// The pendant's price rules, with the hand work of a candle holder and a
// kiln load shared by more pieces.
export const CANDLE_PRICING = {
  ...PRICING,
  glazeSides: 1,
  print: { ...PRICING.print, setupHours: 0.25 },
  hardware: {}, // no cord or bulb; the candle is the customer's own
  labour: [
    { label: "Finishing", detail: "Trimming, sponging, cleaning before bisque", hours: 0.25 },
    { label: "Glazing the face", detail: "Glazing the pattern by hand", hours: 0.5 },
    { label: "Packing", hours: 0.25 },
    { label: "Ordering and file prep", detail: "Customer contact, rebuilding the order in Grasshopper, slicing", hours: 0.5 },
  ],
  kiln: { ...PRICING.kiln, piecesPerLoad: 24, pieceName: "candle holders" },
  reverseGlazeExtra: 0,
};

export const CANDLE_COPY = {
  variability:
    "Every piece is printed, glazed and fired by hand. Glaze flow, colour and form vary from kiln to kiln, so your candle holder will differ slightly from this preview.",
  shipping:
    "Delivery within Australia is quoted at checkout. Outside Australia, shipping is calculated and added to your order.",
  use: "For tea lights and small pillar candles. Set it over the candle; the light comes through the pattern.",
};
