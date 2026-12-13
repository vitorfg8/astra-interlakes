import * as THREE from 'three';
import { Batch, basic, canvasTexture, group, mesh } from './geometry.js';
import { frameAt } from './circuit.js';
import { clamp, randomSequence, smooth } from './math.js';

export function ghostCar(scene) {
  // The ghost uses a purpose-built silhouette and no small trim, interior,
  // mirrors or real-time shadows. It never participates in collision detection.
  const root = group(scene);
  root.name = 'SM_Astra_Ghost_LOD2';
  const shell = new Batch();
  const profiles = [
    [-2.21,.701,.747],[-2.05,.807,.78],[-1.86,.856,.848],[-1.05,.856,.971],
    [-.36,.855,1.375],[-.1,.856,1.437],[.69,.856,1.44],[.975,.855,1.381],
    [1.625,.856,1.071],[1.846,.767,1.029],[1.952,.71,.501],
  ];
  const ring = ([z,w,h]) => {
    const window = Math.min(h-.04,.967), top = h>1.2?.614:w-.078;
    return [[-w+.04,.22,z],[-w,window,z],[-top,h-.028,z],[0,h,z],
      [top,h-.028,z],[w,window,z],[w-.04,.22,z]];
  };
  for(let i=1; i<profiles.length;i++){
    const a=ring(profiles[i-1]), b=ring(profiles[i]);
    for(let j=0;j<a.length;j++) {
      const n=(j+1)%a.length;
      shell.quad(a[j],b[j],b[n],a[n],j===2||j===3?0xc0f4ff:0x65cce9);
    }
  }
  for (const profile of [profiles[0],profiles.at(-1)]) {
    const points=ring(profile);
    for (let j=1;j<points.length-1;j++)shell.tri(points[0],points[j],points[j+1],0xb0e2fe);
  }
  for(const z of [-1.307,1.307]) {
    shell.beam([-.855,.314,z],[.855,.314,z],.315,0x2982a3,18);
    for (const k of [-1,1]) shell.box(.84*k,.252,z,.036,.377,.487,0x327caa);
  }
  shell.box(0,1.114,1.791,1.54,.035,.155,0xbcf4ff);
  const mat = basic(0xffffff,{vertexColors:true,transparent:true,opacity:.38,side:THREE.DoubleSide,forceSinglePass:true});
  const model = shell.flush(root,mat,false,false);
  model.renderOrder=2;
  return (car, sample) => {
    root.visible=false;
    if (!sample) return;
    const d=Math.hypot(sample.x-car.x,sample.z-car.z);
    if(d<3.5 || d>290) return;
    const p=frameAt(sample.s);
    mat.opacity=.38*smooth(3.5,9,d)*(1-smooth(245,290,d));
    root.position.set(sample.x,p.y+p.bank*((sample.x-p.x)*p.rx+(sample.z-p.z)*p.rz)+.027,sample.z);
    root.rotation.set(Math.atan(p.grade),-sample.yaw,Math.atan(p.bank),'YXZ');
    root.visible=true;
  };
}

export function tyreTraces(scene) {
  const capacity=560, geo=new THREE.BufferGeometry();
  const positions=new THREE.BufferAttribute(new Float32Array(capacity*18),3).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position',positions);
  const skid=mesh(scene,geo,basic(0x16151a,{side:THREE.DoubleSide,transparent:true,opacity:.39,
    depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}));
  skid.frustumCulled=false;
  geo.setDrawRange(0,0);
  const random=randomSequence(29);
  const puffs=[];
  const smokeMap=canvasTexture(96,96,(c,w,h)=>{
    const gradient=c.createRadialGradient(48,48,2,48,48,48);
    gradient.addColorStop(0,'rgba(255,255,255,.78)');gradient.addColorStop(.5,'rgba(255,255,255,.36)');gradient.addColorStop(1,'#fff0');
    c.fillStyle=gradient;c.fillRect(0,0,w,h);
  });
  for(let i=0;i<22;i++){
    const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:smokeMap,transparent:true,depthWrite:false}));
    sprite.visible=false;
    scene.add(sprite);
    puffs.push({sprite,life:0});
  }
  let last=null, cursor=0, count=0, puff=0, cool=0;
  function emit(car,dirt) {
    const p=puffs[puff], side=puff%2 ? .72 : -.72;
    puff=(puff+1)%puffs.length;
    const obj=p.sprite;
    p.life=1;
    p.strength=dirt>.1?.54:.29;
    obj.visible=true;
    obj.material.color.setHex(dirt>.1?0xceb995:0xf5f3ec);
    obj.position.set(car.x+Math.cos(car.yaw)*side-Math.sin(car.yaw)*1.32,car.road.y+.21,
      car.z+Math.sin(car.yaw)*side+Math.cos(car.yaw)*1.32);
    obj.material.rotation=random()*Math.PI;
  }
  return {
    clear() {
      count=cursor=0;
      last=null;
      geo.setDrawRange(0,0);
      for(const puff of puffs){puff.life=0;puff.sprite.visible=false;}
    },
    update(car,dt) {
      const smoke=car.handbrake>.65 || car.slip>.69;
      const dirt=car.dirt>.32;
      cool-=dt;
      if ((smoke||dirt) && car.speed>5 && cool<=0){emit(car,car.dirt);cool=.04;}
      for(const p of puffs) {
        if (p.life<=0) continue;
        p.life-=dt*1.52;
        const sprite=p.sprite;
        sprite.visible=p.life>0;
        sprite.material.opacity=clamp(p.life)*p.strength;
        sprite.position.y+=dt*.59;
        sprite.scale.setScalar(.5+1.6*(1-p.life));
      }
      if(!smoke || dirt || car.speed < 4) {last=null;return;}
      if(last && (car.x-last.x)**2+(car.z-last.z)**2<.088)return;
      const pts=[];
      for (const side of [-1,1]) for (const offset of [-.088,.088]){
        const x=.746*side+offset;
        pts.push([car.x+x*Math.cos(car.yaw)-1.307*Math.sin(car.yaw),
          car.road.y-1.307*car.road.grade+car.road.bank*x+.035,
          car.z+x*Math.sin(car.yaw)+1.307*Math.cos(car.yaw)]);
      }
      if (last && (car.x-last.x)**2+(car.z-last.z)**2<14) {
        for(const k of [0,2]){
          const p=last.pts;
          const vertices=[p[k],p[k+1],pts[k],p[k+1],pts[k+1],pts[k]];
          for(let j=0;j<6;j++) positions.setXYZ(cursor*6+j,...vertices[j]);
          cursor=(cursor+1)%capacity;count=Math.min(capacity,count+1);
        }
        positions.needsUpdate=true;
        geo.setDrawRange(0,count*6);
      }
      last={pts,x:car.x,z:car.z};
    },
  };
}
