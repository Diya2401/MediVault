# 03 · Visual identity and body map

[Team start guide](README.md)

## Brand and layout

Display the two-stroke mint and periwinkle M beside the MediVault wordmark. The navigation and favicon share the [original SVG](../public/brand/vault-mark.svg). Use Inter Tight, dark navy action buttons, pale blue surfaces and visible keyboard focus. Metric colors identify measurement types.

Home centers the front/back body atlas between blood pressure and pulse on the left and blood sugar and weight on the right. Below 661 px the atlas sits above two columns of readings. A reading tile opens the inline editor. Recent activity and a short clinical timeline follow the atlas. Historical charts and visit packs share the last section.

Keep metric choices visible while entering a reading. Show paired values for blood pressure and a meal-context choice for glucose. Put local time and private notes under the optional disclosure.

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

The supplied reference now guides the fixed pill navigation, bowl canvas, animated headings, desktop activity pinning and dark final section. Reduced-motion preferences disable these animations.
