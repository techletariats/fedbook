# Current state: what Fedbook does today

Updated 2026-12-02, after the Next.js rebuild (branch `next-rebuild`, not committed yet).

## History

- Built from 2020-06-22 to 06-23 with Create React App, right after George Floyd's murder.
  The first profiles were Derek Chauvin and the Louisville officers in the death of Breonna Taylor.
- 2022-07-11 to 12: dependencies updated, GitHub Pages deploy added, CI added and then removed.
- 2026-12-02: rebuilt in Next.js 16 with pnpm and Communalists' look. Same data, same screens,
  minus the ones below.

## Screens

| Route               | What it does                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/`                 | "This is what democracy looks like." heading, search with Search and Browse all buttons, a collapsed filter panel (location, status, harm level and commended; sends you to `/find`). Then "Commended officers" (to `/find?commended=1`) and "High documented harm" (harm level 50 or above, to `/find?harm=50-100`), in that order, each with a one-line description, its five newest cards (with a photo first, then without; Jade, 2026-12-21) and a "Browse all" card, and hidden while empty. Then "Browse by department". No all-profiles "Recently added" (Jade, 2026-12-21) |
| `/find?q=`          | Every profile, or the ones matching every word of the search, narrowed by the filters below. Works without JavaScript. `/browse` redirects here                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `/find/<role>`      | Police only for now: 308-redirects to `/find`, keeping the search and filters. Returns as one role's search when `PUBLIC_ROLES` has two or more roles                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `/<role>`           | Everyone in a role (`/police`), with a link per state that has profiles                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `/<role>/<st>`      | One state's list (`/police/mn`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `/<role>/<id>`      | Profile: breadcrumb, photo, role · position · how they left · case status, department, city and state, employment and case status with dates and sources, summary, sourced timeline, news and video. `/profile/<id>` 308-redirects here                                                                                                                                                                                                                                                                                                                                             |
| `/departments`      | Every department by state, as cards: name, place, its officers' photos with score-colored rings, and "3 profiles · 2 harm · 1 commended"                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `/departments/<id>` | Department: name, place and profile counts, about with its source, official links, news, and its profile cards in a right-hand column                                                                                                                                                                                                                                                                                                                                                                                                                                               |

- Old `#/profile/<id>` and `#/browse` links redirect to the new paths (checked in a browser).
- "Suggest a profile" is hidden everywhere until its Google Form works (Jade, 2026-12-20). The URL stays in `src/lib/site.ts` as `SUBMIT_URL`.
- All photos are shown in color (Jade, 2026-12-14). Headshots used to be black and white.

## Police only for now (Jade, 2026-12-20)

Jade: "I don't think we should have any other profiles other than police right now. We can do it
in the future." And: "The find page just becomes the find page."

- **The switch:** `PUBLIC_ROLES` in `src/lib/profile-data.ts` (`['police']`). Everything public
  derives from it: `getProfiles()` leaves the other roles out, so they're on no list, department,
  search or sitemap, and `/<role>`, `/<role>/<state>`, `/<role>/<id>` and `/profile/<id>` for
  another role are a 404. `ROLE_CHOICE` (two or more public roles) turns on the role filter, the
  category links on `/find` and `/find/<role>`; it's off now.
- **Removed while police only:** the homepage "Browse by category" section (Police, Politicians,
  Prosecutors, Judges); "Police" in the header nav (it linked to `/find/police`); the role filter and
  the Everyone/Police links on `/find`; `/find/<role>` (308 to `/find`, keeping the query, for any
  known role; anything else 404). `/police` and `/police/<state>` stay (profile breadcrumbs and
  state lists), and profile URLs are unchanged (`/police/<id>`).
