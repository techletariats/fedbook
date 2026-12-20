# Profile data: fields and sourcing rules

Every profile and department lives in Firestore (`fedbook-93c5f`) since 2026-12-20. This is what
each field means and the rules every one follows. `validateProfile()` (`src/lib/profile-data.ts`)
and `validateDepartment()` (`src/lib/department-data.ts`) enforce them in the admin editor, in
`pnpm draft:add` and in the migration. Until 2026-12-20 the same fields were CSV columns
(`data/README.md` in git history).

## Adding someone (the AI's workflow)

1. Research in the scratchpad and check every link. Write the profile as JSON in `drafts/`
   (gitignored), the shape below: a profile, or `{ "profile": {...}, "department": {...} }` to
   add the department's row too.
2. A headshot or media photo goes in `public/profiles/` or `public/profiles/media/` through a pull
   request (photos still live in the repo). Add the credit to
   `Documentation/Headshot Credits - Where Each Photo Came From.md`.
3. `pnpm draft:add drafts/<id>.json --dry-run`, then without `--dry-run`. It runs every check and
   writes the profile as a draft, which only admins see. A department in the file becomes a draft
   department.
4. Tell Jade: `https://www.fedbook.org/admin/profiles/<id>`. He reviews the preview and publishes.

For someone already published, edit their JSON (start from the admin page's "Edit as JSON") and
run `pnpm draft:add` the same way: the changes wait at `revisions/<id>` until Jade approves them.

A profile file uses `position`, `employment` and `caseStatus` (below). `title` and `status` were
replaced on 2026-12-20; the checks refuse them and say what to use instead.

### The field migration (`pnpm migrate:fields`, 2026-12-20)

A one-time move of the stored profiles from `title`/`status` to the new fields
(`scripts/migrate-fields.ts`, `src/lib/field-migration.ts`, mapping in
`src/lib/legacy-fields.ts`). It backs up every document to `~/fedbook-backups/<time>-fields/`
first, writes the plan there as `field-migration.md` (one row per person: old title and status,
new position, employment, case status, Record score, anything to review), and with `--dry-run`
stops there. Without it, it asks before writing. Safe to run again.

- Position from the title: "Former" and "Retired" are dropped, rank words mapped ("Police
  Officer" → Officer, "Governor of Ohio" → Governor). Two offices, or none it knows, and the
  profile isn't written: fix it in `/admin`.
- Employment: an employment status (active, fired, resigned…) with its link; else the newest
  fired/resigned/retired event, unless rehired after; else "Former" in the title (employed no,
  no separation); else unknown.
- Case status: the old status when it was a legal one.
- Harm and kind: proposed only for untagged conduct events, from clear words in the description
  (or a worse harm named by a charge or verdict when there's one incident). Mixed or unclear
  wording, and anything that may be about stopping an attacker, is left empty and listed.
- Until it has run, the site derives the new fields from the old ones (TEMPORARY,
  `withDerivedFields()` in `src/lib/legacy-fields.ts`, called by `documentToProfile()`). Remove
  that once production is migrated.

## Profile fields

| Field           | Required              | Notes                                                                                                                                                                                                 |
| --------------- | --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`            | Yes                   | Lowercase words joined by hyphens, at least one hyphen: `jane-doe`. It's the page address, so it never changes. Add the agency for a common name                                                      |
| `role`          | Yes                   | `police`, `judges`, `prosecutors` or `politicians` (governors too). The page is `/<role>/<id>`                                                                                                        |
| `name`          | Yes                   | Full name as reported                                                                                                                                                                                 |
| `position`      | Yes                   | The rank or office only, never "Former": `Officer`, `Sergeant`, `Deputy`, `Trooper`, `Judge`, `District Attorney`, `Governor`, `U.S. Senator`. Free text; the editor suggests the list below          |
| `department`    | Yes                   | The agency, court or office at the time of what they're known for. Spelled exactly like other profiles from it                                                                                        |
| `departmentUrl` |                       | Its official website                                                                                                                                                                                  |
| `state`         |                       | Two-letter code of the department: `OH`, `DC`                                                                                                                                                         |
| `city`          |                       | City or county the department serves                                                                                                                                                                  |
| `district`      |                       | Precinct, district, division or unit, only when a court record, official statement or established outlet says it. Needs `districtUrl`                                                                 |
| `districtUrl`   | With district         | The source that states it. List it under `sources` too                                                                                                                                                |
| `keywords`      |                       | A list: `["Breonna Taylor", "Shooting"]`. Searchable                                                                                                                                                  |
| `summary`       |                       | `{ text, url, source }`: two or three neutral sentences and where they come from. `source` defaults to the site's address                                                                             |
| `employment`    | Yes (default unknown) | `{ employed, separation?, date?, url? }`: `employed` is `yes`, `no` or `unknown`. `separation` (`fired`, `resigned`, `retired`, `discharged`, `decertified`, `other`) needs employed `no` and a `url` |
| `caseStatus`    |                       | `{ value, date, url }`: where the legal case stands (below), the day it's known true, its source. Leave it out when unknown                                                                           |
| `details`       |                       | `[{ label, value }]`: role-specific facts, like a judge's `Selection` or a politician's `Party`                                                                                                       |
| `added`         | Yes                   | The day the profile joined, `YYYY-MM-DD`. The home page shows the five newest                                                                                                                         |
| `image`         |                       | Headshot file name in `public/profiles/`, like `jane-doe.jpg`, or empty                                                                                                                               |
| `events`        |                       | The timeline, below                                                                                                                                                                                   |
| `sources`       |                       | `[{ url, title, date }]`: news and video behind the facts. YouTube links play on the page                                                                                                             |
| `media`         |                       | Photos, videos, articles and posts, below                                                                                                                                                             |

Every claim needs its source, and a profile needs at least one source of any kind (a summary, a
source or an event). The checks refuse anything without.

### Role, position, employment and case status (Jade, 2026-12-20)

The old `title` ("Former Police Officer") and `status` (which mixed the job and the case) were
split. The page and the cards show one line: **role · position · how they left · case status**,
like "Police · Sergeant · Fired · Convicted". "Former" is never written anywhere.

- **Role labels:** Police, Judge, Prosecutor, Politician (`ROLES[role].display`). When the position
  is the same word ("Judge"), it shows once.
- **Position:** free text with a suggested list (`POSITIONS` in `src/lib/profile-data.ts`), chosen
  over a closed list so an unusual office (Speaker of the House) still fits. Suggested: Officer,
  Deputy, Trooper, Corporal, Sergeant, Detective, Lieutenant, Captain, Major, Commander, Deputy
  Chief, Chief, Sheriff, Agent; Judge, Justice, Acting Justice, Magistrate, U.S. District Judge;
  District Attorney, Prosecutor, State Attorney, State's Attorney, Attorney General, U.S. Attorney,
  U.S. Attorney General; President, Governor, Lieutenant Governor, Mayor, U.S. Senator, U.S.
  Representative, State Senator, State Representative, Secretary, Council Member, County
  Commissioner. The checks refuse a position starting with Former, Ex- or Retired.
- **Employment:** `yes` shows nothing extra; `no` shows how they left (Fired, Resigned, Retired,
  Discharged, Decertified), or "Left the force" / "Left the bench" / "Left office" when there's no
  separation. `unknown` shows nothing. A title saying "Police Officer" was never a source that
  they still work there, so the migration leaves those unknown.
- **Case status values:** `none` (a source says there's no case), `under-investigation`,
  `charged`, `indicted`, `pleaded-guilty`, `pleaded-no-contest`, `convicted`, `mistrial`,
  `acquitted`, `charges-dropped`, `cleared`, `pardoned`, `commuted`, `sued`, `settled`.
- **Filters:** `?status=` matches either: `employed`, `fired`, `resigned`, `retired`,
  `discharged`, `decertified`, `left`, and every case status. Old links keep working
  (`active` → `employed`, `left-office` → `left`).

### Events

`[{ date, type, description, url, amount?, harm?, kind? }]`, shown oldest first. `date` is `YYYY-MM-DD`; if a
source gives only the month, leave the event out rather than guess a day. `type` is one of
`incident`, `investigation`, `charged`, `indicted`, `pleaded-guilty`, `pleaded-no-contest`,
`convicted`, `acquitted`, `charges-dropped`, `mistrial`, `sentenced`, `appeal`, `parole`,
`released`, `clemency`, `pardoned`, `suspended`, `fired`, `resigned`, `retired`, `reinstated`,
`rehired`, `cleared`, `lawsuit`, `settlement`, `appointed`, `elected`, `other`. One factual sentence
in `description`; `url` is required. `amount` is whole dollars, for settlements and judgments.

`harm` and `kind` are for the Record score and only admins see them. Set them on the event that
describes the conduct (usually the `incident`), once per incident, and only as far as that
event's source says:

- `harm`: `death`, `serious-injury` (a shooting, a hospital stay), `sexual`, `injury`, `threat`,
  `none`.
- `kind`: `violence`, `abuse-of-power` (false arrest, abuse in custody), `failure-to-protect`
  (neglect of duty, failing to intervene or give aid), `dishonesty` (falsified reports, perjury,
  cover-up), `corruption` (bribery, fraud, theft), `other`.

## Record score (Jade, 2026-12-20; admin-only)

A number from 0 to 100, **calculated only from the sourced record**: the timeline events, the case
status and employment. Nobody sets it by hand; to change a score, fix the record. Code:
`src/lib/record-score.ts` (`recordScore()`), tested in `record-score.test.ts`.

**Admin-only for now.** It shows on `/admin/profiles/<id>` with its breakdown, as a badge on the
admin cards, and on `/admin/scores` (every profile, sortable, with the top reasons). The public
version is built but off: `SHOW_RECORD_SCORE_PUBLICLY = false` in `src/lib/record-score.ts` is the
one switch. Only Jade turns it on.

The rubric, in five parts, added together and capped at 100:

1. **Conduct, 0-40** (the heaviest): the event with the most points from its `harm` or `kind`,
   whichever is larger. Harm: death 40, serious injury 32, sexual violence 32, injury 22, threat
   10, none 0. Kind: abuse of power 20, failure to protect 20, violence 15, dishonesty 15,
   corruption 15, other 0.
2. **Outcome, 0-30:** the strongest stage the record reaches, from events or the case status:
   convicted (or sentenced) 30, pleaded guilty or no contest 26, charged or indicted (or a
   mistrial) 15, under investigation 5.
   - **Ended without a conviction:** with no conviction or plea anywhere, when the latest legal
     step is an acquittal, dropped charges or a clearing (or the case status says so), there are
     no outcome points and the conduct points are halved (rounded up). The harm is a sourced fact,
     but they weren't found responsible.
   - A pardon or commutation doesn't erase a conviction; on its own it adds nothing.
   - A conviction counts even when other counts were acquitted.
3. **Repeat incidents, 0-15:** 5 for each further event with conduct points.
4. **Employment, 0-12:** fired or discharged 10, decertified 12 (the larger of the employment field
   and any `fired` event). Resigning or retiring adds nothing.
5. **Civil, 0-15:** each settlement or judgment by amount: under $100,000 3, $100,000+ 6,
   $1,000,000+ 10, $5,000,000+ 15, no amount 3. A case status of `settled` counts 3 when there's
   no settlement event. A lawsuit alone adds nothing: it's an allegation, and the record doesn't
   say whether they were sued or did the suing.

It only goes up with more harm, a stronger outcome, more incidents, a firing or a bigger
settlement (tested). The breakdown lists every line: the event or field, its date, the points,
the reason, and the source link. It never says more than the sources do. Incidents without a
`harm` or `kind` don't count, and the admin pages say how many there are.

Example: a conviction for a killing (death 40, convicted 30) is 70; fired too, 80; with a $10
million settlement, 95. Charges dropped after a killing: 20. A settlement alone of $500,000: 6.

### Media

Each item has a `type`:

| Field        | photo                 | youtube           | article             | tweet                                |
| ------------ | --------------------- | ----------------- | ------------------- | ------------------------------------ |
| `url`        | Page with the license | The video         | The article         | One post: `x.com/<acct>/status/<id>` |
| `file`       | Required              |                   |                     |                                      |
| `title`      | Caption, optional     | Required          | Required            | Optional                             |
| `date`       | Optional              | Required          | Required            | Required                             |
| `source`     | Where it's published  | Channel, optional | Publisher, optional | Account, optional                    |
| `credit`     | Required              |                   |                     |                                      |
| `license`    | Required              |                   |                     |                                      |
| `licenseUrl` | Required for CC       |                   |                     |                                      |
| `alt`        | Required              |                   |                     |                                      |
| `text`       |                       |                   |                     | The post's words, exactly, optional  |

- **Photos:** `file` is in `public/profiles/media/`: lowercase, hyphens, `.jpg`, `.png` or
  `.webp`, 600 KB at most, about 1600 px on the long side. Never hotlink. `license` must allow
  reuse: `public-domain`, `cc0-1.0`, `cc-by-2.0`, `cc-by-2.5`, `cc-by-3.0`, `cc-by-4.0`,
  `cc-by-sa-2.0`, `cc-by-sa-2.5`, `cc-by-sa-3.0`, `cc-by-sa-4.0`. No NC or ND licenses. Creative
  Commons needs `licenseUrl` (the deed). `video-still` is the one exception: a single credited
  frame from a public video of the event, `url` the video; Jade approves each one.
- **YouTube:** nothing loads from YouTube until someone presses play, and then only from
  `youtube-nocookie.com`. `title` names the player for screen readers.
- **Articles:** a link card; nothing is fetched from the article.
- **Posts on X:** a static card, never X's script. Official accounts only. Quote `text` exactly
  or leave it out.

The checks refuse a missing or wrong value, a photo without its file (when run where the files
are), license, credit or alt, and the same link twice on one profile.

## Department fields

Optional extras on top of the profiles: a department's page lists whoever has it as their
`department`, and a published row adds its about and links. Edit them in `/admin/departments`.

| Field     | Notes                                                                                                                                                                                                                                                       |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`      | Made from the name (`departmentId()`): `st-anthony-police-department`                                                                                                                                                                                       |
| `name`    | Exactly as the profiles' `department`                                                                                                                                                                                                                       |
| `state`   | Two-letter code of the department itself: `DC` for the U.S. Senate                                                                                                                                                                                          |
| `city`    | City or county it serves. Empty for statewide agencies                                                                                                                                                                                                      |
| `website` | Its official website                                                                                                                                                                                                                                        |
| `about`   | `{ text, url, source }`: one to three neutral sentences in your own words, and the page that says all of it                                                                                                                                                 |
| `links`   | `[{ type, url, title, date }]`: `type` is `news`, `complaints`, `records`, `facebook`, `x`, `instagram`, `threads`, `bluesky`, `tiktok`, `youtube` or `linkedin`. News needs `title` (the headline) and `date`; others may set `title` to replace the label |

- **Socials:** official accounts only, linked from the department's own website. Never guess one.
- **News:** one to three stories from established outlets about the department itself, balanced.

## Rules (these are real people)

- Write only what a source says. Prefer court records, official statements and established news
  outlets. Keep outcomes current (charges, verdicts, firings, reinstatements), with a source.
- No home addresses, family members, personal social accounts, salaries, badge numbers or birth
  dates.
- Headshots: official or press photos, `public/profiles/<id>.jpg`. A caption or credit must name
  the person; never match by face. Use whatever photo can be found, booking photos included,
  even before a conviction (Jade, 2026-12-14): the profile's status and timeline say where the
  case stands. Take a photo down if its owner asks.
- Without a headshot, the profile's first photo in `media` is its picture, with its credit and
  license under the name. Without either, the default picture shows.
