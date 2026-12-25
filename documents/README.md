# MediVault | Team start guide

**Frontend prototype · 24 December 2026 · Team brief v1.0**

<img src="../public/brand/vault-mark.svg" alt="MediVault monogram" width="76">

A patient can find a report by clicking a body region, log readings between appointments and choose what a caregiver can see for the next visit.

> **Demo boundary** — Use fictional data. All changes stay in memory and reset on refresh. Sharing and document extraction are simulations. No files, readings or invitations leave the browser.

The [current project context](Context.md) and [design guide](03-Design.md) describe the implemented application. The numbered build prompts record the original prototype brief.

**For a quick start** — Extract this ZIP before opening the guides. Give one developer the [master build prompt](10-Build-Prompt.md) or divide work using [the feature prompts](11-Feature-Prompts.md). Choose one approach to avoid duplicate implementations.

## What changed

| Decision | How to implement it |
|---|---|
| Use the approved logo | Use the [MediVault monogram](../public/brand/vault-mark.svg) for the header and favicon. |
| Keep manual tracking | Start with paired blood pressure, weight, pulse and blood glucose. No device connection. |
| Keep the map focused | Only saved documents light up body regions. A reading never changes the map. |
| Make sharing selective | A pack starts with zero readings. Add individual readings explicitly. Never share the complete journal by default. |
| Stay frontend-only | Use React, TypeScript, Vite and mock services. The team can demo without AWS keys. Check the event rules separately. |

## Start here

1. Read [Product scope](01-Product.md) together. Agree on the three-minute demo in [QA and demo](08-QA-Demo.md).
2. Pick names for the two parallel workstreams in [Team plan](07-Team-Plan.md). Choose one person to integrate the shared types and fixtures first.
3. Follow [Setup and architecture](04-Engineering.md) once. Copy this entire folder into `docs/medivault/` in the team repository, keeping the assets folder beside these guides.
4. Use the feature guides below when opening issues. If an older prompt conflicts with this pack, follow this version.

| Teammate needs | Open |
|---|---|
| Problem, audience, features and limits | [01 · Product](01-Product.md) |
| Screens, navigation and interactions | [02 · User flows](02-User-Flows.md) |
| Logo, colour, SVG and mobile behaviour | [03 · Design](03-Design.md) |
| Local setup, folder layout and component ownership | [04 · Engineering](04-Engineering.md) |
| TypeScript models, service contract and example data | [05 · Data contracts](05-Data-Contracts.md) |
| Reading forms, units, history and charts | [06 · Manual tracking](06-Manual-Tracking.md) |
| Work allocation, Git process and delivery order | [07 · Team plan](07-Team-Plan.md) |
| Acceptance checks, demo story and fallback | [08 · QA and demo](08-QA-Demo.md) |
| UI text, copyable TypeScript fixtures and a reset test | [09 · UI copy and fixtures](09-UI-Copy-Fixtures.md) |
| One coding assistant building the complete frontend | [10 · Master prompt](10-Build-Prompt.md) |
| Teammates building separate components | [11 · Feature prompts](11-Feature-Prompts.md) |

## Reference versus target

[Existing web demo](https://medivault-records-viz.scalyoctet64.chatgpt.site) · [Empty map](https://medivault-records-viz.scalyoctet64.chatgpt.site/#empty)

The live reference has not been changed for this handoff. It was built in plain HTML, CSS and JavaScript. It demonstrates map navigation, uploads, folders, search, a timeline, visit packs and simulated sharing. This pack defines the next React build, including the new logo and manual readings. Treat the hosted demo as public. Do not enter personal information.

**First integration checkpoint** — In an empty vault, save one fictional chest report and one BP reading. The chest count stays at one, both entries appear on the timeline, and the reading stays out of the visit pack until selected.
