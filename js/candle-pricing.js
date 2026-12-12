// Price of a candle holder: the pendant's price build-up (js/pricing.js) with
// the candle holder's own hand work and kiln share (js/candle-config.js).
// Clay and print time come from the generated shape.

import { priceBreakdown, roundPrice } from "./pricing.js";

export { roundPrice };

/**
 * @param {object} stats    buildCandle(...).stats
 * @param {object} clay     entry of CLAYS
 * @param {object} glaze    entry of GLAZES
 * @param {object} P        CANDLE_PRICING
 */
export function candlePrice(stats, clay, glaze, P) {
  return priceBreakdown(
    { areaCm2: stats.areaCm2, glazeAreaCm2: stats.glazeAreaCm2, glazeLabel: "the whole piece" },
    clay,
    glaze,
    P,
  );
}
