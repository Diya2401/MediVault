# 01 · Product scope

[Team start guide](README.md) · **MediVault — Intelligent Health Records & Care Coordination**

## Problem

A patient arrives for a follow-up with an ECG somewhere in the phone gallery, an old consultation in a paper file and home readings in a notebook. The family member accompanying them does not know which report the doctor requested. Forwarding the entire collection exposes unrelated information.

## Solution

MediVault organises patient-selected documents into body-region and condition folders, offers a journal for manually entered readings and helps prepare a reviewable set of records for an appointment. The patient controls which items appear and how long the simulated recipient can view them.

## One story to build around

Aarav is preparing for a cardiology follow-up. He opens **Chest → Cardiology**, finds an ECG and a visit note, and records a new home BP measurement. He prepares a visit pack for his sister, includes one selected reading, leaves out an unrelated X-ray and revokes the simulated share after the visit.

| Person | Goal | Limits in this prototype |
|---|---|---|
| Patient | Organise documents, correct tags, log readings and choose what to share | One fictional profile, no real login |
| Family member or caregiver | See the information needed to accompany the patient | Simulated read-only recipient preview |
| Clinician | Review originals and measurements the patient selected | Same simulated preview, no clinician account |

## Scope for this iteration

| ID | Deliverable | Acceptance condition |
|---|---|---|
| R1 | Upload and review | Select a sample PDF or image, correct title, date, region and category, then save or cancel. |
| R2 | Body map and folders | Select a coloured area, open a condition folder and find the document. General records remain accessible separately. |
| R3 | Manual readings | Add, edit and delete BP, weight, pulse and glucose. View the history and trends with explicit units. |
| R4 | Search and timeline | Search documents by title, region, category, date or note. Filter a chronological timeline by item type. |
| R5 | Visit packs | Suggest documents by folder or region, allow changes and explicitly opt in each measurement. |
| R6 | Sharing simulation | Preview exactly the selected items, choose duration, simulate opening and revocation, and inspect activity. |
| R7 | Repeatable demo | Offer populated and empty states, restore fixtures, and clear all temporary data on reload. |

If time is short, ship the end-to-end story before extra chart styles, additional file types or alternate layouts. No silent expansion of the recipient's access.

## Deliberately deferred

- Live authentication, network uploads, remote databases and real access links.
- Wearables, automatic sensor feeds, health alerts and emergency monitoring.
- Live OCR, generative summaries, diagnosis, treatment suggestions and medicine recognition.
- Hospital integrations, appointment booking, payments and caregiver task scheduling.

## Demo success

A teammate who did not build the screen can locate the ECG by body region, log a BP pair, make a pack excluding unrelated information and demonstrate revocation without editing code. Treat this as a team acceptance test. Collect usability feedback before claiming time savings, clinical benefit or improved outcomes.

## Decisions to confirm at kickoff

- Check the event's actual submission format, cloud requirements, deadline and judging criteria.
- Assign the integration owner and presenter in [the work plan](07-Team-Plan.md).
- The first four reading types and the two-workstream split are proposed defaults. Change them in the contracts, tests and build prompt together.
