import * as THREE from 'three';
import { frameAt, LENGTH } from './circuit.js';
import { BLOCK, distanceDetail, trackBlock } from './detail.js';
import { at } from './road.js';
import { Batch, basic, box, canvasTexture, group, lambert, mesh, panel, surface } from './geometry.js';
import { banner, fenceTexture, flagArt, lettering, spectatorsTexture, wallAds } from './graphics.js';
import { randomSequence, TAU } from './math.js';

const white = 0xfaf7ed, steel = 0x9aabb0, charcoal = 0x303a41, dark = 0x15202b;
const concrete = 0xbfc2be, ivory = 0xdedccf, teal = 0x008063;
const both = { side: THREE.DoubleSide };
const multi = { ...both, vertexColors: true };

function flagLine(parent, mat, x, y, z, width, rotation = 0) {
  const sign = group(parent, x, y, z);
  sign.rotation.y = rotation;
  distanceDetail(sign, 332);
  mesh(sign, surface(6, 16, (u, v) => [
    u * width,
    (v - .5) * width * .62 + (.035 * Math.sin(10 * u) - .042 * u) * width,
    u * Math.sin(u * 10 + v * 1.28) * width * .125,
  ]), mat);
}

function barriers(scene, mats) {
  const walls = [0, 1, 2].map(i => lambert(0xffffff, { ...multi, map: wallAds(i) }));
  const fencing = lambert(0xc7ccd2, {
    ...multi, map: fenceTexture(), transparent: true, depthWrite: false,
    forceSinglePass: true,
  });
  for (let start = 0; start < LENGTH; start += BLOCK) {
    const block = trackBlock(scene, start);
    const structure = new Batch(), fence = new Batch();
    const ads = [new Batch(), new Batch(), new Batch()];
    for (let i = start; i < Math.min(start + BLOCK, LENGTH); i += 4) {
      const a = frameAt(i), b = frameAt(Math.min(LENGTH, i + 4));
      const straight = i > 3880 || i < 276;
      for (const k of [-1, 1]) {
        const da = k < 0 ? -a.left : a.right, db = k < 0 ? -b.left : b.right;
        const high = k === -1 && straight ? 1.06 : 1.18;
        const pit = straight && k < 0;
        const ad = straight ? (k < 0 ? 0 : 2) : (Math.floor(i / 192 + (k + 1) * .5) % 3);
        const solid = straight || i % 240 < 86 || Math.abs(a.curve) > .009;
        const height = pit ? 3.19 : straight ? 4.17 : 3.37;
        const u = -k * i / 18;
        const u2 = -k * (i + 4) / 18;
        const point = (t, h, out = 0) => at(t, (t === a ? da : db) + k * out, h);
        structure.quad(point(a, -.69), point(b, -.69), point(b, high), point(a, high), solid ? concrete : 0x43565e);
        structure.quad(point(a, high), point(b, high), point(b, high, .42), point(a, high, .42), solid ? ivory : 0x93a7aa);
        if (solid) {
          ads[ad].quad(point(a, .04, -.028), point(b, .04, -.028), point(b, high - .066, -.028), point(a, high - .066, -.028), 0xffffff, u, 0, u2, 1);
        } else {
          for (const h of [.175, .515, .855]) {
            structure.quad(point(a, h), point(b, h), point(b, h + .148, -.154), point(a, h + .148, -.154), 0x74878b);
            structure.quad(point(a, h + .148, -.154), point(b, h + .148, -.154), point(b, h + .297), point(a, h + .297), 0xb9c4c3);
          }
        }
        const meshTop = height - .39;
        const fa = point(a, high, .27), fb = point(b, high, .27);
        const ta = point(a, meshTop, .27), tb = point(b, meshTop, .27);
        const peak = point(a, height, -.18), peakB = point(b, height, -.18);
        fence.quad(fa, fb, tb, ta, white, 0, 0, 4.2, (meshTop - high) * 1.15);
        fence.quad(ta, tb, peakB, peak, white, 0, 0, 4.2, .58);
        structure.beam(fa, ta, pit ? .056 : .074, charcoal);
        structure.beam(ta, peak, .059, charcoal);
        structure.beam(peak, peakB, .039, charcoal);
        if (straight) {
          structure.beam(ta, tb, .041, steel);
          structure.beam(point(a, (meshTop + high) / 2, .27), point(b, (meshTop + high) / 2, .27), .022, charcoal);
          if (i % 20 === 0) structure.beam(fa, tb, .048, steel);
        }
      }
    }
    structure.flush(block, mats.common, true);
    fence.flush(block, fencing, false, false);
    ads.forEach((batch, i) => batch.flush(block, walls[i]));
  }
}

