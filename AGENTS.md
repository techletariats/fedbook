# AGENTS.md

Guidance for AI coding agents working in Fedbook.
`CLAUDE.md` is a symlink to this file. Edit `AGENTS.md` only.

## Project

Fedbook is an accountability index of police officers, where people can also leave reviews (Jade,
2026-12-02). It was police and other government employees; it's **police only for now** (Jade,
2026-12-20, see below). Each profile has their department, what they're known for,
and links to news and video. Reviews don't exist yet. Built in June 2020 with Create React App and
last touched in July 2022.
Read `Documentation/` before starting.

## Real people

Every profile is a real, named person, and some are tied to deaths that got national coverage.

- Never invent or guess facts about a person. Every claim needs a source link, and the profile
  should show that link.
- Don't add home addresses, family members, or personal social accounts. Ask Jade before adding
  any new kind of personal detail.
- `validateProfile()` (`src/lib/profile-data.ts`) refuses a summary, case status, separation,
  district or timeline event without its link, and a profile with no source at all. The admin editor, `pnpm draft:add`
  and the migration all use it. Don't weaken those checks.
- Media follows the same rules: photos only with a reuse license (public domain or Creative
  Commons with attribution) or, when Jade approves it, a credited `video-still`, with a credit and
  alt text, stored in Cloud Storage (`profiles/media/`, see "Photos" below), never hotlinked. Post text is quoted exactly or left
  out. Fields and rules: `Documentation/Profile Data - Fields and Sourcing Rules.md`.
- Research by agents goes to the scratchpad first, and gets its links checked, before it becomes a
  draft. Nothing is public until Jade publishes it in `/admin`.

## Profile line and Record score (Jade, 2026-12-20)

- `title` and `status` were replaced by `position` (rank or office only, never "Former"),
  `employment` (`employed` yes/no/unknown, `separation` with its source) and `caseStatus`. Pages
  show "Police · Sergeant · Fired · Convicted". Never write "Former" in the UI.
- The **Record score** (0-100), shown in the UI as `SCORE_LABEL` ("Documented harm"), is
  calculated only from the sourced record by `src/lib/record-score.ts`. Never set by hand.
  Incident-based (Jade, 2026-12-20): points come only from incidents (type `incident`, or any
  event with `harm`/`kind`), each the larger of harm (death 60, serious injury or sexual 45,
  injury 30, animal cruelty 30 (Jade, 2026-12-21), threat 15) and kind (failure to protect or
  abuse of power 20, dishonesty or corruption 15, violence 0); incidents add up, capped at 100. Convictions, firings, settlements
  and lawsuits add nothing: they're proof labels, and they decide whether an incident counts in
  full (established) or at half (alleged: only investigated, charged or indicted), per incident.
  An outcome belongs to an incident only when they're clearly the same matter: linked with the
  outcome's `incident` (the incident's date, validated, "Linked incident" in the admin editor), or
  the profile has exactly one incident and nothing is linked. Unlinked outcomes show no proof and
  can't establish an incident (only pending ones keep it alleged), so never place proof by date.
  An event's `confirmation` overrides all of that. Bands (Neutral/Low/Moderate/High/Severe; 0 is
  "Neutral", not "None") and flat colors (grey at 0, yellow for Low and Moderate, red for High and
  Severe, and green at 0 when the record has a commendation; Jade, 2026-12-20) are defined only in
  `scoreBand()`, `scoreWord()` and `scoreTone()`/`scoreColor()`; color never goes on text. Full
  rubric: `Documentation/Profile Data - Fields and Sourcing Rules.md`.
- **Commendations (Jade, 2026-12-20):** an officer highlighted for exceptional work, community
  service or another honorable mention gets a `commendation` event ("Commended" on the timeline),
  sourced like every event. It adds nothing to the score and can't carry harm, kind,
  confirmation, a linked incident or an amount. At score 0 with a commendation the harm bar is
  green and reads "Commended · N Honors" (N = `commendation` events, "1 Honor" singular;
  Jade, 2026-12-21: "it should say 'Commended - # Honors' instead of harm level"), from
  `scoreBarText()` only, its aria-label and title too; above 0 the bar keeps "Harm level", its
  band and color. On the profile page,
  that same case (green, from `scoreTone()`) swaps the "Documented harm" side card for a
  "Commendations" card: each commendation newest first with its source, then "No documented harm
  in the record." (Jade, 2026-12-20). Above 0 the harm card stays and commendations stay on the
  timeline.
