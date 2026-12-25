# MediVault project context

## Current structure

| Location | Responsibility |
| --- | --- |
| `src/app` | Hash router, responsive app shell, family profiles, session and clock providers |
| `src/features/overview`, `map` | Home sections, illustrated atlas and accessible region selection |
| `src/features/records`, `timeline` | Upload, review, search, region/category folders, viewer and chronological entries |
| `src/features/tracking` | Inline manual reading entry, chart and paginated history |
| `src/features/sharing` | Selective visit packs, grant creation, recipient preview, expiry and revocation |
| `src/features/reminders` | Medicine schedules, prescription verification, reminder management and call logs |
| `src/domain`, `src/data` | Typed models, selectors, dates, validation, fixtures, repository and temporary file handles |
| `src/ui`, `src/index.css` | Shared controls, dialogs, pagination, styles and responsive layouts |
| `public/body`, `public/brand` | Front/back atlas images and brand assets |
| `backend` | Python Halloo integration, configuration, scheduling scripts and tests |
| `documents` | Product briefs, operating rules, design guide and session changelog |

## Architecture and features

The React and TypeScript frontend runs with Vite, React Router, Tailwind, Lucide, locally bundled DM Sans and Recharts. The UI reads profile-specific session state. Selectors derive folder counts, latest readings, timelines and chart series. Repository operations validate mutations and handle pack references. FileStore manages local object URLs. Demo sessions use a controlled clock and reset on refresh. The browser prototype and the Python integration have separate execution paths.

Implemented workflows include family switching and creation, front/back body navigation, uploads and metadata review, document search, record viewing, manual readings with editing and deletion, chronological history, selective sharing and simulated recipient previews. The reminders workspace supports prescription review, scheduled doses and call reminders. Product briefs describe prototype scenarios. Additional roadmap commitments require owner approval.

## UI and motion

Home has three sections. The interactive atlas sits between two stacks of latest readings. Recent activity links to records or visit packs, and the short timeline links to documents or metric-filtered reading history. Historical charts and visit preparation close the page. On phones, readings sit below the atlas. Use the shared inline editor on Home, Tracking and Timeline. Its four buttons switch metrics. Optional time and private notes expand on demand. Reading validation, duplicate resolution and grant confirmation run through the existing session operations.

The SVG monogram also serves as the favicon. Navigation supports touch menus, keyboard focus and large text. Shared styles honor reduced motion. New changes should follow the approval and verification process in [RULES.md](RULES.md).

## Development and verification

Use the locked npm dependencies and package scripts. Run `npm run dev` for local development, `npm run build` for a production build, `npm run lint` for ESLint and `npm test` for Vitest. Integration tests use the sample clock and fictional profiles. Backend calls require separate configuration. The UI verification uses fictional data only.

## Reference motion update

Inter Tight loads from Google Fonts with system fallback. Atmosphere.tsx draws the scroll-responsive bowl at 96 by 60 pixels and 30 updates per second. Hidden tabs pause rendering. Reduced motion disables pinning and animations. Desktop activity pins before the dark historical section. CSS view timelines reveal headings in supporting browsers, with entrance-animation fallback.