function gantry(scene, mats, s, text, start = false) {
  const p = frameAt(s);
  const sign = group(scene, p.x, p.y, p.z);
  sign.rotation.y = -p.yaw;
  distanceDetail(sign, 538);
  const structure = new Batch();
  const width = p.right + p.left + 2.75, center = (p.right - p.left) / 2;
  const h = start ? 7.48 : 6.68;
  for (const side of [-1, 1]) {
    const x = center + (width / 2 - .64) * side;
    for (const d of [-.45, .45]) {
      structure.box(x + d, h / 2, 0, .18, h + 2, .32, steel);
      structure.box(x + d, h / 2, -1, .18, h + 2, .32, charcoal);
      for (let j = 0; j < h; j++) {
        structure.beam([x + d, j, j % 2 ? 0 : -1], [x + d, j + 1, j % 2 ? -1 : 0], .09, steel);
      }
    }
    structure.box(x, .68, 0, 1.21, 3.3, 1.54, concrete);
  }
  structure.box(center, h, -.43, width, 2.74, 1.264, charcoal);
  structure.box(center, h - 1.404, -.445, width + .12, .108, 1.31, steel);
  structure.box(center, h + 1.42, -.445, width + .12, .105, 1.34, ivory);
  for (let j = 0; j < 2; j++) {
    const dir = j === 0 ? 1 : -1;
    const obj = panel(sign, lambert(0xffffff, { map: banner(text) }), center, h, -.43 + dir * .644, width + .03, 2.736, j * Math.PI);
    obj.receiveShadow = true;
  }
  if (start) {
    structure.box(0, h - 2.1, 0, 3.57, 1.37, .42, 0x161920);
    const lights = canvasTexture(768, 288, (c,w,h) => {
      c.fillStyle = '#121820'; c.fillRect(0,0,w,h);
      for (let i=0;i<5;i++){
        const x = 104 + i * 140;
        c.fillStyle = '#30373a';
        c.fillRect(x-59,10,118,268);
        for (let j=0;j<4;j++){
          const y = 45 + j*66;
          c.fillStyle = '#000';
          c.beginPath(); c.arc(x,y,30,0,TAU); c.fill();
          const grad = c.createRadialGradient(x,y,1,x,y,26);
          grad.addColorStop(0,j===3 ? '#bcff97':'#461b1e');
          grad.addColorStop(.75,j===3 ? '#3cfc69':'#340e11');
          grad.addColorStop(1,'#0c120e');
          c.fillStyle = grad;
          c.beginPath(); c.arc(x,y,26,0,TAU); c.fill();
        }
      }
    });
    panel(sign, basic(0xffffff, { map: lights }), 0, h-2.1, .24, 3.58, 1.38);
    for (const side of [-1, 1]) {
      const x = side * (width * .42);
      structure.beam([x, h + 1.44, -.5], [x, h + 4.83, -.5], .051, ivory, 6);
      flagLine(sign, mats.flag, x, h + 3.925, -.5, 2.63, -.26);
    }
  }
  structure.flush(sign, mats.common, true);
}

