import * as THREE from 'three';
import { BLOCK, trackBlock } from './detail.js';
import { Batch, basic, lambert, mesh } from './geometry.js';
import { frameAt, route, LENGTH } from './circuit.js';
import { clamp, randomSequence, smooth } from './math.js';
import asphaltUrl from '../assets/track.jpg';
import grassUrl from '../assets/grass.jpg';

const double = { side: THREE.DoubleSide, vertexColors: true };
const YELLOW = 0xf8c832, GREEN = 0x008456, WHITE = 0xf0f0dc;
const kerbColors = [GREEN, WHITE, YELLOW, WHITE];

export async function loadSurfaces() {
  const loader = new THREE.TextureLoader();
  const [asphalt, grass] = await Promise.all([asphaltUrl, grassUrl].map(url => loader.loadAsync(url)));
  for (const tex of [asphalt, grass]) {
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 8;
  }
  const road = lambert(0xffffff, { ...double, map: asphalt });
  // Two texture scales keep the aggregate visible near the wheels without
  // repeating obvious features along the entire straight. UVs are in metres.
  road.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
      vec2 uv = vMapUv;
      float grain = texture2D(map, uv * vec2(0.165, 0.178)).g;
      float variation = texture2D(map, uv * vec2(0.052, 0.021)).r;
      float streak = texture2D(map, vec2(uv.x * 0.054, uv.y * 0.0012)).g;
      float line = abs(abs(uv.x + 0.4 * sin(uv.y * 0.045)) - 3.1);
      float rubber = (1.0 - smoothstep(0.12, 1.7, line)) * (0.2 + 0.35 * streak);
      float v = max(0.019, 0.091 + (grain-0.116)*0.75 + (variation-0.134)*0.19 + (streak-0.116)*0.25);
      v *= 1.0 - rubber;
      v += 0.0045 * (sin(uv.x * 6.3) + sin(uv.x * 2.4));
      diffuseColor.rgb *= vec3(0.89, 0.943, 1.016) * v;
    `);
  };
  const lawn = lambert(0xffffff, { ...double, map: grass });
  lawn.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
      float fine = texture2D(map, vMapUv * 0.1548).g;
      float variation = texture2D(map, vMapUv * 0.026).r;
      float stripe = sin(vMapUv.y * 0.29 + vMapUv.x * 0.13);
      diffuseColor.rgb *= vec3(0.183,0.345,0.068) * pow(fine * 2.57, 2.2)
        * (0.36 + variation * 1.43 + 0.076 * smoothstep(-0.3,0.3,stripe));
    `);
  };
  const gravel = lambert(0xb19b7b, { ...double, map: asphalt });
  gravel.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
      float gravel = texture2D(map, vMapUv * 0.055).r;
      diffuseColor.rgb *= clamp(gravel*7.9, 0.25, 1.8);
    `);
  };
  const markings = lambert(0xffffff, { ...double, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2, map: asphalt });
  markings.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
      diffuseColor.rgb *= clamp(0.78 + texture2D(map, vMapUv * 0.33).g, 0.75, 1.1);
    `);
  };
  return { road, lawn, gravel, markings, paint: lambert(0xffffff, double) };
}

export function at(p, d, h = 0) {
  return [p.x + p.rx * d, p.y + p.bank * d + h, p.z + p.rz * d];
}

function ribbon(batch, a, b, lo, hi, lo2, hi2, tint, h0 = 0, h1 = h0) {
  const s = b.s < a.s ? LENGTH : b.s;
  batch.quad(at(a, lo, h0), at(a, hi, h1), at(b, hi2, h1), at(b, lo2, h0), tint, lo, a.s, hi, s);
}

function line(batch, from, length, x, width, color = WHITE, h = 0.012) {
  const a = frameAt(from), b = frameAt(from + length);
  ribbon(batch, a, b, x, x + width, x, x + width, color, h);
}

const kerbs = [
  [256, 375, -1], [379, 466, 1], [472, 696, -1], [717, 836, 1],
  [1333, 1445, -1], [1490, 1640, -1], [1630, 1700, 1], [1935, 2050, 1],
  [2070, 2195, 1], [2245, 2360, 1], [2370, 2504, -1], [2630, 2767, 1],
  [2810, 3010, -1], [3150, 3290, -1], [3300, 3380, 1], [3580, 3700, -1],
  [3900, 3985, -1],
];

