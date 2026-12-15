# Profile data

Every profile on Fedbook comes from the CSV files in this folder. Edit them in any spreadsheet
(Numbers, Google Sheets, Excel) and export as CSV, or edit them as text. Then run:

```sh
pnpm data
```

That checks every row and writes `src/data/profiles.json`. If anything is wrong it lists each
problem with its file and line, and writes nothing. `pnpm build` runs it too, so a bad row stops a
deploy instead of going live.

The site reads profiles from Firestore (since 2026-12-06), so to publish a change, copy the JSON
there too:

```sh
pnpm import:profiles
```

It replaces each `profiles/<id>` document with the file's profile, then reads everything back and
checks that it matches. Running it again is safe. The JSON stays in the repo as the backup: the
import regenerates Firestore from it, and the site falls back to it if Firestore can't be reached.
See "Profiles in Firestore" in `Documentation/Current State - What Fedbook Does Today.md`.

## Files

| File                   | Who                                           | Page                    |
| ---------------------- | --------------------------------------------- | ----------------------- |
| `police.csv`           | Police officers, sheriffs, deputies, troopers | `/police/<id>`          |
| `judges.csv`           | Judges and magistrates                        | `/judges/<id>`          |
| `prosecutors.csv`      | District attorneys, attorneys general         | `/prosecutors/<id>`     |
| `politicians.csv`      | Governors, mayors, legislators, council       | `/politicians/<id>`     |
| `events.csv`           | Each profile's dated timeline                 | Timeline on the profile |
| `sources.csv`          | News and video for each profile               | News and video          |
| `media.csv`            | Photos, YouTube videos, articles, posts on X  | Photos, video and posts |
| `departments.csv`      | Each department's about, place and website    | `/departments/<id>`     |
| `department_links.csv` | Socials, forms and news for each department   | Links and news on it    |

Every role also gets a list page (`/police`) and one per state with profiles (`/police/oh`).

## Columns in every role file

