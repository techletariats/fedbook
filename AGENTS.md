# AGENTS.md

Guidance for AI coding agents working in Fedbook.
`CLAUDE.md` is a symlink to this file. Edit `AGENTS.md` only.

## Project

Fedbook is an accountability index of police and other government employees, where people can
also leave reviews (Jade, 2026-12-02). Each profile has their department, what they're known for,
and links to news and video. Reviews don't exist yet. Built in June 2020 with Create React App and
last touched in July 2022.
Read `Documentation/` before starting.

## Real people

Every profile is a real, named person, and some are tied to deaths that got national coverage.

- Never invent or guess facts about a person. Every claim needs a source link, and the profile
  should show that link.
- Don't add home addresses, family members, or personal social accounts. Ask Jade before adding
  any new kind of personal detail.
- `pnpm data` refuses a summary, status or timeline event without its link, and a profile with no
  source at all. Don't weaken those checks.
- Media (`data/media.csv`) follows the same rules: photos only with a reuse license (public
  domain or Creative Commons with attribution) or, when Jade approves it, a credited `video-still`
  (see `data/README.md`), with a credit and alt text, saved in
  `public/profiles/media/`, never hotlinked. Post text is quoted exactly or left out.
- Research by agents goes to the scratchpad first, and gets its links checked, before it's merged
  into `data/`. Jade reviews it before it's pushed.

## URLs (Jade, 2026-12-02)

- Profiles live at `/<role>/<id>` (`/police/martin-folczyk`). No state or city in the profile URL:
  people move departments (Loehmann was rehired elsewhere), and the link must not change.
- `/<role>/<state>` lists a state's profiles. It shares the segment with profile ids, which is why
  every id needs a hyphen.
- `/profile/<id>` 308-redirects to the new address (`next.config.ts`, built from the JSON).
- Search is `/find` (everyone) and `/find/<role>` (one role), with the same filters (Jade,
  2026-12-05). `/browse` 308-redirects to `/find`, keeping the query.
- Departments live at `/departments/<id>`, with an index at `/departments` (Jade asked,
  2026-12-13). The id is always made from the name (`departmentId()`), so a department keeps its
  address when someone adds its row. The folder wins over `[role]`, so no role may be called
  `departments`.
- The old `snapshot.json` had placeholder `salary`, `badge`, `dob` and `zipcode` values. They were
  dropped when profiles moved to CSV (2026-12-02). Don't bring them back as columns.

## Departments

- `data/departments.csv` and `data/department_links.csv` are optional extras on top of the
  profiles: adding a profile never needs them, and `pnpm data` prints the departments without a
  row. When you add a profile from a new department, add the row too if you can source it.
- They ship in the build (`src/data/departments.json`), not in Firestore. The people on a page come
  from `getProfiles()`.
- The same sourcing rules apply: an about needs its link, socials must be linked from the official
  site, and news is about the agency, balanced.
- `department` is the agency at the time of what someone is known for. Don't word a list as
  current staff.
- On profile cards the department link sits beside the name's stretched link, never inside it.

## Stack

