import { centerline } from './centerline.js';
import { angle, clamp, lerp, smooth, wrap } from './math.js';

export const LENGTH = 4309;
export const SPLITS = [1190, 3330, LENGTH];
export const SECTIONS = [
  [0, 'Reta dos Boxes'], [225, 'S do Senna'], [462, 'Curva do Sol'],
  [790, 'Reta Oposta'], [1295, 'Descida do Lago'], [1500, 'Curva do Lago'],
  [1925, 'Ferradura'], [2060, 'Laranjinha'], [2240, 'Cotovelo'],
  [2360, 'Pinheirinho'], [2630, 'Bico de Pato'], [2810, 'Mergulho'],
  [3130, 'Junção'], [3330, 'Subida dos Boxes'], [3735, 'Curva do Café'],
  [3930, 'Arquibancadas'], [4100, 'Reta dos Boxes'],
];
export const trackDistance = s => wrap(s, LENGTH);
export const along = (from, to) => trackDistance(to - from + LENGTH / 2) - LENGTH / 2;
export const sectionAt = s => SECTIONS.findLast(([start]) => start <= trackDistance(s))[1];

// Approximate vertical profile in metres, with the crest at the Senna S.
const levels = [
  [0, 54.5], [150, 55.6], [250, 56], [310, 54.1], [420, 42.2],
  [565, 32.5], [815, 25.4], [1150, 14], [1375, 1.6], [1480, 0],
  [1640, 4.1], [1880, 21.5], [2010, 27.3], [2180, 30.2],
  [2280, 28.6], [2425, 21.5], [2490, 21], [2660, 24], [2740, 23.9],
  [2870, 17], [2990, 10.4], [3210, 6.3], [3280, 7.7], [3460, 20.1],
  [3650, 32.6], [3810, 42.2], [4020, 49.1], [4200, 53.2], [LENGTH, 54.5],
];

function elevation(s) {
  const i = levels.findIndex(([d]) => d > s);
  const [x0, y0] = levels[i - 1], [x1, y1] = levels[i];
  const prev = levels[i - 2] || [4200 - LENGTH, 53.2];
  const next = levels[i + 1] || [LENGTH + 150, 55.6];
  const gradient = (a, b, c) => a * b > 0 ? (a + b) / c : 0;
  const d = x1 - x0, t = (s - x0) / d;
  const m0 = d * gradient(y0 - prev[1], y1 - y0, x1 - prev[0]);
  const m1 = d * gradient(y1 - y0, next[1] - y1, next[0] - x0);
  return lerp(y0, y1, t * t * (3 - 2 * t)) + t * (1 - t) * ((1 - t) * m0 - t * m1);
}

// Re-sample at regular distance intervals, then smooth survey jitter without
// rounding off the hairpins. All world geometry and tyre contacts share this path.
function samplePath(path, count) {
  const lengths = [0];
  for (let i = 0; i < path.length; i++) {
    const [x, z] = path[i], [nx, nz] = path[(i + 1) % path.length];
    lengths.push(lengths[i] + Math.hypot(nx - x, nz - z));
  }
  const total = lengths.at(-1);
  let k = 0;
  const result = Array.from({ length: count }, (_, i) => {
    const target = total * i / count;
    while (lengths[k + 1] < target) k++;
    const t = (target - lengths[k]) / (lengths[k + 1] - lengths[k]);
    const [x, z] = path[k], [nx, nz] = path[(k + 1) % path.length];
    return [lerp(x, nx, t), lerp(z, nz, t)];
  });
  return { result, total };
}

