# 11 · Frontend prompts by workstream

[Team start guide](README.md) · [Issue plan](07-Team-Plan.md) · [Full-build alternative](10-Build-Prompt.md)

Use these prompts for parallel development. **Run the foundation once.** After it merges, assign each teammate a separate branch. Attach the logo and referenced guides in each session. For a single coding assistant building everything, use the master prompt instead.

## Shared context for every prompt

```text
Work on the MediVault frontend only. Read the project README, product scope, design guide and shared data contracts in docs/medivault. Use the provided four-tile logo and keep manual tracking. Use fictional in-memory data, React and TypeScript. Preserve other contributors' work and the shared field names. Do not publish, make external data requests, add authentication, introduce wearable integration or infer health information. Implement real local interactions, accessible controls, narrow-screen states and tests. Report changed files, verification and open integration points. Do not claim a test passed unless you ran it.
```

## Prompt A · Foundation, navigation and fixtures

```text
Implement MV-01 through MV-03. Inspect the current repository and scaffold a Vite React TypeScript client only if missing. Follow 04-Engineering.md. Copy the exact supplied WebP to public/brand. Create the five-tab shell, hash routes, global search entry point, reusable accessible dialog, feedback and empty-state components. Add the types and grantStatus from 05-Data-Contracts.md and the fixture factory and test from 09-UI-Copy-Fixtures.md. Implement the session repository, injectable clock and selectors. Provide a populated and an empty reset action with confirmation. Export typed hooks for feature branches. Test that resets are independent, each regional count is distinct, readings never affect the map and grants expire at the exact boundary. Keep feature internals for their assigned owners.
```

## Prompt B · Body map, records and upload

```text
Implement MV-05 and MV-06. Limit work to map and records features and their tests. Use the existing session hooks. Read 02-User-Flows.md and 03-Design.md. Build the segmented SVG front/back figure, visible seams, patient-side IDs, stable colours, grayscale empty state, labels, counts, keyboard actions and alternative folder list. Add browser-only file review and sample upload, category folders, General, search results, record preview, editing and deletion. Expose a document search component for the global search entry point. Handle a single file tagged to two regions without duplicates. Test the left-knee upload, reclassification and delete sequence and General-only behaviour. Keep reading records out of every map selector.
```

## Prompt C · Manual readings and timeline

```text
Implement MV-04 and MV-07 using 06-Manual-Tracking.md and the shared repository. Build a compact latest-readings widget, the four metric forms, paired BP validation, edit/delete, history, 7/30/all filters, chart and equivalent table. Include private notes and glucose context. Add a combined timeline with three filters. Sort by measured time and preserve date-only document dates. Import the document search component when available rather than duplicating it. Test missing BP fields, double submission, future timestamps, a backdated reading, empty pulse history, a single data point and ten initial timeline items. Use no diagnostic colour bands. Leave shared navigation integration to the integration owner.
```

## Prompt D · Consultation packs and sharing

```text
Implement MV-08 and MV-09. Use the mock repository and the flow in 02-User-Flows.md. Support creating a pack from a folder, suggesting its documents and individually opting into readings. Include the recipient preview, item count, role and duration. Keep the access screen and history clear about the simulation. Snapshot selected IDs, never include private reading notes and use the shared clock. Revoke affected grants on content changes, block stale access and log simulated opens or denials. Test d1 and d2 plus m2 with d3 and the private note excluded. Verify that editing the pack does not widen an earlier grant. No external links, messages or real invitations.
```

## Prompt E · Integration and final review

```text
Implement MV-10 after the feature branches merge. Wire the overview, global search, body map, journal, timeline and sharing routes to one session. Remove duplicate state and inactive controls. Review 08-QA-Demo.md and run the checklist at 360, 768 and 1440 px where possible. Verify keyboard interaction, focus return, button states, error messages, empty and populated modes and reset behaviour. Fix any disagreement between counts, timeline and recipient preview. Run lint, unit tests and build, then report pass, fail or untested for each major flow. Leave deployment and all external integrations untouched.
```
