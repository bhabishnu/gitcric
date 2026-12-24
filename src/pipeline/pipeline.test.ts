import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import type { AggMap, RawAgg } from "./aggregate.js";
import { mergeHistorical } from "./historical/merge.js";
import { loadHistorical } from "./historical/source.js";
import { parseMatch } from "./parse.js";

const people = { Opener: "p1", Partner: "p2", Bowler: "p3", Catcher: "p4", Sub: "p5" };
const match = (deliveries: object[]) => ({
  info: {
    gender: "male", dates: ["2026-08-01"], registry: { people },
    players: { Home: ["Opener", "Partner"], Away: ["Bowler", "Catcher"] },
  },
  innings: [{ team: "Home", overs: [{ over: 0, deliveries }] }],
});
const ball = (over: object = {}) => ({
  batter: "Opener", non_striker: "Partner", bowler: "Bowler", runs: { batter: 0, extras: 0, total: 0 }, ...over,
});
const tally = (deliveries: object[]) =>
  new Map(parseMatch(match(deliveries), "odi", ["male"])!.deltas.map((d) => [d.playerId, d]));

test("a batter run out before facing a ball is out", () => {
  const players = tally([ball({ wickets: [{ kind: "run out", player_out: "Partner", fielders: [{ name: "Catcher" }] }] })]);
  assert.equal(players.get("p2")!.dismissals, 1);
  assert.equal(players.get("p2")!.batInnings, 1);
  assert.equal(players.get("p2")!.ballsFaced, 0);
  assert.equal(players.get("p4")!.runOuts, 1);
});

test("retiring hurt before facing a ball is not a dismissal", () => {
  const players = tally([ball({ wickets: [{ kind: "retired hurt", player_out: "Partner" }] })]);
  assert.equal(players.get("p2")!.dismissals, 0);
});

test("only the eleven get credit for catches", () => {
  const caught = (name: string, substitute?: boolean) =>
    tally([ball({ wickets: [{ kind: "caught", player_out: "Opener", fielders: [{ name, substitute }] }] })]);
  assert.equal(caught("Catcher").get("p4")!.catches, 1);
  // No record at all, or the match would stretch the substitute's career dates.
  assert.equal(caught("Sub", true).has("p5"), false);
  assert.equal(caught("Sub").has("p5"), false);
});

const career = (playerId: string, over: Partial<RawAgg>): RawAgg => ({
  playerId, bucket: "test", gender: "male", matches: 0, batInnings: 0, runs: 0, ballsFaced: 0, dismissals: 0,
  notOuts: 0, fours: 0, sixes: 0, fifties: 0, hundreds: 0, ballsBowled: 0, runsConceded: 0, wickets: 0,
  fourFers: 0, fiveFers: 0, catches: 0, stumpings: 0, runOuts: 0, firstDate: "", lastDate: "", ...over,
});

test("a career joins the player's Cricsheet record even when the names differ", () => {
  const map: AggMap = new Map([
    ["d18f9182|test", career("d18f9182", { matches: 79, runs: 6500, ballsFaced: 12000, firstDate: "2003-04-25", lastDate: "2014-08-14" })],
    ["126e56a1|odi", career("126e56a1", { bucket: "odi", matches: 30, firstDate: "2002-01-01", lastDate: "2003-03-01" })],
  ]);
  mergeHistorical(map, new Map([
    ["d18f9182", { name: "DPMD Jayawardene", cricinfoId: "49289" }],
    ["126e56a1", { name: "Wasim Akram", cricinfoId: "43547" }],
  ]));
  assert.equal(map.get("d18f9182|test")!.matches, 149);
  assert.equal(map.get("126e56a1|test")!.matches, 104);
  assert.ok(![...map.keys()].some((k) => /jayawardene|wasim/.test(k)));
});

test("a later career file adds missing formats and overwrites nothing", () => {
  const dir = mkdtempSync(join(tmpdir(), "gitcric-"));
  try {
    const file = (name: string, rows: string[]) => {
      writeFileSync(join(dir, name), ["name,bucket,spanStart,spanEnd,matches", ...rows].join("\n"));
      return { path: join(dir, name) };
    };
    const rows = loadHistorical([
      file("seed.csv", ["Test Player,test,1990,2000,100"]),
      file("later.csv", ["Test Player,test,1990,2000,5", "Test Player,odi,1990,2000,200"]),
    ]);
    assert.deepEqual(rows.map((r) => [r.bucket, r.matches]), [["test", 100], ["odi", 200]]);
  } finally {
    rmSync(dir, { recursive: true });
  }
});