function controlTower(scene, mats) {
  const p = frameAt(77, -28);
  const tower = distanceDetail(group(scene, p.x, p.y, p.z), 680);
  const build = new Batch();
  build.box(0, 7, 0, 12, 16, 16, 0x607379);
  for (let i = 0; i < 3; i++) {
    const y = 13.1 + i * 3.17, w = 13.5 + i * .66;
    build.box(0, y, 0, w, 2.93, 17.1, 0x23465b);
    build.box(0, y - 1.34, 0, w + 1.36, .62, 18.2, 0xe8ece9);
    for (let j = -4; j <= 4; j++) build.box(w / 2, y, j * 1.93, .16, 2.89, .108, steel);
    for (let j = -3; j <= 3; j++) build.box(j * 1.94, y, 8.6, .11, 2.89, .16, steel);
  }
  build.box(0, 20.924, 0, 16.7, .8, 18.8, ivory);
  build.box(0, 21.46, 0, 17, .25, 19, teal);
  for (const [x, z, h] of [[3.2, -4, 34], [4.4, 0, 27], [-3, 4, 31]]) {
    build.beam([x, 21, z], [x, h, z], .1, charcoal, 6);
    for (let y = 25; y < h; y += 1.85) build.box(x, y, z, .082, .083, 1.73, steel);
  }
  build.flush(tower, mats.common, true);
  flagLine(tower, mats.flag, 3.2, 32.25, -4, 5.15, 1.17);
}

function pitBuilding(scene, mats) {
  const garageHeader = canvasTexture(2048, 64, (c, w, h) => {
    c.fillStyle = '#e9e7db'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 8; i++) {
      c.fillStyle = '#17252d'; c.fillRect(i * 256, 0, 71, 64);
      lettering(c, String(16 + i), i * 256 + 36, 36, 48, 43);
      lettering(c, 'SÃO PAULO', i * 256 + 163, 36, 135, 22, '#005d45');
    }
  }, true);
  const pitMat = lambert(0xffffff, { ...multi, map: garageHeader });
  const pits = new Batch(), tar = new Batch(), numbers = new Batch();
  const canopy = new Batch();
  for (let i = -12; i < 12; i++) {
    const s = 13 * i, p = frameAt(s), y = p.y, x = p.x, z = p.z, d = 13.04;
    tar.quad([x-36,y-.15,z+6.54],[x-9.5,y-.15,z+6.54],[x-9.5,y-.15,z-6.54],[x-36,y-.15,z-6.54],0x989896);
    pits.box(x-31, y+2.447, z, 16.1, 5.3, d, 0x65787c);
    pits.box(x-30, y+5.24, z, 19, .49, d, ivory);
    pits.box(x-32, y+7.2, z, 13, 3.7, d, 0x253941);
    pits.box(x-31.1, y+9.1, z, 19.8, .42, d, steel);
    pits.box(x-20.72, y+5.83, z, .173, .89, d, 0x8bafaf);
    pits.box(x-20.59, y+6.38, z, .105, .1, d, ivory);
    pits.box(x-20.59, y+5.24, z, .117, .19, d, teal);
    for (let g = 0; g < 2; g++) {
      const z0 = z - 3.25 + g * 6.5;
      pits.box(x-22.83, y+2.06, z0, .32, 4.12, 5.88, i % 3 === 0 ? 0x828c8c : dark);
      pits.box(x-22.67, y+2.24, z0+3, .85, 4.62, .55, ivory);
      for (const Y of [5.96, 7.11, 8.16]) pits.box(x-25.35, y+Y, z0, .39, .063, 6.47, steel);
      pits.box(x-20.86, y+7.39, z0 + 3.16, .328, 4, .35, white);
    }
    numbers.quad([x-22.23,y+4,z+6.5],[x-22.23,y+4,z-6.5],[x-22.23,y+5,z-6.5],[x-22.23,y+5,z+6.5],0xffffff,i/4,0,(i+1)/4,1);
    // Tensile fabric bays, tall masts and guy wires along the paddock.
    const tent = (u, v) => [
      x - 19.42 - 19.7 * u,
      y + 9.38 + 1.66 * Math.sin(v * Math.PI) + 1.5 * Math.sin(Math.PI * u)
        + 2.69 * (1 - Math.sin(Math.PI*u)) * (1 - Math.abs(v * 2 - 1)) ** 2,
      z + (v - .5) * d,
    ];
    for (let u = 0; u < 6; u++) for (let v = 0; v < 10; v++) {
      canopy.quad(tent(u/6,v/10), tent((u+1)/6,v/10), tent((u+1)/6,(v+1)/10), tent(u/6,(v+1)/10), white);
    }
    const mast = [x-19.48, y+15.63, z];
    for (const end of [-1, 1]) {
      pits.beam([x-20.85, y+9.04, z+end*6.4], mast, .06, steel, 5);
      pits.beam([x-20.85, y+9.04, z+end*6.4], [x-20.75, y+6.02, z+end*6.4], .652, ivory, 6, .146);
    }
    pits.beam([x-24.62, y+9, z], mast, .148, white, 6, .091);
    if (i % 3 === 1 || i % 3 === -1) {
      pits.box(x-11.4,y+2.69,z,2.49,.122,6.31,dark);
      pits.box(x-11.4,y+2.51,z,2.5,.264,6.32,i%2 ? teal : 0x18568d);
      for (const t of [-2.92,2.92]) pits.box(x-11.62,y+1.2,z+t,.11,2.5,.11,steel);
    }
  }
  tar.flush(scene, mats.common);
  pits.flush(scene, mats.common, true);
  numbers.flush(scene, pitMat);
  canopy.flush(scene, mats.cloth, true);
  controlTower(scene, mats);
}

