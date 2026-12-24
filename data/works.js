import { WORKS_MEDIA, WORKS_COLLECTIONS } from "./media.js";

// Works: art pieces, kept in collections (media/works/<collection>/, see the
// README). The Works page shows the collections (js/works-page.js) and each
// opens on its own page (js/works-collection.js). WORKS below is every piece
// in one list, in collection order: the home page shows the first four. Paths are relative to the site root (put files in media/works/).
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

const PIECES = [...WORKS_MEDIA, ...WORKS_COLLECTIONS.flatMap((c) => c.items)];

export const WORKS = PIECES.length || EXTRA_WORKS.length ? [...PIECES, ...EXTRA_WORKS] : PLACEHOLDERS;
