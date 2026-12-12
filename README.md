# A.T. 3D Earth website and Muqarnas pendant configurator

The logo ("The Vault"), icons and business card print files are in `brand/`.

The studio site has two halves:

- **Products** (`data/products.js`): pieces anyone can design and order, each
  with its own configurator, live price and its own photographs and films,
  shown under the configurator. Now: the Pendant light Muqarnas
  (`products/pendant-light-muqarnas.html`), Babel in Bloom
  (`products/babel-in-bloom.html`) and the Frequency Flower
  (`products/frequency-flower.html`). Add a product by adding an entry there.
- **Works** (`works.html`, `data/works.js`): one-of-a-kind art pieces, made to
  commission and not sold as products. Slots are placeholders until photographs
  are added.

The home page (`index.html`) opens on a real clip of a lit pendant, then lists
the products, a few works and the studio. The basket is `basket.html`.

Media for the web lives in `media/`: photos about 1800 px on the long side,
clips 7 s, silent, H.264, under about 2 MB.

The basket lives in the visitor's browser. Payment is not connected yet: the
basket ends in an order request emailed to `ORDER_EMAIL`.

The look ("Kiln": dark room, lit object, Cormorant Garamond headings and
Hanken Grotesk text) is set by the colour and type tokens at the top of
`css/styles.css`.

"Designed and made in Australia" appears in the footer and at the basket. The
licensed Australian Made logo can replace the map in `images/made-in-australia.svg`
once the studio holds a licence from the Australian Made Campaign.

## Changing photos and clips

Photos and clips are plain files in folders. Add, replace or delete a file
and the site follows; no code to edit.

| Folder | Where it shows |
| --- | --- |
| `media/products/pendant-light-muqarnas/` | Under the Muqarnas pendant configurator, and its home page card |
| `media/products/babel-in-bloom/` | Under the Babel in Bloom configurator, and its home page card |
| `media/products/frequency-flower/` | The Frequency Flower's home page card |
| `media/products/candle-holder/` | The Candle holder page, and its home page card |
| `media/products/wall-pieces/` | The Wall pieces page, and its home page card |
| `media/works/` | The Works page (one-of-a-kind pieces), first four on the home page |
| `media/architecture/<project>/` | One project on the Architecture page each: its photos and clips, and `about.txt` (first line the name, second line a subtitle, then the text, with a blank line between paragraphs) |
| `media/home/cover.mp4` | The video at the top of the home page (keep this name) |

In each product or works folder:

- Photos: `.jpg`, `.png` or `.webp`. Clips: `.mp4` (short silent loops).
- `cover.jpg` (optional) is the picture on the home page card, and the first, larger picture on the product page. Without one, the card uses the first photo.
- `captions.txt` (optional) sets the order and the words under each picture, one line per file:
  `file name | title | caption`. Files not listed come after, titled from their file name
  (`glaze-tests.jpg` shows as "Glaze tests").

**On GitHub, in the browser:** open the folder, then *Add file → Upload files*
(or click a file, then the bin icon to delete it), and *Commit changes*. A
GitHub Action (`.github/workflows/media.yml`) then shrinks big phone photos to
web size, makes clips silent and small, adds a still for each clip, and
updates `data/media.js`, the list the site reads. It takes about a minute.
To replace a picture, upload a file with the same name.

**By hand:** after changing files, run `node tools/build-media.mjs`.

## The configurator

A static website where customers design a 3D-printed ceramic Muqarnas
pendant and see its price. They choose:

- **Profile**: the plain shape the pattern is wrapped onto (Dome = profile 1, Flat dome = profile 2, a placeholder until its corrected curve arrives, Cone = profile 3)
- **Pattern frequency**: 4 to 31, the Kheper torus frequency
- **Diameter**: 20 cm up to the largest size that fits the 37 cm print height
- **Clay**: porcelain (white) or terracotta (brown)
- **Glaze**: cobalt blue, copper green, iron brown, manganese black or white; on the upward faces, inside and out (recommended), or reversed (on the walls, upward faces bare, $30 extra)

The 3D preview and the price update live. No Rhino Compute or ShapeDiver:
the geometry is generated in the browser by `js/geometry.js`.

![Configurator preview](docs/preview.png)

The page background is the frequency 32 lattice, drawn as SVG and tinted with the chosen glaze. The preview has a crown-silvered bulb inside: its mirrored cap sends the light up, so only the inside of the shade glows ("From below, lit" view).

## Run it

It is plain HTML and JavaScript modules, with three.js loaded from a CDN.
Serve the folder with any static server:

```sh
npm start            # python3 -m http.server 8000, then open http://localhost:8000
npm test             # geometry and pricing tests (Node 18+)
```

It can be hosted as-is on GitHub Pages, Netlify, Cloudflare Pages or any web host.

## Where things live

| File | What to change there |
| --- | --- |
| `media/` | Photos and clips (see "Changing photos and clips"). `data/media.js` is made from it. |
| `data/works.js` | Placeholders for the Works page until `media/works/` has files, and YouTube/Vimeo films. |
| `data/profiles.js` | The profiles. One entry per profile; add, remove or disable profiles here. |
| `js/config.js` | Frequency and size limits, clays, glazes, every price input, site copy, the order email (order requests go to `ORDER_EMAIL`). |
| `js/geometry.js` | The pendant generator (pattern rings, mapping onto the profile, stepped cells, top collar). |
| `js/pricing.js` | The price build-up. |
| `js/app.js` | The configurator page: 3D preview, controls, price panel, add to basket. |
| `js/basket.js`, `js/basket-page.js` | The basket and the order request. |
| `js/site.js` | Shared by every page: basket count, background, design direction picker. |
| `tools/export_profiles.py` | Exports a profile curve from a Rhino `.3dm` file. |