function grandstand(scene, mats, s, length, side, distance, covered, height) {
  const p = frameAt(s, distance * side);
  const stand = distanceDetail(group(scene, p.x, p.y, p.z), 655);
  stand.rotation.y = -p.yaw + (side < 0 ? Math.PI : 0);
  const structure = new Batch(), crowd = new Batch();
  const random = randomSequence(889 + s);
  const end = length / 2, back = 14.8;
  structure.box(7, .2, 0, 14.85, 7.6, length, 0x637176);
  structure.box(.07, 2.55, 0, 1.95, .38, length, ivory);
  structure.box(.18, 3.81, 0, .46, .72, length, 0xe4e1d7);
  structure.box(.19, 3.06, 0, .43, .69, length, 0x17323e);
  structure.box(.29, 4.35, 0, .112, .116, length, steel);
  structure.box(back, height * .5 + 3.54, 0, .3, height + 2, length, charcoal);
  structure.box(1.22, 3.41, 0, 2.25, 1.02, length, dark);
  structure.box(.43, 3.12, 0, .28, .47, length, 0x1d4d48);
  for (let h = 0; h < 4; h++) structure.box(.17, 4.34+h*.224, 0, .05, .04, length, steel);
  const sections = Math.round(length / 13);
  const width = length / sections;
  for (let j = 0; j < sections; j++) {
    const z = j * width - end;
    const x0 = .5, y0 = 4.19;
    for (let k = 0; k < 22; k++) {
      const x = x0 + k*(back-x0)/22, y = y0 + k*height/22;
      const u = random();
      structure.box(x+.295, y-.195, z+width*.5-.43, .704, .41, width-.847, k%4 ? 0x263e52 : 0x394857);
      crowd.quad([x+.21,y,z],[x+.21,y,z+width-.87],[x+.21,y+1.21,z+width-.87],[x+.21,y+1.21,z],
        covered ? 0xc4c7cd : 0xe7e7ea, u, 0, u+(width-.87)/19.8, 1);
    }
    structure.box(.44, 2.32, z, .64, 4.73, .54, steel);
    structure.beam([.34,4.98,z+width-.48],[back-.22,height+5.22,z+width-.48],.062,white);

    structure.quad([x0,y0,z+width-.88],[x0,y0,z+width],[back,y0+height,z+width],[back,y0+height,z+width-.88],steel);
    structure.beam([0, 4.21, z+width-.52], [14.54, height+4.63, z+width-.52], .062, white);
    for (let t = 0; t < 5; t++) structure.box(.29, 3.84, z+t*width/5, .091, 1.48, .075, white);
    if (covered) {
      const top = 8 + height;
      structure.box(14.19, top * .47, z, .25, top, .32, steel);
      structure.box(4.59, top - 1.92, z, .224, 4, .262, steel);
      structure.beam([14.6, top-2.45, z],[-3.55, top, z], .21, ivory);
      structure.beam([14.6, top-3.78, z],[-3.55, top-.73, z], .145, 0xd9d9ce);
      for (let u = 0; u < 14; u++) {
        const x = u * 1.3 - 3.55;
        structure.beam([x, top - (x+3.55)*.136 - (u%2?0:.94), z],[x+1.3,top - (x+4.85)*.136 - (u%2?.94:0), z], .082, steel);
      }
      if (j % 2 === 0) {
        structure.beam([-3.25,top-.71,z],[-3.25,top+3.71,z],.062,white,6);
        flagLine(stand, mats.flag, -3.25, top+2.54, z, 3.24, -.94);
      }
    }
    if (j % 3 === 1) {
      const f = panel(stand, mats.flag, .029, 3.6, z+width*.5, 3.66, 1.85, -Math.PI/2);
      f.receiveShadow = true;
    }
  }
  for (const t of [-end,end]) {
    structure.tri([0,4.04,t],[back,4.04,t],[back,4.3+height,t],steel);
    structure.beam([0,4.26,t],[back,4.46+height,t],.113,white);
  }
  if (covered) {
    const top = 8 + height;
    structure.quad([-3.72,top,-end],[-3.72,top,end],[15.63,top-2.57,end],[15.63,top-2.57,-end],ivory);
    structure.box(-3.63,top-.23,0,.32,.63,length,ivory);
    structure.box(-3.82,top-.31,0,.12,.26,length,0x145d61);
    for (let j = 0; j < 12; j++) {
      const x = j*1.65-3.58;
      structure.box(x,top - (x+3.5)*.132 - .167,0,.126,.18,length,steel);
    }
  }
  structure.flush(stand, mats.common, true);
  distanceDetail(crowd.flush(stand, mats.crowd), 436);
}

