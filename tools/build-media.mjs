// Builds data/media.js from the files in media/, so photos and clips can be
// changed by adding, replacing or deleting files, without touching code.
//
//   media/products/<product id>/   photos and clips under that product's
//                                  configurator (ids are in data/products.js)
//   media/works/<collection>/      a collection on the Works page (One of a
//                                  kind, 3D printed, Handmade ceramics,
//                                  Archive): its pieces, and about.txt as for
//                                  architecture below; media/works/order.txt
//                                  sets their order. Here captions.txt takes a
//                                  fourth part, the price, and a piece can
//                                  have more photos (see below).
//   media/architecture/<project>/  one Architecture project each: its photos
//                                  and clips, and about.txt (first line the
//                                  name, second line a subtitle, then the
//                                  text, paragraphs split by a blank line);
//                                  media/architecture/cover.jpg heads the page,
//                                  media/architecture/order.txt sets the order
//                                  and groups of projects
//
// In each folder:
//   - photos: .jpg .jpeg .png .webp      clips: .mp4 (short, silent loops)
//   - a clip's still: the same name as the clip, as .jpg (shown before it plays)
//   - "cover.jpg" (optional): the picture on the home page card, and the first,
//     larger picture on the product page; otherwise the card uses the first
//     photo
//   - captions.txt (optional): one line per file, in the order to show them:
//         lit-from-below.mp4 | Lit from below | Glazed porcelain, lit
//     file name | title | caption (a caption starting with "?" shows in red,
//     to be checked). Files not listed come after, by name,
//     titled from their file name ("glaze-tests.jpg" -> "Glaze tests").
//
// Works collections only:
//   - price, a fourth part of the captions.txt line:
//         green-vase.jpg | Green ribbed vase | Stoneware, copper glaze | $480
//     "$480" ready to buy, "from $1200" made to commission, "sold",
//     "not for sale", or nothing (js/works-price.js reads it)
//   - more photos of one piece: the same file name with -2, -3 ... on the
//     end ("green-vase-2.jpg", "green-vase-3.jpg"). They show inside the
//     piece's card, not as pieces of their own.
//
// Run: node tools/build-media.mjs   (GitHub runs it for you on every push
// that changes media/, see .github/workflows/media.yml)

import { readdirSync, readFileSync, writeFileSync, existsSync, statSync } from "node:fs";
import { join, extname, basename } from "node:path";

const ROOT = new URL("..", import.meta.url).pathname;
const PHOTO = new Set([".jpg", ".jpeg", ".png", ".webp"]);
const CLIP = new Set([".mp4", ".webm"]);

const titleFrom = (file) => {
  const s = basename(file, extname(file)).replace(/^\d+[\s._-]*/, "").replace(/[-_]+/g, " ").trim();
  return s ? s[0].toUpperCase() + s.slice(1) : file;
};

// a cover with no line in captions.txt is titled with the product's name
const coverTitle = (rel) => titleFrom(basename(rel));

function readCaptions(dir) {
  const f = join(dir, "captions.txt");
  if (!existsSync(f)) return [];
  return readFileSync(f, "utf8").split(/\r?\n/)
    .map((l) => l.trim()).filter((l) => l && !l.startsWith("#"))
    .map((l) => { const [file, title, caption, price] = l.split("|").map((x) => (x ?? "").trim()); return { file, title, caption, price: price ?? "" }; });
}

// "green-vase-2.jpg" is another photo of "green-vase.jpg" (or .mp4 ...), when
// that first file is in the same folder: [first file, number], else null.
function extraOf(f, files) {
  const m = basename(f, extname(f)).match(/^(.+?)[\s_-]+(\d{1,2})$/);
  if (!m || +m[2] < 2) return null;
  const first = files.find((x) => x !== f && basename(x, extname(x)) === m[1] && (PHOTO.has(extname(x).toLowerCase()) || CLIP.has(extname(x).toLowerCase())));
  return first ? [first, +m[2]] : null;
}

