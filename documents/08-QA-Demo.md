# 08 · Frontend acceptance tests and demo

[Team start guide](README.md) · [Fixture IDs](05-Data-Contracts.md) · [Reading examples](06-Manual-Tracking.md)

These are **planned checks** for the new UI. Mark them complete only after testing the team's build. Use fictional data, the seeded clock and a fresh reset between scenarios.

## Acceptance checklist

| Pass | Scenario | Expected behaviour |
|---|---|---|
| ☐ | Open Overview with the populated fixture | Supplied blue logo, six distinct files and four readings. The chest label shows 3. |
| ☐ | Start empty, add a left-knee X-ray and open Left knee → Knee injury | Only the patient's left knee turns blue. The exact file opens. |
| ☐ | Change the X-ray to Right knee, then delete it | The highlight moves and then disappears. The timeline updates. |
| ☐ | Flip Front and Back | The patient's left stays anatomically correct. Text is never mirrored. |
| ☐ | Open d6 through each arm/hand folder, then search for it | Two valid routes, one result and one timeline item. |
| ☐ | Save only a General report | General shows 1. The whole figure remains grey. |
| ☐ | Cancel a draft, reject a 12 MiB file and try an unsupported format | Helpful text, no phantom counts and no saved partial item. |
| ☐ | Save a manually classified scan with unclear handwriting | Original remains available. No invented medication appears. |
| ☐ | Enter a BP reading with one field missing | Inline error. Saving both fields creates one timestamped row. |
| ☐ | Seed m1 after m2, filter BP and switch date windows | Latest stays m2. Two labelled series use mmHg. Missing days are not zeroes. |
| ☐ | Save a backdated reading, edit it, then delete it | Ordering, latest card, table and chart remain consistent. No changes to map counts. |
| ☐ | Open Timeline with initial fixtures | All shows 10, Documents shows 6 and Readings shows 4. |
| ☐ | Create a pack from Chest → Cardiology | Suggest d1 and d2. No readings or unrelated respiratory report preselected. |
| ☐ | Add m2, review and grant two hours | The preview contains d1, d2 and m2 only. Private notes are absent. |
| ☐ | Add a new reading or append d3 to the saved pack | The earlier grant still shows only its originally approved selection. |
| ☐ | Revoke the grant, then reopen it | Access is denied, active preview closes and activity logs the action. |
| ☐ | Create a new grant and advance time exactly two hours | Status is Expired and preview is denied without needing a page reload. |
| ☐ | Edit or remove an included item | Affected grants are revoked. Removed IDs disappear from packs. |
| ☐ | Refresh after adding data | Temporary changes disappear. The interface clearly explains this behaviour. |
| ☐ | Check widths 360, 768 and 1440 px, plus keyboard-only navigation | No clipped text, hidden actions, overlapping map labels or modal focus loss. |
| ☐ | Inspect network and storage after initial page load | No documents, readings, notes or grants leave the browser or persist after reset. |

## Three-minute presentation

| Time | Action | What to explain |
|---|---|---|
| 0:00–0:20 | Show a fictional patient preparing for a visit. | “The report is in one place, home readings in another, and the family member coming along needs both.” |
| 0:20–0:50 | Start empty. Use the sample upload, choose Left knee and enter Knee injury. | “A coloured region tells us where a record exists.” |
| 0:50–1:15 | Open the coloured region and its folder. Restore the populated demo. | “Now let’s use a profile with several visits.” |
| 1:15–1:45 | Log a fictional BP pair and open the timeline. | “Both numbers stay together, and the readings are separate from document counts.” |
| 1:45–2:15 | Open Chest → Cardiology and create a visit pack. Add the new reading. | “The patient approves the exact documents and readings.” |
| 2:15–2:45 | Simulate a caregiver grant, preview its contents and revoke it. | “The preview excludes everything the patient left out.” |
| 2:45–3:00 | Show the activity log and state the limits. | “This is a browser-only prototype using fictional data. No real document processing or sharing is running.” |

## Rehearsal fallback

Before presenting, start the production preview locally and verify the sample button works without an external file. Keep a screenshot of the map, journal and recipient preview made from your team's fictional fixtures. If a live step fails, say which step was simulated. Never display a real report as a fallback.