| Column           | Required     | Notes                                                                                                                                                                                                                           |
| ---------------- | ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`             | Yes          | Lowercase words joined by hyphens: `jane-doe`, at least one hyphen. Unique across all files. It's the page address (`/police/jane-doe`), so don't change it once published. Add the agency for a common name: `john-smith-nypd` |
| `name`           | Yes          | Full name as reported                                                                                                                                                                                                           |
| `title`          | Yes          | Their role now, e.g. `Police Officer`, `Former Police Officer`, `Governor of Ohio`                                                                                                                                              |
| `department`     | Yes          | The agency, court or office at the time of what they're known for                                                                                                                                                               |
| `department_url` |              | Its official website                                                                                                                                                                                                            |
| `state`          |              | Two-letter code of the department: `OH`, `DC`                                                                                                                                                                                   |
| `city`           |              | City or county the department serves: `Cleveland`, `Fairfax County`                                                                                                                                                             |
| `keywords`       |              | Separated by semicolons: `Breonna Taylor; Shooting`. Searchable                                                                                                                                                                 |
| `summary`        |              | Two or three neutral sentences. Needs `summary_url`                                                                                                                                                                             |
| `summary_url`    | With summary | Where the summary's facts come from                                                                                                                                                                                             |
| `summary_source` |              | The source's name, e.g. `Wikipedia`. Defaults to the site's address                                                                                                                                                             |
| `status`         |              | Where they stand now: `active`, `suspended`, `fired`, `resigned`, `retired`, `charged`, `convicted`, `acquitted`, `pardoned`, `cleared`, `left-office`                                                                          |
| `status_date`    | With status  | The date that status is known to be true, `YYYY-MM-DD`                                                                                                                                                                          |
| `status_url`     | With status  | The source for it                                                                                                                                                                                                               |
| `added`          | Yes          | The day you add the profile, `YYYY-MM-DD`. The home page shows the five newest                                                                                                                                                  |

## Columns in police.csv only

| Column         | Required      | Notes                                                                                                                                        |
| -------------- | ------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `district`     |               | Precinct, district, division or unit at the time of what they're known for, as the source names it: `Third Precinct`, `Gun Trace Task Force` |
| `district_url` | With district | The source that states it. Add the same article to `sources.csv` too, so it's listed under News and video                                    |

Fill `district` only when a court record, official statement or established news outlet says it
outright. Leave it empty otherwise. It shows on the card and the profile, with its source, and is
searchable. Other role files can add the two columns the same way.

Any other column is shown on the profile as a detail, labeled from its header (`appointed_by`
shows as "Appointed by"), and is searchable. `judges.csv` starts with `selection` (appointed or
elected) and `politicians.csv` with `party`. Add or remove those freely. Leave a cell empty and it
isn't shown.

## events.csv

A dated timeline, one row per event. Shown oldest first.

| Column        | Notes                                                                                                                                                                                                                                                                                                                               |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `profile_id`  | The `id` from a role file                                                                                                                                                                                                                                                                                                           |
| `date`        | `YYYY-MM-DD`. If a source gives only the month, leave the event out rather than guess a day                                                                                                                                                                                                                                         |
| `type`        | `incident`, `investigation`, `charged`, `indicted`, `pleaded-guilty`, `convicted`, `acquitted`, `charges-dropped`, `mistrial`, `sentenced`, `appeal`, `released`, `clemency`, `pardoned`, `suspended`, `fired`, `resigned`, `retired`, `reinstated`, `rehired`, `cleared`, `lawsuit`, `settlement`, `appointed`, `elected`, `other` |
| `description` | One factual sentence                                                                                                                                                                                                                                                                                                                |
| `url`         | Its source. Required                                                                                                                                                                                                                                                                                                                |
| `amount`      | Whole dollars, for settlements and judgments: `1500000` or `$1,500,000`. Shown as `$1,500,000`                                                                                                                                                                                                                                      |

## sources.csv

One row per article or video. A profile can have as many as you like.

| Column       | Notes                                                           |
| ------------ | --------------------------------------------------------------- |
| `profile_id` | The `id` from a role file                                       |
| `url`        | YouTube links play on the page; everything else shows as a link |
| `title`      | The headline or video title                                     |
| `date`       | Published date, written `YYYY-MM-DD`                            |

## media.csv

Photos, YouTube videos, articles and posts on X, shown on the profile in a "Photos, video and
posts" section, grouped by kind. One row per item. It can be empty (just the header).

`sources.csv` stays the list of sources behind the profile's facts. `media.csv` is for showing
things well: photos with credits, videos that play on the page, posts quoted as cards. It's a
separate file because photos need columns (file, credit, license, alt) that a source never has.
A video or article can be in both.

| Column        | photo                 | youtube           | article             | tweet                                |
| ------------- | --------------------- | ----------------- | ------------------- | ------------------------------------ |
| `profile_id`  | Required              | Required          | Required            | Required                             |
| `type`        | `photo`               | `youtube`         | `article`           | `tweet`                              |
| `url`         | Page with the license | The video         | The article         | One post: `x.com/<acct>/status/<id>` |
| `file`        | Required              | Leave empty       | Leave empty         | Leave empty                          |
| `title`       | Caption, optional     | Required          | Required            | Optional                             |
| `date`        | Optional              | Required          | Required            | Required                             |
| `source`      | Where it's published  | Channel, optional | Publisher, optional | Account, optional                    |
| `credit`      | Required              |                   |                     |                                      |
| `license`     | Required              |                   |                     |                                      |
| `license_url` | Required for CC       |                   |                     |                                      |
| `alt`         | Required              |                   |                     |                                      |
| `text`        | Leave empty           | Leave empty       | Leave empty         | The post's words, optional           |

- **Dates** are `YYYY-MM-DD`, like everywhere else. Newest shows first; undated photos last.
- **Photos** (`photo`):
  - `file` is the file name in `public/profiles/media/`: lowercase, hyphens, `.jpg`, `.png` or
    `.webp`, 600 KB at most. Name it after the profile: `jane-doe-2020-hearing.jpg`. Resize to
    about 1600 px on the long side first. Never link to a photo on another site; save it here.
  - `url` is the page the photo and its license are published on, such as its Wikimedia Commons
    file page or the official bio page. `source` names it (`Wikimedia Commons`).
  - `license` must allow reuse: `public-domain` (for example official US government portraits),
    `cc0-1.0`, `cc-by-2.0`, `cc-by-2.5`, `cc-by-3.0`, `cc-by-4.0`, `cc-by-sa-2.0`,
    `cc-by-sa-2.5`, `cc-by-sa-3.0` or `cc-by-sa-4.0`. NonCommercial (NC) and NoDerivatives (ND)
    licenses, and anything all rights reserved, are refused. Creative Commons needs `license_url`,
    the license deed (`https://creativecommons.org/licenses/by/4.0/`).
  - `video-still` is the one exception, and it isn't a license: a single frame from a public video of
    the event the profile is about, when no licensed photo exists. `url` is the video, `credit` is
    who filmed it. Jade approves each one (first used 2026-12-13). Take it down if the owner asks.
  - `credit` is the author, as the license asks to be credited (`Jane Photographer`,
    `U.S. House of Representatives`). `alt` describes the photo for someone who can't see it.
