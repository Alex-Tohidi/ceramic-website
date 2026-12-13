// Price of a wall piece: the pendant's price build-up (js/pricing.js) with
// the candle holder's rules, front-only glazing, and a kiln load shared by
// as many pieces as fit on the shelves at this size (js/wall-config.js).
// Clay and print time come from the generated shape.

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
  const perLoad = wallPiecesPerLoad(stats.diameterMm, P);
  return priceBreakdown(
    { areaCm2: stats.areaCm2, glazeAreaCm2: stats.glazeAreaCm2, glazeLabel: "the front" },
    clay,
    glaze,
    { ...P, kiln: { ...P.kiln, piecesPerLoad: perLoad } },
  );
}
