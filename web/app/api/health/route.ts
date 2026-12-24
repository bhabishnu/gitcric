import { checkGitHub } from "../../../lib/github/health";

export const dynamic = "force-dynamic";

/** Polled daily by .github/workflows/health.yml. Anything but "ok" is a 503, so
 *  a plain `curl --fail` is enough to raise the alarm. Never exposes the token. */
export async function GET() {
  const health = await checkGitHub();
  return Response.json(health, {
    status: health.status === "ok" ? 200 : 503,
    // Public endpoint: let the CDN absorb repeat hits.
    headers: { "Cache-Control": "public, max-age=0, s-maxage=60" },
  });
}
