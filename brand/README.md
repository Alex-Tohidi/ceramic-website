# A.T. 3D Earth brand

The mark is **The Vault**: a catenary arch, the strongest shape for an arch built in earth, drawn as stacked beads of printed clay. It also reads as an A.

Type matches the website: Cormorant Garamond 500 for "A.T." and Hanken Grotesk 500 for "3D EARTH". All text in the SVGs is outlined, so no fonts are needed to open them.

Colours: kiln dark `#12110f`, bone `#e9e3d8`, ink on dark `#ebe5da`, ink on light `#16140f`.

## logo/

| File | Use |
| --- | --- |
| `vault-mark-dark.svg`, `vault-mark-light.svg` | The arch alone, for dark and light backgrounds |
| `vault-lockup-dark.svg`, `vault-lockup-light.svg` | Arch with the A.T. 3D EARTH wordmark, for the site header and documents |
| `vault-mark-*-1024.png` | Transparent PNGs of the arch |
| `favicon-32.png`, `apple-touch-icon-180.png`, `icon-512.png` | Browser and phone icons |
| `instagram-avatar-1080.png` | Profile picture |

## card/

Business card, 90 x 55 mm (Australian standard).

- `business-card-print-3mm-bleed.pdf`: send this to the printer. Two pages (front, back), 96 x 61 mm including 3 mm bleed on every side, no crop marks.
- `card-front/back-print-3mm-bleed.svg`: the same, as vectors.
- `card-front/back-trim.svg` and `*-preview.png`: trimmed size, for viewing.

The web line on the back reads `your-domain.com.au` as a placeholder until the domain is chosen. To change it, edit `web=` in `source/cards.py` and re-run `source/final.py` and `source/export.js`.

## source/

Python and Node scripts that draw everything above. They need Cormorant Garamond and Hanken Grotesk TTFs (from Google Fonts) in a `fonts/` folder next to them, plus `shapely` and `fonttools`.
