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

  const live = 44, dry = 14, steps = 64;
  const coreRows = 29, sections = 14, rings = 51, boots = 9;
  // Fixed budgets: each segment is a four-sided stem and at most two
  // tapered, ten-vertex leaflets. No backing-store growth during a scroll.
  const segments = (live + dry) * (steps + 1);
  const maxVertices = coreRows * sections + rings * boots * 8 + segments * (compact ? 12 : 24);
  const maxTriangles = coreRows * sections * 2 + rings * boots * 10 + segments * (compact ? 12 : 28);
  const points = new Float32Array(maxVertices * 3);
  const normals = new Float32Array(maxVertices * 3);
  const colors = new Float32Array(maxVertices * 3);
  const motion = new Float32Array(maxVertices * 4);
  const faces = new (maxVertices <= 65535 ? Uint16Array : Uint32Array)(maxTriangles * 3);
  let count = 0, index = 0;
  let phase = -1, cut = 0;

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
  const pa = new Vector3(), pb = new Vector3(), pc = new Vector3();
  function triangle(a: number, b: number, c: number) {
    faces[index++] = a;
    faces[index++] = c;
    faces[index++] = b;
    pa.fromArray(points, a * 3);
    pb.fromArray(points, b * 3).sub(pa);
    pc.fromArray(points, c * 3).sub(pa).cross(pb);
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

  // Slight lean toward the prevailing wind, with alternating rows of old
  // leaf bases. Each raised boot overlaps the next like a roof tile.
  const trunk = (y: number) => new Vector3(-0.017 * y * y, y, 0.04 * Math.sin(y));
  const radius = (y: number) => 0.298 + 0.055 * Math.exp(-y * y) + 0.012 * Math.sin(2 * y);
  const core = new Color('#574432');
  let last = 0;
  for (let row = 0; row < coreRows; row++) {
    const y = 0.16 - row * 0.31;
    const start = count;
    for (let j = 0; j < sections; j++) {
      vertex(trunk(y).addScaledVector(radial(circle * j / sections), radius(y)), core, 0.68 + jitter(0.3));
    }
    if (row) bridge(last, start, sections, true);
    last = start;
  }

  const bootFaces = [0,1,2, 0,2,3, 0,3,4, 1,5,6, 1,6,2, 2,6,3, 6,7,3, 6,5,7, 7,5,4, 3,7,4];
  for (let row = 0; row < rings; row++) {
    if (row % 5 === 0) yield;
    const height = 0.07 - row * 0.165;
    const light = Math.min(1, 0.18 - height * 0.61);
    for (let j = 0; j < boots; j++) {
      const angle = circle * (j + row * 0.521 + Math.sin(row * 0.62) * 0.054) / boots + jitter(0.032);
      const y = height + jitter(0.027);
      const color = new Color('#826040').lerp(new Color('#b5a083'), random());
      const tip = 0.041 + random() * 0.043;
      const p = (offset: number, h: number, r: number) =>
        trunk(y + h).addScaledVector(radial(angle + offset), radius(y) + r);
      const a = vertex(p(0, 0.14, -0.025), color, 0.36 * light);
      vertex(p(-0.349, 0.028, -0.011), color, 0.4 * light);
      vertex(p(-0.31, 0.053, tip), color, 1.1 * light);
      vertex(p(0.31, 0.053, tip), color, light);
      vertex(p(0.349, 0.028, -0.011), color, 0.4 * light);
      vertex(p(0, -0.122, -0.006), color, 0.31 * light);
      vertex(p(-0.187, -0.058, tip * 0.63), color, 0.54 * light);
      vertex(p(0.187, -0.058, tip * 0.63), color, 0.58 * light);
      for (let i = 0; i < bootFaces.length; i += 3) {
        triangle(a + bootFaces[i], a + bootFaces[i + 1], a + bootFaces[i + 2]);
      }
    }
  }

  // Phyllotaxis places the youngest, upright fronds near the crown.
  // The skirt is separate: the trim never takes live green growth.
  const tangent = new Vector3(), direction = new Vector3();
  const ridge = new Vector3(), edge = new Vector3(), from = new Vector3();
  const leafColor = new Color();
  const v = new Vector3(), stemNormal = new Vector3();
  for (let f = 0; f < live + dry; f++) {
    yield;
    const dead = f >= live;
    const age = dead ? (f - live) / (dry - 1) : f / (live - 1);
    const angle = f * goldenAngle + jitter(0.1);
    phase = (angle + circle) % circle;
    cut = dead ? 0.12 + (1 - age) * 0.55 : 0;
    const axis = radial(angle);
    const side = radial(angle + Math.PI / 2);
    const startAngle = (dead ? 1.07 + age * 0.6 : 0.1 + age * 0.92) + jitter(0.068);
    const bend = (dead ? 1.73 : 0.66 + age * 0.89) + jitter(0.22);
    const length = (dead ? 3.15 : 2.7 + Math.sin(age * 2.18) * 1.41) + jitter(0.2);
    const origin = dead ? -age * 0.28 : 0.26 - age * 0.22;
    const lean = jitter(0.26);
    const tone = dead
      ? new Color('#95572a').lerp(new Color('#d0ad7e'), random())
      : new Color('#0e5334').lerp(new Color('#7aab35'), (1 - age) * 0.7 + random() * 0.25);
    const stem = new Color(dead ? '#b88c62' : '#a5964b');
    const base = new Vector3(0, origin, 0).addScaledVector(axis, 0.14);
    const vein = new Color(dead ? '#dbc192' : '#b4bf53');
    const twist = jitter(0.5);
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const pitch = startAngle + bend * t ** 1.26;
      tangent.copy(axis).multiplyScalar(Math.sin(pitch))
        .addScaledVector(up, Math.cos(pitch)).addScaledVector(side, lean * t).normalize();
      if (i) base.addScaledVector(tangent, length / steps);
      stemNormal.crossVectors(side, tangent).normalize();
      const girth = (1 - t) ** 1.6 * 0.047 + 0.0035;
      const occlusion = 0.11 + 0.82 * Math.pow(t, 1.2);
      if (!compact || i % 4 === 0) {
        const start = count;
        for (let j = 0; j < 4; j++) {
          const a = j * Math.PI / 2;
          v.copy(base).addScaledVector(side, girth * Math.cos(a)).addScaledVector(stemNormal, girth * Math.sin(a));
          vertex(v, stem, occlusion, t);
        }
        if (i) bridge(last, start, 4, true);
        last = start;
      }
      if (t < 0.13 + jitter(0.032)) continue;

      // Tapered pinnae. Build a little ridge into the ribbon so each
      // leaflet catches its own highlight as the crown turns.
      for (const sign of [-1, 1]) {
        if (dead && random() < 0.23) continue;
        const s = (0.28 + 0.72 * Math.sin(Math.PI * t)) ** 1.5;
        const size = (dead ? 0.75 : 0.95) * s * (1 + jitter(0.19));
        const lift = twist * sign * t + 0.5 - t * 0.6 + jitter(dead ? 0.49 : 0.34);
        const droop = (dead ? 0.83 : 0.22 + age * 0.52) + jitter(0.22);
        const sweep = 0.34 + t * 0.57 + jitter(0.23);
        const width = (0.023 + jitter(0.006)) * (0.45 + s * 0.55);
        direction.copy(side).multiplyScalar(sign * (1.16 - t * 0.49))
          .addScaledVector(tangent, sweep).addScaledVector(stemNormal, lift).normalize();
        ridge.crossVectors(direction, tangent).normalize().multiplyScalar(sign);
        edge.crossVectors(ridge, direction).normalize();
        leafColor.copy(tone).lerp(vein, random() ** 3 * 0.16);
        const light = (1 + jitter(0.35)) * Math.min(1, occlusion + (dead ? 0 : 0.08));
        const offset = (sign * 0.014 + jitter(0.024)) * (1 - t);
        from.copy(base).addScaledVector(tangent, offset);
        // Keep every pinna in the software-rendered mesh. A four-point
        // kite replaces the folded blade and its tiny specular ridge.
        if (compact) {
          const a = vertex(from, leafColor, light * 0.62, t);
          for (const k of [-1, 1]) {
            v.copy(from).addScaledVector(direction, size * 0.44)
              .addScaledVector(up, -droop * size * 0.2).addScaledVector(edge, width * 1.37 * k);
            vertex(v, leafColor, light * (1 + k * 0.27), t, 0.44);
          }
          v.copy(from).addScaledVector(direction, size * 0.93).addScaledVector(up, -droop * size);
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
            v.copy(from).addScaledVector(direction, size * b)
              .addScaledVector(up, -droop * size * b * b)
              .addScaledVector(edge, w * k)
              .addScaledVector(ridge, k === 0 ? w * 0.56 : 0);
            vertex(v, leafColor, light * (k === 0 ? 1.5 : 0.72) * (0.62 + b * 0.51), t, b);
          }
          if (j) bridge(segment - 3, segment, 3);
        }
        v.copy(from).addScaledVector(direction, size * 0.93).addScaledVector(up, -droop * size);
        const end = vertex(v, leafColor, light * 1.34, t, 1);
        triangle(end - 3, end, end - 2);
        triangle(end - 2, end, end - 1);
      }
    }
  }
  yield;
  const geometry = new BufferGeometry();
  geometry.setIndex(new BufferAttribute(faces.subarray(0, index), 1));
  geometry.setAttribute('position', new BufferAttribute(points.subarray(0, count * 3), 3));
  geometry.setAttribute('color', new BufferAttribute(colors.subarray(0, count * 3), 3));
  geometry.setAttribute('motion', new BufferAttribute(motion.subarray(0, count * 4), 4));
  geometry.setAttribute('normal', new BufferAttribute(normals.subarray(0, count * 3), 3));
  return geometry;
}
