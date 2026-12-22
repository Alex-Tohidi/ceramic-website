// Everything a non-programmer is likely to change lives in this file:
// options, colours, limits and every number in the price.
// All money is AUD, excluding GST.

export const LIMITS = {
  frequency: { min: 4, max: 31, default: 16 },
  diameterMm: { min: 200, max: 400, step: 5, default: 300 }, // 400 = printer bed
  printerZMm: 370, // tallest piece the printer can make; caps diameter per profile
};

export const GEOMETRY = {
  // Each ring is raised toward the ring above it by this share of the gap
  // (the "t" input of the stepped-structure script in Grasshopper).
  raiseFactor: 0.3,
  // Top opening for the cord: 6.5% of the diameter, as in the Compass of
  // Light drawings, but never smaller than this.
  openingRatio: 0.065,
  openingMinMm: 20,
  // Cells narrower than this near the top cannot be printed, so the pattern
  // stops there and a plain collar runs up to the opening.
  minCellWidthMm: 8,
  // Every roof triangle is glazed, down to the rim. Raise this (e.g. 0.2)
  // to leave near-vertical roof triangles bare.
  glazeMinNormalZ: -1,
};

export const CLAYS = [
  { id: "porcelain", name: "Porcelain", color: "#ecebe6", pricePerKg: 6.3, note: "White, fine and translucent at the rim" },
  { id: "terracotta", name: "Terracotta", color: "#b0603c", pricePerKg: 6.3 * 0.75, note: "Warm brown body" },
];

export const GLAZES = [
  { id: "cobalt", name: "Cobalt blue", color: "#1d4a9e", surchargePerLoad: 200 },
  { id: "green", name: "Copper green", color: "#2b8a84", surchargePerLoad: 0 },
  { id: "brown", name: "Iron brown", color: "#6a3a1d", surchargePerLoad: 0 },
  { id: "black", name: "Manganese black", color: "#1c1c1f", surchargePerLoad: 0 },
  { id: "white", name: "White", color: "#f4f3ee", surchargePerLoad: 0 },
];

export const PRICING = {
  // Materials
  wallThicknessMm: 4,
  clayDensityGPerCm3: 1.9,
  clayWaste: 0.15,
  glazeMaterialsReference: { cost: 400, areaCm2: 12800 }, // Babel in Bloom quote
  glazeSides: 2, // roof faces are glazed inside and outside
  hardware: { "Chain and electrical cord": 80, "Bulb": 20 },

  // Labour, at $300 per 8-hour day
  labourPerHour: 37.5,
  print: { layerHeightMm: 1.35, speedMmPerMin: 1600, setupHours: 0.5 },
  // Each line is either { hours } or a fixed { amount }.
  labour: [
    { label: "Finishing", detail: "Trimming the rim, sponging, cleaning before bisque", hours: 0.5 },
    { label: "Glazing outside", detail: "Glazing the outside faces", hours: 1.5 },
    { label: "Glazing inside", detail: "Glazing the inside faces", hours: 1 },
    { label: "Wiring and assembly", detail: "Fitting cord, chain and socket, testing", hours: 0.5 },
    { label: "Packing", hours: 0.5 },
    { label: "Ordering and file prep", detail: "Customer contact, rebuilding the order in Grasshopper, slicing", hours: 0.75 },
  ],

  // Firing: the larger kiln, same cost per firing, 10 pendants per load
  kiln: { bisque: 300, glaze: 500, pendantsPerLoad: 10 },

  // Owner, December 2026: every price lowered by about 20%, taken from the
  // allowances and the margin, not from materials, hours or firing
  // (were 15% failure, 10% overhead, 35% margin).
  failureRate: 0.10, // share of lossable costs lost to cracks
  overheadRate: 0.05, // printer wear, electricity, studio, website, insurance
  margin: 0.25, // price = cost / (1 - margin)
  paymentFeeRate: 0.025,
  gstRegistered: false, // set true to add 10% GST to the shown price
  gstRate: 0.10,
  // Reversed glazing (walls glazed, roofs bare) takes much more hand work.
  // Added to the customer price as it is, after margin and fees.
  reverseGlazeExtra: 30,
};

export const COPY = {
  variability:
    "Every piece is printed, glazed and fired by hand. Glaze flow, colour and form vary from kiln to kiln, so your pendant will differ slightly from this preview. No two are the same.",
  shipping:
    "Delivery within Australia is quoted at checkout. Outside Australia, shipping is calculated and added to your order.",
};

// Where order requests go. Leave empty to only offer "Copy order details".
export const ORDER_EMAIL = "alex.tohidi@outlook.com";
