import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { fetchSignals, GitHubError } from "../lib/github/client";
import { checkGitHub } from "../lib/github/health";

const TOKEN = "test-token-value";
const realFetch = globalThis.fetch;
const savedEnv = { GITHUB_TOKEN: process.env.GITHUB_TOKEN, GH_TOKEN: process.env.GH_TOKEN };

beforeEach(() => {
  process.env.GITHUB_TOKEN = TOKEN;
  delete process.env.GH_TOKEN;
});
afterEach(() => {
  globalThis.fetch = realFetch;
  for (const [k, v] of Object.entries(savedEnv)) v === undefined ? delete process.env[k] : (process.env[k] = v);
});

const json = (body: unknown, status = 200, headers?: HeadersInit) => new Response(JSON.stringify(body), { status, headers });

/** Stub GitHub. `years` answers a contributions query, given the years it asks for. */
function stubGitHub(years: (asked: number[]) => Response, createdAt = "2019-03-01T00:00:00Z") {
  const calls: number[][] = [];
  globalThis.fetch = (async (_url: unknown, init?: RequestInit) => {
    const { query } = JSON.parse(String(init?.body)) as { query: string };
    const asked = [...query.matchAll(/from: "(\d{4})/g)].map((m) => Number(m[1]));
    if (asked.length === 0) {
      return json({ data: { user: { login: "Mona", name: null, avatarUrl: "", location: null, createdAt } } });
    }
    calls.push(asked);
    return years(asked);
  }) as typeof fetch;
  return calls;
}
const tenPerYear = (asked: number[]) =>
  json({ data: { user: Object.fromEntries(asked.map((_, i) => [`y${i}`, { contributionCalendar: { totalContributions: 10 } }])) } });
const yearsSince2019 = () => new Date().getUTCFullYear() - 2019 + 1;

const rejectsWith = (kind: GitHubError["kind"]) =>
  assert.rejects(fetchSignals("mona"), (e) => e instanceof GitHubError && e.kind === kind && !e.message.includes(TOKEN));

test("adds up every year of contributions", async () => {
  stubGitHub(tenPerYear);
  const s = await fetchSignals("mona");
  assert.equal(s.login, "Mona");
  assert.equal(s.total_contributions_lifetime, 10 * yearsSince2019());
});

test("retries a failed batch one year at a time without losing contributions", async () => {
  const calls = stubGitHub((asked) => (asked.length > 1 ? json({}, 502) : tenPerYear(asked)));
  const s = await fetchSignals("mona");
  assert.equal(s.total_contributions_lifetime, 10 * yearsSince2019());
  assert.ok(calls.some((c) => c.length === 1));
});

test("fails the scout instead of counting unreadable years as zero", async () => {
  stubGitHub(() => json({}, 502));
  await rejectsWith("unknown");
  stubGitHub(() => json({ data: { user: { y0: null } } }));
  await rejectsWith("unknown");
});

test("does not hammer GitHub once it is throttling", async () => {
  const calls = stubGitHub(() => json({}, 403));
  await rejectsWith("rate_limit");
  const asked = calls.flat();
  assert.equal(new Set(asked).size, asked.length, "a year was asked for twice");
});

test("does not hold up the yearly totals for the repository list", { timeout: 2_000 }, async () => {
  stubGitHub(tenPerYear);
  const answer = globalThis.fetch;
  let yearsAsked!: () => void;
  const untilYearsAsked = new Promise<void>((resolve) => (yearsAsked = resolve));
  globalThis.fetch = (async (url: string, init?: RequestInit) => {
    const body = String(init?.body);
    if (body.includes("from:")) yearsAsked();
    if (body.includes("repositories(")) await untilYearsAsked; // never answered if it is waited for
    return answer(url, init);
  }) as typeof fetch;
  assert.equal((await fetchSignals("mona")).total_contributions_lifetime, 10 * yearsSince2019());
});

test("tells a dead token, throttling and an unknown user apart", async () => {
  const answer = (r: () => Response) => (globalThis.fetch = (async () => r()) as typeof fetch);
  answer(() => json({ message: "Bad credentials" }, 401));
  await rejectsWith("auth");
  answer(() => json({ errors: [{ type: "RATE_LIMITED", message: "slow down" }] }));
  await rejectsWith("rate_limit");
  answer(() => json({ data: { user: null }, errors: [{ type: "NOT_FOUND", message: "nope" }] }));
  await rejectsWith("not_found");
  delete process.env.GITHUB_TOKEN;
  await rejectsWith("auth");
});

test("health check reports a working, dead, missing, exhausted or expiring token", async () => {
  const now = Date.parse("2026-10-01T00:00:00Z");
  const quota = (remaining: number) => ({ resources: { graphql: { remaining } } });
  const answer = (r: () => Response) => (globalThis.fetch = (async () => r()) as typeof fetch);
  const expires = (date: string) => ({ "github-authentication-token-expiration": date });

  answer(() => json(quota(4999)));
  assert.deepEqual(await checkGitHub(now), { status: "ok" });
  answer(() => json(quota(4999), 200, expires("2027-10-01 00:00:00 UTC")));
  assert.deepEqual(await checkGitHub(now), { status: "ok" });
  answer(() => json(quota(4999), 200, expires("2026-10-09 12:00:00 UTC")));
  assert.deepEqual(await checkGitHub(now), { status: "expiring", daysLeft: 8 });
  answer(() => json({}, 401));
  assert.deepEqual(await checkGitHub(now), { status: "down", reason: "bad_token" });
  answer(() => json(quota(0)));
  assert.deepEqual(await checkGitHub(now), { status: "down", reason: "quota_exhausted" });
  globalThis.fetch = (async () => { throw new TypeError("network"); }) as typeof fetch;
  assert.deepEqual(await checkGitHub(now), { status: "down", reason: "github_unreachable" });
  delete process.env.GITHUB_TOKEN;
  assert.deepEqual(await checkGitHub(now), { status: "down", reason: "no_token" });
});
