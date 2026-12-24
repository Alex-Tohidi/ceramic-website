// Reads the price written for a Works piece in its collection's captions.txt
// (the fourth part of the line) into what the site shows.
//
//   "$480" or "480"            ready to buy            -> "$480", Add to basket
//   "from $1,200"              made to commission      -> "From $1,200"
//   "commission"               made to commission      -> "Made to commission"
//   "sold"                     gone                    -> "Sold"
//   "sold for $4000"           gone, price shown       -> "Sold for $4,000"
//   "not for sale" / "archive" kept by the studio      -> "Not for sale"
//   nothing                    no label at all
//
// Prices are in AUD, like the rest of the site.

const aud = (x) => "$" + x.toLocaleString("en-AU", { maximumFractionDigits: 0 });

/** { status, amount, label } for a price text, or null when there is none. */
export function parsePrice(text) {
  const s = String(text ?? "").trim().toLowerCase();
  if (!s) return null;
  if (/^(not for sale|nfs|archive)\b/.test(s)) return { status: "archive", amount: null, label: "Not for sale" };
  const m = s.replace(/,/g, "").match(/\d+(?:\.\d+)?/);
  const amount = m ? Math.round(parseFloat(m[0])) : null;
  if (/^sold\b/.test(s)) {
    return /^sold for\b/.test(s) && amount ? { status: "sold", amount, label: `Sold for ${aud(amount)}` } : { status: "sold", amount: null, label: "Sold" };
  }
  if (/from|commission/.test(s)) {
    return { status: "commission", amount, label: amount ? `From ${aud(amount)}` : "Made to commission" };
  }
  if (amount) return { status: "available", amount, label: aud(amount) };
  return null;
}
