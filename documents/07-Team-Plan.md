# 07 · Team plan and contribution guide

[Team start guide](README.md) · [Engineering](04-Engineering.md) · [QA](08-QA-Demo.md)

## First team meeting

In 20 minutes, identify the actual event deliverables, agree on the patient story and choose who owns each workstream. Run through the end-to-end acceptance test before assigning individual screens.

| Responsibility | Suggested owner | Name to fill in |
|---|---|---|
| Integration, routes, shared state, body map and documents | Workstream A | __________ |
| Manual tracking, timeline, visit pack and sharing UI | Workstream B | __________ |
| Verification and demo | Each person reviews the other's work | __________ |
| Presentation and event submission | Choose one presenter and a backup | __________ |

These are work areas, not a fixed team size. With three people, give visit packs and sharing to the third person. With four, move the map and records to a dedicated frontend owner. One person should coordinate changes to the shared types and navigation.

## Implementation order

| Issue | Owner | Depends on | Done when |
|---|---|---|---|
| MV-01 · Scaffold and branding | A | — | App runs locally, agreed logo and five navigation items appear, lint and build pass. |
| MV-02 · Contracts and fixtures | B | — | Shared types, six records, four readings, empty mode and fixed test clock are available. |
| MV-03 · Session and selectors | A | 01, 02 | Reset, unique counts, folder filters and latest-reading tests pass. |
| MV-04 · Reading form and trends | B | 02 | Four metrics, BP pair validation, edit/delete, chart and table work with fixtures. |
| MV-05 · Map and folder browser | A | 03 | Front/back, region callouts, General and keyboard folder navigation work. |
| MV-06 · Record upload and review | A | 05 | Sample or local file saves once, preview works, tag edits and deletion update the map. |
| MV-07 · Timeline and search | B | 03, 04 | Shared timeline filters both item types. Document search opens the correct record. |
| MV-08 · Visit packs | B | 03, 04 | Suggested documents can be removed, readings require selection and preview matches saved IDs. |
| MV-09 · Access simulation | A | 03, 08 | Grant, view, expiry, revoke, edit invalidation and activity log behave consistently. |
| MV-10 · Integration and rehearsal | Both | 06, 07, 09 | [Acceptance checks](08-QA-Demo.md) pass and a second person can run the demo. |

**Parallel start** — A creates the app and shell. B prepares models and fixtures independently, then starts the form against mock state. Merge a minimal working example before polishing the screens.

**First checkpoint** — One document and one reading can be created and viewed on the same timeline. Only the document colours the map.

**Second checkpoint** — Assemble the consultation pack from live session state and run revocation from the simulated preview.

**Final checkpoint** — Freeze new features, fix failures and rehearse on the presentation device. Confirm any event-specific requirements separately before committing to a schedule.

## Working agreement

Use short branches and review each other's changes. Examples below assume the team uses a `main` branch and a remote named `origin`. Start from a clean working tree.

```powershell
git switch main
git pull --ff-only origin main
git switch -c feature/MV-04-reading-form
```

Implement, run lint, tests and build, then inspect the diff and stage only the intended files. Adjust paths to your actual changes.

```powershell
git status
git diff
git add src/features/tracking
git diff --staged
git commit -m "feat(tracking): add paired BP entry and validation"
git push -u origin feature/MV-04-reading-form
```

Open a pull request. Keep fixtures fictional and never commit credentials, private documents, real names or medical screenshots. If a contract changes, update the affected guide and tests in the same pull request.

## Copy into a pull request

```md
### Issue and change
MV-__

### How to verify
1.
2.

### Checks
- [ ] Main flow and empty/error states tested
- [ ] Narrow screen and keyboard tested
- [ ] No real data, access tokens or external requests added
- [ ] Lint, tests and build pass
- [ ] Shared contracts and docs updated where needed

### Remaining limitations
```