function createRoute() {
  const { result: raw } = samplePath(centerline, LENGTH);
  const weights = Array.from({ length: 49 }, (_, i) => Math.exp(-0.5 * ((i - 24) / 8) ** 2));
  const sum = weights.reduce((a, b) => a + b);
  const filtered = raw.map((_, i) => {
    let x = 0, z = 0;
    for (let k = 0; k < weights.length; k++) {
      const p = raw[trackDistance(i + k - 24)];
      x += p[0] * weights[k];
      z += p[1] * weights[k];
    }
    return [x / sum, z / sum];
  });
  const { result, total } = samplePath(filtered, LENGTH);
  const scale = LENGTH / total;
  const route = result.map(([x, z], i) => ({ x: x * scale, y: elevation(i), z: z * scale }));
  for (let i = 0; i < LENGTH; i++) {
    const a = route[trackDistance(i - 2)], b = route[trackDistance(i + 2)];
    const yaw = Math.atan2(b.x - a.x, a.z - b.z);
    Object.assign(route[i], {
      yaw, grade: (b.y - a.y) * 0.25, rx: Math.cos(yaw), rz: Math.sin(yaw),
    });
  }
  for (let i = 0; i < LENGTH; i++) {
    const a = route[trackDistance(i - 6)], b = route[trackDistance(i + 6)];
    const curve = angle(b.yaw - a.yaw) / 12;
    const straight = smooth(3870, 4090, i) + 1 - smooth(155, 280, i);
    const width = 6.8 + 0.85 * straight;
    const bank = -0.046 * Math.tanh(63 * curve);
    Object.assign(route[i], { curve, bank, width });
  }
  // Slow down before the apex, with a finite braking distance and a safety margin.
  for (let j = 2 * LENGTH - 1; j >= 0; j--) {
    const p = route[j % LENGTH];
    const next = route[(j + 1) % LENGTH].target ?? 59;
    p.target = Math.min(59, Math.sqrt(8.1 / (Math.abs(p.curve) + 0.0001)), Math.sqrt(next * next + 13));
  }
  return route;
}

const walls = [
  // distance, left and right offsets to barrier from centre
  [0, 9.5, 12], [150, 9.5, 12], [230, 11, 22], [300, 13, 36], [360, 14, 23],
  [420, 22, 13], [505, 20, 29], [655, 22, 43], [810, 18, 27], [970, 19, 20],
  [1220, 20, 20], [1385, 13, 39], [1500, 20, 34], [1640, 19, 27], [1820, 20, 24],
  [2000, 33, 17], [2120, 25, 15], [2205, 21, 15], [2290, 21, 13], [2350, 16, 17],
  [2440, 14, 27], [2530, 16, 22], [2650, 25, 16], [2730, 23, 12], [2800, 18, 18],
  [2960, 17, 22], [3090, 17, 22], [3220, 12.5, 40], [3330, 20, 34],
  [3500, 27, 27], [3680, 25, 22], [3820, 21, 18], [3990, 15, 14],
  [4130, 9.5, 12], [LENGTH, 9.5, 12],
];

export const route = createRoute();
let wallPair = 0;
for (let i = 0; i < LENGTH; i++) {
  if (i >= walls[wallPair + 1][0]) wallPair++;
  const a = walls[wallPair], b = walls[wallPair + 1];
  const t = smooth(a[0], b[0], i);
  route[i].left = lerp(a[1], b[1], t);
  route[i].right = lerp(a[2], b[2], t);
}

export function frameAt(distance, offset = 0) {
  const s = trackDistance(distance);
  const i = Math.floor(s), t = s - i;
  const a = route[i], b = route[(i + 1) % LENGTH];
  const rx = lerp(a.rx, b.rx, t), rz = lerp(a.rz, b.rz, t);
  const bank = lerp(a.bank, b.bank, t);
  return {
    s, rx, rz, bank, yaw: Math.atan2(rz, rx),
    x: lerp(a.x, b.x, t) + rx * offset, y: lerp(a.y, b.y, t) + bank * offset,
    z: lerp(a.z, b.z, t) + rz * offset, grade: lerp(a.grade, b.grade, t),
    width: lerp(a.width, b.width, t), curve: lerp(a.curve, b.curve, t),
    left: lerp(a.left, b.left, t), right: lerp(a.right, b.right, t),
    target: lerp(a.target, b.target, t),
  };
}

export function nearest(x, z, hint) {
  // Tracking locally prevents a shortcut from teleporting to a nearby section.
  let min = Infinity, s = 0;
  const base = hint == null ? 0 : Math.floor(hint) - 10;
  const n = hint == null ? LENGTH : 21;
  for (let j = base; j < base + n; j++) {
    const i = trackDistance(j), a = route[i], b = route[(i + 1) % LENGTH];
    const vx = b.x - a.x, vz = b.z - a.z, dx = x - a.x, dz = z - a.z;
    const t = clamp((dx * vx + dz * vz) / (vx * vx + vz * vz));
    const d2 = (dx - t * vx) ** 2 + (dz - t * vz) ** 2;
    if (d2 < min) { s = i + t; min = d2; }
  }
  const p = frameAt(s);
  p.offset = (x - p.x) * p.rx + (z - p.z) * p.rz;
  p.y += p.offset * p.bank;
  return p;
}
