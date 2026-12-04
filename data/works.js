import { WORKS_MEDIA } from "./media.js";

// The Works page: one-of-a-kind art pieces, made to commission and not sold
// as products (products and their photographs are in data/products.js).
// One entry per piece, newest first. The home page shows the
// first four. Paths are relative to the site root (put files in media/works/).
//
// Photos and clips: put the files in media/works/ (see the README,
// "Changing photos"); they replace the placeholders below automatically.
// Films on YouTube or Vimeo can still be added by hand in EXTRA_WORKS.
//
// Each entry:
//   title    "Muqarnas pendant, copper green"
//   year     2026
//   caption  optional line under the title (clay, glaze, size, place)
//   kind     "photo" | "clip" | "video"
//     photo: image   "media/works/green-pendant.jpg"   (about 2000 px on the long side)
//     clip:  clip    "media/works/kiln-opening.mp4"    a short silent loop, 5 to 15 s,
//                                                      H.264, under about 4 MB
//            poster  a still from the clip, shown before it plays
//     video: video   a YouTube or Vimeo link, e.g. "https://youtu.be/abc123"
//                    or "https://vimeo.com/123456"; plays when clicked
//            poster  optional still; YouTube's own thumbnail is used otherwise
//   size     optional "wide" (two columns) or "tall" (two rows) for a feature piece
//   alt      what the picture shows, for screen readers
//
// An entry without its file shows a placeholder, so the layout can be set
// up before the photographs and films are ready.

const PLACEHOLDERS = [
  { kind: "photo", title: "Art piece", year: 2026, caption: "Porcelain, one of a kind", size: "wide" },
  { kind: "photo", title: "Art piece", year: 2026, caption: "Porcelain, one of a kind" },
  { kind: "clip", title: "In the studio", year: 2026, caption: "Printing a commission" },
  { kind: "photo", title: "Art piece", year: 2026, caption: "Terracotta, one of a kind" },
  { kind: "photo", title: "Art piece", year: 2026, caption: "Glazed porcelain", size: "tall" },
  { kind: "photo", title: "Art piece", year: 2026, caption: "" },
  { kind: "video", title: "From file to kiln", year: 2026, caption: "How a piece is made" },
];

// YouTube / Vimeo films, added by hand: { kind: "video", video: "https://youtu.be/...", title, year }
const EXTRA_WORKS = [];

export const WORKS = WORKS_MEDIA.length || EXTRA_WORKS.length ? [...WORKS_MEDIA, ...EXTRA_WORKS] : PLACEHOLDERS;
