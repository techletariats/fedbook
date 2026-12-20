# Open questions: where Fedbook goes next

Started 2026-12-02. Update this as things are decided.

## Decided (Jade, 2026-12-02)

- **Purpose:** an accountability index of police and other government employees, where people can
  also leave reviews.
- **Stack:** rebuild with Next.js and pnpm. Node `v24.22.3` (`.nvmrc`).
- **Profile data in CSVs (2026-12-02, replaced 2026-12-20 by Firestore):** one file per role (police, judges, prosecutors,
  politicians including governors) plus one `sources.csv`, converted to JSON by a TypeScript
  script in pnpm. Jade first suggested Python; picked TypeScript after Claude pointed out it would
  be a second toolchain that Vercel's build wouldn't run. Jade will gather the information.
- **Profile URLs and data (2026-12-02):** profiles at `/<role>/<id>` (Claude advised against
  state or city in the link, since people change departments; Jade agreed), with `/<role>/<state>`
  lists. Each profile gets state and city, a current status with an as-of date and source, a
  sourced timeline (`events.csv`), and settlement amounts on timeline events.
- **Finding new profiles:** Jade asked Claude to fan out research agents (2026-12-02). Claude ran
  five, split by US region so they don't overlap, each writing JSON to the scratchpad. Claude
  checks every link and merges into `data/`, and Jade reviews it before it's pushed.
- **Agreed with Claude's suggestions:** fix the data model, review the legal and safety risk before
  publishing more, and fix accessibility. (Next.js replaced the Vite suggestion.)

- **Firestore only, with drafts (2026-12-17, 2026-12-20):** the CSVs and `profiles.json` were
  dropped; Firestore is the only source. New people are added as drafts, invisible to the public,
  and Jade approves them in `/admin` (email and password, Jade the only user, no sign-up). See
  "Firestore is the only source" in `Current State - What Fedbook Does Today.md`.

- **Filters and media (2026-12-04):** Jade asked for role, state, status and topic filters on
  the home page and browse, and for photos, YouTube videos, articles and posts on profiles. Claude
  built them on `draft/filters-and-media` (draft PR).

## For Jade

1. **Who adds profiles, and who checks them?** Today it's a Google Form and hand edits. Reviews
   need moderation, accounts and a database. Which ones?
2. **What does a review look like?** Stars, written stories, both? Can reviews be anonymous? Do
   officials get to respond?
3. **Positive profiles too?** Two of the nine are good-news stories. Keep that balance on purpose?
4. **The old GitHub Pages copy:** the real address is www.fedbook.org (Jade, 2026-12-02;
   `src/lib/site.ts`). The old app is still on GitHub Pages. Turn it off, or redirect it?
5. **Photo licenses:** `pnpm data` takes public domain, CC0, CC BY and CC BY-SA (2.0 to 4.0) and
   refuses NonCommercial and NoDerivatives. Is that the right line?
6. **Media vs. sources:** `sources.csv` stays the list of sources behind a profile, and
   `media.csv` is for showing things. A video can be in both. Merge them later, or keep both?
7. **Org repo:** it lives in the `techletariats` org. Is that where it stays, and does anyone
   else work on it?

## For Jade (2026-12-05)

1. **Badge numbers:** the homepage says "Name and badge number." and the search hint says "Name
   or badge number", but the data rules forbid badge numbers, so search matches names only.
   Allow publicly reported badge numbers, with a source, or keep them out?
2. **Avatars in color:** answered 2026-12-14. Every profile photo shows in color.
3. **Districts:** only 10 officers have a sourced district. More need a deeper research pass
   (smaller departments often have none).

## Open (from the 2026-12-02 research)

- Settlement amounts weren't collected in the first research run; it needs its own pass.
- The original nine have state and city but no status or timeline yet.
- Agents flagged some uncertain statuses (e.g. Rolfe, Sheskey, North). Jade should check those first.

## Claude's suggestions (agreed in principle, not yet planned)

- **Before adding many new profiles:** update the original nine's outcomes (Chauvin's 2021
  conviction, the Louisville officers' charges and verdicts), each with a source. Then bring back
  role filters on the home page and in browse.

- **Rebuild order:** port the current screens and data to Next.js first (done 2026-12-02, not
  committed), then fix the data model and update outdated facts, and only then add accounts and reviews.
- **Media follow-ups:** fetch YouTube titles at data-build time rather than typing them; maybe a
  `pnpm data` warning when a media article isn't also in `sources.csv`.
- **Fix the data model:** one field name for bios, nothing shown without a source, and drop or
  fill in the placeholder fields.
- **Legal and safety review before publishing more:** naming people next to accusations has
  defamation and harassment risk. Every claim should link a source, and outcomes such as charges,
  verdicts or reinstatement should stay current.
- **Accessibility:** turn zoom back on and fix the menu button.
