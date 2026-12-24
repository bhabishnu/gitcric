import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { getCricketerCard, photoFor, PLAYER_INDEX } from "../lib/data";
import { BUCKETS, isRecognizable, pickTwins } from "../lib/match/matcher";
import { STATS, WEIGHTS } from "../lib/scoring/constants";
import { buildUserCard } from "../lib/scoring/engine";
import type { Signals } from "../lib/scoring/types";

const account = (over: Partial<Signals> = {}): Signals => ({
  login: "mona", name: "", avatarUrl: "", location: null, followers: 0, account_age_years: 0,
  public_repos: 0, total_stars_owned: 0, max_repo_stars: 0, repo_stars: [], languages: 0,
  rankedLanguages: [], topLanguage: null, recent_contributions: 0, active_days_recent: 0,
  active_years: 0, total_contributions_lifetime: 0, prs_to_others: 0, prs_merged_lifetime: 0,
  prs_opened_lifetime: 0, reviews: 0, issues_closed: 0, recent_commits: 0, recent_spike: false,
  ...over,
});
const casual = account({
  account_age_years: 2, public_repos: 8, followers: 10, total_stars_owned: 6, max_repo_stars: 4,
  repo_stars: [4, 1, 1], languages: 3, recent_contributions: 320, total_contributions_lifetime: 700,
  active_years: 2, prs_to_others: 6, prs_merged_lifetime: 5, prs_opened_lifetime: 9, reviews: 2, issues_closed: 4,
});
const solid = account({
  account_age_years: 6, public_repos: 25, followers: 180, total_stars_owned: 450, max_repo_stars: 220,
  repo_stars: [220, 90, 60, 40, 20, 10, 6, 4], languages: 5, recent_contributions: 1400,
  total_contributions_lifetime: 9000, active_years: 6, prs_to_others: 260, prs_merged_lifetime: 240,
  prs_opened_lifetime: 300, reviews: 120, issues_closed: 160,
});
const huge = account({
  account_age_years: 40, public_repos: 5000, followers: 1e7, total_stars_owned: 1e7, max_repo_stars: 1e7,
  repo_stars: [1e7], languages: 1, recent_contributions: 1e6, total_contributions_lifetime: 1e7,
  active_years: 40, prs_to_others: 1e5, prs_merged_lifetime: 1e5, prs_opened_lifetime: 1e5, reviews: 1e5, issues_closed: 1e5,
});

test("accounts land in the documented rating bands", () => {
  const ovr = (s: Signals) => buildUserCard(s).ovr;
  assert.ok(ovr(account()) < 50, `empty: ${ovr(account())}`);
  assert.ok(ovr(casual) >= 55 && ovr(casual) <= 70, `casual: ${ovr(casual)}`);
  assert.ok(ovr(solid) >= 70 && ovr(solid) <= 83, `solid: ${ovr(solid)}`);
  assert.ok(ovr(huge) >= 91 && ovr(huge) < 99, `huge: ${ovr(huge)}`);
});

test("every stat is a whole number from 1 to 99", () => {
  for (const s of [account(), casual, solid, huge]) {
    for (const v of Object.values(buildUserCard(s).stats)) assert.ok(Number.isInteger(v) && v >= 1 && v <= 99, `${v}`);
  }
});

test("rating weights add up to 1", () => {
  for (const [family, w] of Object.entries(WEIGHTS)) {
    assert.ok(Math.abs(STATS.reduce((sum, k) => sum + w[k], 0) - 1) < 1e-9, family);
  }
});

test("twins never change for a username, however it is typed or the data is ordered", () => {
  const reversed = Object.fromEntries(BUCKETS.map((b) => [b, [...PLAYER_INDEX[b]].reverse()])) as typeof PLAYER_INDEX;
  const twins = pickTwins(78, "Mona", PLAYER_INDEX);
  assert.deepEqual(pickTwins(78, "mona", PLAYER_INDEX), twins);
  assert.deepEqual(pickTwins(78, "Mona", reversed), twins);
});

test("every rating gets a recognizable twin in every format", () => {
  for (let ovr = 40; ovr <= 99; ovr++) {
    const twins = pickTwins(ovr, "mona", PLAYER_INDEX);
    for (const b of BUCKETS) assert.ok(twins[b] && isRecognizable(twins[b]), `${b} at ${ovr}`);
  }
});

test("shipped cricketer data is complete", () => {
  for (const b of BUCKETS) {
    for (const row of PLAYER_INDEX[b]) {
      assert.ok(row.ovr >= 40 && row.ovr <= 99, `${b}:${row.name} is ${row.ovr}`);
      assert.equal(getCricketerCard(b, row.id)?.ovr, row.ovr, `${b}:${row.name}`);
      const photo = photoFor(row.id);
      if (photo) assert.ok(existsSync(join(__dirname, "..", "public", photo)), photo);
    }
  }
});

test("no cricketer has two cards in one format", () => {
  for (const bucket of BUCKETS) {
    const rows = PLAYER_INDEX[bucket];
    assert.equal(new Set(rows.map((r) => r.id)).size, rows.length, bucket);
    assert.ok(rows.every((r) => getCricketerCard(bucket, r.id)), bucket);
    // Both were once split in two: the career file and the match data name them differently.
    assert.ok(!rows.some((r) => r.id === "hist:mahela-jayawardene" || r.id === "hist:wasim-akram"), bucket);
  }
});
