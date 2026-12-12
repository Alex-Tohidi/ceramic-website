// Price of a candle holder: the pendant's price build-up (js/pricing.js) with
// the candle holder's own hand work and kiln share (js/candle-config.js).
// Clay and print time come from the generated shape.

import { priceBreakdown, roundPrice } from "./pricing.js";

export { roundPrice };

/**
 * @param {object} stats    buildCandle(...).stats
 * @param {object} clay     entry of CLAYS
 * @param {object} glaze    entry of GLAZES
 * @param {object} glazeOn  entry of CANDLE_GLAZE_ON
 * @param {object} P        CANDLE_PRICING
 */
export function candlePrice(stats, clay, glaze, glazeOn, P) {
  const all = glazeOn.id === "all";
  const labour = all && glazeOn.hours
    ? [...P.labour, { label: "Glazing the wall", detail: "Glazing the outside of the wall", hours: glazeOn.hours }]
    : P.labour;
  return priceBreakdown(
    {
      areaCm2: stats.areaCm2,
      glazeAreaCm2: stats.faceGlazeCm2 + (all ? stats.wallGlazeCm2 : 0),
      glazeLabel: all ? "face and wall" : "the face",
    },
    clay,
    glaze,
    { ...P, labour },
  );
}