function grid(scene, materials) {
  const marks = new Batch(), tyres = new Batch();
  // Staggered starting grid and timing line.
  for (let j = -28; j < 9; j++) {
    const s = 5.1 + j * 8;
    const x = ((j % 2) === 0 ? -1 : 1) * 3.5;
    line(marks, s, 0.115, x - 1.42, 2.84);
    for (const k of [-1, 1]) line(marks, s - 1.2, 1.2, x + k * 1.365 - 0.055, 0.11);
    line(marks, s - 2.3, 0.11, x - 0.46, 0.92, 0xffbb2e);
  }
  const y = 0.38;
  for (let i = 0; i < 40; i++) for (let j = 0; j < 2; j++) {
    line(marks, (j - 1) * y, y, -7.6 + i * y, y, (i + j) % 2 ? WHITE : 0x222527);
  }
  line(marks, -.5, 0.12, -7.6, 15.2);
  line(marks, .38, 0.12, -7.6, 15.2);
  for (let s = -244; s < 246; s += 6) {
    line(marks, s, 6, -8.84, 0.125, YELLOW);
  }

  const rand = randomSequence(457);
  for (const start of [-8, 200, 340, 1270, 1880, 2195, 2320, 2590, 3080, 3970]) {
    for (let j = 0; j < 9; j++) {
      const s = start + rand() * 65;
      const span = 6 + rand() * 42, d = (rand() - 0.5) * 10, bend = rand() - 0.5;
      for (const side of [-0.73, 0.73]) {
        for (let i = 0; i < span; i += 2) {
          const x = d + side + bend * (i / span) ** 2;
          const x2 = d + side + bend * ((i + 2) / span) ** 2;
          ribbon(tyres, frameAt(s + i), frameAt(s + i + 2), x, x + 0.176, x2, x2 + 0.176, 0x0c0d11, 0.009);
        }
      }
    }
  }
  marks.flush(scene, materials.markings);
  tyres.flush(scene, basic(0xffffff, {
    ...double, transparent: true, opacity: 0.105, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  }), false, false);
}

export function createTrack(scene, materials) {
  for (let start = 0; start < LENGTH; start += BLOCK) {
    const block = trackBlock(scene, start);
    const road = new Batch(), stripes = new Batch(), grass = new Batch(), gravel = new Batch(), sides = new Batch();
    const end = Math.min(start + BLOCK, LENGTH);
    for (let s = start; s < end; s += 2) {
      const a = frameAt(s), b = frameAt(Math.min(s + 2, LENGTH));
      ribbon(road, a, b, -a.width, a.width, -b.width, b.width, 0xffffff);
      const inPits = s >= 4050 || s < 202;
      for (const sign of [-1, 1]) {
        const x0 = sign * a.width, x1 = sign * b.width;
        const out0 = sign === -1 ? -a.left : a.right;
        const out1 = sign === -1 ? -b.left : b.right;
        const isKerb = kerbs.some(([from, to, k]) => sign === k && s >= from && s < to);
        const escape = !inPits && Math.abs(out0) > 24 && Math.abs(a.curve) > 0.001;
        const apron = inPits ? (sign < 0 ? 1.78 : 2.17) : isKerb ? 2.5 : escape ? 4.1 : 1.08;
        const outer0 = x0 + sign * apron, outer1 = x1 + sign * apron;
        const paint = inPits && sign < 0 ? 0x285c58 : 0x00835e;
        const edgeTint = isKerb ? kerbColors[(s / 2) % 4] : paint;
        ribbon(sides, a, b, x0, outer0, x1, outer1, paint, 0, -0.018);
        if (isKerb) {
          ribbon(stripes, a, b, x0, x0 + sign * 1.14, x1, x1 + sign * 1.14, edgeTint, 0.01, 0.068);
          ribbon(stripes, a, b, x0 + sign * 1.14, x0 + sign * 1.32, x1 + sign * 1.14, x1 + sign * 1.32, edgeTint, 0.068, 0.005);
        }
        ribbon(stripes, a, b, x0 - sign * 0.17, x0 + sign * 0.02, x1 - sign * 0.17, x1 + sign * 0.02, WHITE, 0.011);
        if (inPits) {
          ribbon(road, a, b, outer0, out0 + sign * 1.5, outer1, out1 + sign * 1.5, 0xcecece, -0.018);
        } else {
          ribbon(escape ? gravel : grass, a, b, outer0, out0 + sign * 1.5, outer1, out1 + sign * 1.5, 0xffffff, -0.018, -0.14);
        }
        ribbon(grass, a, b, out0 + sign * 1.5, out0 + sign * 4, out1 + sign * 1.5, out1 + sign * 4, 0xb8bf9a, -0.14, -2.8);
      }
    }
    road.flush(block, materials.road);
    stripes.flush(block, materials.markings);
    grass.flush(block, materials.lawn);
    gravel.flush(block, materials.gravel);
    sides.flush(block, materials.paint);
  }
  grid(scene, materials);
}

