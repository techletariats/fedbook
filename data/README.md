# Profile data

Every profile on Fedbook comes from the CSV files in this folder. Edit them in any spreadsheet
(Numbers, Google Sheets, Excel) and export as CSV, or edit them as text. Then run:

```sh
pnpm data
```

That checks every row and writes `src/data/profiles.json`, which the site reads. If anything is
wrong it lists each problem with its file and line, and writes nothing. `pnpm build` runs it too, so
a bad row stops a deploy instead of going live.

## Files

| File              | Who                                           | Page                    |
| ----------------- | --------------------------------------------- | ----------------------- |
| `police.csv`      | Police officers, sheriffs, deputies, troopers | `/police/<id>`          |
| `judges.csv`      | Judges and magistrates                        | `/judges/<id>`          |
| `prosecutors.csv` | District attorneys, attorneys general         | `/prosecutors/<id>`     |
| `politicians.csv` | Governors, mayors, legislators, council       | `/politicians/<id>`     |
| `events.csv`      | Each profile's dated timeline                 | Timeline on the profile |
| `sources.csv`     | News and video for each profile               | News and video          |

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

## Rules (these are real people)

- **Every claim needs a source:** summaries, statuses and timeline events each carry their own
  link, and a profile needs at least one source of any kind. The check refuses anything without.
- Write only what a source says. Prefer court records, official statements and established news
  outlets. Keep outcomes current (charges, verdicts, firings, reinstatements), with a source.
- No home addresses, family members, personal social accounts, salaries, badge numbers or birth
  dates.
- Photos go in `public/profiles/`, named after the id (`jane-doe.jpg`; `.png` and `.webp` work
  too). They're found automatically. Use official or press photos.
