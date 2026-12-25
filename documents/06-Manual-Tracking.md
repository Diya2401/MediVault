# 06 · Manual health journal

[Team start guide](README.md) · [Reading data model](05-Data-Contracts.md) · [Acceptance tests](08-QA-Demo.md)

**Decision** — Keep manual tracking in this build. It works without a watch or external account. The journal records what the patient enters. It does not interpret results or provide advice.

## Screen behaviour

- The overview shows the latest saved reading for each metric with its date and unit. Missing values display **No entries yet**. Include **Add reading**.
- The Tracking page offers an entry form, a metric selector, 7-day, 30-day and all-time views, a trend chart and a table. Default to all time so fixed demo data remains visible.
- The history table shows timestamp, value, unit, source and edit/delete actions. Show glucose context alongside the number. Confirm before deleting.
- All entries use source **Manual**. Never imply automatic measurement or continuous monitoring.

## Form contract

| Metric | Fields | Unit | Input format |
|---|---|---|---|
| Blood pressure | Systolic and diastolic in one row | mmHg | Two positive whole numbers, both required |
| Weight | Weight | kg | Positive decimal, up to two decimal places |
| Pulse | Pulse | bpm | Positive whole number |
| Blood glucose | Glucose and optional context | mg/dL | Positive decimal, up to two decimal places |

Every form includes **Measured on** with local date and time defaulting to now, and an optional private note up to 300 characters. Glucose context is fasting, after meal, other or unspecified. Display units beside inputs. Use one unit per metric in v1. Do not guess or silently convert units.

### Validation and correction

1. Reject empty, non-numeric, non-finite, zero or negative values and invalid dates. Respect precision rules. Reject future timestamps using the injected demo clock.
2. If either BP field is missing, show “Enter both blood pressure values.” Never create two separate readings or silently swap the fields.
3. If the same metric and time already exist, show the existing entry and let the patient edit it, cancel or confirm a separate reading. Avoid duplicate saves on double-click.
4. Editing preserves the ID and creation time. If the reading is in an active grant, explain the revocation before committing the change. Cancellation preserves the original data.
5. The rules above validate format only. Avoid clinical thresholds, diagnosis labels, red/green health ratings and medication suggestions.

## Trend calculations

Filter by the selected metric and local calendar window before sorting by measurement time. A seven-day range includes today and the six preceding local dates. Keep the original values. Do not silently average, smooth, fill missing dates with zero or connect a chart through missing days as if readings existed.

| Entries in range | Display |
|---|---|
| 0 | Empty state and Add reading |
| 1 | Single marker and value, no claimed trend |
| 2 or more | Time-scaled observations with a readable table, units and labelled series |

Plot BP with systolic and diastolic series on one mmHg axis. Use distinct point shapes and line styles so colour is optional. Never combine unrelated units on one axis. A table remains available to screen readers and keyboard users.

## Fixtures for QA

The values below are made up for interface testing. They are not clinical reference ranges.

| ID | Measured at, UTC | Reading | Expected display |
|---|---|---|---|
| m1 | 2026-12-20T03:00:00Z | BP | 124/80 mmHg |
| m2 | 2026-12-22T03:00:00Z | BP | 121/79 mmHg |
| m3 | 2026-12-21T04:30:00Z | Weight | 72.4 kg |
| m4 | 2026-12-22T05:00:00Z | Glucose, unspecified | 102 mg/dL |

Pulse begins empty. Use a fixed test clock of `2026-12-24T06:30:00Z`. The timeline contains ten initial items when combined with the six documents. Latest BP is m2 even if m1 is inserted later.

## Sharing rule

Each visit pack starts with zero selected readings. Add specific readings by ID. The patient previews the exact values, dates, units and context. Keep private notes out of every recipient view. Later readings remain private even if they match the same metric, date range or body region.