// A weighted height field fills the infield between the graded road ribbons.
export function terrainHeight(x, z) {
  let sum = 0, y = 0, min = Infinity, nearest = 0;
  for (let k = 0; k < LENGTH; k += 8) {
    const p = route[k];
    const dist = (p.x - x) ** 2 + (p.z - z) ** 2;
    if (dist < min) { min = dist; nearest = p.y; }
    const w = 1 / (dist + 300) ** 2;
    sum += w;
    y += w * p.y;
  }
  const d = Math.sqrt(min);
  const hills = Math.sin(x / 31) * Math.sin(z / 37) * 4 + Math.cos((x + z) / 40) * 3;
  return nearest - 1.92 + smooth(20, 90, d) * (y / sum - nearest + hills) + smooth(90, 420, d) * 28;
}

export function createTerrain(scene, materials) {
  const result = new Batch();
  const n = 101, step = 16;
  for (let j = 0; j < 117; j++) {
    for (let i = 0; i < n; i++) {
      const x = i * step - 1140, z = j * step - 772;
      const v = result.point([x, terrainHeight(x, z), z], 0xd3d9b9, x, z);
      if (i && j) result.index.push(v - n - 1, v - 1, v, v - n - 1, v, v - n);
    }
  }
  result.flush(scene, materials.lawn);
}

export function createGuide(scene) {
  const geo = new THREE.BufferGeometry();
  const pos = new THREE.BufferAttribute(new Float32Array(3 * 6 * 36), 3);
  const colors = new THREE.BufferAttribute(new Float32Array(3 * 6 * 36), 3);
  geo.setAttribute('position', pos);
  geo.setAttribute('color', colors);
  const mat = basic(0xffffff, { ...double, transparent: true, opacity: 0.69, depthWrite: false });
  const guide = mesh(scene, geo, mat);
  guide.frustumCulled = false;
  const safe = new THREE.Color(0x92fb32), warn = new THREE.Color(0xffbc2c), brake = new THREE.Color(0xff342c);
  return (car, enabled) => {
    guide.visible = enabled;
    if (!enabled) return;
    const s0 = Math.floor(car.road.s / 4) * 4;
    for (let i = 0; i < 36; i++) {
      const s = s0 + (i + 1) * 4;
      const p = frameAt(s), q = frameAt(s + 1.1);
      const offset = clamp(p.curve * 190, -3.95, 3.95);
      const tint = car.speed > p.target * 1.05 ? brake : car.speed > p.target * 0.89 ? warn : safe;
      const a = at(p, offset - 0.74, 0.085), b = at(q, offset, 0.085), c = at(p, offset + 0.74, 0.085);
      const mid = at(frameAt(s + 0.44), offset, 0.085);
      [a, mid, b, mid, c, b].forEach((v, j) => {
        pos.setXYZ(i * 6 + j, ...v);
        colors.setXYZ(i * 6 + j, tint.r, tint.g, tint.b);
      });
    }
    pos.needsUpdate = colors.needsUpdate = true;
  };
}
