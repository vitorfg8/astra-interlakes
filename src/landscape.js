import * as THREE from 'three';
import { frameAt, route, LENGTH } from './circuit.js';
import { Batch, canvasTexture, lambert } from './geometry.js';
import { terrainHeight } from './road.js';
import { clamp, lerp, randomSequence, TAU } from './math.js';

const double = { side: THREE.DoubleSide, vertexColors: true };
function leafTexture(seed, narrow) {
  // Irregular branching and overlapping crowns give the distant treeline
  // a fine silhouette without thousands of individual leaf meshes per tree.
  return canvasTexture(768, 768, (c, w, h) => {
    const rnd = randomSequence(seed);
    c.translate(w*.5,h);
    c.scale(.68,.876);
    c.translate(-w*.5,-h);
    const tips = [];
    function branch(x, y, heading, length, radius, depth) {
      const tx = x + Math.sin(heading) * length * (narrow ? .78 : 1.34), ty = y - Math.cos(heading) * length;
      c.lineCap = 'round';
      c.lineWidth = radius;
      c.strokeStyle = depth > 2 ? '#4c4434' : '#4f5930';
      c.beginPath();c.moveTo(x, y); c.lineTo(tx, ty); c.stroke();
      c.strokeStyle = '#8b7e5d'; c.lineWidth = radius*.22;
      c.beginPath();c.moveTo(x-radius*.24,y);c.lineTo(tx-radius*.2,ty);c.stroke();
      if (depth) {
        for (let j = -1; j <= 1; j++) {
          const a = clamp(heading * .89 + (rnd()-.5) * .58 + j*(.38 + rnd()*.52), -1.62, 1.62);
          branch(tx, ty, a, length*(.54+rnd()*.28), radius*.58, depth - 1);
        }
      } else tips.push([tx,ty,rnd()]);
    }
    branch(w*.5, h, 0, narrow ? 232 : 201, 31, 5);
    const leaves = ['#132a1e','#1c3622','#274525','#325926','#526d30','#6e8539','#829944','#a2ae54'];
    tips.sort((a,b) => b[1]-a[1]);
    for (const [x, y, tone] of tips) {
      const radius = 22 + rnd()*32;
      const light = 1.1+(1-y/h)*2.85+tone*1.34-x/w;
      c.fillStyle = leaves[Math.floor(clamp(light-1.7,0,6))];
      c.beginPath(); c.arc(x, y, radius*.89, 0, TAU); c.fill();
      for (let i=0; i<154; i++) {
        const a = rnd()*TAU, r = radius * Math.sqrt(rnd())*1.32;
        const dx = r*Math.cos(a), dy = r*Math.sin(a);
        c.fillStyle = leaves[Math.floor(clamp(light + (rnd()-.65)*3.8 - dy/radius*1.48,0,7))];
        c.beginPath(); c.ellipse(x+dx, y+dy, 1.6+rnd()*7, 1+rnd()*4, a, 0, TAU); c.fill();
      }
    }
  });
}

function forest(scene) {
  const rnd = randomSequence(10852);
  const materials = [149, 237, 208].map((key, j) => lambert(0xffffff, {
    ...double, map: leafTexture(key, j === 1), alphaTest: .45, emissive: 0x0c170e,
  }));
  const batches = materials.map(() => new Batch());
  function tree(x, y, z, size, variant) {
    const h = size, r = size * (.625 + rnd() * .22);
    const tint = new THREE.Color().setHSL(.18 + rnd()*.068, rnd()*.28, .62 + .35*rnd());
    const angle = rnd()*Math.PI;
    for (let i = 0; i < 2; i++) {
      const a = angle + Math.PI*.5*i;
      const dx = r * Math.cos(a), dz = r * Math.sin(a);
      batches[variant].quad([x-dx,y,z-dz],[x+dx,y,z+dz],[x+dx,y+h,z+dz],[x-dx,y+h,z-dz], tint);
    }
  }
  for (let i = 0; i < 2450; i++) {
    const x = -1030 + rnd()*1490, z = -650 + rnd()*1640;
    let radius2 = Infinity;
    for (let k=0; k<LENGTH; k+=10) {
      const p = route[k];
      radius2 = Math.min(radius2,(p.x-x)**2 + (p.z-z)**2);
    }
    const d = Math.sqrt(radius2);
    if (d < 48 || d > 345 || (d < 82 && z < 372 && z > -273 && x > -82 && x < 70)) continue;
    if (d < 90 && Math.sin(z*.04 + x*.06) < .1) continue;
    const h = 9 + rnd() * (d>110 ? 22 : 12);
    tree(x, terrainHeight(x,z) - 1.91, z, h, Math.floor(rnd()*3));
  }
  for (const [start, end, side, offset] of [[205,466,1,22],[528,735,1,37],[1290,1530,1,36],[1680,1840,-1,26],[3260,3500,1,29],[3640,3900,1,47]]) {
    for (let s=start; s<end; s += 4+rnd()*7) {
      const p = frameAt(s);
      const q = frameAt(s, side * ((side > 0 ? p.right : p.left) + offset + rnd()*19));
      tree(q.x, terrainHeight(q.x,q.z) - 1.5, q.z, 11+rnd()*17, Math.floor(rnd()*3));
    }
  }
  batches.forEach((b, i) => b.flush(scene, materials[i], true, false));
}

