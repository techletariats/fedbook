# AGENTS.md

Guidance for AI coding agents working in Fedbook.
`CLAUDE.md` is a symlink to this file. Edit `AGENTS.md` only.

## Project

Fedbook is an accountability index of police and other government employees, where people can
also leave reviews (Jade, 2026-12-02). Each profile has their department, what they're known for,
and links to news and video. Reviews don't exist yet. Built in June 2020 with Create React App and
last touched in July 2022.
Jade plans to work on it more. Read `Documentation/` before starting.

## Real people

Every profile is a real, named person, and some are tied to deaths that got national coverage.

- Never invent or guess facts about a person. Every claim needs a source link, and the profile
  should show that link.
- Don't add home addresses, family members, or personal social accounts. Ask Jade before adding
  any new kind of personal detail.
- `pnpm data` refuses a summary, status or timeline event without its link, and a profile with no
  source at all. Don't weaken those checks.
- Media (`data/media.csv`) follows the same rules: photos only with a reuse license (public
  domain or Creative Commons with attribution), a credit and alt text, saved in
  `public/profiles/media/`, never hotlinked. Post text is quoted exactly or left out.
- Research by agents goes to the scratchpad first, and gets its links checked, before it's merged
  into `data/`. Jade reviews it before it's pushed.

## URLs (Jade, 2026-12-02)

- Profiles live at `/<role>/<id>` (`/police/martin-folczyk`). No state or city in the profile URL:
  people move departments (Loehmann was rehired elsewhere), and the link must not change.
- `/<role>/<state>` lists a state's profiles. It shares the segment with profile ids, which is why
  every id needs a hyphen.
- `/profile/<id>` 308-redirects to the new address (`next.config.ts`, built from the JSON).
- The old `snapshot.json` had placeholder `salary`, `badge`, `dob` and `zipcode` values. They were
  dropped when profiles moved to CSV (2026-12-02). Don't bring them back as columns.

## Stack

Rebuilt in Next.js on 2026-12-02 (Jade's decision), on the `next-rebuild` branch. The old Create
React App version is in git history.

- **Next.js 16** (App Router), React 19, TypeScript in strict mode. Next 16 is newer than most
  training data: read `node_modules/next/dist/docs/` before using an API you're unsure of.
- **Look:** Tailwind v4 and shadcn/ui, copied from Communalists (`~/Developer/communalists`) so
  the community projects match. `src/app/globals.css` and the atoms in `src/components/atoms/`
  come from there. Change them in Communalists first, then copy them here. See
  `~/Developer/Documentation/Community Projects - Shared Look Based on Communalists.md`.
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

| Path                      | What                                                                                     |
| ------------------------- | ---------------------------------------------------------------------------------------- |
| `data/*.csv`              | Profiles (one file per role), `events.csv`, `sources.csv`, `media.csv`. See its README   |
| `scripts/build-data.ts`   | `pnpm data`: checks the CSVs and writes `src/data/profiles.json`                         |
| `src/lib/profile-data.ts` | CSV parsing and the checks. Pure and tested; Node runs it, so no enums                   |
| `src/data/profiles.json`  | Generated. Never edit by hand; committed so dev and tests work                           |
| `src/lib/profiles.ts`     | Reads the JSON, search, and helpers. Pure and tested; no React or Next                   |
| `src/lib/filters.ts`      | Role, state, status and topic filters: URL parsing, matching, counts. Pure and tested    |
| `src/lib/legacy-hash.ts`  | Sends the old `#/profile/<id>` links to `/profile/<id>`                                  |
| `src/lib/site.ts`         | Name, URL, description, and the Google Form for suggesting a profile                     |
| `src/app/`                | Home, `/browse?q=`, `/<role>` lists, `/<role>/<state>` and `/<role>/<id>` (same segment) |
| `src/components/`         | Header, footer, profile cards, search, filter panel, media; `atoms/` from Communalists   |
| `og/share.html`           | Source for `src/app/opengraph-image.jpg`, the link preview. Render command inside        |
| `public/profiles/`        | Profile photos, named after the profile id. `default.jpg` when there's none              |
| `public/profiles/media/`  | Photos listed in `data/media.csv` (licensed for reuse, 600 KB at most)                   |

## Commands

| Command                                                            | What it does                                 |
| ------------------------------------------------------------------ | -------------------------------------------- |
| `pnpm dev`                                                         | Dev server                                   |
| `pnpm lint` / `pnpm typecheck` / `pnpm test` / `pnpm format:check` | Run all four before calling a change done    |
| `pnpm format`                                                      | Prettier                                     |
| `pnpm data` / `pnpm data:check`                                    | Rebuild `profiles.json` / check it's current |
| `pnpm build`                                                       | Runs `pnpm data`, then the production build  |

## Repo

- `techletariats/fedbook` on GitHub, public. The default branch is `master`.
- Live at https://www.fedbook.org (fedbook.org redirects there; fedbook.vercel.app serves the same project), and the
  old app at https://techletariats.github.io/fedbook/.
- Keep commits focused and use imperative-mood messages.

## Documentation

- `Documentation/` holds this project's living notes. Read the ones relevant to the task.
- When you learn something worth keeping (a decision, a fact, an open question, a gotcha),
  update the right document before you finish. Keep Jade's decisions separate from your suggestions.
- Use descriptive filenames with spaces and title case.
- The repo is public. Put private plans in `~/Developer/Documentation/`, not here.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
