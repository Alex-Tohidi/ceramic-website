# A.T. 3D Earth website and Muqarnas pendant configurator

The logo ("The Vault"), icons and business card print files are in `brand/`.

The studio site has two halves:

- **Products** (`data/products.js`): pieces anyone can design and order, each
  with its own configurator, live price and its own photographs and films,
  shown under the configurator. Now: the Pendant light Muqarnas
  (`products/pendant-light-muqarnas.html`), Babel in Bloom
  (`products/babel-in-bloom.html`), the Frequency Flower
  (`products/frequency-flower.html`), the Candle holder
  (`products/candle-holder.html`), Wall pieces
  (`products/wall-pieces.html`) and Mugs (`products/mugs.html`). Add a product by adding an entry there.
- **Works** (`works.html`, `works-collection.html`): art pieces, kept in
  collections (One of a Kind, 3D Printed, Handmade Ceramics, Archive). The
  Works page shows one cover per collection. A collection shows only a photo,
  a name and a short price line for each piece; choosing a piece opens its
  card with all its photos, its description, its price and a button to add it
  to the basket or ask about it.

The home page (`index.html`) opens on a real clip of a lit pendant, then lists
the products, a few works and the studio. The basket is `basket.html`.

Media for the web lives in `media/`: photos about 1800 px on the long side,
clips 7 s, silent, H.264, under about 2 MB.

The basket lives in the visitor's browser. Payment is not connected yet: the
basket ends in an order request emailed to `ORDER_EMAIL`.