function urbanBackdrop(scene) {
  const rnd = randomSequence(4108);
  const material = lambert(0xffffff, {
    ...double, map: canvasTexture(256, 256, (c, w, h) => {
      c.fillStyle = '#eae9e7'; c.fillRect(0,0,w,h);
      for (let i=0;i<6;i++) for(let j=0;j<8;j++) {
        const x=i*42+10, y=j*32+5;
        c.fillStyle = '#b8b5b2'; c.fillRect(x-4,y-3,32,24);
        c.fillStyle = ['#344c5b','#809fa9','#909eac','#e1d5af','#698191'][Math.floor(rnd()*5)];
        c.fillRect(x,y,24,17);
        c.fillStyle = '#d0d2c9'; c.fillRect(x+11,y,2,17);
      }
      c.fillStyle = '#575d6444';
      c.fillRect(84,0,9,h);c.fillRect(168,0,9,h);
    }, true),
  });
  const city = new Batch(), roofs = new Batch();
  const colors = [0xdad8c9,0xeae6da,0xd7c5b3,0xe0c4aa,0xc3cbd2,0x9caab0,0xb0b4b0,0xf8f5e7];
  const building = (x,z,w,d,h) => {
    for (let k = 0; k < LENGTH; k += 16) {
      if ((route[k].x - x) ** 2 + (route[k].z - z) ** 2 < 245 ** 2) return;
    }
    const y = terrainHeight(x,z)-13, top = y+h;
    const shade = colors[Math.floor(rnd()*colors.length)];
    const sides = [[x-w,z+d],[x+w,z+d],[x+w,z-d],[x-w,z-d]];
    for (let k=0;k<4;k++) {
      const [x1,z1]=sides[k], [x2,z2]=sides[(k+1)%4];
      city.quad([x1,y,z1],[x2,y,z2],[x2,top,z2],[x1,top,z1],shade,0,0,1,Math.round(h/26));
    }
    roofs.box(x, top, z, w*2.03,1.5,d*2.03,shade);
    roofs.box(x+w*.22,top+2.48,z,w*.87,5,d*.82,shade);
    if (rnd()>.64) roofs.box(x-w*.5,top+5,z,.37,11,.37,0x4d5e67);
  };
  for (let j=0; j<354; j++) {
    const angle = rnd()*TAU;
    const radius = 1.13 + .66*rnd();
    const x = -335 + Math.cos(angle)*556*radius;
    const z = 153 + Math.sin(angle)*648*radius;
    const tall = rnd()>.4;
    building(x, z, 5+rnd()*12, 6+rnd()*10, (tall ? 32 : 18) + rnd()**2 * (tall ? 63 : 29));
  }
  for (let i=0;i<22;i++) {
    building(-258+505*rnd(),-609-169*rnd(),7+rnd()*9,9+rnd()*8,45+rnd()*60);
  }
  city.flush(scene,material,false,false);
  roofs.flush(scene,lambert(0xffffff, double),false,false);
}

function infrastructure(scene, common) {
  const poles = new Batch();
  for (let s=60; s<LENGTH; s+=112) {
    const k = s%3 ? 1 : -1;
    const p = frameAt(s);
    const { x,y,z } = frameAt(s, k*((k>0?p.right:p.left)+(s<213||s>4020?26:5)));
    poles.beam([x,y-3,z],[x,y+20.5,z],.23,0x485660,7,.102);
    poles.box(x,y+20,z,4,1.68,.27,0x3d4649,p.yaw);
    for(let a = -2;a<=2;a++) for(let b=0;b<2;b++) {
      const dx = p.rx*a*.741 - k * p.rz*.21, dz = p.rz*a*.741 + k * p.rx*.21;
      poles.box(x+dx,y+19.65+b*.745,z+dz,.644,.56,.25,0xf3edda,p.yaw);
    }
  }
  for (const [s,offset,h] of [[218,45,50],[1200,81,47],[2040,58,52],[3055,70,55],[-195,53,41]]) {
    const {x,y,z}=frameAt(s,offset);
    for (let j=0;j<14;j++) {
      const y1=y-4+j*h/14,y2=y-4+(j+1)*h/14;
      const a=lerp(1.76,.24,j/14),b=lerp(1.76,.24,(j+1)/14);
      const color= j%4 < 2 ? 0xedebe2 : 0xb74a35;
      for (const k of [-1,1]) for (const l of [-1,1]) {
        poles.beam([x+a*k,y1,z+a*l],[x+b*k,y2,z+b*l],.105,color);
        poles.beam([x+a*k,y1,z+a*l],[x-b*k,y2,z+b*l],.062,color);
        poles.beam([x+a*k,y1,z+a*l],[x+b*k,y2,z-b*l],.059,color);
      }
      if(j>9) poles.box(x-.73,y2,z,.6,1.84,.64,0xeceeee);
    }
    poles.box(x,y+h-2,z,.165,10,.165,0x594944);
  }
  poles.flush(scene,common,true);
}

export function landscape(scene, mats) {
  urbanBackdrop(scene);
  forest(scene);
  infrastructure(scene, mats.common);
}
