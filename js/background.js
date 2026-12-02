// Faded page background: the flat Kheper lattice (top view of the stepped
// structure's tread lines), drawn as SVG and tinted with the chosen glaze.
// Same ring rule as the pendant: ring k at radius sin^2(pi k / 2n), n points,
// odd rings turned half a step; every point joins the two points straddling
// it on the next ring in.

export function latticePath(n = 32, radius = 1000) {
  const rings = [];
  for (let k = 1; k <= n; k++) {
    const r = radius * Math.sin((Math.PI * k) / (2 * n)) ** 2;
    const off = (k % 2) * (Math.PI / n);
    rings.push(Array.from({ length: n }, (_, j) => {
      const a = (2 * Math.PI * j) / n + off;
      return [r * Math.cos(a), r * Math.sin(a)];
    }));
  }
  const f = (p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`;
  let d = "";
  for (let i = 1; i < rings.length; i++) {
    const inner = rings[i - 1];
    const outer = rings[i];
    // outer ring i (index k = i + 1) is offset half a step from inner ring
    const shift = (i + 1) % 2 === 1 ? 0 : -1;
    for (let j = 0; j < n; j++) {
      const a = inner[(j + shift + n) % n];
      const b = inner[(j + shift + 1 + n) % n];
      d += `M${f(a)}L${f(outer[j])}L${f(b)}`;
    }
  }
  return d;
}

/** Readable tint: very light glazes are darkened so the lines still show. */
export function tint(hex) {
  const v = parseInt(hex.slice(1), 16);
  let r = (v >> 16) & 255, g = (v >> 8) & 255, b = v & 255;
  const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  if (lum > 0.75) {
    const k = 0.62;
    r = Math.round(r * k); g = Math.round(g * k); b = Math.round(b * k);
  }
  return `rgb(${r}, ${g}, ${b})`;
}

export function mountBackground(n = 32) {
  const wrap = document.createElement("div");
  wrap.className = "bg-pattern";
  wrap.setAttribute("aria-hidden", "true");
  wrap.innerHTML = `<svg viewBox="-1000 -1000 2000 2000" preserveAspectRatio="xMidYMid slice">
    <path d="${latticePath(n, 1000)}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/>
  </svg>`;
  document.body.prepend(wrap);
  return (hex) => { wrap.style.color = tint(hex); };
}
