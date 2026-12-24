# Contributing to GitCric

Bug reports, wrong flags, missing photos and code are all welcome. For anything
bigger than a small fix, open an issue first so we can agree on the approach.

## Set up

You need Node 22.

```bash
git clone https://github.com/bhabishnu/gitcric.git
cd gitcric/web
npm install
npm run dev
```

The landing page works straight away. Scouting a profile needs a GitHub token: create
a [classic token](https://github.com/settings/tokens/new) with **no scopes ticked** and
put it in `web/.env.local`, which git ignores:

```
GITHUB_TOKEN=your_token
```

Never commit a token or paste one into an issue.

## Where things are

| Path | What it does |
|------|--------------|
| `web/lib/github/` | Reads a profile from the GitHub API |
| `web/lib/scoring/` | Turns those signals into six stats and a rating |
| `web/lib/match/` | Picks the cricketer twins |
| `web/lib/geo/location.ts` | Maps a profile's location to a flag |
| `web/gen/` | Generated cricketer data. Don't edit it by hand |
| `src/` | The pipeline that generates it ([docs](docs/pipeline.md)) |

Good first changes: add a missing city to `location.ts`, or a language mark to
`web/lib/lang.data.ts`.

## Before you open a pull request

From `web/`:

```bash
npm test
npm run typecheck    # also needs `npm install` in the repo root
npm run copy-check
npm run build
```

- If you change `src/`, also run `npm test` and `npm run typecheck` in the repo root.
- Add a test for any bug you fix.
- If you change scoring, run `npm run calibrate` before and after, and include both
  outputs. Everyone's rating moves with those constants.
- Card copy can't claim how someone bowls (pace, spin, swing), because the data
  doesn't say. `copy-check` enforces this.
- Player photos need a free licence and a credit in `web/public/players/CREDITS.md`.
