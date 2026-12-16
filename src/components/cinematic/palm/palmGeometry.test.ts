import { expect, it } from 'vitest';
import { palmGeometry } from './palmGeometry';

function build(compact: boolean) {
  const builder = palmGeometry(compact);
  let step = builder.next();
  while (!step.done) step = builder.next();
  return step.value;
}

it('keeps the same canopy and trims only the dry skirt at both detail levels', () => {
  const poses = [false, true].map((compact) => {
    const geometry = build(compact);
    const { motion, position, normal } = geometry.attributes;
    const index = geometry.index!;
    expect(index.array.every((i) => i < position.count)).toBe(true);
    expect(index.count / 3).toBeLessThan(compact ? 30_000 : 100_000);
    expect(motion.count).toBe(position.count);
    expect(normal.array.every(Number.isFinite)).toBe(true);
    // A single triangle crossing a cut would stretch from the trunk to the
    // falling frond and interpolate the wrong release time in the sun map.
    const owner = (i: number) => motion.getW(index.getX(i));
    expect(index.array.every((_, i) => owner(i) === owner(i - (i % 3)))).toBe(true);

    const live = new Set<number>(),
      dry = new Map<number, number>();
    const tips = new Map<number, number[]>();
    let shortestNormal = Infinity;
    for (let i = 0; i < motion.count; i++) {
      const phase = motion.getZ(i);
      const lengthSquared = normal.getX(i) ** 2 + normal.getY(i) ** 2 + normal.getZ(i) ** 2;
      shortestNormal = Math.min(shortestNormal, lengthSquared);
      if (phase >= 0 && motion.getX(i) === 1 && motion.getY(i) === 0 && !tips.has(phase)) {
        tips.set(phase, [position.getX(i), position.getY(i), position.getZ(i)]);
      }
      const cut = motion.getW(i);
      if (cut) dry.set(phase, cut);
      else if (phase >= 0) live.add(phase);
    }
    expect(shortestNormal).toBeGreaterThan(0);
    expect(tips.size).toBe(58);
    expect(live.size).toBe(44);
    expect(dry.size).toBe(14);
    expect([...dry.keys()].every((angle) => !live.has(angle))).toBe(true);
    expect([...dry.values()].every((start) => start > 0 && start + 0.23 < 1)).toBe(true);
    geometry.dispose();
    return { live, dry, tips };
  });
  expect(poses[0]).toEqual(poses[1]);
});
