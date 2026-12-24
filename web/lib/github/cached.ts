import { unstable_cache } from "next/cache";
import type { Signals } from "../scoring/types";
import { fetchSignals, GitHubError } from "./client";

export const SIGNALS_REVALIDATE_SECONDS = 60 * 60 * 6;

/**
 * Only a COMPLETE scout is cached. This used to sit on the individual fetches,
 * but GraphQL reports throttling and timeouts as HTTP 200 with an `errors` body,
 * and Next caches any 200 — so one bad moment could pin a failure for six hours.
 * A throw in here is never stored, and once an entry exists a failed refresh
 * keeps serving the last good card.
 *
 * "No such user" is an answer rather than a failure, so it is cached (as null).
 */
const scout = unstable_cache(
  async (login: string): Promise<Signals | null> => {
    try {
      return await fetchSignals(login);
    } catch (e) {
      if (e instanceof GitHubError && e.kind === "not_found") return null;
      throw e;
    }
  },
  ["github-signals-v1"],
  { revalidate: SIGNALS_REVALIDATE_SECONDS },
);

export async function getSignals(login: string): Promise<Signals> {
  // Logins are case-insensitive: one entry per person, however it was typed.
  const signals = await scout(login.toLowerCase());
  if (!signals) throw new GitHubError(`No GitHub user "${login}"`, 404, "not_found");
  return signals;
}