- **YouTube** (`youtube`): any watch, `youtu.be` or shorts link. `title` names the player for
  screen readers. Nothing loads from YouTube until someone presses play, and then only from
  `youtube-nocookie.com`.
- **Articles** (`article`): a link card with publisher, title and date. Nothing is fetched from
  the article; type the headline in `title`. `source` defaults to the site's address.
- **Posts on X** (`tweet`): a static card with the account, date, the quoted `text` and a link.
  X's script is never loaded. Copy `text` exactly from the post, or leave it empty; never
  paraphrase. `source` defaults to the account in the link (`@CityOfSpringfield`). Official
  accounts only (agencies, officials' office accounts), never personal ones.

`pnpm data` refuses a row with a missing or wrong value, a photo without its file, license,
credit or alt, and the same link twice on one profile.

Header row, for copying:

```csv
profile_id,type,url,file,title,date,source,credit,license,license_url,alt,text
```

## departments.csv

One row per department, for its page (`/departments/<id>`). **It's optional:** a new profile works
without one. The department's page is then made from the profiles alone, and `pnpm data` lists it
under "No row in data/departments.csv yet" as a reminder. The row itself is read from the build, so
it goes live with the deploy; `pnpm import:profiles` isn't needed for it.

| Column         | Required   | Notes                                                                                                     |
| -------------- | ---------- | --------------------------------------------------------------------------------------------------------- |
| `id`           | Yes        | The name as an address: `st-anthony-police-department`. The check tells you the right one                 |
| `name`         | Yes        | Exactly as the profiles' `department`. At least one profile must use it                                   |
| `state`        |            | Two-letter code of the department itself, not its people: `DC` for the U.S. Senate                        |
| `city`         |            | City or county it serves. Empty for statewide agencies                                                    |
| `website`      |            | Its official website                                                                                      |
| `about`        |            | One to three neutral sentences, in your own words: what it is, where, size or founding. Needs `about_url` |
| `about_url`    | With about | The page that says all of it: the official site or Wikipedia                                              |
| `about_source` |            | The source's name, e.g. `Wikipedia`. Defaults to the site's address                                       |

The page's profiles are whoever has that `department`. It means the agency at the time of what
they're known for, so the page never calls them current staff. Spell a department the same way in
every profile: the check refuses two spellings that would share an address.

## department_links.csv

| Column          | Notes                                                                                                                                          |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `department_id` | The `id` from `departments.csv`                                                                                                                |
| `type`          | `news`, `complaints`, `records`, `facebook`, `x`, `instagram`, `threads`, `bluesky`, `tiktok`, `youtube`, `linkedin`                           |
| `url`           | Each link once per department, and not the website again                                                                                       |
| `title`         | News: the headline, required. Others: optional, replaces the default label (`File a complaint`), e.g. when another body handles the complaints |
| `date`          | News only, required: published date, `YYYY-MM-DD`                                                                                              |

- **Socials:** official accounts only, linked from the department's own website (or its city's).
  Never guess one from its name.
- **News:** one to three stories from established outlets about the department itself (reforms,
  investigations, staffing, programs), not one officer's case. Keep it balanced.

## Rules (these are real people)

- **Every claim needs a source:** summaries, statuses and timeline events each carry their own
  link, and a profile needs at least one source of any kind. The check refuses anything without.
- Write only what a source says. Prefer court records, official statements and established news
  outlets. Keep outcomes current (charges, verdicts, firings, reinstatements), with a source.
- No home addresses, family members, personal social accounts, salaries, badge numbers or birth
  dates.
- The profile photo goes in `public/profiles/`, named after the id (`jane-doe.jpg`; `.png` and `.webp` work
  too). They're found automatically. Use official or press photos. A caption or
  credit must name the person; never match by face. Use whatever photo can be found, booking
  photos included (Jade, 2026-12-14), even before a conviction: the profile's status and timeline
  say where the case stands. Take a photo down if its owner asks. Add the credit to
  `Documentation/Headshot Credits - Where Each Photo Came From.md`.
- Without one, the profile's first photo in `media.csv` is its picture (on cards and the profile),
  with its credit and license under the name. Without either, the default picture shows.
