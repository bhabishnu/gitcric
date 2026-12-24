import { notFound } from "next/navigation";
import { headers } from "next/headers";
import { GitHubError } from "../../lib/github/client";
import { getSignals } from "../../lib/github/cached";
import { parseLogin } from "../../lib/github/login";
import { buildUserCard } from "../../lib/scoring/engine";
import { pickTwins } from "../../lib/match/matcher";
import { PLAYER_INDEX } from "../../lib/data";
import { buildSegments } from "../../lib/view";
import { CardExperience } from "../../components/CardExperience";
import { StarOnGitHub } from "../../components/StarOnGitHub";
import Link from "next/link";

// NOTE: currently INERT. This route calls headers() (for shareUrl), which opts
// it into fully dynamic rendering, so the ISR page cache never engages —
// responses carry `cache-control: no-store` and x-vercel-cache: MISS. What
// actually spares GitHub is the Data Cache entry in lib/github/cached.ts (same
// 6h window), which is why warm hits still return in ~0.4s. Left in place
// deliberately: if headers() ever goes, page-level ISR should resume at 6h.
export const revalidate = 21600;

async function load(username: string) {
  const signals = await getSignals(username);
  const you = buildUserCard(signals);
  // Seed on the CANONICAL login (GitHub logins are case-insensitive) so the same
  // person always gets the same twins regardless of typed case.
  const twins = pickTwins(you.ovr, you.login, PLAYER_INDEX);
  const segments = buildSegments(you, twins);
  return { you, segments };
}

/**
 * One unmistakable line per failed scout. The auth case gets the loudest
 * treatment on purpose: the deployed token is a classic PAT with an expiry, and
 * when it lapses every scout starts failing at once with a message the visitor
 * reads as "GitHub is busy". This is the only place that says otherwise.
 */
function logScoutFailure(username: string, e: unknown) {
  const tag = "[gitcric] SCOUT FAILED";
  if (!(e instanceof GitHubError)) {
    console.error(`${tag} kind=unhandled login=${username}`, e);
    return;
  }
  if (e.kind === "auth") {
    console.error(
      `${tag} kind=auth login=${username} status=${e.status} — GITHUB_TOKEN IS INVALID, EXPIRED OR REVOKED. ` +
        `This is NOT rate limiting. Rotate the token: Vercel → gitcric → Settings → Environment Variables → ` +
        `GITHUB_TOKEN (classic PAT, scope read:user), then redeploy. Detail: ${e.message}`,
    );
    return;
  }
  if (e.kind === "rate_limit") {
    console.error(
      `${tag} kind=rate_limit login=${username} status=${e.status} — GitHub throttled us; the token is fine. ` +
        `Detail: ${e.message}`,
    );
    return;
  }
  if (e.kind === "timeout") {
    console.error(
      `${tag} kind=timeout login=${username} — GitHub did not answer inside the scout budget. Detail: ${e.message}`,
    );
    return;
  }
  console.error(`${tag} kind=${e.kind} login=${username} status=${e.status} — ${e.message}`);
}

export default async function UserPage({ params }: { params: Promise<{ username: string }> }) {
  const username = parseLogin((await params).username);
  if (!username) notFound();

  let data: Awaited<ReturnType<typeof load>>;
  try {
    data = await load(username);
  } catch (e) {
    if (e instanceof GitHubError && e.kind === "not_found") notFound();
    // Next sanitises server errors before error.tsx sees them, so the cause has
    // to be written down HERE or it is lost. Worth being loud: an expired token
    // and ordinary throttling look identical from the browser.
    logScoutFailure(username, e);
    throw e; // rate_limit / auth / timeout / unknown → error.tsx
  }

  // headers() is still called deliberately — it is what keeps this route fully
  // dynamic (see the note above the revalidate export). Dropping it would flip
  // user pages onto page-level ISR, which is a caching change, not a UI one.
  const CANONICAL_HOST = "gitcric.dev";
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? CANONICAL_HOST;
  // A share intent has to publish a URL other people can open, so localhost and
  // preview deployments still hand out the canonical link.
  const shareOrigin = host === CANONICAL_HOST ? `https://${host}` : `https://${CANONICAL_HOST}`;
  const shareUrl = `${shareOrigin}/${encodeURIComponent(username)}`;

  return (
    <main className="min-h-dvh">
      {/* No bottom border: the nav flows straight into the card experience the
          way the landing page does. Scoped to this element rather than the
          .border-b utility, so /player/[id]'s nav keeps its rule. */}
      <nav>
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3">
          <Link
            href="/"
            className="font-[family-name:var(--font-display)] text-lg font-[800] uppercase tracking-tight"
          >
            Git<span className="text-[var(--color-crimson)]">Cric</span>
          </Link>
          <div className="flex items-center gap-3">
            <Link href="/" className="text-xs text-[var(--color-muted)] hover:text-[var(--color-text)]">
              Scout another →
            </Link>
            <StarOnGitHub compact />
          </div>
        </div>
      </nav>
      <CardExperience
        segments={data.segments}
        avatarUrl={data.you.avatarUrl}
        shareUrl={shareUrl}
      />
    </main>
  );
}
