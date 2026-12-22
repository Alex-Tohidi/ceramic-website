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
  // table to the top of the face, base included
  // never under 10 cm: lower and the candle cannot burn well inside
  heightMm: { min: 100, max: 160, step: 5, default: 110 },
};

// The wall, as the two graph mappers in the Grasshopper script: a bell curve
// that bellies the wall out, and a straight line that leans it.
export const CANDLE_WALL = {
  // Curve: 0 is a straight wall, 1 the deepest belly that still prints, never
  // more than this share of the radius
  bulgeMaxRatio: 0.3,
  bulgeWidth: 0.24, // width of the bell, as a share of the wall height
  bulgeAt: 0.45, // the widest point, as a share of the wall height
  // Lean: -1 narrower at the base, +1 wider at the base, by this share
  leanMaxRatio: 0.3,
  // Printed face down, so the wall grows upward from the face. Clay holds
  // an overhang up to about this angle from vertical.
  maxOverhangDeg: 35,
};

// One-tap starting points; the sliders fine-tune from there.
export const CANDLE_PRESETS = [
  { id: "straight", name: "Straight", bulge: 0, lean: 0 },
  { id: "curved", name: "Curved", bulge: 0.85, lean: 0.15 },
  { id: "tapered", name: "Tapered", bulge: 0, lean: 1 },
];

export const CANDLE_GEOMETRY = {
  faceDepthMm: 15, // depth of the patterned face, as printed in 9 layers
  ribWidthMm: 5, // width of each loop of the pattern
  wallMm: 4, // wall thickness
  // Air holes: two rings of 2 × frequency, in line with the outermost points
  // of the pattern and halfway between them
  holeMm: 8,
  holeTopBelowFaceMm: 9, // centre of the top ring, under the face
  holeBottomAboveFootMm: 22, // centre of the bottom ring, above the foot
  // Glaze: the top is dipped. The edge sits this far under the face, with
  // drips running down between these lengths.
  glazeBelowFaceMm: 2,
  dripMinMm: 3,
  dripMaxMm: 26,
  // The base, from the owner's base toolpath for candle holder 7: a clay slab
  // and two low printed walls, one inside the foot of the shell and one
  // outside it, so the shell drops into place and the candle stands inside.
  base: {
    slabMm: 6, // slab thickness; the shell stands on it
    wallMm: 3, // thickness of the two little walls
    innerWallMm: 11, // height of the inside wall
    outerWallMm: 7, // height of the outside wall
    innerGapMm: 5, // gap between the inside wall and the shell
    outerGapMm: 7, // gap between the shell and the outside wall
    slabMarginMm: 6, // slab beyond the outside wall
  },
};

// The pendant's price rules, with the hand work of a candle holder and a
// kiln load shared by more pieces.
export const CANDLE_PRICING = {
  ...PRICING,
  glazeSides: 1,
  print: { ...PRICING.print, setupHours: 0.25 },
  hardware: {}, // no cord or bulb; the candle is the customer's own
  labour: [
    { label: "Finishing", detail: "Trimming, sponging, cleaning before bisque", hours: 0.25 },
    { label: "Glazing", detail: "Glazing the whole piece by hand", hours: 0.5 },
    { label: "Packing", hours: 0.25 },
    { label: "Ordering and file prep", detail: "Customer contact, rebuilding the order in Grasshopper, slicing", hours: 0.5 },
  ],
  kiln: { ...PRICING.kiln, piecesPerLoad: 24, pieceName: "candle holders" },
  reverseGlazeExtra: 0,
  margin: 0.085, // lower than the pendant's 25% (was 20%, lowered with the 20% price cut)
};

export const CANDLE_COPY = {
  variability:
    "Every piece is printed, glazed and fired by hand. Glaze flow, colour and form vary from kiln to kiln, so your candle holder will differ slightly from this preview.",
  shipping:
    "Delivery within Australia is quoted at checkout. Outside Australia, shipping is calculated and added to your order.",
  use: "For tea lights and small pillar candles. Set it over the candle; the light comes through the pattern.",
};
