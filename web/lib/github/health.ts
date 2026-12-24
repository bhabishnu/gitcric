/**
 * Is the deployed credential still good? GitCric once served an error on every
 * profile for weeks because its token expired and nothing was watching.
 *
 * GET /rate_limit answers 401 for a dead token and costs no quota.
 */
export type Health =
  | { status: "ok" }
  | { status: "expiring"; daysLeft: number }
  | { status: "down"; reason: "no_token" | "bad_token" | "quota_exhausted" | "github_unreachable" };

/** Start failing the check this long before a token with an expiry lapses. */
export const EXPIRY_WARNING_DAYS = 14;

export async function checkGitHub(now = Date.now()): Promise<Health> {
  const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
  if (!token) return { status: "down", reason: "no_token" };

  let res: Response;
  let graphqlRemaining: unknown;
  try {
    res = await fetch("https://api.github.com/rate_limit", {
      headers: { Authorization: `Bearer ${token}`, "User-Agent": "gitcric" },
      cache: "no-store",
      signal: AbortSignal.timeout(5_000),
    });
    if (res.status === 401) return { status: "down", reason: "bad_token" };
    if (!res.ok) return { status: "down", reason: "github_unreachable" };
    const body = (await res.json()) as { resources?: { graphql?: { remaining?: unknown } } };
    graphqlRemaining = body.resources?.graphql?.remaining;
  } catch {
    return { status: "down", reason: "github_unreachable" };
  }
  if (graphqlRemaining === 0) return { status: "down", reason: "quota_exhausted" };

  // Sent only for tokens that have an expiry, as "2026-10-09 12:00:00 UTC".
  const expiry = res.headers.get("github-authentication-token-expiration");
  const expiresAt = expiry ? Date.parse(expiry.replace(" UTC", "Z").replace(" ", "T")) : NaN;
  if (Number.isFinite(expiresAt)) {
    const daysLeft = Math.floor((expiresAt - now) / 864e5);
    if (daysLeft < EXPIRY_WARNING_DAYS) return { status: "expiring", daysLeft };
  }
  return { status: "ok" };
}
