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

## Profile fields

| Field           | Required      | Notes                                                                                                                                                                                                                |
| --------------- | ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`            | Yes           | Lowercase words joined by hyphens, at least one hyphen: `jane-doe`. It's the page address, so it never changes. Add the agency for a common name                                                                     |
| `role`          | Yes           | `police`, `judges`, `prosecutors` or `politicians` (governors too). The page is `/<role>/<id>`                                                                                                                       |
| `name`          | Yes           | Full name as reported                                                                                                                                                                                                |
| `title`         | Yes           | Their role now: `Police Officer`, `Former Police Officer`, `Governor of Ohio`                                                                                                                                        |
| `department`    | Yes           | The agency, court or office at the time of what they're known for. Spelled exactly like other profiles from it                                                                                                       |
| `departmentUrl` |               | Its official website                                                                                                                                                                                                 |
| `state`         |               | Two-letter code of the department: `OH`, `DC`                                                                                                                                                                        |
| `city`          |               | City or county the department serves                                                                                                                                                                                 |
| `district`      |               | Precinct, district, division or unit, only when a court record, official statement or established outlet says it. Needs `districtUrl`                                                                                |
| `districtUrl`   | With district | The source that states it. List it under `sources` too                                                                                                                                                               |
| `keywords`      |               | A list: `["Breonna Taylor", "Shooting"]`. Searchable                                                                                                                                                                 |
| `summary`       |               | `{ text, url, source }`: two or three neutral sentences and where they come from. `source` defaults to the site's address                                                                                            |
| `status`        |               | `{ value, date, url }`: where they stand now (`active`, `suspended`, `fired`, `resigned`, `retired`, `charged`, `convicted`, `acquitted`, `pardoned`, `cleared`, `left-office`), the day it's known true, its source |
| `details`       |               | `[{ label, value }]`: role-specific facts, like a judge's `Selection` or a politician's `Party`                                                                                                                      |
| `added`         | Yes           | The day the profile joined, `YYYY-MM-DD`. The home page shows the five newest                                                                                                                                        |
| `image`         |               | Headshot file name in `public/profiles/`, like `jane-doe.jpg`, or empty                                                                                                                                              |
| `events`        |               | The timeline, below                                                                                                                                                                                                  |
| `sources`       |               | `[{ url, title, date }]`: news and video behind the facts. YouTube links play on the page                                                                                                                            |
| `media`         |               | Photos, videos, articles and posts, below                                                                                                                                                                            |

Every claim needs its source, and a profile needs at least one source of any kind (a summary, a
source or an event). The checks refuse anything without.

### Events

`[{ date, type, description, url, amount? }]`, shown oldest first. `date` is `YYYY-MM-DD`; if a
source gives only the month, leave the event out rather than guess a day. `type` is one of
`incident`, `investigation`, `charged`, `indicted`, `pleaded-guilty`, `pleaded-no-contest`,
`convicted`, `acquitted`, `charges-dropped`, `mistrial`, `sentenced`, `appeal`, `parole`,
`released`, `clemency`, `pardoned`, `suspended`, `fired`, `resigned`, `retired`, `reinstated`,
`rehired`, `cleared`, `lawsuit`, `settlement`, `appointed`, `elected`, `other`. One factual sentence
in `description`; `url` is required. `amount` is whole dollars, for settlements and judgments.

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
