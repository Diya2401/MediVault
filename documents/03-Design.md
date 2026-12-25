# 03 · Visual identity and body map

[Team start guide](README.md) · [Original logo](assets/medivault-logo.webp)

<img src="assets/medivault-logo.webp" width="112" alt="Four rounded blue tiles grouped on a charcoal background">

## Brand direction

Use the supplied four-tile blue mark beside the **MediVault** wordmark. This original WebP is the agreed reference. Preserve the shape, orientation and aspect ratio. Keep the dark background in the prototype. For the React app, copy it to `public/brand/medivault-logo.webp`. Display the image at about 40 px wide with automatic height and 10 px between the mark and name. Use an empty alt attribute when the wordmark is adjacent. Use “MediVault” when the logo stands alone.

The file is a small raster reference. Do not upscale it as a hero graphic, trace it from memory or substitute a shield. Confirm permission and obtain a clean source asset before a public brand launch.

## Suggested UI tokens

These are implementation choices inspired by the mark, not an exact colour measurement of the uploaded image.

| Token | Value | Usage |
|---|---|---|
| Ink | `#15263F` | Headings and body copy |
| Secondary | `#52657A` | Labels, dates and hints |
| Primary | `#205EB5` | Main actions with white text |
| Focus | `#1355A8` | Visible keyboard ring with white offset |
| Canvas | `#F4F7FB` | App background |
| Surface | `#FFFFFF` | Panels and dialogs |
| Tint | `#EAF3FF` | Selected background |
| Divider | `#DBE4EE` | Borders and separators |

Use DM Sans with a system sans-serif fallback. Start with a 32 px page title, 20 px panel headings, 16 px body text and 14 px labels. Use an 8 px spacing rhythm, 16 px panel corners and quiet borders. Use icons with text labels. Keep the body map as the main visual.

## Layout contract

- **Desktop** — Header with Overview, Records, Tracking, Timeline and Sharing. Below it, show search and Upload record. Use roughly 55% width for the map and the remaining space for recent records and visit preparation. A compact readings section links to Tracking.
- **Mobile** — Stack the map first, then recent records, readings and the visit action. Use a compact navigation bar or accessible menu. Keep all actions reachable without hovering. No horizontal page overflow at 360 px.
- **Input and feedback** — Use labelled controls, visible focus, inline errors and textual confirmation. Support Tab, Enter, Space and Escape. Restore focus to the initiating control when a modal closes.

## SVG implementation

Use inline SVG paths with independently focusable regions. Separate adjacent regions with small light gaps. Keep the illustration neutral and proportional. The viewer faces the patient in Front mode, so the patient's left is the viewer's right. Preserve patient-side IDs after switching to Back. Never mirror text.

| Patient region | Stable ID or pair | Display |
|---|---|---|
| Head, neck | `head`, `neck` | Both views |
| Chest, back | `chest`, `back` | Front and back respectively |
| Abdomen, pelvis | `abdomen`, `hips` | Abdomen on front, pelvis on both |
| Arms and hands | `la` / `ra`, `lh` / `rh` | Both views |
| Thighs and knees | `lt` / `rt`, `lk` / `rk` | Both views |
| Lower legs and feet | `ll` / `rl`, `lf` / `rf` | Both views |
| General | `general` | Separate folder outside the figure |

Use grayscale for empty areas. Give occupied regions a stable accent such as violet for head, coral for chest, turquoise for abdomen or blue for left knee. **Colour means that documents exist. It conveys no health status.** Keep other accents stable and non-semantic. Never colour a region from a reading or from an unsaved draft.

For each region, count distinct saved document IDs whose tags include that ID. Display a label and count with a leader line, plus an accessible name such as “Chest, 2 records”. Switch to a text list if labels collide. Provide an equivalent folder route for every region. A click on an empty region opens the preselected upload flow. Recompute from saved data on edit, delete and reset.
