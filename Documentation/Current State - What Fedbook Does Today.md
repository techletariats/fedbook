# Current state: what Fedbook does today

Updated 2026-12-02, after the Next.js rebuild (branch `next-rebuild`, not committed yet).

## History

- Built from 2020-06-22 to 06-23 with Create React App, right after George Floyd's murder.
  The first profiles were Derek Chauvin and the Louisville officers in the death of Breonna Taylor.
- 2022-07-11 to 12: dependencies updated, GitHub Pages deploy added, CI added and then removed.
- 2026-12-02: rebuilt in Next.js 16 with pnpm and Communalists' look. Same data, same screens,
  minus the ones below.

## Screens

| Route               | What it does                                                                                                                                                                                |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/`                 | "Name and badge number." heading, search, a collapsed filter panel (sends you to `/find`), category links with counts, the five most recently added profiles, and a "Suggest a profile" box |
| `/find?q=`          | Every profile, or the ones matching every word of the search, narrowed by the filters below. Works without JavaScript. `/browse` redirects here                                             |
| `/find/<role>`      | The same, for one role (`/find/police`). The role filter is hidden; category links switch roles and keep the search and filters                                                             |
| `/<role>`           | Everyone in a role (`/police`), with a link per state that has profiles                                                                                                                     |
| `/<role>/<st>`      | One state's list (`/police/mn`)                                                                                                                                                             |
| `/<role>/<id>`      | Profile: breadcrumb, photo, title, department, city and state, status with its date and source, summary, sourced timeline, news and video. `/profile/<id>` 308-redirects here               |
| `/departments`      | Every department by state, with how many profiles each has                                                                                                                                  |
| `/departments/<id>` | Department: about with its source, official links, its profiles, news. Linked from profiles and cards                                                                                       |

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

## Find pages, categories, photos and districts (2026-12-05, Jade asked)

- Homepage heading "Name and badge number." (what people ask an officer for), with the search
  placeholder "Name or badge number". Fedbook has no badge numbers (data/README.md rules out the
  column), so search matches names; a number-only search with no results says so.
- Homepage "Browse by category": Police, Politicians, Prosecutors, Judges, with counts, linking to
  `/find/<role>`. Header nav: Police (`/find/police`), Find, Suggest a profile.
- `/sitemap.xml` (`src/app/sitemap.ts`) lists home, the find pages, role and state lists and every
  profile; `robots.txt` points to it.
- Avatars: until now only `public/profiles/<id>.jpg` was read, so profiles whose only photo was
  in `media.csv` showed the default. Now the first licensed `media.csv` photo is the avatar on
  cards and the profile, in color, with its alt text and its credit and license under the name.
- `district` and `district_url` in `police.csv`: shown on cards and the profile with the source,
  and searchable. `pnpm data` refuses a district without its link. 10 of 52 officers have one
  (2026-12-05 research, every quote checked on the page): Barry (43rd Precinct), Dial (24th
  District), Sutton (Fourth District Crime Suppression Team), Haley (SCORPION unit), Jenkins (Gun
  Trace Task Force), Mendoza (Criminal Intelligence Unit), Haste (SNEU team), and Mattingly,
  Hankison and Cosgrove (Criminal Interdiction Division). Left blank where a source only implied
  it (Pantaleo's 120th Precinct, Chauvin's Third Precinct, Guyger's division at hire).
- No badge numbers: `data/README.md` rules them out, and AGENTS.md says not to bring the old
  placeholder `badge` column back.

## Profiles in Firestore (2026-12-06, Jade asked)

- Pages read profiles from Firestore in the Firebase project `fedbook-93c5f` (Jade: its own
  project, not Communalists'), one document per profile at `profiles/<id>`, plus an `order` field
  that keeps the CSVs' order. Read on the server through the REST API without logging in.
- Cached for an hour (`unstable_cache`, tag `profiles`), and pages revalidate hourly, so visits
  don't reach Firestore. A profile added to Firestore after a deploy gets its page on first visit.
- If Firestore fails or returns a malformed profile, pages use the bundled `src/data/profiles.json`
  and that server instance skips Firestore for 5 minutes. Tested by building against a project
  that doesn't exist: every page still served.
- Rules (`firestore.rules`, deployed): anyone may read `profiles`, nobody may write from a client,
  everything else is closed (checked: unauthenticated writes and other collections get 403).
- Import: `pnpm import:profiles` copies the JSON to Firestore (replacing each document), then reads
  it back unauthenticated and compares every field. Auth is the Firebase CLI's login, swapped for a
  short-lived token in memory; no service account key. `--dry-run` previews, `--prune` deletes
  documents not in the file. First run 2026-12-06: 75 of 75 match.
- The CSVs stay the source and the JSON the backup. `/profile/<id>` redirects are still built from
  the JSON, which is fine since they only serve old links.
- Firebase config (project id, database, optional API key) is in `src/lib/firebase-config.ts`,
  overridable with `NEXT_PUBLIC_FIREBASE_PROJECT_ID`, `_DATABASE_ID` and `_API_KEY`. No web app is
  registered in the project yet; the REST reads don't need one.

## Department pages (2026-12-13, Jade asked)

- Jade: "Can you make it so the departments are links? It should go to a department page, have an
  about and links (news, socials, etc), and show any staff that belong to that department that are
  in our data."
- One page per department name, whatever state, city or website each profile lists (U.S. House,
  U.S. Senate, Minneapolis). The department's own place and website come from its row.
- Without a row, the page is made from the profiles: name, the place they agree on, the website and
  the people. So a profile added to Firestore works before anyone writes the row.
- Department names link to the page on profiles and on cards. On a card the link is a sibling of
  the name's stretched link, so nothing is nested and each is its own tab stop. On the
  department's own page the cards leave it as text.
- The first rows were researched by agents on 2026-12-13, with each link checked and each social
  account found on an official website. Some official sites refuse scripts (Atlanta, Brooklyn
  Center, Chicago, Kenosha, Las Vegas, Loveland, and the New York and Minnesota governors), so
  their socials are missing, and Kenosha and Loveland have no about. Gaston County's site timed
  out. Fill these in from a normal browser.
- Two names stay separate until Jade decides: "New York State Supreme Court, New York County" and
  the same with "(Criminal Term)".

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
