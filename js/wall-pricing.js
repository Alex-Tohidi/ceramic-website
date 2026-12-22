// Price of a wall piece: the pendant's price build-up (js/pricing.js) with
// the candle holder's rules, front-only glazing, and a kiln load shared by
// as many pieces as fit on the shelves at this size (js/wall-config.js).
// Clay, print time and the hand work come from the generated shape;
// the kiln share from its width and height.

import { priceBreakdown, roundPrice } from "./pricing.js";
import { wallPiecesPerLoad } from "./wall-config.js";

export { roundPrice };

/**
 * @param {object} stats    buildWall(...).stats
 * @param {object} clay     entry of CLAYS
 * @param {object} glaze    entry of GLAZES
 * @param {object} P        WALL_PRICING
 */
export function wallPrice(stats, clay, glaze, P) {
  const perLoad = wallPiecesPerLoad(stats.diameterMm, stats.thicknessMm, P);
  const s = P.labourBySize;
  const share = s ? Math.max(s.minShare, stats.volumeCm3 / s.refClayCm3) : 1;
  const labour = P.labour.map((l) => {
    if (!l.bySize || !s) return l;
    const hours = Math.round(l.hours * share * 100) / 100;
    return { ...l, hours, detail: `${l.detail}, ${hours} h at this size` };
  });
  return priceBreakdown(
    { areaCm2: stats.areaCm2, glazeAreaCm2: stats.glazeAreaCm2, glazeLabel: "the front" },
    clay,
    glaze,
    { ...P, labour, kiln: { ...P.kiln, piecesPerLoad: perLoad } },
  );
}