- Copy says police officers: the site description, homepage, footer ("Police accountability
  index"), `/find` and `/departments` metadata, and the link preview image (`og/share.html`).
- **Data:** the 24 non-police profiles (5 judges, 4 prosecutors, 15 politicians) and their 8
  pending revisions were deleted from production on 2026-12-21 with Jade's approval, leaving 63
  police profiles. Their media photos were removed from what was then `public/profiles/media/` (they're in
  git history). The admin still handles every role.
- **Restoring the other roles:** add them back to `PUBLIC_ROLES`; the role filter, category links
  and `/find/<role>` come back on their own, and the homepage categories and header link are in
  git history (before this change). The deleted documents are in the backup
  `non-police-profiles-2026-12-21T00-34-14Z.json` (raw Firestore REST documents) in
  `~/fedbook-backups/` on Jade's Mac; restore them as drafts (`pnpm draft:add`) or by writing the
  documents back, and the photos from git history. Then update the copy above.

## Filters (2026-12-04, Jade asked)

- Role, location and status on `/` and `/find`, on top of the search (topics were removed
  2026-12-20: 159 were overwhelming). All of it is in the URL
  (`/find?q=floyd&location=Nashville%2C+TN&status=convicted`;
  repeat a name for more than one value), so it can be shared and works with back and forward.
- Any value within a group matches (police or judges); every group must match (police in
  Minnesota). Each option shows how many profiles it would give, counting the search and the other
  groups but not its own. Logic: `src/lib/filters.ts`, tested.
- Without JavaScript: checkboxes plus "Show results", rendered on the server. With it, `/browse`
  updates as soon as a box changes (the count is a polite live region) and focus stays put. The
  home page doesn't auto-submit, since that would leave the page.
- Collapsible panel, closed on phones so results come first, opened on wide screens. Chosen
  filters show as "remove" chips above the results, with "Reset filters" (keeps the search).
- Location is a "City or state" type-ahead picker (2026-12-20, Jade asked for autofill like Communalists):
  a Popover + cmdk combobox that searches `/api/places?q=` (states first, then cities, up to 8, as
  `{ label: "Nashville, Tennessee", state: "TN" }`) and has an "Any location" option to clear. Choosing
  sets `?location=Nashville%2C+Tennessee`. The place data (`src/lib/places/data/us.json`, 1.2 MB,
  from Communalists) is `server-only`, so it never ships to the browser. Without JavaScript it's
  the old plain text box. Places are from GeoNames (cities500, CC BY 4.0), credited under the
  picker. Only the state filters for now (the city is ignored
  until there are more profiles): `src/lib/location.ts` reads a postal code or full name, with or
  without a city. No state found: the hint "Add a state, like TN" and no filtering. Old `?state=`
  and `?topic=` links are ignored. The home page has a "Browse all" button to `/find`.
- Harm level (2026-12-20, Jade asked): a range on the public Documented harm score, 0-100 in steps
  of 5, `?harm=10-60` (left out at 0-100). A dual-thumb slider (two native range inputs, each
  labelled minimum or maximum, with the band in `aria-valuetext`); the panel says the range as
  text ("Harm level 10–60"). Without JavaScript it's two number boxes sent as
  `?harmMin=&harmMax=`, which the parser reads too. Only while `SHOW_RECORD_SCORE_PUBLICLY` is on.
- Commended (2026-12-20): "Commended only" (`?commended=1`), profiles with a `commendation`
  event. Listed only when someone has one (or it's on).
- Tag (2026-12-21, Jade asked: "click them and it takes me to the find page and pull up all
  profiles with that tag"): each keyword pill on a profile links to `/find?tag=<keyword>`, which
  lists profiles with that exact keyword (case and outer spaces ignored, never part of a word).
  Not in the panel: it shows as a "Tag: Handcuffed" remove chip, applying the panel keeps it (a
  hidden field), and with one tag the heading reads "Police accountability records tagged
  “Handcuffed”". Repeat `?tag=` for more than one (any matches, up to 10).
- Tag display (Jade, 2026-12-21: "capitalize these so they're consistent"): pills show the
  keyword with its first letter capitalized and the rest as stored (`tagLabel()`), so "pregnant
  woman" reads "Pregnant woman" and "MADD Hero", "COPS" stay. Stored keywords aren't rewritten.

## Media on profiles (2026-12-04, Jade asked)

- Media (then `data/media.csv`, now each profile's `media`): photos, YouTube videos, articles and posts on X, shown in a "Photos, video and
  posts" section grouped by kind, with jump links. Groups, not tabs, so it works without
  JavaScript. Column guide in `data/README.md`.
- Photos are stored in Cloud Storage, `profiles/media/` (no hotlinking; `public/profiles/media/`
  until 2026-12-21), and served through next/image.
  The checks refuse a photo without a reuse license (public domain or CC BY / BY-SA), a credit,
  alt text, or the file (600 KB at most). Media photos are never recolored, since that
  would be a change to a CC-licensed work.
- YouTube (here and in "News and video") is play-on-click: a thumbnail through Next's image
  optimizer, and the `youtube-nocookie.com` player only after a click. Nothing loads from YouTube
  before that (checked in headless Chrome). Without JavaScript the thumbnail links to YouTube.
- Two or more videos share one player (`src/components/video-gallery.tsx`, Jade asked
  2026-12-20): the player and its caption, then a row of thumbnail buttons (scrolls on phones, a
  grid from 640px) that put a video in the player. A playing player keeps playing the new video;
  otherwise it shows its poster. Without JavaScript each thumbnail links to its video on YouTube.
  The admin review still lists each video, so its changes show. One video keeps the single card.
- Posts on X are static cards with the quoted text from the data, the account, date and a link.
  X's widget script is never loaded.
- The file ships empty; a research agent is gathering real rows for review.

## Find pages, categories, photos and districts (2026-12-05, Jade asked)

- Homepage heading "This is what democracy looks like." (Jade, 2026-12-20, to match Communalists; it was "Name and badge number.", then "Know who’s policing you."; Jade, 2026-12-21: keep it), with the search
  placeholder "Name, department or keyword". Fedbook has no badge numbers (data/README.md rules out the
  column), so search matches names; a number-only search with no results says so.
- Homepage "Browse by category": Police, Politicians, Prosecutors, Judges, with counts, linking to
  `/find/<role>`. Header nav: Police (`/find/police`), Find, Suggest a profile. (Removed while
  police only, 2026-12-20: see above. Header nav is now Find, Suggest a profile.) 2026-12-20: the header is the wordmark only; Find moved to the homepage search and Suggest a profile is hidden. 2026-12-21 (Jade): the header has Police (`/find`) and Departments, and an Admin button only a signed-in admin sees (checked in the browser; see AGENTS.md "Header").
- `/sitemap.xml` (`src/app/sitemap.ts`) lists home, the find pages, role and state lists and every
  profile; `robots.txt` points to it.
- Avatars: until now only `public/profiles/<id>.jpg` was read, so profiles whose only photo was
  in `media.csv` showed the default. Now the first licensed `media.csv` photo is the avatar on
  cards and the profile, in color, with its alt text and its credit and license under the name.
- `district` and its source (then `district_url` in `police.csv`): shown on cards and the profile with the source,
  and searchable. The checks refuse a district without its link. 10 of 52 officers have one
  (2026-12-05 research, every quote checked on the page): Barry (43rd Precinct), Dial (24th
  District), Sutton (Fourth District Crime Suppression Team), Haley (SCORPION unit), Jenkins (Gun
  Trace Task Force), Mendoza (Criminal Intelligence Unit), Haste (SNEU team), and Mattingly,
  Hankison and Cosgrove (Criminal Interdiction Division). Left blank where a source only implied
  it (Pantaleo's 120th Precinct, Chauvin's Third Precinct, Guyger's division at hire).
- No badge numbers: `data/README.md` rules them out, and AGENTS.md says not to bring the old
  placeholder `badge` column back.

## Firestore is the only source, with drafts and an admin dashboard (2026-12-20)

Jade (2026-12-17, 2026-12-20): drop the CSVs and `profiles.json`; Firestore is the only source.
New people are added as drafts that the public can't see, and Jade approves them in an admin
dashboard, signing in with email and password (he's the only user, created by hand in the console;
no sign-up).

- **Where data lives:** Firestore in `fedbook-93c5f`. `profiles/<id>` (one per person),
  `departments/<id>` (the about, place, website and links), `revisions/<id>` (changes waiting on a
  published profile), `admins/<uid>` (who may use `/admin`). Events, sources and media stay nested
  in the profile, as before. `data/*.csv`, `src/data/*.json`, `pnpm data` and
  `pnpm import:profiles` are gone.
- **Publication fields** on every profile and department: `publishStatus` (`draft`, `published`
  or `rejected`), `createdAt`, `updatedAt`, `publishedAt` (ISO 8601 strings), and `order` on
  profiles (newest first). The field is `publishStatus`, not `status`, because a profile's
  `status` is already where the person stands (fired, convicted). `src/lib/publication.ts`.
- **States:** draft → Approve → published; published → Unpublish → draft; draft or published →
  Reject → rejected (hidden, kept as a record); rejected → Move back to drafts; Delete removes a
  document for good (from any state). Every action asks for confirmation.
- **Changes to a published person** (like new events for someone already live) never touch the
  public copy: `pnpm draft:add` writes the whole proposed profile to `revisions/<id>`. Its admin
  page lists what changes ("events: 2 added"), previews both versions, and Approve replaces the
  profile in one atomic write; Discard deletes the proposal.
- **The public site** reads only published profiles and departments, through the REST API with
  `where publishStatus == 'published'` (the rules refuse any other public list). Cached an hour
  (tag `profiles`); an approval, edit or unpublish in `/admin` calls `/api/admin/revalidate`,
  which refreshes it at once. If Firestore fails, Next keeps serving the last good page, and a page
  never rendered shows an error page; there's no bundled stand-in. Department rows are optional, so
  if they can't be read, pages show without them for that request. Vercel previews read
  production's published data, like production.
- **`/admin`** (linked only by the header's Admin button, which only a signed-in admin sees; `noindex`, disallowed in `robots.txt`): sign in, a list (drafts, then
  changes waiting, published, rejected) with search, each profile previewed with the public
  `ProfileView`, an editor for every field (form or JSON) that runs `validateProfile`, the
  actions above, departments, and "Refresh the live site". Firebase Auth runs in the browser only;
  reads and writes go over REST with the admin's ID token, so the rules decide.
- **Rules** (`firestore.rules`): the public reads published profiles and departments only; admins
  (a document at `admins/<uid>`) read and write profiles, departments and revisions; each user may
  read only their own `admins` document; no client writes `admins`. Tests in
  `src/firestore-rules.test.ts` run against the emulator (`pnpm test:rules`, needs Java).
- **Revalidate route:** checks the ID token's signature against Google's public keys and its
  claims, then reads `admins/<uid>` with the admin's own token. No server credentials.
- **Scripts** (Firebase CLI login, short-lived token in memory, no service account key):
  `pnpm draft:add <file.json>` (refuses to run until drafts are hidden by the new rules),
  `pnpm admin:add <email>`, `pnpm migrate:firestore` (one-time, `--dry-run`, backs up to
  `~/fedbook-backups/<time>/` first).
- **Checks** are the ones `pnpm data` made: `validateProfile` (`src/lib/profile-data.ts`) and
  `validateDepartment` (`src/lib/department-data.ts`), used by the editor, the draft script and the
  migration. Field reference: `Documentation/Profile Data - Fields and Sourcing Rules.md`.
- **Photos** are in Cloud Storage since 2026-12-21 (see "Photos in Cloud Storage" below). The
  admin page warns when a draft's headshot isn't uploaded yet.
- **Backups:** the migration's copy in `~/fedbook-backups/`, plus Firestore's daily backup schedule
  (7-day retention) once it's turned on (runbook).
- **Not built yet:** a web API key for the admin sign-in. No web app is registered in the project,
  so `NEXT_PUBLIC_FIREBASE_API_KEY` must be set (runbook).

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
- **Redesign (Jade, 2026-12-21):** "The department pages need some love. It's not even the same
  width of the footer. Maybe we could do something like the profiles and show some cards on the
  right." and, for the index, "show some profile photos for officers that belong to them and
  indicate whether they're harm or commended." Both pages now use the header and footer's width
  (`max-w-6xl`). A department page has the profile page's grid: name, place, official website and "4 profiles · 3
  harm · 1 commended" with about, links and news on the left, and its `ProfileCard`s stacked on
  the right (22rem, not sticky, like the profile's side cards); phones show the cards right after
  the name. `/departments` shows each department as a card in a grid under its state heading (one column on phones, two at `md`, three at `lg`, equal heights),
  with up to four small officers' photos (28px, with a photo first, then "+N"), each with a thin ring in its score bar's
  color and labeled with the name and the bar's words, and the same counts (one profile reads "1 profile · Harm" or "1 profile · Commended"). Jade
  (2026-12-21) turned down a first try that flowed states down CSS columns: states stay A to Z,
  each a full-width heading over its own grid. Harm is a score above
  0 and commended is 0 with a commendation, as on the bar (`officerStandings()`,
  `standingSummary()` in `src/lib/departments.ts`). It all comes from the profiles already loaded,
  so no extra reads.

## Dropped in the rebuild

- **Dashboard** (`#/dashboard`): a hidden form that printed a profile's JSON to the console.
  Replaced by `/admin` on 2026-12-20.
- **Category tiles** (Police, Court, Politicians, Other): not clickable, and every profile is Law
  Enforcement. Role filters replaced them (2026-12-04).
- **Article thumbnails:** they were images hotlinked from NYT and cleveland.com. Article links stay
  (and `media.csv` articles are text cards, never scraped).
- **Font Awesome, Sass, the service worker, the GitHub Pages deploy script.**

## Data in CSVs (2026-12-02 to 2026-12-20, replaced)

- From 2026-12-02 profiles were CSVs (one per role, plus `events.csv`, `sources.csv`, `media.csv`
  and the department files), built into `src/data/profiles.json` by `pnpm data` and copied to
  Firestore by `pnpm import:profiles`. Replaced by Firestore alone on 2026-12-20 (above). The last
  copies are in git history (the commit before the removal) and in the migration's backup.
- Dropped in the move to CSV: the placeholder `badge`, `dob`, `zipcode`, `salary`, social links and
  `charges`, and the old `wiki` fields. Don't bring them back.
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

## Photos in Cloud Storage (2026-12-21, Jade asked: "Move everything over")

- Jade turned on the Blaze plan and Storage. Every photo moved from `public/profiles/` to the
  default bucket `fedbook-93c5f.firebasestorage.app`, at the same paths under `profiles/` (62
  files: headshots, `media/` photos and `default.jpg`). `pnpm migrate:photos` uploaded them with
  their content type and `public, max-age=31536000, immutable`, then fetched each by its public
  address and compared the bytes. The files left the repo in the same pull request.
- Profiles still store the file name only, so Firestore didn't change. `photoSrc()` and the media
  section build the Storage address (`src/lib/photos.ts`); next/image optimizes it. Link previews
  (`og:image`) point at the Storage address. Old `/profiles/...` links 308-redirect there.
- **Uploading:** the admin editor's Headshot and media File fields have an upload button (JPEG,
  PNG or WebP, 600 KB at most). The upload gets a new name (`<id>-<random>.jpg`), fills the field,
  and shows on the site only once the profile or its revision is published. No pull request.
- **Rules** (`storage.rules`, deployed 2026-12-21): anyone may fetch a photo by name; listing,
  uploading and deleting are for admins (`admins/<uid>` in Firestore, read with
  `firestore.exists()`); uploads never replace an existing name. Tests: `src/storage-rules.test.ts`.
