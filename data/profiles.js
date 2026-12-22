// Pendant profiles. Each entry is pure data: add an entry to offer a new
// profile, or set enabled: false to hide one. Nothing else needs to change:
// the 3D generator, the plain-profile thumbnails, the size limit (printer
// Z height) and the price all read from this list.
//
// To add a profile: model it in Rhino as a revolved surface (rim at the
// bottom, apex on the axis), then run
//   python tools/export_profiles.py "file.3dm" --list
//   python tools/export_profiles.py "file.3dm" --object <index> --id <id> --name "<name>"
// and paste the printed curve into a new entry below.
//
// Optional per-profile fields:
//   thumbnail: "images/xyz.png"   use a picture instead of the drawn silhouette
//   failureRate: 0.2              override the default failure allowance

export const PROFILES = [
  {
    // Profile 1 from "Kepper Mokarnas.3dm", object 523 (ogive dome, 35 x 36.08)
    id: "profile-1",
    name: "Dome",
    label: "Profile 1",
    enabled: true,
    // [radius, height] from the apex (top) to the rim (bottom), any units.
    curve: [[0, 36.0844], [0.6294, 35.6413], [1.2541, 35.1802], [1.8738, 34.701], [2.4879, 34.2039], [3.0958, 33.6889], [3.697, 33.1561], [4.2911, 32.6057], [4.8775, 32.0379], [5.4556, 31.4529], [6.025, 30.8509], [6.5851, 30.2321], [7.1355, 29.5969], [7.6757, 28.9456], [8.2051, 28.2785], [8.7233, 27.596], [9.2298, 26.8984], [9.7242, 26.1863], [10.206, 25.46], [10.6748, 24.72], [11.1303, 23.9669], [11.572, 23.2011], [11.9995, 22.4232], [12.4126, 21.6338], [12.8109, 20.8333], [13.194, 20.0225], [13.5618, 19.2019], [13.9139, 18.3722], [14.2502, 17.5339], [14.5703, 16.6878], [14.8742, 15.8344], [15.1616, 14.9745], [15.4324, 14.1087], [15.6866, 13.2377], [15.924, 12.3622], [16.1446, 11.4829], [16.3484, 10.6003], [16.5353, 9.7153], [16.7053, 8.8284], [16.8586, 7.9404], [16.9951, 7.0518], [17.115, 6.1634], [17.2183, 5.2757], [17.3052, 4.3895], [17.3759, 3.5052], [17.4306, 2.6236], [17.4693, 1.7451], [17.4924, 0.8704], [17.5, 0]],
  },
  {
    // Profile 2 from "Kepper Mokarnas.3dm", object 524 (half ellipse, 40 x 30).
    // PLACEHOLDER: Alexander will send a corrected curve that only turns flat
    // at the top opening. Replace the curve below with the new export.
    id: "profile-2",
    name: "Flat dome",
    label: "Profile 2",
    enabled: false, // Alex, 22 Dec 2026: removed from the designer
    curve: [[0, 30], [0.8012, 29.9786], [1.6091, 29.9134], [2.4201, 29.8035], [3.2306, 29.648], [4.0368, 29.4466], [4.8348, 29.1995], [5.6208, 28.9071], [6.3908, 28.5705], [7.1413, 28.191], [7.8687, 27.7704], [8.5697, 27.311], [9.2413, 26.8152], [9.8808, 26.2859], [10.4858, 25.7261], [11.0544, 25.1391], [11.585, 24.5282], [12.0783, 23.8952], [12.5577, 23.2378], [13.025, 22.5688], [13.4798, 21.8884], [13.9217, 21.1971], [14.3504, 20.495], [14.7655, 19.7828], [15.1667, 19.0606], [15.5535, 18.329], [15.9256, 17.5883], [16.2829, 16.8391], [16.6248, 16.0817], [16.9513, 15.3166], [17.2621, 14.5443], [17.5568, 13.7654], [17.8354, 12.9802], [18.0975, 12.1893], [18.3431, 11.3932], [18.572, 10.5925], [18.7841, 9.7876], [18.9792, 8.9791], [19.1573, 8.1675], [19.3183, 7.3534], [19.4622, 6.5373], [19.589, 5.7197], [19.6986, 4.9012], [19.7911, 4.0823], [19.8666, 3.2635], [19.9252, 2.4454], [19.9668, 1.6284], [19.9917, 0.8131], [20, 0]],
  },
  {
    // Profile 3 from "Kepper Mokarnas.3dm", object 527 (straight cone, 36 x 40)
    id: "profile-3",
    name: "Cone",
    label: "Profile 3",
    enabled: true,
    // [radius, height] from the apex (top) to the rim (bottom), any units.
    curve: [[0, 40], [2.25, 35], [4.5, 30], [6.75, 25], [9, 20], [11.25, 15], [13.5, 10], [15.75, 5], [18, 0]],
  },
];