- **Side cards share one base (Jade, 2026-12-20):** Employment, Case status, Documented harm and
  Commendations are all `SideCard` (`src/components/side-card.tsx`): same border, radius, padding
  and spacing. The two scoring cards use `SideCardHeader` and `SideCardStatus` ("● High · 60 / 100",
  "● Commended · 2 Honors"); the dot carries the color, never an accent border.
- **Public since 2026-12-20 (Jade):** `SHOW_RECORD_SCORE_PUBLICLY = true` shows the "Harm level" bar along the
  bottom of every public card (at 0 too, "Harm level · 0 Neutral" in grey, or "Commended · 2 Honors" in green) and the profile page, with the breakdown and its sources. The admin pages
  (`/admin/profiles/<id>`, the admin cards, `/admin/scores`) always show it.
- TEMPORARY: `withDerivedFields()` (`src/lib/legacy-fields.ts`) derives the new fields from
  `title`/`status` for documents `pnpm migrate:fields` hasn't reached. Remove it once production
  is migrated.

## Homepage (Jade, 2026-12-21)

- Jade: "We don't want this to seem like it's anti police." The h1 stays "This is what democracy
  looks like." (Jade, 2026-12-21: "I don't want to change the h1"); the balance comes from the
  sections below it.
- Below the search: "Commended officers" (commended with no documented harm, Jade 2026-12-21) first, then "High documented harm" (`HIGH_HARM`, 50-100),
  each with a one-line neutral description, its newest cards (those with a photo first: `featuredProfiles()`, Jade, 2026-12-21) and a "Browse all" card, using the
  same `/find` filters as its link (`COMMENDED_FILTERS`, `HIGH_HARM_FILTERS`). No all-profiles
  "Recently added" section. Keep commendations before harm.

## Police only for now (Jade, 2026-12-20)

- Jade: "I don't think we should have any other profiles other than police right now. We can do it
  in the future." The other roles (`judges`, `prosecutors`, `politicians`) stay in `ROLES`, the
  data model, validation and the admin, so they're easy to bring back.
- **One switch:** `PUBLIC_ROLES` (`src/lib/profile-data.ts`, `['police']`). Everything public
  derives from it; don't filter by role anywhere else. `getProfiles()` returns only public roles,
  and the role pages check `isPublicRole()`, so another role's list or profile is a 404.
  `ROLE_CHOICE` (more than one public role) gates the role filter, the category links on `/find`
  and the `/find/<role>` pages; while it's off `/find/<role>` 308-redirects to `/find`.
- Copy speaks of police officers only. The 24 non-police profiles were deleted from production on
  2026-12-21 (backup `non-police-profiles-2026-12-21T00-34-14Z.json` in `~/fedbook-backups/`).
- To bring roles back: add them to `PUBLIC_ROLES`, then follow "Restoring the other roles" in
  `Documentation/Current State - What Fedbook Does Today.md`.

## URLs (Jade, 2026-12-02)

- Profiles live at `/<role>/<id>` (`/police/martin-folczyk`). No state or city in the profile URL:
  people move departments (Loehmann was rehired elsewhere), and the link must not change.
- `/<role>/<state>` lists a state's profiles. It shares the segment with profile ids, which is why
  every id needs a hyphen.
- Police only for now (Jade, 2026-12-20): `/police` 308-redirects to `/find`, and `/police/<state>`
  to `/find?location=<State name>`. `listPath()` gives those `/find` links; `rolePagePath()` is the
  page address for when `ROLE_CHOICE` comes back. Profile breadcrumbs read "All / Texas / Name".
- `/profile/<id>` 308-redirects to the new address (`src/app/profile/[id]/page.tsx`, from Firestore).
- Search is `/find` (everyone) and `/find/<role>` (one role), with the same filters (Jade,
  2026-12-05). `/browse` 308-redirects to `/find`, keeping the query. While police are the only
  public role, `/find/<role>` 308-redirects to `/find` (Jade, 2026-12-20).
- Departments live at `/departments/<id>`, with an index at `/departments` (Jade asked,
  2026-12-13). The id is always made from the name (`departmentId()`), so a department keeps its
  address when someone adds its row. The folder wins over `[role]`, so no role may be called
  `departments`.
- The old `snapshot.json` had placeholder `salary`, `badge`, `dob` and `zipcode` values. They were
  dropped when profiles moved to CSV (2026-12-02). Don't bring them back as fields.