function brakeBoards(scene, mats) {
  const numbers = [150, 100, 50].map(n => lambert(0xffffff, { ...both, map: canvasTexture(256, 164, (c,w,h) => {
    c.fillStyle = '#f6f7ed'; c.fillRect(0,0,w,h);
    c.strokeStyle = '#1c242d'; c.lineWidth = 8; c.strokeRect(4,4,w-8,h-8);
    lettering(c, String(n), w/2, h/2, n === 50 ? 153 : 213, 124, '#12191f', false);
  }) }));
  const posts = new Batch();
  for (const [s, k] of [[281,1],[1352,1],[1960,-1],[2278,-1],[2687,-1],[3190,1]]) {
    for (let i = 0; i < 3; i++) {
      const d = s - 150 + 50 * i, road = frameAt(d);
      const p = frameAt(d, k * (road.width + 1.95));
      posts.box(p.x,p.y+.47,p.z,.13,.94,.13,steel);
      const face = panel(scene,numbers[i],p.x,p.y+1.19,p.z,1.72,1.08,-p.yaw);
      face.receiveShadow = true;
      distanceDetail(face, 220);
    }
  }
  posts.flush(scene,mats.common,true);
}

export function buildTrackside(scene) {
  const mats = {
    common: lambert(0xffffff, multi),
    cloth: lambert(0xffffff, { ...multi, emissive: 0x505050 }),
    flag: lambert(0xffffff, { map: canvasTexture(500, 350, flagArt), ...both }),
    crowd: lambert(0xffffff, { ...multi, map: spectatorsTexture(), alphaTest: .42 }),
  };
  barriers(scene, mats);
  pitBuilding(scene, mats);
  gantry(scene, mats, 30.45, 'INTERLAGOS', true);
  gantry(scene, mats, 1064, 'SÃO PAULO');
  gantry(scene, mats, 1811, 'INTERLAGOS');
  gantry(scene, mats, 3792, 'BRASIL');
  grandstand(scene, mats, 49, 142, 1, 16, true, 8.7);
  grandstand(scene, mats, 177, 101, 1, 18.6, true, 7.9);
  grandstand(scene, mats, -106, 151, 1, 17.6, true, 8.4);
  grandstand(scene, mats, -268, 118, 1, 21, false, 8);
  grandstand(scene, mats, 314, 99, 1, 47, false, 6.8);
  grandstand(scene, mats, 661, 150, 1, 53, false, 9.1);
  grandstand(scene, mats, 897, 155, 1, 35, false, 7.9);
  grandstand(scene, mats, 1167, 150, 1, 36, true, 9.4);
  grandstand(scene, mats, 1401, 128, 1, 53, false, 8.4);
  grandstand(scene, mats, 3295, 114, 1, 54, false, 7);
  grandstand(scene, mats, 3758, 179, 1, 34, false, 7.55);
  brakeBoards(scene, mats);
  return mats;
}
