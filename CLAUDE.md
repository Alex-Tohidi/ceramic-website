# CLAUDE.md

Notes for Claude when working on this repository. The README is the owner's
guide; this file is the working rules. Read both before changing anything.

## What this is

The public website of **A.T. 3D Earth**, a small Australian studio making
3D-printed, hand-glazed ceramics and lighting. It is a static site: plain
HTML, CSS and JavaScript modules, no build step, no framework. three.js comes
from a CDN; fonts come from Google Fonts.

The site has four parts:

- **Products** (`data/products.js`, `products/*.html`): pieces anyone can
  design and order. Each has its own page, and most have a live 3D
  configurator and price.
  - Pendant light Muqarnas: `products/pendant-light-muqarnas.html`,
    `js/app.js`, `js/geometry.js`, `js/pricing.js`, `js/config.js`,
    `data/profiles.js`. (`products/muqarnas-pendant-light.html` is only a
    redirect to the old address; keep it.)
  - Babel in Bloom: `products/babel-in-bloom.html`, `js/babel-*.js`.
  - Candle holder: `products/candle-holder.html`, `js/candle-*.js`
    (pattern 4 to 8, diameter, wall height and wall shape, printable by
    construction).
  - Wall pieces: `products/wall-pieces.html`, `js/wall-*.js`,
    `data/wall-patterns.js` (pattern 4 to 17, fewer on small pieces; diameter, height;
    glazed on the front only).
  - Mugs: `products/mugs.html`, `js/mug-*.js` (width, height and the sine
    and linear graphs of `Design files/testmug.gh`: plain sliders, the
    wave as a draggable graph, a Default button, and a depth held back so
    the wall never leans past 45°; the page never says "Grasshopper").
  - Frequency Flower: `products/frequency-flower.html`, `js/flower-*.js`
    (the pendant's frequency pattern as a hinged sheet folded by gravity;
    not for sale online yet).
- **Works** (`works.html`, `js/works-page.js`; `works-collection.html?c=<folder>`,
  `js/works-collection.js`, `js/works-price.js`; `data/works.js`): art pieces
  in collections (One of a Kind, 3D Printed, Handmade Ceramics, Archive). The
  Works page is one cover per collection; a collection is a quiet grid (photo,
  name, short price line) and each piece opens a card with its photos,
  description, price and a basket or enquiry button.
- **Architecture** (`architecture.html` lists projects,
  `architecture-project.html?p=<folder>` shows one, `js/architecture.js`):
  earthen and printed building projects (Many Little Hands, Concrete 3D
  Printing, Ceramic Domes, Super Adobe).
- **Basket** (`basket.html`, `js/basket.js`, `js/basket-page.js`): kept in
  the visitor's browser. Each item links back to its designer, which opens
  with that item's settings and updates it (`js/basket-edit.js`). There is no payment: it ends in an order request
  emailed to `ORDER_EMAIL` in `js/config.js`.

Shared by every page: `js/site.js` (basket count, lattice background, footer
year), `js/background.js`, `css/styles.css`. Every product page also loads
`js/product-template.js` (render note and the "Your requests" box) and
`js/product-media.js` (its photos under the configurator). Sketches a
visitor attaches in "Your requests" are handled by `js/attachments.js`.

## Run and test

```sh
npm start   # python3 -m http.server 8000, open http://localhost:8000
npm test    # node --test tests/*.test.mjs (geometry and pricing), Node 18+
```

Pages are ES modules, so open them through the server, not as `file://`.
Run `npm test` after any change to `js/geometry.js`, `js/pricing.js`,
`js/babel-*.js`, `js/candle-*.js`, `js/wall-*.js`, `js/mug-*.js`, `js/works-price.js` or `js/config.js`. For visual changes, take a screenshot with
Playwright (Chromium is preinstalled in cloud sessions) and look at it before
saying it works.

## Brand rules

- **Name**: "A.T. 3D Earth". Page titles end in `· A.T. 3D Earth`.
- **Logo**: "The Vault", a catenary arch drawn as stacked beads of printed
  clay that also reads as an A. Files are in `brand/logo/`. The site header
  and footer use `brand/logo/vault-lockup-dark.svg`; favicons are
  `brand/logo/favicon-32.png` and `apple-touch-icon-180.png`. Use the
  existing SVGs: do not redraw, recolour, stretch or replace the mark with
  text. `brand/source/` holds the scripts that drew it; `brand/README.md`
  explains every file and the business card.
- **Colours**: kiln dark `#12110f`, bone `#e9e3d8`, ink on dark `#ebe5da`,
  ink on light `#16140f`. On the site, use the CSS tokens at the top of
  `css/styles.css` (`--bg`, `--surface`, `--ink`, `--muted`, `--line`, ...)
  rather than new hex values.
- **Type**: Cormorant Garamond 500 for headings and the wordmark, Hanken
  Grotesk for text and small uppercase labels. No other fonts.
- **Look ("Kiln")**: a dark room with the lit object in it. The interface
  stays quiet and monochrome so the only colour comes from the clay, glaze
  and photographs. Square corners (`--radius: 0`). The faded frequency 32
  lattice sits behind every page.
- **Voice**: short, plain, concrete sentences in Australian English
  ("colour", "metre"). Prices in AUD, excluding GST until `gstRegistered` is
  turned on. The footer says "Designed and made in Australia"; do not add the
  Australian Made logo until the studio holds a licence (see the README).
- **Honesty**: renders are labelled indicative (`js/product-template.js`).
  Do not invent reviews, stock levels, awards or clients.

## Frontend design

