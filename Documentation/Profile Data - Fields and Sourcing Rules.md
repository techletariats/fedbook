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
2. Upload a headshot or media photo to Cloud Storage: put it in a scratchpad folder (headshots at
   the top, media photos in `media/`), with a name no other photo has, and run
   `pnpm migrate:photos --from=<folder>`, then with `--yes`. (Jade uploads in the admin editor.)
   No pull request. Add a headshot's credit to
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
| `role`          | Yes                   | `police`, `judges`, `prosecutors` or `politicians` (governors too). The page is `/<role>/<id>`. Only `PUBLIC_ROLES` (police for now) show on the site                                                 |
| `name`          | Yes                   | Full name as reported                                                                                                                                                                                 |
| `position`      | Yes                   | The rank or office only, never "Former": `Officer`, `Sergeant`, `Deputy`, `Trooper`, `Judge`, `District Attorney`, `Governor`, `U.S. Senator`. Free text; the editor suggests the list below          |
| `department`    | Yes                   | The agency, court or office at the time of what they're known for. Spelled exactly like other profiles from it                                                                                        |
| `departmentUrl` |                       | Its official website                                                                                                                                                                                  |
| `state`         |                       | Two-letter code of the department: `OH`, `DC`                                                                                                                                                         |
| `city`          |                       | City or county the department serves                                                                                                                                                                  |
| `district`      |                       | Precinct, district, division or unit, only when a court record, official statement or established outlet says it. Needs `districtUrl`                                                                 |
| `districtUrl`   | With district         | The source that states it. List it under `sources` too                                                                                                                                                |
| `keywords`      |                       | A list: `["Breonna Taylor", "Shooting"]`. Searchable. Shown as pills with the first letter capitalized (display only) that link to `/find?tag=` (Jade, 2026-12-21)                                    |
| `summary`       |                       | `{ text, url, source }`: two or three neutral sentences and where they come from. `source` defaults to the site's address                                                                             |
| `employment`    | Yes (default unknown) | `{ employed, separation?, date?, url? }`: `employed` is `yes`, `no` or `unknown`. `separation` (`fired`, `resigned`, `retired`, `discharged`, `decertified`, `other`) needs employed `no` and a `url` |
| `caseStatus`    |                       | `{ value, date, url }`: where the legal case stands (below), the day it's known true, its source. Leave it out when unknown                                                                           |
| `details`       |                       | `[{ label, value }]`: role-specific facts, like a judge's `Selection` or a politician's `Party`                                                                                                       |
| `added`         | Yes                   | The day the profile joined, `YYYY-MM-DD`. The home page shows the five newest                                                                                                                         |
| `image`         |                       | Headshot file name in `profiles/` in Cloud Storage, like `jane-doe.jpg`, or empty                                                                                                                     |
| `events`        |                       | The timeline, below                                                                                                                                                                                   |
| `sources`       |                       | `[{ url, title, date }]`: the news behind the facts. YouTube links are refused here: add them to `media` as `youtube`, so they play in Videos (Jade, 2026-12-20)                                      |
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
- **Card record line (Jade, 2026-12-20):** the gavel line on every card (public and admin) is
  `recordLineParts()` in `src/lib/profile-data.ts`, in this order: the case status (with no
  `caseStatus`, the latest event that is one, such as `acquitted`); "Investigated"
  when there's an `investigation` event and no later event closes it (charged, indicted, a plea,
  convicted, acquitted, charges dropped, mistrial, sentenced, cleared, pardoned, fired), and the
  case status isn't already "Under investigation"; "Settled" when there's a `settlement` event,
  else "Lawsuit" or "2 lawsuits" (left out when the case status is Sued or Settled); then how they
  left. With none of these it reads `NO_RECORD_LABEL` ("No charges or lawsuits", Jade's wording;
  change it there) only when the case status is `none` (a source says there's no case) and there's
  no investigation, lawsuit or settlement event. Missing data never reads as a clean record: with
  no case status and nothing else, the line is left empty (its height kept). Always one line, truncated, with the full text as its tooltip, so cards keep
  equal heights.
- **Filters:** `?status=` matches either: `employed`, `fired`, `resigned`, `retired`,
  `discharged`, `decertified`, `left`, and every case status. Old links keep working
  (`active` → `employed`, `left-office` → `left`).

### Events

`[{ date, type, description, url, amount?, harm?, kind?, confirmation?, incident? }]`, shown oldest first. `date` is `YYYY-MM-DD`; if a
source gives only the month, leave the event out rather than guess a day. `type` is one of
`incident`, `investigation`, `charged`, `indicted`, `pleaded-guilty`, `pleaded-no-contest`,
`convicted`, `acquitted`, `charges-dropped`, `mistrial`, `sentenced`, `appeal`, `parole`,
`released`, `clemency`, `pardoned`, `suspended`, `fired`, `resigned`, `retired`, `reinstated`,
`rehired`, `cleared`, `lawsuit`, `settlement`, `appointed`, `elected`, `commendation`, `other`. One factual sentence
in `description`; `url` is required. `amount` is whole dollars, for settlements and judgments.

`commendation` (Jade, 2026-12-20; "Commended" on the timeline): the officer was highlighted for
exceptional work, community service or another honorable mention, such as a department award or
a news story about a rescue. The source must say so; never infer it. It adds nothing to the
Record score and can't have `harm`, `kind`, `confirmation`, `incident` or `amount`. At a score of
0 it turns the harm bar green and the bar reads "Commended · 2 Honors" (below).

`harm` and `kind` are for the Record score and only admins see them. Set them on the event that
describes the conduct (usually the `incident`), once per incident, and only as far as that
event's source says:

- `harm`: `death`, `serious-injury` (a shooting, a hospital stay), `sexual`, `injury`,
  `animal-cruelty` ("Animal cruelty": abuse or neglect of an animal, such as starving a dog; Jade,
  2026-12-21), `threat`, `none`. Animal cruelty usually goes with kind `other` (neglect isn't
  `violence`).
- `kind`: `violence`, `abuse-of-power` (false arrest, abuse in custody), `failure-to-protect`
  (neglect of duty, failing to intervene or give aid), `dishonesty` (falsified reports, perjury,
  cover-up), `corruption` (bribery, fraud, theft), `other`.
- `confirmation` (optional, incidents only): `established` or `alleged`. Overrides what the Record
  score works out from the whole profile (below). Leave it out unless that default is wrong for
  this incident, such as an old incident that's established while a newer case is only charged.
  The checks refuse any other value, and one on an event that isn't an incident.
- `incident` (optional, outcomes only; 2026-12-20): the date (`YYYY-MM-DD`) of the incident on
  this profile that the outcome (charged, convicted, acquitted, fired, settlement…) is about. Set
  it in the admin editor ("Linked incident", a list of the profile's incidents). The Record score
  shows an outcome's proof label only on its linked incident, and decides that incident's
  established or alleged from it. Link every outcome on a profile with several incidents; on a
  profile with one incident it's optional. The checks refuse a date that matches no incident, one
  that matches two incidents on the same day, and a link on an incident. An outcome about several
  incidents (one indictment on two counts) links to one; set the other incident's `confirmation`
  by hand if needed.

## Record score, shown as "Documented harm" (Jade, 2026-12-20; incident-based, public)

A number from 0 to 100, **calculated only from the sourced record**. Nobody sets it by hand; to
change a score, fix the record. Code: `src/lib/record-score.ts` (`recordScore()`), tested in
`record-score.test.ts`.

**Name, band and color.** The UI calls it `SCORE_LABEL` ("Documented harm", Jade's pick; "Harm level"
on cards, `SCORE_SHORT_LABEL`). Code identifiers keep "record score". A word band always shows
next to the number (`scoreBand()`): 0 Neutral, 1-29 Low, 30-59 Moderate, 60-79 High, 80-100 Severe,
like "High · 60" (0 reads "Neutral", not "None"; Jade, 2026-12-20). The color is a flat tone, so the levels are easy to tell apart (Jade,
2026-12-20): grey at 0 (Neutral), yellow for 1-59 (Low, Moderate), red for 60-100 (High, Severe),
and green at 0 when the record has a `commendation` event, where the word is "Commended"
(`scoreWord()`). On the cards' bar that case reads "Commended · N Honors" instead of "Harm
level · 0 ..." (N counts the `commendation` events, "1 Honor" singular; Jade, 2026-12-21: "it
should say 'Commended - # Honors' instead of harm level"); the wording is defined only in
`scoreBarText()`, with its screen-reader and tooltip text. Above 0 a commendation changes nothing. Set only in
`scoreTone()` and `scoreColor()`. It's used for borders, dots, bars and subtle tinted fills, never for text, so the
text keeps the theme's contrast in light and dark, and the band word means color is never the
only signal.

**Where it shows.** On `/admin/profiles/<id>` (with the admin breakdown: untagged incidents and
overrides), as the "Harm level" bar on the admin cards, and on `/admin/scores`. Publicly (Jade turned it on,
2026-12-20; `SHOW_RECORD_SCORE_PUBLICLY` in `src/lib/record-score.ts` is the one switch): a "Harm level"
bar along the bottom of every profile card ("Harm level · 0 Neutral" in grey at 0, "Commended · 2 Honors" in green; Jade, 2026-12-21), and on the profile page under the name, linking to the breakdown with every incident,
its proof and its source, a "How this is calculated" disclosure, and the line that it counts only
documented incidents from cited sources and isn't a prediction. At 0 the profile page shows
"Neutral" in grey; with a commendation it shows the Commendations card instead, headed
"Commended · 2 Honors" with a green dot (Jade, 2026-12-21). The
public filters can narrow by it (`?harm=10-60`, steps of 5).

The rubric (incident-based since 2026-12-20, replacing the outcome-weighted one, which counted a
single killing twice and scored accountability: a convicted officer scored higher than one never
charged):

1. **Points come only from incidents**, the events that describe what the person did: every event
   of type `incident`, and any other event with a `harm` or `kind` set (a conviction whose source
   describes the act counts as the incident). One incident is one event: set `harm` and `kind`
   once per incident, never on both the incident and its conviction. An incident's points are
   the larger of:
   - harm: death 60, serious injury 45, sexual violence 45, injury 30, animal cruelty 30 (Jade,
     2026-12-21: "Ricquel Cooper should have some harm score too because she has documented
     animal abuse"), threat 15, none 0;
   - kind: failure to protect 20, abuse of power 20, dishonesty 15, corruption 15, violence 0
     (its harm says how bad it was), other 0.
2. **Several incidents add up**, capped at 100.
3. **Convictions, pleas, sentences, firings, decertification, settlements and lawsuits add no
   points.** They show as proof labels next to the incidents: "convicted", "fired", "settled
   $6,000,000", "acquitted", only on the incident they belong to (2026-12-20: a profile with
   unrelated matters showed one matter's acquittal or dropped charges next to another incident).
   An incident's own outcomes are:
   - the outcome events linked to it with `incident`;
   - when the profile has exactly one incident and no outcome is linked: every outcome event (the
     old behavior, unambiguous);
   - when the profile has exactly one incident: the case status and employment (they can't be
     linked);
   - an outcome event that carries the harm or kind (a conviction describing the act): itself.

   Any other outcome is **unlinked**: it stays in the timeline but shows no proof label anywhere,
   and the admin pages count it ("2 outcomes not linked to an incident"; `/admin/scores` can sort
   by it). Once one outcome on a profile is linked, the profile uses links only.

4. **Confirmation weight:** an incident counts in full when established, at half (rounded up) when
   only alleged. Worked out per incident from its own outcomes (`confirmationFrom()`):
   - Established: any conviction, guilty or no-contest plea, sentence, firing or discharge,
     decertification, settlement (event or case status); or a case that ended without a
     conviction (acquitted, charges dropped, cleared: the act, such as a fatal shooting, is
     usually not in dispute, its legality was, so it counts in full and is labelled); or no
     pending case at all (the facts aren't in dispute). Sustained official findings aren't
     represented in the data yet.
   - Alleged: the only outcomes are pending (under investigation, charged, indicted, a mistrial).
   - No outcomes of its own: established, unless the profile's unlinked outcomes are only
     pending (nothing resolved), then alleged. Unlinked outcomes can't establish an incident, so a
     missing link never raises a score.
   - An incident's `confirmation` field overrides all of it (set in the admin editor).
5. **Breakdown:** one line per tagged incident: its date, points (with "alleged (half weight):
   60 → 30" when halved), the reason (harm or kind), proof labels and the source link.

Incidents without a `harm` or `kind` add nothing, and the admin pages say how many there are.

Examples: one killing, convicted: 60. One killing, never charged: 60. One killing, charged and
waiting for trial: 30. One killing, acquitted: 60, labelled acquitted. Two incidents, a serious
injury and an injury: 75. A settlement, a firing or a conviction with no incident tagged: 0.

The before/after table for every published profile when the rubric changed is outside the repo
(`~/fedbook-backups/score-rubric-v2-*.md`).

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

- **Photos:** `file` is in `profiles/media/` in Cloud Storage (uploaded in the admin editor or
  with `pnpm migrate:photos`): lowercase, hyphens, `.jpg`, `.png` or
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
- Headshots: official or press photos, `profiles/<id>.jpg` in Cloud Storage (an upload from the
  editor is `<id>-<random>.jpg`). A caption or credit must name
  the person; never match by face. Use whatever photo can be found, booking photos included,
  even before a conviction (Jade, 2026-12-14): the profile's status and timeline say where the
  case stands. Take a photo down if its owner asks.
- Without a headshot, the profile's first photo in `media` is its picture, with its credit and
  license under the name. Without either, the default picture shows.
