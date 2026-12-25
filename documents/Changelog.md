# Changelog

## [2026-12-25 22:25]

### [Category: UI] Reference styling

Added Inter Tight, the fixed pill navbar, animated bowl canvas, text reveals, glowing action dots, desktop activity pinning and dark historical section. Updated index.html, AppShell.tsx, OverviewPage.tsx, primitives.tsx, index.css, added Atmosphere.tsx and updated Context.md and Changelog.md. Reduced motion and hidden-tab handling are included. Google Fonts uses a system fallback when unavailable.


## [2026-12-25 21:54]

### [Category: UI] — Dashboard and inline readings

Rebuilt Home around the interactive front/back atlas and four latest reading tiles, followed by recent activity, a five-entry timeline, metric-filtered historical charts and visit-pack actions. The dashboard uses the selected profile's actual session data. On phones the atlas precedes a two-column reading grid.

Replaced the reading dialog with a shared inline editor on Home, Tracking and Timeline. Direct metric buttons expose the relevant measurement fields. Time and private notes expand separately. Existing validation, duplicate resolution, editing and shared-access confirmations continue through the session repository. Changing family profiles dismisses unfinished reading entries.

Introduced the MediVault monogram, favicon, floating navigation, updated typography and shared action styles. Simplified folder labels, reading filters, timeline badges, reminder descriptions and visit-pack actions. These changes reduce repeated information and keep the common reading workflow on the current page.

**Files changed**

- Brand and shell — `index.html`, `public/brand/vault-mark.svg`, `src/index.css`, `src/app/AppShell.tsx`, `src/ui/primitives.tsx`.
- Dashboard and navigation — `src/features/overview/OverviewPage.tsx`, `src/features/map/BodyMap.tsx`, `src/features/records/RecordsPage.tsx`, `src/features/timeline/TimelinePage.tsx`, `src/features/reminders/RemindersPage.tsx`, `src/features/sharing/SharingPage.tsx`.
- Readings — `src/features/tracking/ReadingEditor.tsx` replaces `src/features/tracking/ReadingFormModal.tsx`. Updated `src/features/tracking/TrackingPage.tsx` and `src/features/tracking/TrendChart.tsx`.
- Tests — `src/app/profiles.test.tsx`, `src/features/app.integration.test.tsx`, `src/features/map/map.test.tsx`.
- Documentation — `documents/README.md`, `documents/03-Design.md`, `documents/04-Engineering.md`, `documents/Context.md`, `documents/Changelog.md`.

Verification for the reference update: production build and lint passed. All 42 tests passed before the final shell recovery. The test environment cannot render canvas. Browser visual verification remains pending. Vite reports a large bundle warning. The reference scroll-expanding navbar action is not implemented.