- `/admin` is the admin dashboard: `noindex`, disallowed in `robots.txt`, linked only by the
  header's Admin button, which only a signed-in admin sees (see "Header").

## Header (Jade, 2026-12-21)

- `SiteHeader` (`src/components/site-header.tsx`): the logo and name, linking home, then `SiteNav`:
  Police (`findPath()`, so `/find` while police only; the label is `PEOPLE_LABEL`, "People" once
  `ROLE_CHOICE` is on) and Departments (`/departments`), quiet ghost buttons with `aria-current`
  on the current section (`navSection()`, `src/lib/site-nav.ts`: `/find`, `/browse` and every
  public role's pages are Police). One line from 360px: the Admin button drops its label below
  400px (icon with an accessible name).
- Admin (to `/admin`) shows only for a signed-in admin, decided in the browser so public pages stay
  static (`src/lib/admin-nav.ts`, `src/components/admin-nav-link.tsx`). `/admin`'s session leaves a
  hint (the uid) in localStorage when an admin signs in and clears it on sign-out. No hint: the
  header loads no Firebase and reads nothing, so anonymous visitors never see it flash. With the
  hint, it loads Firebase Auth on demand, waits for the signed-in user, and reads `admins/<uid>`
  once per tab session (verdict in sessionStorage). An admin who was signed in before this shipped
  sees it after opening `/admin` once.

## Departments

- Department rows (`departments/<id>` in Firestore) are optional extras on top of the profiles:
  adding a profile never needs one. When you add a profile from a new department, put the row in
  the draft file too if you can source it (`{ "profile": …, "department": … }`). The people on a
  page come from `getProfiles()`; a row whose people aren't published has no page.
- The same sourcing rules apply: an about needs its link, socials must be linked from the official
  site, and news is about the agency, balanced.
- `department` is the agency at the time of what someone is known for. Don't word a list as
  current staff.
- Layout (Jade, 2026-12-21): both department pages use the header and footer's width. A
  department page follows the profile page's grid, with its `ProfileCard`s (`ProfileList side`) in
  the right-hand column. `/departments` cards show up to four photos (`OfficerAvatars`), ringed in
  `scoreColor()` and labeled with `scoreBarText()`'s words, and "3 profiles · 2 harm · 1
  commended" (`standingSummary()`: harm is a score above 0, commended is 0 with a commendation).
  Only from the profiles already loaded: no reads per department.
- Every profile card (home, `/find`, role and state lists, department pages, admin) is `ProfileCard` in a `ProfileGrid` (`src/components/profile-card.tsx`). The whole card is one link, named by the person; the department is plain text there (it's linked on the profile). Status chips stay neutral, never verdict colors.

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
  The one exception is analytics: Umami Cloud (`src/components/analytics.tsx`, Jade, 2026-12-20),
  cookie-free, production domains only, without search params, honoring Do Not Track, not on `/admin`.
- **Filters live in the URL** (`?q=&role=&location=&status=&harm=10-60&commended=1&tag=handcuffed`; `role` only with `ROLE_CHOICE`, `harm` only while the score is public) and work without JavaScript. `tag` is an exact keyword match (case ignored); profile keyword pills link to it and show `tagLabel()` (first letter capitalized, the rest as stored; never rewrite stored keywords) (Jade, 2026-12-21).
  Keep new filters that way, with the logic pure in `src/lib/filters.ts`.
- **Vitest** for tests next to the code (`foo.test.ts`). Prettier with 4 spaces, like Communalists.

## Layout

| Path                            | What                                                                                                        |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `src/lib/profile-data.ts`       | What a profile is, and `validateProfile()`: every check. Pure and tested; Node runs it, so no enums         |
| `src/lib/department-data.ts`    | The same for departments: `validateDepartment()`, the page address. Pure and tested                         |
| `src/lib/publication.ts`        | Draft → published flow: statuses, actions, the writes they make, revisions. Pure and tested                 |
| `src/lib/profile-diff.ts`       | What a revision changes on a published profile, for the admin review's highlights. Pure and tested          |
| `src/lib/firestore-rest.ts`     | Firestore REST: values, list, query, get, commit. Pure (takes `fetch`) and tested                           |
| `src/lib/firestore-profiles.ts` | Profile and department documents, and the published-only public reads. Pure and tested                      |
| `src/lib/profile-store.ts`      | `getProfiles()` and `getDepartmentRows()`: published data, cached an hour. Pages use these                  |
| `src/lib/drafts.ts`             | What `pnpm draft:add` writes for a file. Pure and tested                                                    |
| `src/lib/migration.ts`          | What `pnpm migrate:firestore` writes. Pure and tested                                                       |
| `src/lib/record-score.ts`       | The Record score: rubric, breakdown, label, bands, colors, the public switch. Pure and tested               |
| `src/lib/legacy-fields.ts`      | Old `title`/`status` → position, employment, case status (migration and TEMPORARY read path). Tested        |
| `src/lib/field-migration.ts`    | What `pnpm migrate:fields` writes, harm/kind proposals, the dry-run table. Pure and tested                  |
| `src/lib/id-token.ts`           | Checks a Firebase ID token against Google's public keys (for `/api/admin/revalidate`). Tested               |
| `src/lib/departments.ts`        | Department rows joined with the profiles, for the pages. Pure and tested                                    |
| `src/lib/profiles.ts`           | Search and helpers, `publicProfiles()`. Pure and tested; no React or Next                                   |
| `src/lib/firebase-config.ts`    | Firebase project (`fedbook-93c5f`), public, with `NEXT_PUBLIC_FIREBASE_*` overrides                         |
| `firestore.rules`               | Public reads published only; admins read and write; nobody writes `admins`                                  |
| `storage.rules`                 | Photos: anyone fetches one by name; admins list, upload new ones (photos, 600 KB) and delete                |
| `src/lib/photos.ts`             | Photo addresses in Cloud Storage, upload names, cache header. Pure and tested                               |
| `src/storage-rules.test.ts`     | Storage rules tests against the emulators (`pnpm test:rules`); skipped in `pnpm test`                       |
| `src/firestore-rules.test.ts`   | Rules tests against the emulator (`pnpm test:rules`); skipped in `pnpm test`                                |
| `src/test/`                     | Fixtures: a few real profiles and departments as stored on 2026-12-20                                       |
| `scripts/`                      | `draft-add.ts`, `admin-add.ts`, `migrate-*.ts`; `lib/cli-auth.ts` is the login, `lib/storage.ts` the bucket |
| `drafts/`                       | Gitignored. Draft JSON files for `pnpm draft:add`                                                           |
| `src/lib/filters.ts`            | Role, location (state), status, harm, commended and tag filters: URL, matching, counts. Pure, tested        |
| `src/lib/legacy-hash.ts`        | Sends the old `#/profile/<id>` links to `/profile/<id>`                                                     |
| `src/lib/site.ts`               | Name, URL, description, and the Google Form for suggesting a profile                                        |
| `src/lib/site-nav.ts`           | The header's links and current section. Pure and tested                                                     |
| `src/lib/admin-nav.ts`          | When the header shows Admin (the /admin hint, the session's verdict). Pure and tested                       |
| `src/app/`                      | Home, `/find?q=`, `/find/<role>`, `/<role>` lists, `/<role>/<state>`, `/<role>/<id>`, `/departments/<id>`   |
| `src/app/admin/`                | The admin dashboard: sign in, profiles, one profile, departments, Record scores                             |
| `src/app/api/admin/revalidate/` | Refreshes the site's cached copy of Firestore. Admins only                                                  |
| `src/components/`               | Header, footer, profile cards, search, filter panel, media; `atoms/` from Communalists                      |
| `src/components/admin/`         | The admin pages: session (Firebase Auth, `firebase-auth.ts`), list, review, editor, departments             |
| `og/share.html`                 | Source for `src/app/opengraph-image.jpg`, the link preview. Render command inside                           |

## Commands

| Command                                                            | What it does                                                          |
| ------------------------------------------------------------------ | --------------------------------------------------------------------- |
| `pnpm dev`                                                         | Dev server                                                            |
| `pnpm lint` / `pnpm typecheck` / `pnpm test` / `pnpm format:check` | Run all four, and `pnpm build`, before calling a change done          |
| `pnpm format`                                                      | Prettier                                                              |
| `pnpm build`                                                       | Production build. Reads production's published profiles               |
| `pnpm draft:add <file.json>` (`--dry-run`, `--force`)              | Add a profile as a draft, or propose changes to a published one       |
| `pnpm admin:add <email>` (`--dry-run`)                             | Make an existing Auth user an admin (`admins/<uid>`)                  |
| `pnpm migrate:firestore` (`--dry-run`, `--ref=`)                   | One-time: back up, mark every profile published, import departments   |
| `pnpm migrate:fields` (`--dry-run`, `--yes`)                       | One-time: back up, title/status → position, employment, caseStatus    |
| `pnpm migrate:photos --from=<folder>` (`--yes`, `--replace`)       | Upload a folder of photos to Storage (dry run by default), then check |
| `pnpm test:rules`                                                  | Firestore and Storage rules tests in the emulators (`firebase`, Java) |

## Firestore (Jade, 2026-12-06; the only source since 2026-12-20)

- Everything lives in Firestore, project `fedbook-93c5f` (its own project, not Communalists'):
  `profiles/<id>`, `departments/<id>`, `revisions/<id>` and `admins/<uid>`. There's no copy in the
  repo; Firestore's daily backups and the migration's backup (`~/fedbook-backups/`) are the
  backups. Photos are in Cloud Storage (below).
- **Drafts (Jade, 2026-12-20):** every profile and department has `publishStatus` (`draft`,
  `published`, `rejected`), `createdAt`, `updatedAt`, `publishedAt`. Only published documents are
  public. Add people with `pnpm draft:add`; Jade publishes in `/admin`. Changes to a published
  person go to `revisions/<id>` and wait for Jade. Never write a profile as published yourself.
- The public site reads with `where publishStatus == 'published'` (the rules refuse anything else),
  cached an hour; `/admin` refreshes the cache after each change. No bundled fallback: on a
  failure, the last good page or the error page, never stand-in data.
- Vercel previews read production's published data, like production. A PR can't preview a draft;
  `/admin/profiles/<id>` on the live site does.
- **Admin:** Firebase Auth, email and password, one user (Jade, created by hand in the console; no
  sign-up). An admin is a user with a document at `admins/<uid>` (`{ role, addedAt, addedBy }`;
  only its presence counts), created by `pnpm admin:add`. The browser signs in with the Firebase
  SDK and reads and writes over REST with the user's ID token, so the rules decide. The web API key
  is public by design and comes from `NEXT_PUBLIC_FIREBASE_API_KEY`.
- **Server credentials: none.** The public reads are unauthenticated REST. `/api/admin/revalidate`
  checks the ID token against Google's public keys and reads `admins/<uid>` with that token.
- The scripts authenticate as the account logged in to the Firebase CLI, with a short-lived token
  kept in memory. Never create or commit a service account key, and never print the token.
- Rules: `firebase deploy --only firestore:rules --project fedbook-93c5f`, and for photos
  `firebase deploy --only storage --project fedbook-93c5f` (interactively the first time: it grants
  Storage the role it needs to read `admins/` for `firestore.exists()`).
- Locally, point everything at the emulators with `NEXT_PUBLIC_FIRESTORE_EMULATOR_HOST`,
  `NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST` (and `FIREBASE_AUTH_EMULATOR_HOST` for the server), and
  for scripts `FIRESTORE_EMULATOR_HOST`, `FIREBASE_AUTH_EMULATOR_HOST` and `FIREBASE_PROJECT`.
- "Login with Communalists" for comments is a later idea, not built.

## Photos (Jade, 2026-12-21: "Move everything over")

- Every photo is in Cloud Storage, bucket `fedbook-93c5f.firebasestorage.app`: headshots at
  `profiles/<file>`, media photos at `profiles/media/<file>`, the placeholder at
  `profiles/default.jpg`. Profiles keep the file name only (`image`, a photo's `file`);
  `src/lib/photos.ts` (`headshotUrl()`, `mediaPhotoUrl()`, `photoSrc()` in `profiles.ts`) makes the
  address, and next/image optimizes it (`images.remotePatterns`, this bucket and `?alt=media` only).
- No pull request for a photo. In `/admin`, the profile editor's Headshot and media File fields
  have an upload button: a JPEG, PNG or WebP of 600 KB at most goes up under a new name
  (`<id>-<random>.jpg`) and fills the field. It shows on the site only once the profile, or its
  revision, is saved and published; the credit, alt text and license checks still run on save.
  Agents upload a draft's photos with `pnpm migrate:photos --from=<folder> --yes` (headshots at the
  top of the folder, media photos in `media/`).
- `storage.rules`: anyone may fetch a photo by its name, nobody but an admin may list them, only
  admins upload, never over an existing name (so caches keep photos a year:
  `public, max-age=31536000, immutable`), and admins may delete. Don't open listing or overwrites.
- The photos left `public/profiles/` on 2026-12-21 (`pnpm migrate:photos`, all 62 checked by their
  public address). Old `/profiles/<file>` and `/profiles/media/<file>` links 308-redirect to
  Storage (`next.config.ts`).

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
