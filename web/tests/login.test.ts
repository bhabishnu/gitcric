import assert from "node:assert/strict";
import { test } from "node:test";
import { parseLogin } from "../lib/github/login";

test("accepts logins, with or without an @", () => {
  assert.equal(parseLogin("torvalds"), "torvalds");
  assert.equal(parseLogin("%40torvalds"), "torvalds"); // how "/@torvalds" reaches the route
  assert.equal(parseLogin("@torvalds"), "torvalds");
  assert.equal(parseLogin("a-b--c-"), "a-b--c-");
  assert.equal(parseLogin("mona_corp"), "mona_corp");
});

test("rejects what can never be a login", () => {
  for (const bad of ["", "@", "wp-login.php", ".env", "a b", "a%2Fb", "%zz", "a".repeat(40), "naïve"]) {
    assert.equal(parseLogin(bad), null, bad);
  }
});
