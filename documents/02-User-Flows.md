# 02 · Screens and user flows

[Team start guide](README.md) · [Design guide](03-Design.md) · [Data contracts](05-Data-Contracts.md)

## Screen map

Use hash routes for a static demo. Keep the demo profile menu available on every screen. Close transient dialogs on navigation. Back should return to the previous folder or list.

| Route | What the patient sees | Primary action |
|---|---|---|
| `#/` | Body map, recent files, latest readings, next visit | Upload record or add reading |
| `#/records` | Region folders, General and all unique documents | Browse folders |
| `#/records/:regionId` | Category folders and regional documents | Open a category or upload into this region |
| `#/records/:regionId/:categoryId` | Breadcrumbs, filtered files and count | Open a document |
| `#/record/:id` | Original, summary, date, tags and provenance | Edit, include in pack or delete |
| `#/tracking` | Latest readings, metric filter, chart and accessible table | Add, edit or delete a reading |
| `#/timeline` | Combined events by local day | Filter All, Documents or Readings |
| `#/sharing` | Visit packs, simulated grants and activity log | Review or revoke |
| `#/pack/:id` | Pack contents with separate document and reading sections | Preview simulated share |

Use opaque IDs in routes. Never place a patient's name, reading, condition text, filename or summary in a URL. Invalid IDs, including stale links after reload, lead to a helpful empty state and a way back.

## A · Upload and retrieve

1. Select **Upload record**. Choose a fictional file or **Use a sample document**. Accept PDF, PNG or JPEG up to 10 MiB. Show a clear error for other files.
2. Show title, date, document type, one or more body regions, condition/category and optional provider and note. Preselect the current folder when available.
3. Offer prepared details only for known fixtures. For other files derive a draft title from the filename and let the patient fill in the rest. Never pretend a file was analysed.
4. Require review. **Save record** updates the map, folders and timeline together. **Cancel** discards the draft and temporary preview. Provide **View folder** after saving.
5. Select the coloured body region, open its condition folder and inspect the original. Editing a tag moves the record in the folder view. Deleting asks for confirmation and lists affected packs.

## B · Log a reading

Open **Tracking → Add reading**. Choose a metric, enter the value or pair, review the unit and local time, and save. The newest reading appears at the top of the relevant history. A backdated entry keeps its original chronological position. See [manual tracking](06-Manual-Tracking.md) for exact form rules.

## C · Prepare and share a visit pack

1. From a folder, choose **Create visit pack**. Give it a name. Suggest saved documents from the chosen folder or region. Explain why those documents were selected.
2. List selected documents first and allow removal. Under **Add readings**, show dates, units and individual checkboxes, initially clear. Do not automatically include notes.
3. Preview the exact contents and item counts. Allow document-only, reading-only or mixed packs, but disable saving an empty pack.
4. Select a fictional recipient, role and duration. Show “Simulation only. No invitation will be sent.” before confirming.
5. Open **View as recipient**. The preview contains only approved items, with no edit controls or navigation into other records. Log each simulated open.
6. Revoke access or advance the demo clock past expiry. Check the preview again. Deny new opens immediately and close any active recipient view.

## D · Edge cases

| Situation | Expected interaction |
|---|---|
| One file covers two regions | Two paths lead to one record ID. Selecting both paths still adds the file only once to a pack. |
| No specific body region applies | Use General. Clear specific regions when General is selected and vice versa. |
| Unclear handwriting | Keep the original. Show “Needs review” and allow manual classification. Never guess missing data. |
| An item in an active share is edited or removed | Warn the patient. Revoke affected shares, update draft packs and require a fresh confirmation before sharing again. |
| No data or no search results | Offer a relevant action such as Add reading, Upload record or Clear search. |
| Destructive demo reset | Confirm first. Clear files, readings, packs, grants and activity, then load the chosen fixture set. |
