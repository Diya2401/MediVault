# 10 · MediVault master frontend prompt

**How to use** — Open the team's repository in your coding assistant. Include this guide, its sibling Markdown files and the supplied logo as context. Paste the block below for a complete build. If several people work at once, use [the separate feature prompts](11-Feature-Prompts.md) after completing the shared foundation. Only one person should run the full build prompt.

```text
Build a working frontend-only prototype called MediVault for an AWS ideation event. A patient can locate medical documents using an interactive body map, manually log readings between appointments and prepare a selective visit pack for a doctor or caregiver. Deliver a functional UI with coherent state and runnable tests.

Inspect the repository first. Preserve existing work. If docs/medivault exists, read README.md, the product brief and the shared data contracts there. Use the uploaded logo and manual tracking even if an older prompt says to exclude them. Do not edit a hosted reference site, deploy, create a backend, request secrets or provision cloud resources.

STACK AND BOUNDARIES
Use React with TypeScript, Vite, Tailwind CSS, Lucide React, React Router with hash routes, and Recharts. Use a shared Context/reducer, pure selectors and a session-only mock repository. Keep local files in memory and dispose of preview URLs. Use fictional data only. No AWS calls, external AI, OCR, accounts, analytics, sensors, wearables, monitoring alerts, medical advice or real sharing. Do not persist user inputs. Display a clear demo notice and let users switch between an empty vault and populated demo with confirmation.

VISUAL DIRECTION
Use the supplied four-tile blue logo on charcoal from assets/medivault-logo.webp. Copy it to public/brand/medivault-logo.webp for the app. Place it beside MediVault in the header. Preserve its proportions. Never substitute the old shield. Use DM Sans or system sans, navy text, a cool pale background, white panels, blue primary actions, soft borders and restrained shadows. Keep dense content readable. Use accessible contrast and clear type hierarchy. No marketing hero, pricing, sidebar full of inactive links or fake controls.

Provide five destinations: Overview, Records, Tracking, Timeline and Sharing. The first screen is the actual patient dashboard. On desktop, place the full-body map on the left, approximately 55% of available content width. On the right show recent documents and a Prepare for a visit panel. Include easy access to latest manual readings. Keep Upload record, Add reading and search discoverable. On narrow screens stack the map first, keep touch targets usable and place region labels in a list if necessary.

BODY MAP AND FILES
Create an original vector human figure with individually interactive SVG paths, subtle anatomical shading, small white separation lines and Front/Back controls. Include head, neck, chest, back, abdomen, pelvis, paired arms, hands, thighs, knees, lower legs and feet. Preserve patient left/right across views. No flat raster hotspots. Use gray for every empty region. Apply stable RGB colour to regions with saved documents, such as violet head, coral chest, turquoise abdomen and blue left knee. Colour represents document presence only. Show accessible region names, connector lines and distinct document counts. Support Tab, Enter, Space and pointer activation.

Clicking a region opens Records → Body region → Condition or category → Document with breadcrumbs. Empty regions offer an upload with the region preselected. Include a General folder for whole-body documents. A file can have multiple region tags but exists only once. General is exclusive. Recompute counts on every save, edit and delete. Never colour the map because of a manual reading.

Provide local PDF, PNG and JPEG selection up to 10 MiB, drag-and-drop and a Use a sample document button. Show editable title, date, document type, region tags, category and optional provider and note. Only built-in fixtures may have simulated summaries. For other files preview the original and request manual details. Do not guess unclear handwriting. Include edit, confirmation before delete, empty states and search by title, region, category, date or note.

MANUAL TRACKING
Add a working Tracking page with the latest value per metric, labelled form, history table, metric filter, 7-day, 30-day and all-time views and responsive charts. Default to all time. Support paired systolic/diastolic BP in mmHg, weight in kg, pulse in bpm and blood glucose in mg/dL with optional meal context. Store measured time, manual source and an optional private note. Display local time. Store instants in UTC. Allow only positive finite inputs. BP and pulse require integers. Weight and glucose allow two decimal places. A BP pair is one entry. Validate incomplete pairs, future times and duplicate submissions. Avoid medical interpretations and clinical thresholds.

Allow editing, backdating and deleting. Sort by measurement time. Plot BP in two labelled series and other metrics separately. Never substitute zero for missing days. Include an accessible table, empty state and a single-value state. Show a merged timeline filtered by All, Documents or Readings. Keep document dates stable across time zones.

VISIT PACK AND SIMULATED SHARING
Suggest saved documents from the selected folder or region. Let the patient change the selection. Start every new pack with no readings checked. Add only explicitly selected readings, excluding private notes. Show the exact items and require review before saving. Support document-only, reading-only and mixed packs. Reject empty packs.

Create a simulated view-only grant for a fictional doctor, caregiver or family member. Support 2 hours, 1 day or 7 days. Show recipient preview, expiry, revoke and activity log. Copy the selected IDs into each grant. Never expand prior access automatically. Revoke affected grants before editing or deleting included data. Deny new opens and close active previews at expiry or revocation. Explain that no invitation is sent and no real access control exists.

FIXTURES AND ACCEPTANCE
Use the provided 09-UI-Copy-Fixtures.md when available. Otherwise seed six fictional documents including ECG, cardiology notes, chest X-ray, left-knee X-ray, complete blood count and one combined right arm/hand note. Add two BP pairs, one weight and one glucose entry. Leave pulse empty. Verify six unique files, four readings, ten timeline items and three chest reports.

Run lint, tests and production build. Test 360 px, 768 px and desktop widths. Test keyboard navigation, empty map to first upload, adding a BP pair without altering map counts, multi-region deduplication, pack review, expiry and revocation. Provide local run instructions, a file summary, tests actually run and remaining limitations. Do not claim any simulated feature is connected to a live service.
```
