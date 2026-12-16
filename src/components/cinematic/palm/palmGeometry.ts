import { BufferAttribute, BufferGeometry, Color, Vector3 } from 'three';

const circle = Math.PI * 2;
const up = new Vector3(0, 1, 0);
const goldenAngle = Math.PI * (3 - Math.sqrt(5));

/**
 * Canary Island date palm. The tip of each pinna is free to flutter while
 * its base follows exactly the same bend as the rachis it grows from.
 * One indexed geometry keeps the entire crown and trunk in one draw call.
 */
export function* palmGeometry(compact = false): Generator<void, BufferGeometry> {
  // Identical arrangement on load, camera changes and fallback renders.
  let seed = 155;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const jitter = (amount: number) => (2 * random() - 1) * amount;
  const radial = (a: number) => new Vector3(Math.cos(a), 0, Math.sin(a));

  const live = 44,
    dry = 14,
    steps = 72;
  const coreRows = 26,
    sections = 16,
    rings = 39,
    boots = 8;
  // Allow 28 vertices per boot (with fibers), 10 per stump and two cap triangles per cut.
  // Fixed budgets: each segment is a four-sided stem and at most two
  // tapered, ten-vertex leaflets. No backing-store growth during a scroll.
  const segments = (live + dry) * (steps + 1);
  const maxVertices = coreRows * sections + rings * boots * 28 + dry * 10 + segments * (compact ? 12 : 24);
  const maxTriangles = coreRows * sections * 2 + rings * boots * 24 + dry * 15 + segments * (compact ? 12 : 28);
  const points = new Float32Array(maxVertices * 3);
  const normals = new Float32Array(maxVertices * 3);
  const colors = new Float32Array(maxVertices * 3);
  const motion = new Float32Array(maxVertices * 4);
  const faces = new (maxVertices <= 65535 ? Uint16Array : Uint32Array)(maxTriangles * 3);
  let count = 0,
    index = 0;
  let phase = -1,
    cut = 0;

  function vertex(p: Vector3, c: Color, shade: number, stem = 0, pinna = 0) {
    p.toArray(points, count * 3);
    colors[count * 3] = c.r * shade;
    colors[count * 3 + 1] = c.g * shade;
    colors[count * 3 + 2] = c.b * shade;
    motion[count * 4] = stem;
    motion[count * 4 + 1] = pinna;
    motion[count * 4 + 2] = phase;
    motion[count * 4 + 3] = cut;
    return count++;
  }

  // Accumulate area-weighted normals in the same time slices as the
  // vertices. The vertex shader normalizes them before lighting.
  const pa = new Vector3(),
    pb = new Vector3(),
    pc = new Vector3();
  function triangle(a: number, b: number, c: number) {
    faces[index++] = a;
    faces[index++] = c;
    faces[index++] = b;
    pa.fromArray(points, a * 3);
    pb.fromArray(points, b * 3).sub(pa);
    pc.fromArray(points, c * 3)
      .sub(pa)
      .cross(pb);
    for (const i of [a, b, c]) {
      normals[i * 3] += pc.x;
      normals[i * 3 + 1] += pc.y;
      normals[i * 3 + 2] += pc.z;
    }
  }

  function bridge(prev: number, next: number, width: number, closed = false) {
    for (let i = 0; i < (closed ? width : width - 1); i++) {
      const j = (i + 1) % width;
      triangle(prev + i, next + i, prev + j);
      triangle(prev + j, next + i, next + j);
    }
  }

  // Interlocked leaf bases on a leaning trunk. Each boot has a sawn top,
  // uneven cut face, a fibrous seam and a darker heel buried in the next row.
  // On wood, motion.xy carries local grain coordinates and z is negative.
  const trunk = (y: number) => new Vector3(-0.011 * y * y, y, 0.057 * Math.sin(y));
  const radius = (y: number) =>
    0.288 + 0.064 * Math.exp(-y * y * 1.7) + 0.048 * Math.exp(-((y + 5.8) ** 2) / 3) + 0.009 * Math.sin(3 * y);
  const core = new Color('#865c3f');
  let last = 0;
  for (let row = 0; row < coreRows; row++) {
    const y = 0.2 - row * 0.31;
    const start = count;
    for (let j = 0; j < sections; j++) {
      vertex(trunk(y).addScaledVector(radial((circle * j) / sections), radius(y)), core, 0.85 + jitter(0.3));
    }
    if (row) bridge(last, start, sections, true);
    last = start;
  }

  for (let row = 0; row < rings; row++) {
    if (row % 4 === 0) yield;
    const height = 0.1 - row * 0.192;
    const light = Math.min(1, 0.53 - height * 0.42);
    for (let j = 0; j < boots; j++) {
      const angle = (circle * (j + row * 0.527 + Math.sin(row * 0.49) * 0.065)) / boots + jitter(0.043);
      const y = height + jitter(0.026);
      const bark = new Color('#6c432f').lerp(new Color('#a78e75'), random());
      const face = bark.clone().lerp(new Color('#c8b299'), 0.27 + random() * 0.25);
      const crown = Math.exp(-y * y * 1.4);
      const depth = 0.052 + random() * 0.031 + crown * 0.032;
      const skew = jitter(0.031);
      const w = 0.404 + jitter(0.019);
      const p = (u: number, h: number, r: number) =>
        trunk(y + h).addScaledVector(radial(angle + u * w), radius(y) + r);
      const next = (u: number, v: number, h: number, r: number, tone: Color, shade: number) =>
        vertex(p(u, h + u * skew + jitter(0.011), r), tone, shade * light, u, v);

      phase = -2;
      const bootStart = count;
      for (const k of [-1, 0, 1]) next(k, 0, 0.07, -0.035, bark, 0.32);
      for (const k of [-1, 0, 1])
        next(k, 0.18, 0.115 - Math.abs(k) * 0.028, depth - Math.abs(k) * 0.012, face, 1.2);
      for (const k of [-1, 0, 1])
        next(k * 0.865, 0.71, -0.034, depth * 1.06 - Math.abs(k) * 0.014, face, 1.08 + jitter(0.15));
      for (const k of [-1, 0, 1]) next(k * 0.614, 0.85, -0.111, depth * 0.91, bark, 0.73);
      for (const k of [-1, 0, 1]) next(k * 0.42, 1, -0.157, 0.008, bark, 0.41);
      for (let i = 0; i < 4; i++) bridge(bootStart + i * 3, bootStart + (i + 1) * 3, 3);
      for (const k of [0, 2]) {
        triangle(bootStart + k, bootStart + 3 + k, bootStart + 6 + k);
        triangle(bootStart + k, bootStart + 6 + k, bootStart + 9 + k);
      }

      // Frayed fibers around the collar and at weathered edges keep the
      // silhouette from turning into a stack of identical scales.
      phase = -3;
      const fibers = crown > 0.3 ? 4 : 2;
      for (let i = 0; i < fibers; i++) {
        const dx = jitter(1);
        const base = count;
        const length = random() * (0.084 + crown * 0.18);
        vertex(p(dx, 0.085, depth - 0.015), bark, 0.6);
        vertex(p(dx + 0.1, 0.085, depth - 0.015), bark, 0.86);
        vertex(p(dx + jitter(0.7), 0.09 + length, depth + random() * 0.045), face, 0.87);
        triangle(base, base + 1, base + 2);
      }
    }
  }

  // Short woody petioles survive at the collar when an old frond falls.
  // Skew each cut plane to open up the lighter, fresh inner fibers.
  function oldBase(axis: Vector3, side: Vector3, y: number, pitch: number) {
    phase = -2;
    const center = new Vector3(0, y, 0).addScaledVector(axis, 0.14);
    const start = count;
    const bark = new Color('#86512b');
    const scar = new Color('#d5a968');
    for (let r = 0; r < 2; r++) {
      for (let j = 0; j < 5; j++) {
        const a = (circle * j) / 5;
        const x = Math.cos(a);
        const z = Math.sin(a);
        const run = r ? 0.37 + z * 0.035 : 0.13;
        const p = center
          .clone()
          .addScaledVector(side, x * (r ? 0.081 : 0.104))
          .addScaledVector(axis, run * Math.sin(pitch));
        p.y += run * Math.cos(pitch) + z * (r ? 0.068 : 0.093);
        vertex(p, r ? scar : bark, r ? 0.61 : 0.41, x, 0.69 - r * 0.38);
      }
    }
    bridge(start, start + 5, 5, true);
    for (let j = 1; j <= 3; j++) triangle(start + 5, start + 5 + j, start + 6 + j);
  }

  // Phyllotaxis places the youngest, upright fronds near the crown.
  // The skirt is separate: the trim never takes live green growth.
  const tangent = new Vector3(),
    direction = new Vector3();
  const ridge = new Vector3(),
    edge = new Vector3(),
    from = new Vector3();
  const leafColor = new Color();
  const v = new Vector3(),
    stemNormal = new Vector3();
  for (let f = 0; f < live + dry; f++) {
    yield;
    const dead = f >= live;
    const age = dead ? (f - live) / (dry - 1) : f / (live - 1);
    const angle = f * goldenAngle + jitter(0.25);
    const release = dead ? 0.075 + (1 - age) * 0.635 + jitter(0.022) : 0;
    const axis = radial(angle);
    const side = radial(angle + Math.PI / 2);
    const startAngle = (dead ? 1.09 + age * 0.83 : 0.04 + age * 1.017) + jitter(0.068);
    const bend = (dead ? 1.51 + age * 0.23 : 0.29 + age * 1.12) + jitter(0.21);
    const length = (dead ? 3.13 + jitter(0.56) : 2.83 + Math.sin(age * 2.35) * 1.14) + jitter(0.19);
    const origin = dead ? -age * 0.19 : 0.21 - age * 0.2;
    if (dead) {
      cut = 0;
      oldBase(axis, side, origin, startAngle);
    }
    phase = (angle + circle) % circle;
    cut = release;
    const lean = jitter(0.28);
    const curl = jitter(0.34);
    const weathered = dead || age > 0.77;
    const bladeAngle = jitter(0.26);
    const tone = dead
      ? new Color('#774628').lerp(new Color('#a68b5f'), random())
      : new Color('#124835').lerp(new Color('#7d9027'), (1 - age) * 0.53 + random() * 0.36);
    const stem = dead ? new Color('#936c50') : new Color('#747c36').lerp(new Color('#dfaa46'), age ** 2);
    const ochre = new Color('#c89040');
    const base = new Vector3(0, origin, 0).addScaledVector(axis, 0.14);
    const vein = new Color(dead ? '#c39961' : '#c4c855');
    const twist = jitter(0.57);
    // Begin the dead stems just inside their standing stubs. The falling
    // rachis separates at the cut instead of sliding through the trunk.
    const stemStart = dead ? 4 * Math.round((0.3 * steps) / (length * 4)) : 0;
    const firstLeaf = dead ? 0.224 + jitter(0.07) : 0.163 + age * 0.129 + jitter(0.06);
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const pitch = startAngle + bend * t ** 1.39 + 0.032 * Math.sin(9 * t + phase);
      tangent
        .copy(axis)
        .multiplyScalar(Math.sin(pitch))
        .addScaledVector(up, Math.cos(pitch))
        .addScaledVector(side, t * (lean + curl * Math.sin(4.2 * t)))
        .normalize();
      if (i) base.addScaledVector(tangent, length / steps);
      if (i < stemStart) continue;
      stemNormal.crossVectors(side, tangent).normalize();
      const girth = (1 - t) ** 2.15 * 0.054 + 0.005;
      const occlusion = 0.39 + 0.7 * Math.pow(t, 0.78);
      if (i % (compact ? 4 : 2) === 0) {
        const start = count;
        for (let j = 0; j < 4; j++) {
          const a = (j * Math.PI) / 2;
          v.copy(base)
            .addScaledVector(side, girth * Math.cos(a))
            .addScaledVector(stemNormal, girth * Math.sin(a));
          vertex(v, stem, occlusion * [0.86, 1.56, 0.88, 0.57][j], t);
        }
        if (i > stemStart) bridge(last, start, 4, true);
        else if (dead) {
          triangle(start, start + 1, start + 2);
          triangle(start, start + 2, start + 3);
        }
        last = start;
      }
      if (t < firstLeaf) {
        // Short, rigid spines are a distinctive feature of date palms.
        if (!dead && t > 0.088 && i % 2 === 0) {
          for (const sign of [-1, 1]) {
            const a = vertex(base, stem, occlusion, t);
            v.copy(base).addScaledVector(tangent, 0.055);
            vertex(v, stem, occlusion * 1.14, t);
            const reach = t * (0.81 + 0.42 * Math.cos(phase * 2.79 + i * 2.21 + sign));
            v.copy(base)
              .addScaledVector(tangent, 0.69 * reach)
              .addScaledVector(stemNormal, 0.072 * Math.sin(phase + i * 6.4))
              .addScaledVector(side, reach * sign);
            vertex(v, ochre, 0.95, t);
            triangle(a, a + 1, a + 2);
          }
        }
        continue;
      }

      // Tapered pinnae. Build a little ridge into the ribbon so each
      // leaflet catches its own highlight as the crown turns.
      for (const sign of [-1, 1]) {
        if (weathered && random() < (dead ? 0.26 : 0.045)) continue;
        const s = 0.17 + 0.83 * Math.pow(Math.sin(Math.PI * (0.08 + 0.915 * t)), 0.86);
        const crack = weathered && random() < (dead ? 0.22 : 0.1);
        const brittle = 1 - (crack ? random() * 0.62 : 0);
        const size = (dead ? 0.798 : 0.965) * s * (1 + jitter(0.145)) * brittle;
        const lift = bladeAngle + twist * sign * t + 0.44 - t * 0.5 + jitter(dead ? 0.69 : 0.28);
        const droop = (dead ? 0.97 : 0.11 + age * 0.32) + jitter(0.22);
        const sweep = 0.215 + t * 0.845 + jitter(0.24);
        const width = (0.0245 + jitter(0.008)) * (0.45 + s * 0.55);
        direction
          .copy(side)
          .multiplyScalar(sign * (1.16 - t * 0.49))
          .addScaledVector(tangent, sweep)
          .addScaledVector(stemNormal, lift)
          .normalize();
        ridge.crossVectors(direction, tangent).normalize().multiplyScalar(sign);
        edge.crossVectors(ridge, direction).normalize();
        leafColor.copy(tone).lerp(vein, random() ** 4 * 0.18);
        const light = (1 + jitter(0.35)) * Math.min(1, occlusion + (dead ? 0 : 0.08));
        const offset = (sign * 0.014 + jitter(0.024)) * (1 - t);
        from.copy(base).addScaledVector(tangent, offset);
        // Keep every pinna in the software-rendered mesh. A four-point
        // kite replaces the folded blade and its tiny specular ridge.
        if (compact) {
          const a = vertex(from, leafColor, light * 0.62, t);
          for (const k of [-1, 1]) {
            v.copy(from)
              .addScaledVector(direction, size * 0.44)
              .addScaledVector(up, -droop * size * 0.2)
              .addScaledVector(edge, width * 1.37 * k);
            vertex(v, leafColor, light * (1 + k * 0.27), t, 0.44);
          }
          v.copy(from)
            .addScaledVector(direction, size * 0.93)
            .addScaledVector(up, -droop * size);
          vertex(v, leafColor, light * 1.34, t, 1);
          triangle(a, a + 1, a + 2);
          triangle(a + 1, a + 3, a + 2);
          continue;
        }
        for (let j = 0; j < 3; j++) {
          const b = j * 0.36;
          const w = width * [0.6, 1, 0.61][j];
          const segment = count;
          for (const k of [-1, 0, 1]) {
            v.copy(from)
              .addScaledVector(direction, size * b)
              .addScaledVector(up, -droop * size * b * b)
              .addScaledVector(edge, w * k)
              .addScaledVector(ridge, k === 0 ? w * 0.56 : 0);
            vertex(v, leafColor, light * (k === 0 ? 1.34 : 0.78) * (0.67 + b * 0.49), t, b);
          }
          if (j) bridge(segment - 3, segment, 3);
        }
        v.copy(from)
          .addScaledVector(direction, size * 0.93)
          .addScaledVector(up, -droop * size);
        const end = vertex(v, leafColor, light * 1.34, t, 1);
        triangle(end - 3, end, end - 2);
        triangle(end - 2, end, end - 1);
      }
    }
  }
  if (count > maxVertices || index > faces.length) throw new Error('Crown geometry budget exceeded');
  yield;
  const geometry = new BufferGeometry();
  geometry.setIndex(new BufferAttribute(faces.subarray(0, index), 1));
  geometry.setAttribute('position', new BufferAttribute(points.subarray(0, count * 3), 3));
  geometry.setAttribute('color', new BufferAttribute(colors.subarray(0, count * 3), 3));
  geometry.setAttribute('motion', new BufferAttribute(motion.subarray(0, count * 4), 4));
  geometry.setAttribute('normal', new BufferAttribute(normals.subarray(0, count * 3), 3));
  return geometry;
}
