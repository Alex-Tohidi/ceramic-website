// Price build-up for a Babel in Bloom tower, following the commission quote:
// clay, printing, assembly, cutting the openings, two firings, glaze
// materials and spraying, all labour at the day rate. At the quoted size
// (37 cm across, 110 cm tall) and frequency 8, 10 or 13 the build-up gives
// exactly the quoted $4,000, $4,515 and $5,265. The studio then marks the
// tower down along a straight line through two set prices (setPrices in
// js/babel-config.js); each line of the breakdown is lowered in proportion.

/** Straight line through the quoted points, extended past both ends. */
export function readQuote(quoted, frequency, key) {
  const fs = Object.keys(quoted).map(Number).sort((a, b) => a - b);
  let i = fs.findIndex((f) => f >= frequency);
  if (i === -1) i = fs.length - 1;
  if (i === 0) i = 1;
  const f0 = fs[i - 1], f1 = fs[i];
  const v0 = quoted[f0][key], v1 = quoted[f1][key];
  return v0 + ((v1 - v0) * (frequency - f0)) / (f1 - f0);
}

const days = (d) => `${(Math.round(d * 4) / 4).toLocaleString("en-AU")} day${d === 1 ? "" : "s"}`;

/**
 * @param {object} o
 * @param {number} o.frequency  5 to 11
 * @param {number} o.diameterMm base diameter
 * @param {number} o.heightMm   total height
 * @param {object} o.glaze      entry of BABEL_GLAZES
 * @param {object} o.light      entry of BABEL_LIGHTS
 * @param {object} P            BABEL_PRICING
 * @param {{ d: number, h: number }} ref  the quoted size (370 × 1100 mm)
 */
export function babelQuote({ frequency, diameterMm, heightMm, glaze, light }, P, ref = { d: 370, h: 1100 }) {
  // Clay, printing, glaze and kiln space go with the surface (diameter ×
  // height); the hand work with its square root (a linear size).
  const area = (diameterMm * heightMm) / (ref.d * ref.h);
  const s = Math.sqrt(area);
  const kiln = Math.max(P.minKilnShare, area);
  const q = (key) => readQuote(P.quoted, frequency, key);
  const work = (d) => Math.max(P.minDays, d);
  const lines = [];
  const add = (group, label, amount, detail) => lines.push({ group, label, amount, detail });

  const clay = q("clay") * area;
  add("Stage 1 · Clay and printing", "Porcelain clay", clay, `About ${Math.max(1, Math.round(clay / P.clayBag))} bags`);
  const printDays = work(q("printDays") * area);
  add("Stage 1 · Clay and printing", "3D printing", printDays * P.dayRate, `${days(printDays)}, ${frequency} levels`);

  const asmDays = work(q("assemblyDays") * s);
  add("Stage 2 · Assembly and openings", "Assembly", asmDays * P.dayRate, `${days(asmDays)}, each level attached separately`);
  const cutDays = work(q("openingDays") * s);
  add("Stage 2 · Assembly and openings", "Cutting the openings", cutDays * P.dayRate, `${days(cutDays)} by hand`);

  add("Stage 3 · Bisque firing", "Bisque firing", P.bisqueFiring * kiln, "With delivery to the kiln");

  add("Stage 4 · Glazing", "Glaze materials", P.glazeMaterials * area, "");
  if (glaze.surcharge) lines.push({ group: "Stage 4 · Glazing", label: `${glaze.name} glaze (${glaze.note.toLowerCase()})`, amount: glaze.surcharge * area, detail: "Cobalt costs more", extra: true });
  const sprayDays = work(P.sprayDays * s);
  add("Stage 4 · Glazing", "Spraying the glaze", sprayDays * P.dayRate, `${days(sprayDays)}, strongest at the base, white at the summit`);

  add("Stage 5 · Glaze firing", "Glaze firing", P.glazeFiring * kiln, kiln >= 1 ? "Fills the whole kiln" : "Share of a kiln load");

  if (light.amount) lines.push({ group: "Light", label: light.name, amount: light.amount, detail: "Supplied and fitted", extra: true });

  const exGst = lines.reduce((t, l) => t + l.amount, 0);
  const gst = P.gstRegistered ? exGst * P.gstRate : 0;
  return { lines, workDays: printDays + asmDays + cutDays + sprayDays, exGst, gst, total: exGst + gst };
}

/** The tower alone (no glaze surcharge, no light) at the quote's rates. */
const towerOf = (lines) => lines.reduce((t, l) => t + (l.extra ? 0 : l.amount), 0);

/**
 * The studio price: the quote build-up, with the tower marked down along the
 * straight line through P.setPrices. Same arguments as babelQuote.
 */
export function babelPrice(o, P, ref = { d: 370, h: 1100 }) {
  const q = babelQuote(o, P, ref);
  if (!P.setPrices) return q;
  const plain = { glaze: { surcharge: 0 }, light: { amount: 0 } };
  const [a, b] = P.setPrices.map((s) => ({ raw: towerOf(babelQuote({ ...s, ...plain }, P, ref).lines), set: s.tower }));
  const raw = towerOf(q.lines);
  const tower = a.set + ((raw - a.raw) * (b.set - a.set)) / (b.raw - a.raw);
  const k = tower / raw;
  const lines = q.lines.map((l) => (l.extra ? l : { ...l, amount: l.amount * k }));
  const exGst = lines.reduce((t, l) => t + l.amount, 0);
  const gst = P.gstRegistered ? exGst * P.gstRate : 0;
  return { ...q, lines, exGst, gst, total: exGst + gst };
}

/** Round a customer-facing price to the nearest $5. */
export const roundPrice = (x) => Math.round(x / 5) * 5;