## Adding a profile

1. In Rhino, model the profile as a revolved surface: rim at the bottom, apex on the axis.
2. Export its curve:

   ```sh
   pip install rhino3dm
   python tools/export_profiles.py "Kepper Mokarnas.3dm" --list
   python tools/export_profiles.py "Kepper Mokarnas.3dm" --object 523 --id profile-4 --name "Bell"
   ```

3. Paste the printed entry into `data/profiles.js`.

That is all: the preview, the plain-profile thumbnail, the size limit from the
printer height and the price all come from that entry. Set `enabled: false` to
hide a profile without deleting it.

## How the geometry is made

This follows the KheperMogharnas Grasshopper definition:

1. **Pattern.** The Kheper torus loops for frequency *n* cross on *n* - 1 rings
   plus the centre. Ring *k* sits at normalised radius sin²(πk / 2n) with *n*
   points, odd rings turned by half a step. This matches the Rhino curve
   intersections to within 0.015 mm.
2. **Mapping.** The flat pattern is wrapped onto the profile along the surface:
   disc centre to the apex, disc edge to the rim. Tier heights fall out of
   that, so they are not equal.
3. **Cells.** Matched against the freq 32 sample mesh in the Rhino file. Each
   ring is raised toward the ring inside it by t = 0.3 of the gap. The flat
   lattice (every point joined to the two straddling points of the next ring)
   becomes vertical walls, and each lattice diamond gets a sloped roof rising
   to its inner tip. Every roof triangle is glazed, inside and out, down to
   the rim.
4. **Bottom.** No plain band: the shade is cut flat just under the lowest full
   row of roofs and dropped to z = 0, so the pattern runs to the bottom edge.
   The diameter limit is worked out from this cut height for each profile and
   frequency.
5. **Top.** Rings inside the cord opening (6.5% of the diameter, at least 2 cm)
   or with cells narrower than 8 mm are dropped, and a plain collar follows the
   profile up to the opening.
6. **Print lines.** The 1.35 mm clay layers are drawn in the shader as fine
   horizontal ridges (`js/layerLines.js`).

The order request carries the design code (profile, frequency, diameter, clay,
glaze) so the exact piece can be rebuilt in Grasshopper for slicing.

## Babel in Bloom

A porcelain tower on the same Kheper torus pattern: the frequency (5 to 17)
is the number of circles in the plan and the number of levels. Level k sits
on ring n − k of the pattern, its wall zig-zags between that ring and the one
inside it, and every other face is cut with an arch. The glaze is sprayed
strongest at the base, fading to a white summit. The tower stands on a solid
10 cm base. Each level is a hollow lobed wall with an arch cut through every
lobe, and runs down inside the level below, so the rings of cells between
levels are open voids from above. Diameter 20 to 37 cm; height from the
golden ratio × the diameter (the standard, with a reset button) up to 1.2 m.

The price follows the commission quote (`js/babel-config.js`,
`js/babel-pricing.js`): at 37 cm, frequency 8, 10 and 13 give the quoted
$4,000, $4,515 and $5,265 at the quoted 110 cm height; other frequencies
follow straight lines through those points. Other sizes scale clay, printing,
glaze and kiln share with diameter × height and the hand work with its
square root. Blue (cobalt) adds $200. The
round LED light under the tower is an option at a placeholder price.

## Pricing (Muqarnas pendant)

All amounts are AUD excluding GST, from the pricing plan. Lines marked with
the mesh are computed from the chosen design:

- Clay (mesh): wall area × 4 mm × 1.9 g/cm³, at $6.30/kg porcelain or three quarters of that for terracotta, plus 15% waste
- Glaze materials (mesh): glazed area, inside and outside, scaled from $400 for 12,800 cm²
- Hardware $100 (chain and cord $80, bulb $20)
- Printing (mesh): toolpath (area ÷ 1.35 mm layers) at F1600, plus 0.5 h setup, at $37.50/h
- Finishing, glazing, wiring, packing and order prep by the hour
- Firing: $300 bisque + $500 glaze per load, shared by 10 pendants; cobalt blue adds $200 per load
- 15% failure allowance, 10% overhead, 35% margin, 2.5% payment fees
- GST is off until `gstRegistered` is set to `true`

Change any of these in `js/config.js`.

## The Frequency Flower

`products/frequency-flower.html` takes the idea of the Lab's triangle disk
drape (a Flower of Life sheet, every edge a hinge, folded by gravity) and uses
the pendant's frequency pattern instead. The visitor chooses the frequency
(3 to 31, the Rhino flat-pattern sets), the diameter, where it hangs from, the
fold rhythm and the clay, and the sheet folds live.

- Pattern (`js/flower-drape.js`): ring k of the pattern sits at
  R sin^2(pi k / 2n) with n points, odd rings turned half a step, as in
  `js/geometry.js`. The centre joins ring 1 in a ring of n equal triangles,
  one per petal; each band between rings holds 2n triangles, all different
  in size. The sheet is cut at ring n - 1, as the pendant is.
- Physics: position-based dynamics as in the Lab simulator (rigid or
  stretchy panels, hinge stiffness, gravity), plus tethers that stop the
  many small triangles from stretching. Fold rhythms are the divisors of n:
  n-fold would lock the sheet flat.
- No price yet: the page shows "On request" and an email button with the
  design filled in. "Copy the folded points for Rhino" copies the vertices.
