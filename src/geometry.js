import * as THREE from 'three';
import { TAU } from './math.js';

export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const standard = (color, opts) => new THREE.MeshStandardMaterial({ color, ...opts });
export const lambert = (color, opts) => new THREE.MeshLambertMaterial({ color, ...opts });
export const basic = (color, opts) => new THREE.MeshBasicMaterial({ color, ...opts });

export function mesh(parent, geometry, material, x = 0, y = 0, z = 0) {
  const obj = new THREE.Mesh(geometry, material);
  obj.position.set(x, y, z);
  parent.add(obj);
  return obj;
}

export function group(parent, x = 0, y = 0, z = 0) {
  const obj = new THREE.Group();
  obj.position.set(x, y, z);
  parent.add(obj);
  return obj;
}

export function canvasTexture(w, h, paint, repeat = false) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  paint(canvas.getContext('2d'), w, h);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  if (repeat) map.wrapS = map.wrapT = THREE.RepeatWrapping;
  return map;
}

// Batch scenery by material. Double-sided strips are used for both longitudinal
// track surfaces and vertical panels. Colours are converted to linear space once.
const colorCache = new Map();
function rgb(color) {
  if (color?.isColor) return color;
  if (!colorCache.has(color)) colorCache.set(color, new THREE.Color(color));
  return colorCache.get(color);
}

export class Batch {
  constructor() {
    this.pos = [];
    this.colors = [];
    this.uvs = [];
    this.index = [];
  }

  point(p, color = 0xffffff, u = 0, v = 0) {
    const c = rgb(color);
    this.pos.push(p[0], p[1], p[2]);
    this.colors.push(c.r, c.g, c.b);
    this.uvs.push(u, v);
    return this.pos.length / 3 - 1;
  }

  quad(a, b, c, d, color = 0xffffff, u0 = 0, v0 = 0, u1 = 1, v1 = 1) {
    const i = this.point(a, color, u0, v0);
    this.point(b, color, u1, v0);
    this.point(c, color, u1, v1);
    this.point(d, color, u0, v1);
    this.index.push(i, i + 1, i + 2, i, i + 2, i + 3);
    return this;
  }

  tri(a, b, c, color) {
    this.index.push(this.point(a, color), this.point(b, color), this.point(c, color));
    return this;
  }

  box(x, y, z, width, height, depth, color, yaw = 0) {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const hw = width / 2, hh = height / 2, hd = depth / 2;
    const p = (i, j, k) => [x + i * hw * c - k * hd * s, y + j * hh, z + i * hw * s + k * hd * c];
    const a = p(-1, -1, 1), b = p(1, -1, 1), d = p(-1, 1, 1), e = p(1, 1, 1);
    const f = p(-1, -1, -1), g = p(1, -1, -1), h = p(-1, 1, -1), i = p(1, 1, -1);
    this.quad(a, b, e, d, color).quad(g, f, h, i, color);
    this.quad(b, g, i, e, color).quad(f, a, d, h, color);
    this.quad(d, e, i, h, color).quad(f, g, b, a, color);
    return this;
  }

  beam(a, b, radius, color, sides = 4, endRadius = radius) {
    const start = V(...a), end = V(...b);
    const dir = end.clone().sub(start).normalize();
    const u = V(Math.abs(dir.y) > 0.9 ? 1 : 0, Math.abs(dir.y) > 0.9 ? 0 : 1, 0).cross(dir).normalize();
    const v = dir.clone().cross(u);
    const rings = [[], []];
    for (let i = 0; i < sides; i++) {
      const t = (i + 0.5) * TAU / sides;
      const normal = u.clone().multiplyScalar(Math.cos(t)).addScaledVector(v, Math.sin(t));
      rings[0].push(start.clone().addScaledVector(normal, radius).toArray());
      rings[1].push(end.clone().addScaledVector(normal, endRadius).toArray());
    }
    for (let j = 0; j < sides; j++) {
      const next = (j + 1) % sides;
      this.quad(rings[0][j], rings[0][next], rings[1][next], rings[1][j], color);
    }
    return this;
  }

  geometry() {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(this.uvs, 2));
    geo.setIndex(this.index);
    geo.computeVertexNormals();
    return geo;
  }

  flush(parent, material, shadow = false, receive = true) {
    if (!this.pos.length) return null;
    const result = mesh(parent, this.geometry(), material);
    result.castShadow = shadow;
    result.receiveShadow = receive;
    return result;
  }
}

export function surface(rows, cols, point, reverse = false) {
  const geo = new THREE.BufferGeometry();
  const vs = [], uvs = [], indices = [];
  for (let i = 0; i <= rows; i++) {
    for (let j = 0; j <= cols; j++) {
      const u = j / cols, v = i / rows;
      vs.push(...point(u, v, j, i));
      uvs.push(u, v);
      if (!i || !j) continue;
      const d = i * (cols + 1) + j, c = d - 1, b = d - cols - 1, a = b - 1;
      if (reverse) indices.push(a, c, b, b, c, d);
      else indices.push(a, b, c, b, d, c);
    }
  }
  geo.setAttribute('position', new THREE.Float32BufferAttribute(vs, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// Curved panels have very uneven station spacing around a crease. Derive
// their normals from the continuous surface so a wide quad on one side
// cannot skew the highlight on the narrow strip on the other side.
export function panelSurface(stations, levels, sample, reverse = false) {
  const cols = stations.length - 1;
  const geo = surface(levels.length - 1, cols, (u,v,j,i) => sample(stations[j], levels[i]), reverse);
  const n = geo.getAttribute('normal');
  const ds = V(), dt = V(), temp = V();
  const epsilon = .00035;
  let index = 0;
  for (const t of levels) for (const s of stations) {
    const minS = Math.max(stations[0], s - epsilon), maxS = Math.min(stations[cols], s + epsilon);
    const minT = Math.max(levels[0], t - epsilon), maxT = Math.min(levels.at(-1), t + epsilon);
    ds.fromArray(sample(maxS,t)).sub(temp.fromArray(sample(minS,t)));
    dt.fromArray(sample(s,maxT)).sub(temp.fromArray(sample(s,minT)));
    if (reverse) temp.crossVectors(dt,ds);
    else temp.crossVectors(ds,dt);
    if (temp.lengthSq() > 1e-24) {
      temp.normalize();
      n.setXYZ(index,temp.x,temp.y,temp.z);
    }
    index++;
  }
  return geo;
}

export function lineTube(parent, points, radius, material, closed = false, sides = 6) {
  const path = new THREE.CatmullRomCurve3(points.map(p => V(...p)), closed);
  return mesh(parent, new THREE.TubeGeometry(path, Math.max(5, points.length * 2), radius, sides, closed), material);
}

const block = new THREE.BoxGeometry();
export function box(parent, material, x, y, z, w, h, d) {
  const obj = mesh(parent, block, material, x, y, z);
  obj.scale.set(w, h, d);
  return obj;
}
export function panel(parent, material, x, y, z, w, h, yaw = 0) {
  const obj = mesh(parent, new THREE.PlaneGeometry(w, h), material, x, y, z);
  obj.rotation.y = yaw;
  return obj;
}
