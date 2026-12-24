/**
 * Route param → GitHub login, or null when it can't be one.
 *
 * /[username] is a catch-all, so it also receives `@name` links (which arrive
 * percent-encoded) and a steady drip of scanner paths like /wp-login.php.
 * Rejecting the impossible ones here keeps them from spending GitHub quota.
 *
 * Deliberately looser than GitHub's current signup rule: older accounts carry
 * leading or doubled hyphens, and enterprise-managed ones contain an underscore.
 */
const LOGIN = /^[a-z\d_-]{1,39}$/i;

export function parseLogin(param: string): string | null {
  let raw: string;
  try {
    raw = decodeURIComponent(param);
  } catch {
    return null; // malformed escape, e.g. "%zz"
  }
  const login = raw.trim().replace(/^@/, "");
  return LOGIN.test(login) ? login : null;
}