Rebuilt in Next.js on 2026-12-02 (Jade's decision), on the `next-rebuild` branch. The old Create
React App version is in git history.

- **Next.js 16** (App Router), React 19, TypeScript in strict mode. Next 16 is newer than most
  training data: read `node_modules/next/dist/docs/` before using an API you're unsure of.
- **Look:** Tailwind v4 and shadcn/ui, copied from Communalists (`~/Developer/communalists`) so
  the community projects match. `src/app/globals.css` and the atoms in `src/components/atoms/`
  come from there. Change them in Communalists first, then copy them here.
- **Accessibility follows Communalists' rules** (WCAG 2.2 AA): keyboard use with visible focus,
  labels for every field, zoom never turned off, contrast in light and dark. Text links are underlined at rest, not only on hover (Jade, 2026-12-02).
- **pnpm 12** and Node `v24.22.3` (`.nvmrc`). Run `nvm use` first. New build scripts must be
  allowed or denied in `pnpm-workspace.yaml`, with a comment saying why.
- **No third-party loads before a click:** YouTube is play-on-click (`lite-youtube.tsx`), with
  thumbnails through Next's image optimizer; posts on X are static cards, never X's script.
- **Filters live in the URL** (`?q=&role=&state=&status=&topic=`) and work without JavaScript.
  Keep new filters that way, with the logic pure in `src/lib/filters.ts`.
- **Vitest** for tests next to the code (`foo.test.ts`). Prettier with 4 spaces, like Communalists.

## Layout

| Path                            | What                                                                                                      |
| ------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `data/*.csv`                    | Profiles (one file per role), `events.csv`, `sources.csv`, `media.csv`, departments. See its README       |
| `scripts/build-data.ts`         | `pnpm data`: checks the CSVs and writes the JSON in `src/data/`                                           |
| `src/lib/profile-data.ts`       | CSV parsing and the checks. Pure and tested; Node runs it, so no enums                                    |
| `src/lib/department-data.ts`    | The same for departments: their CSVs, the checks and the page address. Pure and tested                    |
| `src/lib/departments.ts`        | Department rows joined with the profiles, for the pages. Pure and tested                                  |
| `src/data/*.json`               | Generated. Never edit by hand; committed so dev and tests work                                            |
| `src/lib/profiles.ts`           | The bundled JSON, search, and helpers. Pure and tested; no React or Next                                  |
| `src/lib/profile-store.ts`      | `getProfiles()`: Firestore, cached an hour, bundled JSON if it fails. Pages use this                      |
| `src/lib/firestore-profiles.ts` | Profile ↔ Firestore REST document mapping, listing, fallback. Pure and tested                             |
| `src/lib/firebase-config.ts`    | Firebase project (`fedbook-93c5f`), public, with `NEXT_PUBLIC_FIREBASE_*` overrides                       |
| `scripts/import-profiles.ts`    | `pnpm import:profiles`: copies `profiles.json` to Firestore and checks it                                 |
| `firestore.rules`               | Anyone reads `profiles`, no client writes, everything else closed                                         |
| `src/lib/filters.ts`            | Role, state, status and topic filters: URL parsing, matching, counts. Pure and tested                     |
| `src/lib/legacy-hash.ts`        | Sends the old `#/profile/<id>` links to `/profile/<id>`                                                   |
| `src/lib/site.ts`               | Name, URL, description, and the Google Form for suggesting a profile                                      |
| `src/app/`                      | Home, `/find?q=`, `/find/<role>`, `/<role>` lists, `/<role>/<state>`, `/<role>/<id>`, `/departments/<id>` |
| `src/components/`               | Header, footer, profile cards, search, filter panel, media; `atoms/` from Communalists                    |
| `og/share.html`                 | Source for `src/app/opengraph-image.jpg`, the link preview. Render command inside                         |
| `public/profiles/`              | Headshots, named after the id. Else the first `media.csv` photo, else `default.jpg`                       |
| `public/profiles/media/`        | Photos listed in `data/media.csv` (licensed for reuse, 600 KB at most)                                    |

## Commands

| Command                                                            | What it does                                |
| ------------------------------------------------------------------ | ------------------------------------------- |
| `pnpm dev`                                                         | Dev server                                  |
| `pnpm lint` / `pnpm typecheck` / `pnpm test` / `pnpm format:check` | Run all four before calling a change done   |
| `pnpm format`                                                      | Prettier                                    |
| `pnpm data` / `pnpm data:check`                                    | Rebuild the JSON / check it's current       |
| `pnpm import:profiles` (`--dry-run`, `--prune`)                    | Copy `profiles.json` to Firestore, verify   |
| `pnpm build`                                                       | Runs `pnpm data`, then the production build |

## Firestore (Jade, 2026-12-06)

- Profiles live in Firestore, project `fedbook-93c5f` (its own project, not Communalists'), one
  document per profile at `profiles/<id>`. Visitors don't log in; profiles are public data.
- The CSVs and `src/data/profiles.json` stay the source and the backup. After `pnpm data`, run
  `pnpm import:profiles`. The site keeps a copy of Firestore for an hour, so an edited profile can take
  that long to change. A new one shows as soon as the site deploys: `getProfiles()` adds any bundled
  profile the copy doesn't have yet. To remove someone, take them out of the CSVs too, then
  `pnpm import:profiles --prune`.
- Vercel previews read the branch's `profiles.json`, not Firestore, so a PR shows its new profiles
  before they're imported (`VERCEL_ENV` in `src/lib/profile-store.ts`).
- The import authenticates as the account logged in to the Firebase CLI, with a short-lived token
  kept in memory. Never create or commit a service account key, and never print the token.
- Rules: `firebase deploy --only firestore:rules --project fedbook-93c5f`.
- "Login with Communalists" for comments is a later idea, not built.

## Repo

- `techletariats/fedbook` on GitHub, public. The default branch is `master`.
- Live at https://www.fedbook.org (fedbook.org redirects there; fedbook.vercel.app serves the same project), and the
  old app at https://techletariats.github.io/fedbook/.
- Keep commits focused and use imperative-mood messages.

## Documentation

- `Documentation/` holds this project's living notes. Read the ones relevant to the task.
- Keep Jade's decisions separate from your suggestions.
- Use descriptive filenames with spaces and title case.
- The repo is public. Put private plans in Jade's second-brain, not in this repo.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
