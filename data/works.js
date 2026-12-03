// The Works page, one entry per piece, newest first. The home page shows the
// first four. Paths are relative to the site root (put files in media/works/).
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

export const WORKS = [
  { kind: "photo", title: "Muqarnas pendant, copper green", year: 2026, caption: "Porcelain, 30 cm", size: "wide" },
  { kind: "clip", title: "Printing the first tiers", year: 2026, caption: "Clay printer, 1.35 mm layers" },
  { kind: "photo", title: "Muqarnas pendant, cobalt blue", year: 2026, caption: "Porcelain, 25 cm" },
  { kind: "photo", title: "Glaze tests", year: 2026, caption: "Copper, iron and manganese on porcelain" },
  { kind: "clip", title: "Lit from below", year: 2026, caption: "Crown-silvered bulb, the inside glowing", size: "tall" },
  { kind: "photo", title: "Muqarnas pendant, iron brown", year: 2026, caption: "Terracotta, 35 cm" },
  { kind: "video", title: "From file to kiln", year: 2026, caption: "How a pendant is made" },
  { kind: "photo", title: "Studio", year: 2026, caption: "" },
];