For any design, layout or styling work on the site (new pages, sections,
components, restyling), use the frontend design skill
(`distinctive-frontend-design`) first, and apply it within the brand rules
above: the Kiln look, the CSS tokens, the two fonts and the Vault logo stay
as they are.

## Photos and clips

Photos and clips are plain files in `media/`; the site reads the list in
`data/media.js`, which `tools/build-media.mjs` writes. **Never edit
`data/media.js` by hand.** After adding, replacing or deleting files in
`media/`, run `node tools/build-media.mjs` and commit both. On GitHub, the
`media.yml` Action also shrinks photos, makes clips silent H.264 with a still,
and rebuilds the list on every push that touches `media/`.

| Folder | Shows on |
| --- | --- |
| `media/products/<product id>/` | That product's page, under the configurator, and its home page card |
| `media/works/<collection>/` | One Works collection, with `about.txt`; `media/works/order.txt` sets the order; the first four pieces also on the home page |
| `media/architecture/<project>/` | One Architecture project, with `about.txt` |
| `media/architecture/cover.jpg` | The top of the Architecture page |
| `media/home/cover.*` | The home page cover video: `cover.webm` (with transparency) and `cover.mp4`, with stills `cover.webp` and `cover.jpg`. Keep these names. |

In each folder:

- Photos `.jpg/.jpeg/.png/.webp`, at most about 1800 px on the long side.
  Clips `.mp4`, short silent loops, H.264, under about 2 to 4 MB, each with a
  still of the same name as `.jpg`.
- `cover.jpg` (optional) is the home page card and the first, larger picture.
- `captions.txt` (optional) sets the order and words, one line per file:
  `file name | title | caption`. Lines starting with `#` are ignored. Files not
  listed come after, by name, titled from the file name.
  A caption that starts with `?` shows in red: it was written by Claude, not
  taken from the owner's own text, and waits for the owner to check it. Mark
  every caption you write yourself this way; the owner deletes the `?` once
  it is right. (`check: true` does the same for the About page picture.)
- `about.txt` (Architecture only): line 1 the project name, line 2 a
  subtitle, then paragraphs separated by a blank line.

**Where the owner's photos come from**: the OneDrive folder
`C:\Users\Alext\OneDrive\Website AT` on their computer, with one folder per
section (`Products - Pendant light Muqarnas`, `Products - Babel in Bloom`,
`Products - Candle holder`, `Works`, `Architecture`, `Home cover video`,
`About - photos of me and studio`, ...). Text files there give the order,
captions and wording. Copy from there into the matching `media/` folder,
make the files web-ready (resize, strip audio, compress) before committing,
and keep the owner's order and captions exactly as written.

## Common changes

- **Add a product**: add an entry to `PRODUCTS` in `data/products.js` (`id`,
  `name`, `href`, `tagline`, optional `cta`, or `soon: true`); create
  `products/<id>.html` by copying `products/woven-vessel.html` (photos only)
  or a configurator page; put its media in `media/products/<id>/`; rebuild
  the media list. The home page lists products in `PRODUCTS` order.
- **Add a Works piece**: put the file in its collection's folder,
  `media/works/<collection>/`, and a line in that folder's `captions.txt`:
  `file | title | description | price` (`$480`, `from $1200`, `sold`,
  `not for sale`, or nothing). More photos of the same piece are named
  `<file>-2.jpg`, `<file>-3.jpg`. YouTube or Vimeo films go in `EXTRA_WORKS`
  in `data/works.js`.
- **Add an Architecture project**: create `media/architecture/<project>/`
  with photos, `about.txt` and optional `captions.txt`; rebuild. It appears
  on the list and gets its own page with no HTML to write.
- **Add a page**: copy the header, nav and footer from an existing page at
  the same folder depth (paths in `products/` start with `../`). The nav is
  repeated in every HTML file: Products, Works, Architecture, Studio,
  Contact, Basket. Change it in all of them.
- **Prices, clays, glazes, limits, order email**: `js/config.js` for the
  pendant, `js/babel-config.js` for Babel in Bloom, `js/candle-config.js` for the
  candle holder, `js/wall-config.js` for wall pieces, `js/mug-config.js` for mugs. The README explains every
  price line; update the README when a price rule changes.
- **Pendant profiles**: `data/profiles.js`, exported from Rhino with
  `tools/export_profiles.py` (see the README).

Keep the README in step with any change to how things work.

## Live preview (Claude artifact)

The site is previewed as a private multi-file Claude artifact, "A.T. 3D Earth
· Ceramic lighting": https://claude.ai/artifact/4SGYN56oupYwgKBMcSv5hy
It holds the same files at the same paths as this repository (HTML, `css/`,
`js/`, `data/`, `brand/logo/` and `media/`).

After a change is merged, or when the owner asks to see it, republish the
changed files to that artifact with `publish_files` (mode `patch`, files
named by their repository path, `base_version` from `get_artifact`). Send
only what changed; use `remove` for files deleted from the repository.
Large originals (raw phone photos, long videos) never go to the artifact,
only the web-ready versions from `media/`.

## Working rules

- Keep it a static site: no bundler, framework or server code unless the
  owner asks for one. New JavaScript is an ES module in `js/`.
- Content (products, works, captions, copy) lives in `data/`, `media/` and
  `js/config.js`, not hard-coded in HTML.
- Escape any text from data before putting it in HTML (each module has an
  `esc` helper).
- Every image needs `alt` text; keep `loading="lazy"` on grid images.
- Do not commit raw camera files, `node_modules/`, or the `.gitignore`d
  preview PNGs.
- Work on a branch and open a pull request into `main`; do not push to
  `main`.