function scan(rel, { pieces = false } = {}) {
  const dir = join(ROOT, rel);
  if (!existsSync(dir) || !statSync(dir).isDirectory()) return { items: [], cover: null };
  const files = readdirSync(dir).filter((f) => !f.startsWith("."));
  const has = new Set(files);
  const clips = files.filter((f) => CLIP.has(extname(f).toLowerCase()));
  // stills that belong to a clip are not shown as photos of their own
  const stills = new Set(clips.map((c) => [".jpg", ".jpeg", ".png", ".webp"].map((e) => basename(c, extname(c)) + e).find((s) => has.has(s))).filter(Boolean));
  const media = files.filter((f) => {
    const e = extname(f).toLowerCase();
    return CLIP.has(e) || (PHOTO.has(e) && !stills.has(f));
  });
  // works collections: a piece's further photos ride with its first one
  const more = new Map();
  if (pieces) {
    for (const f of media) {
      const x = extraOf(f, media);
      if (x) more.set(x[0], [...(more.get(x[0]) ?? []), { f, n: x[1] }]);
    }
  }
  const extras = new Set([...more.values()].flat().map((x) => x.f));
  const shown = media.filter((f) => !extras.has(f));
  const caps = readCaptions(dir);
  const listed = caps.map((c) => c.file).filter((f) => shown.includes(f));
  // the cover leads, unless captions.txt places it elsewhere
  const coverFile = files.find((f) => /^cover\.(jpe?g|png|webp)$/i.test(f));
  const rest = shown.filter((f) => !listed.includes(f) && f !== coverFile).sort();
  const order = coverFile && !listed.includes(coverFile) ? [coverFile, ...listed, ...rest] : [...listed, ...rest];
  const items = order.map((f) => {
    const c = caps.find((x) => x.file === f) ?? {};
    const path = `${rel}/${f}`;
    const title = c.title || (f === coverFile ? coverTitle(rel) : titleFrom(f));
    // A caption starting with "?" was written by Claude rather than taken
    // from the owner's own text: shown in red until the owner has checked it
    // (a temporary review marker; delete the "?" to clear it).
    const check = (c.caption || "").startsWith("?");
    const caption = (c.caption || "").replace(/^\?\s*/, "");
    const item = { title, caption, alt: caption ? `${title}: ${caption}` : title, ...(check ? { check: true } : {}) };
    if (pieces) {
      item.id = basename(f, extname(f)).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
      // a sold piece's amount stays out of the public list
      if (c.price) item.price = /^sold\b/i.test(c.price) ? "sold" : c.price;
      const rest = (more.get(f) ?? []).sort((a, b) => a.n - b.n).map((x) => `${rel}/${x.f}`);
      if (rest.length) item.more = rest;
    }
    if (CLIP.has(extname(f).toLowerCase())) {
      const still = [...stills].find((s) => basename(s, extname(s)) === basename(f, extname(f)));
      return { kind: "clip", clip: path, ...(still ? { poster: `${rel}/${still}` } : {}), ...item };
    }
    return { kind: "photo", image: path, ...item, ...(f === coverFile ? { lead: true } : {}) };
  });
  const first = items[0] && (items[0].image ?? items[0].poster);
  return { items, cover: coverFile ? `${rel}/${coverFile}` : first ?? null };
}

const products = {};
const pdir = join(ROOT, "media/products");
if (existsSync(pdir)) {
  for (const id of readdirSync(pdir).filter((d) => statSync(join(pdir, d)).isDirectory()).sort()) {
    products[id] = scan(`media/products/${id}`);
  }
}
const works = scan("media/works").items;

// Works collections: media/works/<collection>/ each, with about.txt like an
// architecture project. Each is a cover on the Works page and opens as
// works-collection.html?c=<folder>.
const worksCollections = [];
const wdir = join(ROOT, "media/works");
if (existsSync(wdir)) {
  for (const id of readdirSync(wdir).filter((d) => statSync(join(wdir, d)).isDirectory()).sort()) {
    const m = scan(`media/works/${id}`, { pieces: true });
    worksCollections.push({ id, ...readAbout(join(wdir, id), id), items: m.items, cover: m.cover });
  }
  // media/works/order.txt (optional): collection folder names, one a line
  const of = join(wdir, "order.txt");
  const order = existsSync(of) ? readFileSync(of, "utf8").split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith("#")) : [];
  const rank = (id) => (order.includes(id) ? order.indexOf(id) : order.length);
  worksCollections.sort((a, b) => rank(a.id) - rank(b.id));
}

