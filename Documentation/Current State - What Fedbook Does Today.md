# Current state: what Fedbook does today

Updated 2026-12-02, after the Next.js rebuild (branch `next-rebuild`, not committed yet).

## History

- Built from 2020-06-22 to 06-23 with Create React App, right after George Floyd's murder.
  The first profiles were Derek Chauvin and the Louisville officers in the death of Breonna Taylor.
- 2022-07-11 to 12: dependencies updated, GitHub Pages deploy added, CI added and then removed.
- 2026-12-02: rebuilt in Next.js 16 with pnpm and Communalists' look. Same data, same screens,
  minus the ones below.

## Screens

| Route          | What it does                                                                                                                                                                  |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/`            | Heading, search, a collapsed filter panel (sends you to `/browse`), four featured profiles, and a "Suggest a profile" box                                                     |
| `/browse?q=`   | Every profile, or the ones matching every word of the search, narrowed by the filters below. Works without JavaScript                                                         |
| `/<role>`      | Everyone in a role (`/police`), with a link per state that has profiles                                                                                                       |
| `/<role>/<st>` | One state's list (`/police/mn`)                                                                                                                                               |
| `/<role>/<id>` | Profile: breadcrumb, photo, title, department, city and state, status with its date and source, summary, sourced timeline, news and video. `/profile/<id>` 308-redirects here |

- Old `#/profile/<id>` and `#/browse` links redirect to the new paths (checked in a browser).
- "Suggest a profile" opens the same Google Form as before.
- Photos are shown in black and white to match the monochrome look (Claude's choice; easy to drop).

## Filters (2026-12-04, Jade asked)

- Role, state, status and topic (the `keywords`) on `/` and `/browse`, on top of the search. All
  of it is in the URL (`/browse?q=floyd&role=police&state=mn&status=convicted&topic=Shooting`;
  repeat a name for more than one value), so it can be shared and works with back and forward.
- Any value within a group matches (police or judges); every group must match (police in
  Minnesota). Each option shows how many profiles it would give, counting the search and the other
  groups but not its own. Logic: `src/lib/filters.ts`, tested.
- Without JavaScript: checkboxes plus "Show results", rendered on the server. With it, `/browse`
  updates as soon as a box changes (the count is a polite live region) and focus stays put. The
  home page doesn't auto-submit, since that would leave the page.
- Collapsible panel, closed on phones so results come first, opened on wide screens. Chosen
  filters show as "remove" chips above the results, with "Reset filters" (keeps the search).
- Topics list the 8 most used, the rest behind "More topics". States list only states with
  profiles.

## Media on profiles (2026-12-04, Jade asked)

- `data/media.csv`: photos, YouTube videos, articles and posts on X, shown in a "Photos, video and
  posts" section grouped by kind, with jump links. Groups, not tabs, so it works without
  JavaScript. Column guide in `data/README.md`.
- Photos are stored in `public/profiles/media/` (no hotlinking) and served through next/image.
  `pnpm data` refuses a photo without a reuse license (public domain or CC BY / BY-SA), a credit,
  alt text, or the file (600 KB at most). Media photos are shown in color, since black and white
  would be a change to a CC-licensed work.
- YouTube (here and in "News and video") is play-on-click: a thumbnail through Next's image
  optimizer, and the `youtube-nocookie.com` player only after a click. Nothing loads from YouTube
  before that (checked in headless Chrome). Without JavaScript the thumbnail links to YouTube.
- Posts on X are static cards with the quoted text from the data, the account, date and a link.
  X's widget script is never loaded.
- The file ships empty; a research agent is gathering real rows for review.

## Dropped in the rebuild

- **Dashboard** (`#/dashboard`): a hidden form that printed a profile's JSON to the console. It
  wrote different field names from the profile page and reused its first entry. Replace it when
  profiles move to a database.
- **Category tiles** (Police, Court, Politicians, Other): not clickable, and every profile is Law
  Enforcement. Role filters replaced them (2026-12-04).
- **Article thumbnails:** they were images hotlinked from NYT and cleveland.com. Article links stay
  (and `media.csv` articles are text cards, never scraped).
- **Font Awesome, Sass, the service worker, the GitHub Pages deploy script.**

## Data (`data/*.csv`, since 2026-12-02)

- Jade asked for one CSV per role so they can gather information in a spreadsheet. Files:
  `police.csv` (the 9 original profiles), `judges.csv`, `prosecutors.csv`, `politicians.csv`
  (governors go here, with the office in `title`), and `sources.csv` for every profile's news and
  video. Column guide: `data/README.md`.
- `pnpm data` (TypeScript on Node, no dependencies) checks the CSVs and writes
  `src/data/profiles.json`. `pnpm build` runs it first, so a bad row fails the deploy.
- Extra columns in a role file show on the profile as details ("Jurisdiction: Ohio") and are searchable.
- Photos are found by id in `public/profiles/`; there's no image column.
- Dropped in the move: the placeholder `badge`, `dob`, `zipcode`, `salary`, social links and
  `charges`, and the old `wiki` fields (empty in both profiles that had them).
- 2026-12-02: 40 police profiles added from five research agents (one per US region), for 49 in
  all. Every link was checked (none dead; a few sites block scripts). Not yet reviewed by Jade.
  Only `police.csv` has rows; the other role files are headers only.
- Two of the original nine are positive (community service videos).

## Out of date or unsure

- **Facts have moved on since 2020.** For example, Derek Chauvin's summary calls him "involved in"
  George Floyd's killing, but he was convicted of murder in 2021. His title also still says
  Police Officer. Outcomes need updating, each with a source, before more profiles are added.
- **Hosting:** live on Vercel since 2026-12-03 (production deploy from the CLI,
  `vercel deploy --prod`). `vercel.json` sets the framework to Next.js, overriding the project's old preset.
  Still to fix (Jade): Vercel's Git link, so pushes deploy again: its Git connection is to `jadeallencook/fedbook` (the repo moved to
  `techletariats/fedbook`), and its framework preset is still Create React App. Reconnect Git, set
  the preset to Next.js with default commands, keep Node 24.x. The old 2022 `dependabot/*`
  branches ask for Node 16 and fail on Vercel. The GitHub Pages copy keeps showing the old app until Pages is turned off.
- **Accessibility:** checked in screenshots (phone and desktop, light and dark), and the code has
  labels, a skip link, focus rings and zoom on. 2026-12-04: axe found 0 violations on `/`,
  `/browse` (filtered and not) and two profiles at 320, 390, 768, 1024 and 1440 px, light and dark;
  filters checked by keyboard in headless Chrome. Not yet tried with a real screen reader.