Visitors can attach up to three sketches or drawings to a piece, in the
"Your requests" box on every product page (`js/attachments.js`). Photos are
shrunk in their browser to 1600 px JPEGs; PDFs must be under 1.5 MB. As an
email link cannot carry files, the basket keeps the files in the browser, the
order email names them, and the order dialog offers each one to save so the
visitor can attach it before sending. Limits are in `LIMITS` at the top of
`js/attachments.js`.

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
| `media/products/mugs/` | Under the Mugs designer, and its home page card |
| `media/works/<collection>/` | One collection on the Works page each (`one-of-a-kind`, `3d-printed`, `handmade-ceramics`, `archive`): its pieces, and `about.txt` like an architecture project (line 1 is the collection's name). `media/works/order.txt` sets their order. A collection with no photos yet is not shown. The first four pieces of the first collection are on the home page. To move a piece to another collection, move its file and its `captions.txt` line. |
| `media/architecture/<project>/` | One project on the Architecture page each: its photos and clips, and `about.txt` (first line the name, second line a subtitle, then the text, with a blank line between paragraphs) |
| `media/home/cover.mp4` | The video at the top of the home page (keep this name) |
| `media/architecture/order.txt` | The order of the Architecture projects, one folder name per line; a line `## Name` starts a group (now "Building in earth" and "Computation"). Folders not listed go at the end of the first group. |

In each product or works folder:

- Photos: `.jpg`, `.png` or `.webp`. Clips: `.mp4` (short silent loops).
- `cover.jpg` (optional) is the picture on the home page card, and the first, larger picture on the product page. Without one, the card uses the first photo.
- `captions.txt` (optional) sets the order and the words under each picture, one line per file:
  `file name | title | caption`. Files not listed come after, titled from their file name
  (`glaze-tests.jpg` shows as "Glaze tests").
- A caption starting with `?` shows in **red** on the site: Claude wrote it, not you.
  Check the words, then delete the `?` and the caption turns grey like the rest.

In a Works collection, two more things:

- **Price**: a fourth part on the piece's `captions.txt` line,
  `file name | title | description | price`:

  | You write | The site shows |
  | --- | --- |
  | `$480` | "$480", ready to buy, with an Add to basket button (it can go in the basket once) |
  | `from $1200` | "From $1,200", made to commission, with an Ask about a commission button |
  | `commission` | "Made to commission" |
  | `sold` | "Sold" |
  | `sold for $4000` | "Sold for $4,000" |
  | `not for sale` | "Not for sale" |
  | nothing | no price line, and an Ask about this piece button |

- **More photos of one piece**: give them the same file name with `-2`, `-3`
  and so on at the end (`green-vase.jpg`, `green-vase-2.jpg`,
  `green-vase-3.jpg`). They show inside the piece's card, not as separate
  pieces. Only the first file needs a line in `captions.txt`.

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
| `data/about.js` | The words on the About page (`about.html`): introduction, practice, work history, education, teaching, talks, publications and links. |
| `data/works.js` | Every Works piece in one list for the home page (made from `media/works/`), and YouTube/Vimeo films. |
| `data/profiles.js` | The profiles. One entry per profile; add, remove or disable profiles here. |
| `js/config.js` | Frequency and size limits, clays, glazes, every price input, site copy, the order email (order requests go to `ORDER_EMAIL`). |
| `js/geometry.js` | The pendant generator (pattern rings, mapping onto the profile, stepped cells, top collar). |
| `js/pricing.js` | The price build-up. |
| `js/app.js` | The configurator page: 3D preview, controls, price panel, add to basket. |
| `js/basket.js`, `js/basket-page.js` | The basket and the order request. |
| `js/basket-edit.js` | Opens a basket item back in its designer (`?edit=<id>`) to check or change it; the button then updates that line instead of adding another. |
| `js/attachments.js` | Sketches attached to a request: checks, shrinking, keeping them with the basket. |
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

A porcelain tower on the same Kheper torus pattern: the frequency (5 to 11)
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
square root. That build-up came out too high, so the tower is then marked
down along a straight line through two set prices (`setPrices` in
`js/babel-config.js`): with the default green glaze and the LED light, the
smallest standard tower (frequency 5, 37 cm, 60 cm tall) shows $1,225 and the
largest (frequency 11, 37 cm, 1.2 m) shows $3,065 (the owner took 20% off the
tower on 22 December 2026; they were $1,500 and $3,800). Each breakdown line is
lowered in proportion. Blue (cobalt) adds $200 at full size and the round LED
light under the tower ($120, a placeholder price) are not marked down.

## Candle holder

The candle holder (`js/candle-config.js`, `js/candle-geometry.js`,
`js/candle-pricing.js`, `js/candle-app.js`) follows the toolpath of candle
holder 7 (`ToolPath - Candle holder 7.3dm` in Design files). It is printed face
down: 9 layers of pattern, then the wall grows up from it.

- **Pattern**, 4 to 8: the owner's own curves from `Flat patterns.3dm`
  (Design files), the Kheper torus loops projected flat, kept in
  `data/candle-patterns.js`. Each loop is a rib 5 mm wide and 15 mm deep; they
  all meet at a solid hub in the centre. To change a pattern, export the
  curves again from Rhino.
- **Wall**: in plan it follows the outermost loops of the pattern, lobe by
  lobe, with the inward corners softened so they print.
- **Diameter**, 11 to 20 cm across the face. **Wall height**, 10 to 16 cm (never lower: the candle needs the room).
- **Wall shape**: three presets (Straight, Curved, Tapered) and two sliders
  that copy the two graph mappers in the Grasshopper script. *Curve* is the
  bell: 0 is straight and 100% is the deepest belly that still prints at that
  height (never more than 30% of the radius). *Lean* is the straight line, up
  to 30% wider or narrower at the base (less on a low, wide wall, so there is
  always room for a belly).
- **Printable**: no part of the wall leans more than 35° from upright
  (`maxOverhangDeg` in `js/candle-config.js`).
- **Air holes**: two rings of 2 × frequency holes, 8 mm across, one under
  the face and one near the foot. Half sit in line with the outermost points
  of the pattern, half halfway between, so air flows and light shows.
- **Base**: as in the base toolpath for candle holder 7, a 6 mm clay slab with
  two low printed walls that follow the foot of the shell, 11 mm high inside
  it and 7 mm high outside it, so the shell drops into place and the candle
  stands on the slab. The wall height includes the slab.
- **One piece, dipped glaze**: face and wall are one mesh in one clay
  (porcelain or terracotta). Only the top is glazed: the face and a band under
  it, with drips running down; the rest stays bare clay
  (`js/candle-material.js`; the glaze line and drip lengths are in
  `CANDLE_GEOMETRY`).

The price is the pendant's price build-up (`js/pricing.js`) with the candle
holder's own hours (finishing 0.25 h, glazing 0.5 h, packing 0.25 h,
ordering 0.5 h, print setup 0.25 h), no cord or bulb, 24 pieces sharing a
kiln load and an 8.5% margin (the pendant's is 25%; both were lowered for the
owner's 20% price cut in December 2026, from 20% and 35%). Clay and print time come from the volume of the shape. Change the
hours in `CANDLE_PRICING` in `js/candle-config.js`.

## Wall pieces

The wall piece designer (`js/wall-config.js`, `js/wall-geometry.js`,
`js/wall-pricing.js`, `js/wall-material.js`, `js/wall-app.js`) prints the
torus pattern as an openwork disc to hang on the wall. It is printed flat:
every layer is the same plan, so nothing overhangs and every design prints.

- **Pattern**, 4 up to 17: the owner's curves from `Flat patterns.3dm`
  (Design files), frequencies 4 to 17 kept in `data/wall-patterns.js`. In that file every
  frequency n is n copies of one curve turned about the centre, each a
  periodic cubic B-spline through n control points, so only those points are
  kept. The candle holder's patterns are the same curves. Each loop is a rib
  5 mm wide (one printed bead), as tall as the piece is thick, all meeting at
  a solid hub; the top edges are rounded as a bead of clay is.
- **Most loops for the size**: at least 35% of the face inside the rim stays
  open (`minOpenShare`), so a smaller piece offers fewer loops: up to 9 at
  15 cm, 13 at 20 cm, and all 17 from 24.5 cm up. The owner's frequency 17
  piece of about 30 cm is 42% open. The list is `WALL_MAX_FREQUENCY`; the
  tests print a new one if the geometry changes.
- **Rim**: a 6 mm wall that follows the outermost loops, lobe by lobe, with
  the inward corners softened, as on the candle holder.
- **Diameter** (width), 15 to 35 cm across the rim. **Height**, 1.5 to 5 cm from
  the wall to the glazed front (never thinner than the candle holder's 15 mm face).
- **Glaze on the front only**: the tops of the loops, hub and rim, running
  2 mm down the sides. In the preview it breaks paler over the rounded edges
  and pools darker and glassier where loops cross.
- **Preview**: the piece hangs on a dark wall, lit by a spot high above and in
  front (not drawn), so the ribs are shaded from above and throw their
  shadows down the wall.

The price is the candle holder's (clay, print time, hours) with glazing of
the front only. Height counts as much as width:

- Clay and print time come from the volume of the shape, so they double when
  the height doubles.
- Finishing (0.25 h) and glazing (0.5 h) are for a piece of up to 400 cm³ of
  clay (about 25 cm across and 2 cm high) and grow in step with the clay
  above that (`labourBySize`). Packing, order prep and print setup stay fixed.
- The kiln load is shared by as many pieces as fit on the shelves: 24 at
  18 cm across and 1.5 cm high, fewer by shelf area as the width grows and
  fewer as the height grows (each shelf needs the piece's height plus 15 mm),
  between 4 and 30 (`kilnShare`).
- Margin 23.75%: the owner raised wall pieces by 20% on 22 December 2026,
  after that day's price cut (cost ÷ (1 − 0.2375) is 1.2 × cost ÷ (1 − 0.085)).

Doubling the height adds about 60% to the price, since order prep, packing,
print setup and the glaze materials of the front do not grow with it.
Change it in `WALL_PRICING` in `js/wall-config.js`.

## Mugs

The mug designer (`products/mugs.html`, `js/mug-config.js`,
`js/mug-geometry.js`, `js/mug-pricing.js`, `js/mug-app.js`) follows the
Grasshopper definition `Design files/testmug.gh`. There, each 1 mm layer is a
circle of radius `155 × Linear(Sine(t))`, t running from 0 at the foot to 1
at the rim, where Sine and Linear are its two graph mappers. Their grips, as
saved in the script, are in `MUG_GRAPHS`.

The controls (the page never says "Grasshopper"; visitors do not know it):

- **Width**, 7 to 25 cm: the widest point, outside. It replaces the script's
  155 base radius. **Height**, 10 to 30 cm. Both are plain sliders, as on the
  other products.
- **Wave**: the script's sine graph, drawn as a graph (left the foot, right
  the rim, up wider) with its two grips to drag or move with the arrow keys.
  The first grip sits on a crest, the second where the wave crosses its
  middle line; closer together means more waves, further apart in height
  means deeper ones. The grips stay at least `sineMinGap` apart across,
  which allows up to 12 waves.
- **Depth**, a plain slider: the slope of the script's linear graph (A in
  `A·x + B`, its "multiplier"), from -3 to 3 with 0, a straight wall, in
  the middle. Further from 0 makes the wave deeper; below 0 the wave turns
  over, so the bulges become waists and the waists bulges. **Every design is printable**: the wall never leans more than 45°
  from upright (`maxOverhangDeg`, the owner's limit of 40 to 50°). When a
  choice would pass it, the depth is held back to the deepest wave that
  prints (`printableDepth` in `js/mug-geometry.js`), the slider rests there
  and a note says why.

**Default** sets everything back to the studio's standard mug, the owner's
choice: a gently curved mug 11 cm wide and 10 cm high (depth 0.05, the wave graph at
the script's saved grips, so dragging it shapes the wall), without a handle. The script's own
depth was 1.15. Under the depth: what the mug holds (filled to 1 cm
under the rim), the rim and foot, and the steepest lean of the wall. The
washing note is `MUG_COPY.care`.
The 3D view opens on **Profile**, looking straight at the side so the outline
is the drawn wave (the owner asked for one side view, not two); **From
above** is the other view. It stands back to fit the piece as it is, and its
dimension lines measure the mug without the handle.

The mug has a 4 mm wall, a 6 mm floor and an optional handle; it is glazed
inside and out with the candle holder's glaze shader, the bottom 4 mm left
bare.

**Price** (`MUG_PRICING` in `js/mug-config.js`, `js/mug-pricing.js`): the
pendant's build-up, with

- the mug's own hours: finishing 0.1 h, glazing 0.1 h (dipped), packing
  0.1 h, ordering and file prep 0.05 h, print setup 0.05 h;
- glaze materials at a third of the pendant's rate per cm², since a mug is
  dipped in a thin coat and the run-off goes back in the bucket;
- a 10% failure allowance and 10% overhead: the pendant's overhead before
  the owner's 20% price cut of December 2026, which left the mug as it was;
- a kiln share that follows the size (`kilnShare`): a load holds 10 pieces
  the size of a pendant (30 cm across and high), and smaller pieces share it
  by the room they take, up to 100 small mugs;
- a 20% margin, as the candle holder;
- **the handle, $25 to $40** on the price (`handleExtra`,
  `handleExtraFor` in `js/mug-pricing.js`): $25 on the smallest mug
  (7 × 10 cm), rising in step with width and height to $40 on the largest
  (25 × 30 cm), to the whole dollar: $27 on the standard mug, $30 at
  15 × 15 cm, $33 at 18 × 20 cm. It is made separately and attached by hand
  (`MUG_COPY.handle`). Both choices show their price, and the breakdown
  shows the handle's amount.

The owner set the standard mug (11 × 10 cm) at $70 without a
handle, $95 with one. That gives about $55 for the smallest cup (7 × 10 cm,
no handle), $115 at 15 × 15 cm, $170 at 18 × 20 cm and $355 for the largest
(25 × 30 cm, about 9 litres), all straight and without a handle. Postage is
not in these prices.

## Pricing (Muqarnas pendant)

All amounts are AUD excluding GST, from the pricing plan. Lines marked with
the mesh are computed from the chosen design:

- Clay (mesh): wall area × 4 mm × 1.9 g/cm³, at $6.30/kg porcelain or three quarters of that for terracotta, plus 15% waste
- Glaze materials (mesh): glazed area, inside and outside, scaled from $400 for 12,800 cm²
- No hardware: the bulb, cord, socket and chain are an option, below
- Printing (mesh): toolpath (area ÷ 1.35 mm layers) at F1600, plus 0.5 h setup, at $37.50/h
- Finishing, glazing, packing and order prep by the hour
- Firing: $300 bisque + $500 glaze per load, shared by 10 pendants; cobalt blue adds $200 per load
- 10% failure allowance, 5% overhead, 37.5% margin, 2.5% payment fees. The
  owner lowered every price by about 20% in December 2026 by taking it from
  these (they were 15%, 10% and 35%); materials, hours and firing stay as
  they were. Later that month the pendant went up 20% again: 37.5% makes the
  price exactly 1.2 times what the 25% margin gave. The candle holder uses an 8.5% margin (was 20%; wall pieces were then raised again, see Wall pieces),
  Babel in Bloom's two set prices are 20% lower, and the mug is unchanged.
- Pendant uplift (`PENDANT_COST_UPLIFT`, owner, 22 December 2026): clay,
  glaze materials, printing and glazing (inside and outside) are each 16%
  higher than the rules above, which puts the pendant up about 10% (9% at
  20 cm, 11% at 37 cm). The candle holder and mugs don't use it.
- Reversed glazing: $30 on top
- Light fitting (a tick box, `electrics` in `js/config.js`): $150 on top, for
  an Edison (E27) crown silver globe, cord, socket and chain, wired and
  tested. Without it the price is for the shade alone.
- Height (0.8 to 1.5): scales the shade in height only. Clay, glaze and print
  time are measured on the stretched shape, and the largest diameter shrinks
  so the piece still fits the 37 cm print height.
- Default proportion (button by Height) puts the height back to × 1.
- Kiln-shaped (a tick box, no extra cost): the order asks for the wavy,
  uneven rim the kiln gives when the rim grips the shelf in firing. The 3D
  view's "Shaped by the kiln" shows a random example (`kilnDistort` in
  `js/geometry.js`); "Another one" shows a new one. It does not change the
  price.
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
- Hanging: from the centre point, or from the ring of centre triangles.
  Frequency and diameter redraw the sheet live as the slider moves.
- Opens at Alex's chosen design: frequency 27, 30 cm, hung from the ring of
  centre triangles, 3-fold, gravity 60, hinge 20, panel stiffness 41
  (`FREQ.default` in `js/flower-drape.js`, `state` in `js/flower-app.js`, the
  slider values in the page).
- 3D view: one side view, with the fold colours always on (amber ridges fold
  up, cobalt valleys fold down), "Drop again" and a "Flat pattern" switch on
  the view itself, and a "From below" button that turns the camera to look
  up at the piece (press again for the side view).
- Not for sale online yet: a large "Under construction" note at the top of
  the options shows a design number (for example `FF-F27-D30-R-3X-POR`:
  frequency, diameter in cm, C centre point or R centre ring, fold rhythm,
  clay) and an email button with the design filled in. The Woven vessel page
  has the same note with design number `WV-01`. Remove the notes (the
  `build-note` blocks) once the products can be ordered. "Copy the folded points for Rhino" copies the vertices.