// Architecture: one project per folder, in order.txt order, else by folder name
function readAbout(dir, id) {
  const f = ["about.txt", ...(existsSync(dir) ? readdirSync(dir).filter((x) => /\.txt$/i.test(x) && x !== "captions.txt" && x !== "README.txt") : [])].map((x) => join(dir, x)).find(existsSync);
  const lines = f ? readFileSync(f, "utf8").replace(/^\uFEFF/, "").split(/\r?\n/) : [];
  const title = (lines.shift() ?? "").trim() || titleFrom(id);
  let subtitle = "";
  if (lines.length && lines[0].trim()) subtitle = lines.shift().trim();
  const paragraphs = lines.join("\n").split(/\n\s*\n/).map((p) => p.replace(/\s*\n\s*/g, " ").trim()).filter(Boolean);
  return { title, subtitle, paragraphs };
}
const architecture = [];
// media/architecture/cover.jpg (optional): the picture at the top of the page
const archCover = ["jpg", "jpeg", "png", "webp"].map((e) => `media/architecture/cover.${e}`).find((f) => existsSync(join(ROOT, f))) ?? null;
const adir = join(ROOT, "media/architecture");
// media/architecture/order.txt (optional): the order of the projects, one
// folder name per line; a line "## Name" starts a group of projects. Folders
// not listed are added, by name, to the end of the first group.
function readOrder() {
  const f = join(adir, "order.txt");
  if (!existsSync(f)) return [];
  let group = "";
  return readFileSync(f, "utf8").replace(/^\uFEFF/, "").split(/\r?\n/).map((l) => l.trim())
    .filter((l) => l && !(l.startsWith("#") && !l.startsWith("## ")))
    .flatMap((l) => (l.startsWith("## ") ? ((group = l.slice(3).trim()), []) : [{ id: l, group }]));
}
if (existsSync(adir)) {
  const ids = readdirSync(adir).filter((d) => statSync(join(adir, d)).isDirectory()).sort();
  const order = readOrder().filter((o) => ids.includes(o.id));
  const firstGroup = order[0]?.group ?? "";
  const unlisted = ids.filter((id) => !order.some((o) => o.id === id)).map((id) => ({ id, group: firstGroup }));
  const lastOfFirst = order.findLastIndex((o) => o.group === firstGroup);
  order.splice(lastOfFirst + 1, 0, ...unlisted);
  for (const { id, group } of order) {
    const m = scan(`media/architecture/${id}`);
    architecture.push({ id, ...(group ? { group } : {}), ...readAbout(join(adir, id), id), items: m.items, cover: m.cover });
  }
}

const out = `// Made by tools/build-media.mjs from the files in media/. Do not edit by
// hand: add, replace or delete files in media/ instead (see the README).

export const PRODUCT_MEDIA = ${JSON.stringify(products, null, 2)};

export const WORKS_MEDIA = ${JSON.stringify(works, null, 2)};

export const WORKS_COLLECTIONS = ${JSON.stringify(worksCollections, null, 2)};

export const ARCHITECTURE = ${JSON.stringify(architecture, null, 2)};

export const ARCHITECTURE_COVER = ${JSON.stringify(archCover)};
`;
const target = join(ROOT, "data/media.js");
const before = existsSync(target) ? readFileSync(target, "utf8") : "";
if (before !== out) writeFileSync(target, out);
console.log(`data/media.js: ${Object.entries(products).map(([k, v]) => `${k} ${v.items.length}`).join(", ")}, works ${works.length} + ${worksCollections.length} collections, architecture ${architecture.length}${before === out ? " (unchanged)" : ""}`);
