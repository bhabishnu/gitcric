# GitCric 🏏

Your GitHub, rated out of 99 — as a cricket card.

**Live:** https://gitcric.dev

[![CI](https://github.com/bhabishnu/gitcric/actions/workflows/ci.yml/badge.svg)](https://github.com/bhabishnu/gitcric/actions/workflows/ci.yml)

Type a GitHub username and get a card, then meet the real cricketer you'd be in Tests,
ODIs, T20Is and the IPL. Behind it is a rating engine built from 8,509 matches of
ball-by-ball cricket data, so the player you're matched with has earned their number too.

<p align="center">
  <img src="web/public/readme/showcase.png" width="880" alt="Torvalds, Rauchg, Sindresorhus, Knadh and Soumith as GitCric cricket cards" />
</p>

## Demo

https://github.com/user-attachments/assets/487daac1-dd5d-4747-b2f1-021063ac6b8c

*26-second demo — scouting a profile, format switching, and the card download.*

## Scout your own

```
gitcric.dev/<your-username>
```

That's the whole product. You get a card, a scout report of the signals behind it,
and the cricketer you'd be — toggle **Test · ODI · T20I · IPL** to meet a different
twin in each format. Kohli in T20Is doesn't mean Kohli in Tests.

The card also flies your flag, read from your GitHub location, and marks your top language — both pulled off the profile, same as the numbers.

## The cricket half

GitHub hands you clean numbers. Cricket doesn't, so every rating here is worked out from
raw data. A TypeScript pipeline reads 8,509 men's matches from [Cricsheet](https://cricsheet.org)
and turns them into 2,823 cards for 1,781 cricketers, one for each format they qualify in.

- **Formats are separate worlds.** A player is only measured against others in the same
  format, because a great T20 strike rate means nothing in a Test.
- **Careers that started before the data did.** Cricsheet's records begin around 2000,
  which leaves Tendulkar with 82 of his 200 Tests. A second source fills in the missing
  years without counting any match twice.
- **Small samples don't get a card.** You need 8 Tests, 17 ODIs, 25 T20Is or 20 IPL
  matches, which is what stops a two-cap wonder turning up as your twin.
- **Specialists are judged on their job.** A bowler's rating comes mostly from bowling,
  so batting at eleven costs next to nothing.

The result ships as static JSON, so nothing queries a database when you open a card.
The full method is in [`docs/pipeline.md`](docs/pipeline.md).

Twins are drawn from cricketers with a card in at least two formats, within 3 OVR of you
(4 at the top, where the pool thins). The pick is seeded on your username, so your
twins only change when your rating or the cricket data does.

543 player photos come from Wikimedia Commons under free licences, credited in
[`web/public/players/CREDITS.md`](web/public/players/CREDITS.md). Where Commons has
nothing usable, the card falls back to a monogram rather than ship something wrong.

## How the scouting works

Six signals off a live GitHub profile. No surveys, no self-reporting, nothing you
can fill in about yourself.

| Stat | Cricket meaning | What it reads |
|------|-----------------|---------------|
| **BAT** | Batting | total stars earned, weighted by your biggest repo |
| **POW** | Power | contributions in the last year — raw velocity |
| **BWL** | Bowling | pull requests and issues opened in the last year |
| **ECO** | Economy | focus: how concentrated your stars are, how tight your language stack is, how many PRs you actually land vs open |
| **FLD** | Fielding | code reviews, plus followers |
| **IMP** | Impact | lifetime contributions and how many years you've been active |

ECO is the one people argue with. It rewards finishing things — a maintainer with
one flagship and a high merge ratio reads high; forty half-abandoned repos across
eleven languages reads low. That's deliberate, and it's the closest honest analog
to a bowler who doesn't leak runs.

## The number

Two bands, borrowed from how the cricketers are scored. Your six stats are
role-weighted into a peak score that caps out — no matter how good the stats are,
that alone won't carry you past the low 80s. Everything above is a **greatness
band**, bought with sustained reach and years on the clock rather than a good
twelve months, which is why 99 is effectively unreachable and even 96 is rare.

The point of the cap is the twins. User OVRs are calibrated onto the *same* 40–99
scale as the real cricketers in the database, so "you're a 94" and "Muralitharan is
a 95 in Tests" are the same sentence. Without that, matching you to a cricketer would be
decoration. With it, it's a lookup.

The cricketer side is stricter still: peak caps at 88, the greatness band runs
88→99, and 99 is pinned editorially — Kohli's ODI card is #1, Tendulkar's ODI #2.

## Tiers

The rim and finish on the card change with the number.

`bronze` under 70 · `silver` 70–83 · `gold` 84–90 · `immortal` 91+

The header line above the card names it differently — **ON THE FRINGE**, **IN THE
SQUAD**, **CAPTAIN'S PICK**, **GENERATIONAL** — because a tier is a material and a
selection is a verdict, and they're not the same thing.

## Run locally

```bash
git clone https://github.com/bhabishnu/gitcric.git
cd gitcric/web
npm install
npm run dev
```

Then open http://localhost:3000.

The landing page works straight away. Scouting a profile needs a GitHub token: create a
[classic one](https://github.com/settings/tokens/new) with no scopes ticked and put it in
`web/.env.local` as `GITHUB_TOKEN=your_token`. It only reads public data and never reaches
the browser.

The app runs entirely on prebuilt static data in [`web/gen/`](web/gen/) — no database and
no data pipeline setup is needed to run the web app. (The [`src/`](src/) ETL only matters
for regenerating cricketer data.)

**Built with** Next.js 15 · TypeScript · Tailwind v4 · SQLite for the pipeline.

## Contributing

Wrong flag, odd rating, missing photo? [Open an issue](https://github.com/bhabishnu/gitcric/issues/new/choose).
To send a fix, start with [CONTRIBUTING.md](CONTRIBUTING.md).

## Credit

GitCric is a port of [**GitFut**](https://github.com/Younesfdj/gitfut) by
[@Younesfdj](https://github.com/Younesfdj) — the same idea, rated as football.
The two-band scoring engine here started as his, re-axed from PAC/SHO/PAS to
BAT/POW/BWL and recalibrated against a cricket population. GitFut is MIT-licensed;
the notice travels with the code in [NOTICE](NOTICE).

If you like this, go star his repo — the good idea was his first.

---

Pipeline docs: [`docs/pipeline.md`](docs/pipeline.md) · Cricket data © Cricsheet,
[CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) · MIT
