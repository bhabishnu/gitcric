import assert from "node:assert/strict";
import { test } from "node:test";
import { flagForLocation, flagForUser } from "../lib/geo/location";

const expectFlags = (cases: [string, string | null][]) => {
  for (const [location, code] of cases) assert.equal(flagForLocation(location), code, location);
};

test("resolves cities, countries and abbreviations", () => {
  expectFlags([
    ["Bengaluru, India", "IN"], ["London", "EN"], ["NYC", "US"], ["Portland, OR", "US"],
    ["São Paulo", "BR"], ["Göteborg", "SE"], ["Dubai, UAE", "AE"], ["U.S.A.", "US"],
  ]);
});

test("does not find a place name inside a longer word", () => {
  expectFlags([
    ["Romania", "RO"], // "roma"
    ["Indianapolis, Indiana", "US"], // "india"
    ["San Bernardino, CA", "US"], // "bern"
    ["Jerome", null], // "rome"
  ]);
});

test("the most specific, last-named place wins", () => {
  expectFlags([
    ["London, Ontario, Canada", "CA"], ["Cambridge, MA", "US"], ["Dublin, California", "US"],
    ["Porto Alegre, Brazil", "BR"], ["Santa Fe, New Mexico", "US"], ["New South Wales", "AU"],
    ["Berlin / San Francisco", "DE"],
  ]);
});

test("tells the UK's nations apart", () => {
  expectFlags([
    ["London, UK", "EN"], ["Edinburgh, United Kingdom", "SC"],
    ["Belfast, Northern Ireland", "GB"], ["Cardiff, Wales", "GB"], ["Dublin, Ireland", "IE"],
  ]);
});

test("CA means Canada after a Canadian city, California otherwise", () => {
  expectFlags([["Toronto, CA", "CA"], ["Irvine, CA", "US"]]);
});

test("shows no flag rather than guessing", () => {
  expectFlags([["the internet", null], ["/dev/null", null], ["Latin America", null], ["", null]]);
  assert.equal(flagForLocation(null), null);
});

test("manual overrides beat the location, whatever the login's case", () => {
  assert.equal(flagForUser("SindreSorhus", null), "NO");
  assert.equal(flagForUser("someone-else", null), null);
});
