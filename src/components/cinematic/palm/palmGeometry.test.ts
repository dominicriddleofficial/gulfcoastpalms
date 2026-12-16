import { expect, it } from 'vitest';
import { palmGeometry } from './palmGeometry';

function build(compact: boolean) {
  const builder = palmGeometry(compact);
  let step = builder.next();
  while (!step.done) step = builder.next();
  return step.value;
}

it('keeps the same canopy and trims only the dry skirt at both detail levels', () => {
  const poses = [false, true].map(compact => {
    const geometry = build(compact);
    const {motion, position, normal} = geometry.attributes;
    const index = geometry.index!;
    expect(index.array.every(i => i < position.count)).toBe(true);
    expect(index.count / 3).toBeLessThan(compact ? 30_000 : 100_000);
    expect(motion.count).toBe(position.count);
    expect(normal.array.every(Number.isFinite)).toBe(true);
    const live = new Set<number>(), dry = new Map<number, number>();
    for (let i = 0; i < motion.count; i++) {
      const phase = motion.getZ(i);
      const cut = motion.getW(i);
      if (cut) dry.set(phase, cut);
      else if (phase >= 0) live.add(phase);
    }
    expect(live.size).toBe(44);
    expect(dry.size).toBe(14);
    expect([...dry.keys()].every(angle => !live.has(angle))).toBe(true);
    expect([...dry.values()].every(start => start > 0 && start + 0.23 < 1)).toBe(true);
    geometry.dispose();
    return { live, dry };
  });
  expect(poses[0]).toEqual(poses[1]);
});
