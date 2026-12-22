// Price build-up for one pendant, following the "Full price build-up" in the
// plan. Inputs that depend on the design (clay, glaze area, print time) come
// from the generated mesh; everything else comes from config.js.

/**
 * @param {object} stats   buildPendant(...).stats (areaCm2, glazeAreaCm2)
 * @param {object} clay    entry of CLAYS
 * @param {object} glaze   entry of GLAZES
 * @param {object} P       PRICING
 * @param {object} [profile]  optional profile entry (failureRate override)
 * @param {object} [opts]     { electrics: true } adds P.electrics.price;
 *   { uplift: { clay, glaze, printing, glazing } } multiplies those lines
 */
export function priceBreakdown(stats, clay, glaze, P, profile = {}, opts = {}) {
  const lines = [];
  const up = { clay: 1, glaze: 1, printing: 1, glazing: 1, ...(opts.uplift ?? {}) };
  const add = (group, label, amount, detail, lossable) =>
    lines.push({ group, label, amount, detail, lossable });

  // 1. Materials
  const massKg = (stats.areaCm2 * (P.wallThicknessMm / 10) * P.clayDensityGPerCm3) / 1000;
  add("Materials", "Clay", massKg * clay.pricePerKg * (1 + P.clayWaste) * up.clay,
    `${massKg.toFixed(1)} kg of ${clay.name.toLowerCase()} plus ${Math.round(P.clayWaste * 100)}% waste`, true);
  const g = P.glazeMaterialsReference;
  const sides = P.glazeSides ?? 1;
  add("Materials", "Glaze materials", ((stats.glazeAreaCm2 * sides) / g.areaCm2) * g.cost * up.glaze,
    `${Math.round(stats.glazeAreaCm2).toLocaleString("en-AU")} cm² of ${stats.glazeLabel ?? `${stats.glazeOn === "walls" ? "wall" : "roof"} faces`}${sides === 2 ? ", inside and outside" : ""}`, true);
  for (const [label, amount] of Object.entries(P.hardware)) add("Materials", label, amount, "", false);

  // 2. Labour
  const pathM = (stats.areaCm2 * 100) / P.print.layerHeightMm / 1000;
  const printH = (pathM * 1000) / P.print.speedMmPerMin / 60;
  add("Labour", "Printing", (printH + P.print.setupHours) * P.labourPerHour * up.printing,
    `${printH.toFixed(1)} h print (${Math.round(pathM)} m of toolpath) plus ${P.print.setupHours} h setup`, true);
  for (const l of P.labour) {
    const amount = (l.amount ?? l.hours * P.labourPerHour) * (/^glazing/i.test(l.label) ? up.glazing : 1);
    const lossable = !/wiring|packing/i.test(l.label);
    add("Labour", l.label, amount, l.detail ?? (l.hours ? `${l.hours} h` : ""), lossable);
  }

  // 3. Firing
  const k = P.kiln;
  const perLoad = k.piecesPerLoad ?? k.pendantsPerLoad; // pieces sharing one kiln load
  add("Firing", "Bisque and glaze firing", (k.bisque + k.glaze) / perLoad,
    `$${k.bisque} + $${k.glaze} per load, shared by ${perLoad} ${k.pieceName ?? "pendants"}`, true);
  if (glaze.surchargePerLoad) {
    add("Firing", `${glaze.name} surcharge`, glaze.surchargePerLoad / perLoad,
      `$${glaze.surchargePerLoad} per load, shared`, true);
  }

  // 4. Failure allowance and 5. overhead
  const failureRate = profile.failureRate ?? P.failureRate;
  const lossable = lines.filter((l) => l.lossable).reduce((s, l) => s + l.amount, 0);
  add("Allowances", "Failure allowance", lossable * failureRate,
    `${Math.round(failureRate * 100)}% of what is lost if a piece cracks`, false);
  const direct = lines.reduce((s, l) => s + l.amount, 0);
  add("Allowances", "Overhead", direct * P.overheadRate,
    `${Math.round(P.overheadRate * 100)}%: printer wear, electricity, studio, website, insurance`, false);

  const cost = lines.reduce((s, l) => s + l.amount, 0);
  const beforeFees = cost / (1 - P.margin);
  const marginAmt = beforeFees - cost;
  const fees = beforeFees * P.paymentFeeRate;
  // fixed extra for reversed glazing, on top of the price
  const extras = stats.glazeOn === "walls" ? (P.reverseGlazeExtra ?? 0) : 0;
  // optional light fitting, a fixed amount on top
  const electrics = opts.electrics && P.electrics ? P.electrics.price : 0;
  const exGst = beforeFees + fees + extras + electrics;
  const gst = P.gstRegistered ? exGst * P.gstRate : 0;

  return {
    lines,
    massKg,
    printHours: printH,
    cost,
    margin: marginAmt,
    fees,
    extras,
    electrics,
    priceExGst: exGst,
    gst,
    total: exGst + gst,
  };
}

/** Round a customer-facing price to the nearest $5. */
export function roundPrice(x) {
  return Math.round(x / 5) * 5;
}
