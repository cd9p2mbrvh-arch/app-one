/** The animations that play between tapping Begin and the session. */
export const BEGIN_TRANSITIONS = ['breath', 'orb', 'scene', 'ripple', 'curtain'] as const;
export type BeginTransition = (typeof BEGIN_TRANSITIONS)[number];

/** How long the transition plays before the session screen takes over, in ms. */
export const BEGIN_TRANSITION_MS = 1300;

/**
 * Picks the next Begin transition. Until every transition has been seen once,
 * only unseen ones are picked (so the first five are all different). After
 * that it is random, but never the same as last time.
 */
export function nextTransition(
  seen: readonly BeginTransition[],
  last: BeginTransition | null,
  random: () => number = Math.random,
): BeginTransition {
  const unseen = BEGIN_TRANSITIONS.filter((t) => !seen.includes(t));
  const pool = unseen.length > 0 ? unseen : BEGIN_TRANSITIONS.filter((t) => t !== last);
  return pool[Math.min(pool.length - 1, Math.floor(random() * pool.length))];
}
