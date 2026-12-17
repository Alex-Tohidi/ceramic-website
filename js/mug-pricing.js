// Price of a mug: the pendant's price build-up (js/pricing.js) with the mug's
// own hand work and kiln share (js/mug-config.js). Clay and print time come
// from the generated shape.

import { priceBreakdown, roundPrice } from "./pricing.js";

export { roundPrice };

export function mugPrice(stats, clay, glaze, P) {
  return priceBreakdown(
    { areaCm2: stats.areaCm2, glazeAreaCm2: stats.glazeAreaCm2, glazeLabel: "inside and outside" },
    clay,
    glaze,
    P,
  );
}
