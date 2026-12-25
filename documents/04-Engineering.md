# 04 · Engineering and setup

[Team start guide](README.md) · [Shared types](05-Data-Contracts.md) · [Delivery plan](07-Team-Plan.md)

## Target stack

Build one responsive React and TypeScript app with Vite, Tailwind CSS, Lucide React, React Router and Recharts. Use React Context plus a reducer for shared session data. Use a small mock repository so future API calls can replace local operations. No AWS credentials, backend or database are required for the prototype.

The documentation pack contains specifications, an asset and reusable build prompts. The steps below create a new application. The earlier hosted prototype is a separate visual reference. Do not run these scaffold commands in an existing application.

## Bootstrap once

Use Node.js 24 and npm as a proposed team baseline. One teammate runs the following in a parent directory. If the event gives you a repository, create the client inside it and keep its existing Git history.

```powershell
node --version
npm --version
npm create vite@latest medivault -- --template react-ts
cd medivault
npm install
npm install react-router-dom lucide-react recharts react-is
npm install -D tailwindcss @tailwindcss/vite vitest @testing-library/react @testing-library/jest-dom @testing-library/user-event jsdom
npm pkg set "scripts.test=vitest run"
```

Preserve the generated React plugin. Set `vite.config.ts` to the following for a standard Vite React template.

```ts
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
})
```

Start `src/index.css` with `@import "tailwindcss";` and remove the starter demo styles. Keep the CSS import in `src/main.tsx`. Copy the extracted guide folder into `docs/medivault/`, then run these PowerShell commands from the app directory.

```powershell
New-Item -ItemType Directory -Force -Path public/brand
Copy-Item docs/medivault/assets/medivault-logo.webp public/brand/medivault-logo.webp
npm run dev
```

Commit the scaffold, `package-lock.json`, route shell, shared types, first fixtures and one passing test together. Record the chosen versions in the repository. Verify the resolved dependencies together. If the starter already uses another React plugin, retain that plugin in the configuration. These setup commands are proposed for the new build and have not been run against a team repository.

## Everyone else

After cloning the team repository, open the folder containing `package.json`. Run `npm ci` and `npm run dev`. Use the URL Vite prints. Run the following before requesting review.

```powershell
npm run lint
npm test
npm run build
npm run preview
```

The first three checks should pass. The last serves the production build for a browser smoke test. Use `// @vitest-environment jsdom` at the top of component tests. Use pure Vitest tests for selectors.

## Suggested component boundaries

| Location | Responsibility |
|---|---|
| `src/app/` | Layout, hash router, providers, demo reset and errors |
| `src/domain/` | Models, validation, region IDs, selectors, expiry rules and unit tests |
| `src/data/` | Fixture factory, session state, mock repository, file URL cleanup |
| `src/features/map/` | BodyMap, RegionPath, RegionLabel and accessible list |
| `src/features/records/` | FolderBrowser, UploadDialog, ReviewForm, RecordViewer and search |
| `src/features/tracking/` | ReadingForm, MetricSelector, TrendChart and ReadingTable |
| `src/features/timeline/` | Merged timeline, day grouping and type filters |
| `src/features/sharing/` | PackBuilder, GrantDialog, RecipientPreview and ActivityLog |
| `src/ui/` | Common buttons, modal, empty state, toast and form fields |
| `public/brand/` | Supplied logo, served locally |

## Data flow

```mermaid
flowchart TD
  A[Record form] --> C[Validate draft]
  B[Reading form] --> C
  C --> D[Session repository]
  D --> E[Document selector]
  D --> F[Reading selector]
  E --> G[Map and folders]
  E --> H[Timeline]
  F --> H
  F --> I[Trend chart]
  E --> J[Pack review]
  F --> J
  J --> K[Simulated access]
```

Derive counts, charts and folders from the same state. Keep unsaved changes in the form. Inject a clock for expiry tests. Keep selected files in memory, create object URLs only for previews and revoke them on replacement, cancellation, deletion or reset. Do not send form data to analytics or keep a persistent browser cache.

## References

- [Vite setup and runtime requirements](https://vite.dev/guide/)
- [Tailwind CSS with Vite](https://tailwindcss.com/docs/installation/using-vite)
- [Vitest setup](https://vitest.dev/guide/)
