import { BEGIN_TRANSITIONS, nextTransition, type BeginTransition } from '../transitions';

/** A repeatable stand-in for Math.random. */
function seeded(seed: number) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}

function run(count: number, random: () => number) {
  const seen: BeginTransition[] = [];
  let last: BeginTransition | null = null;
  const order: BeginTransition[] = [];
  for (let i = 0; i < count; i++) {
    const next = nextTransition(seen, last, random);
    if (!seen.includes(next)) seen.push(next);
    last = next;
    order.push(next);
  }
  return order;
}

describe('nextTransition', () => {
  it.each([1, 7, 42, 2026])('shows all five once before any repeats (seed %i)', (seed) => {
    const firstFive = run(5, seeded(seed));
    expect(new Set(firstFive).size).toBe(5);
    expect([...firstFive].sort()).toEqual([...BEGIN_TRANSITIONS].sort());
  });

  it('is random afterwards but never the same twice in a row', () => {
    const order = run(200, seeded(9));
    for (let i = 1; i < order.length; i++) expect(order[i]).not.toBe(order[i - 1]);
    const later = new Set(order.slice(5));
    expect(later.size).toBe(5); // all of them keep coming back
  });

  it('never picks the same as last time, even right after the first five', () => {
    const all = [...BEGIN_TRANSITIONS];
    for (const last of all) {
      for (const r of [0, 0.3, 0.6, 0.999]) {
        expect(nextTransition(all, last, () => r)).not.toBe(last);
      }
    }
  });
});
