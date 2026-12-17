// Price of a mug: the pendant's price build-up (js/pricing.js) with the mug's
// own hand work, a kiln share that follows its size, and a fixed extra for a
// handle (js/mug-config.js). Clay and print time come from the generated
// shape, without the handle.

import { priceBreakdown, roundPrice } from "./pricing.js";

export { roundPrice };

/** How many pieces of this size share one kiln load. */
export function piecesPerLoad({ width, height }, P) {
  const k = P.kilnShare;
  const room = (k.widthMm * k.widthMm * k.heightMm) / (width * width * height);
  return Math.max(1, Math.min(k.maxPieces, Math.floor(k.pieces * room)));
}

/**
 * @param {object} stats    buildMug(...).stats
 * @param {{width:number,height:number,handle:boolean}} mug
 * @param {object} clay     entry of CLAYS
 * @param {object} glaze    entry of GLAZES
 * @param {object} P        MUG_PRICING
 */
export function mugPrice(stats, mug, clay, glaze, P) {
  const pieces = piecesPerLoad(mug, P);
  const pb = priceBreakdown(
    {
      areaCm2: stats.areaCm2 - stats.handleAreaCm2,
      glazeAreaCm2: stats.glazeAreaCm2 - 2 * stats.handleAreaCm2,
      glazeLabel: "inside and outside",
    },
    clay,
    glaze,
    { ...P, kiln: { ...P.kiln, piecesPerLoad: pieces } },
  );
  const handle = mug.handle ? P.handleExtra * (P.gstRegistered ? 1 + P.gstRate : 1) : 0;
  return { ...pb, piecesPerLoad: pieces, handle, total: pb.total + handle };
}
