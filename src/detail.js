import * as THREE from 'three';
import { frameAt, LENGTH } from './circuit.js';
import { Batch, group, lambert } from './geometry.js';

export const BLOCK = 144;

// Long walls and strips are grouped in short track sections. Distant sections
// retain the silhouette, tarmac and concrete but share one vertex-colour draw.
const distant = lambert(0xffffff, { vertexColors: true, side: THREE.DoubleSide });
const pos = (p, offset, y = 0) => [p.x + offset * p.rx, p.y + p.bank * offset + y, p.z + offset * p.rz];
function coarseTrack(root, start, end) {
  const batch = new Batch();
  for (let s=start; s<end; s+=8) {
    const a = frameAt(s), b = frameAt(Math.min(end, s+8));
    batch.quad(pos(a,-a.width),pos(a,a.width),pos(b,b.width),pos(b,-b.width),0x57595a);
    for(const k of [-1,1]){
      const u = k < 0 ? -a.left : a.right, v = k < 0 ? -b.left : b.right;
      const w = k*a.width, t = k*b.width;
      batch.quad(pos(a,w),pos(a,w+k*.37),pos(b,t+k*.37),pos(b,t),0xf0efdd);
      batch.quad(pos(a,w+k*.37),pos(a,u),pos(b,v),pos(b,t+k*.37),0x538443);
      batch.quad(pos(a,u,-2.6),pos(a,u,1.26),pos(b,v,1.26),pos(b,v,-2.6),k < 0 ? 0x406765 : 0xa6a07b);
    }
  }
  return batch.flush(root, distant, false, false);
}

export function trackBlock(scene, start) {
  const index = Math.floor(start / BLOCK);
  const blocks = scene.userData.sections ??= [];
  if (!blocks[index]) {
    const end = Math.min(start + BLOCK, LENGTH);
    const bounds = new THREE.Box3();
    for (let s = start; s <= end; s += 8) {
      const p = frameAt(s);
      bounds.expandByPoint(new THREE.Vector3(p.x,p.y,p.z));
    }
    const root = group(scene);
    const high = group(root);
    const low = coarseTrack(root, start, end);
    root.name = 'SM_Track_' + start;
    high.name = root.name + '_LOD0';
    low.name = root.name + '_LOD1';
    low.visible = false;
    blocks[index] = { root, bounds, high, low };
  }
  return blocks[index].high;
}

export function distanceDetail(obj, range, origin) {
  if (!obj) return obj;
  obj.userData.range = range;
  obj.userData.origin = origin;
  return obj;
}

export function staticScenery(root) {
  const details = [];
  root.updateMatrixWorld(true);
  root.traverse(obj => {
    obj.matrixAutoUpdate = false;
    obj.matrixWorldAutoUpdate = false;
    if (obj.userData.range) {
      const pos = obj.userData.origin || obj.getWorldPosition(new THREE.Vector3());
      details.push({ obj, pos, range: obj.userData.range });
    }
    if (obj.isMesh && !obj.geometry.boundingSphere) obj.geometry.computeBoundingSphere();
  });
  const blocks = root.userData.sections;
  return (camera, lightMode = false) => {
    const p = camera.position;
    const factor = lightMode ? .6 : 1;
    for (const { obj, pos, range } of details) {
      obj.visible = pos.distanceToSquared(p) < (range * factor) ** 2;
    }
    for (const { root, bounds, high, low } of blocks) {
      const d = bounds.distanceToPoint(p);
      root.visible = d < 740 * factor;
      high.visible = d < (high.visible ? 258 : 244) * factor;
      low.visible = !high.visible;
    }
  };
}
