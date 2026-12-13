import * as THREE from 'three';
import { makeEmblem } from './trim.js';
import { basic, box, canvasTexture, group, lambert, lineTube, mesh, panel, standard, surface } from './geometry.js';
import { TAU, clamp, lerp } from './math.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

function dialMap(label, count, step, redline) {
  return canvasTexture(512,512,(ctx,w,h)=>{
    const bg = ctx.createRadialGradient(256,256,32,256,256,255);
    bg.addColorStop(0,'#262830');bg.addColorStop(.82,'#13171c');bg.addColorStop(.95,'#08090b');bg.addColorStop(1,'#494847');
    ctx.fillStyle = bg;ctx.fillRect(0,0,w,h);
    ctx.translate(256,256);
    ctx.textAlign='center';ctx.textBaseline='middle';
    for(let i=0;i<=count*4;i++){
      const a = (-2.25+4.5*i/(count*4));
      ctx.save();ctx.rotate(a);
      const major = i%4===0;
      ctx.fillStyle = i>=redline*4?'#fa5b38':'#fcf4e4';
      ctx.fillRect(major?-4:-2,-233,major?8:4,major?27:15);
      ctx.restore();
      if(major) {
        ctx.font='600 32px Inter,Arial'; ctx.fillStyle=i>=redline*4?'#fa6539':'#f7f1e4';
        ctx.fillText(i/4*step,Math.sin(a)*174,-Math.cos(a)*174);
      }
    }
    ctx.font='700 25px Inter,Arial';ctx.fillStyle='#efe8dd';ctx.fillText(label,0,78);
    ctx.fillStyle='#ea8515';ctx.fillRect(-67,117,134,41);
    ctx.font='700 30px monospace';ctx.fillStyle='#5a280b';ctx.fillText(step===1?' 92 °C':'042309',0,138);
  });
}

function makeDial(parent, x, label, count, step, red) {
  const dial=group(parent,x,-.188,-.614);
  dial.rotation.x=-.14;
  mesh(dial,new THREE.CircleGeometry(.074,44),basic(0xffffff,{map:dialMap(label,count,step,red)}));
  const needle=group(dial);
  box(needle,basic(0xff582b),0,.026,.003,.0026,.073,.002);
  mesh(dial,new THREE.CircleGeometry(.011,20),basic(0x25262b),0,0,.005);
  mesh(dial,new THREE.TorusGeometry(.075,.003,6,44),standard(0x757b82,{metalness:.33,roughness:.42}));
  return value => {needle.rotation.z=2.25-4.5*clamp(value/(count*step));};
}

const rounded = (parent,m,x,y,z,w,h,d,r) => mesh(parent,new RoundedBoxGeometry(w,h,d,3,r),m,x,y,z);

export function cockpit(camera, finishes) {
  const root = group(camera);
  root.name='SM_Astra_Interior';
  const dash = lambert(0x434548,{emissive:0x191a1e});
  const black = lambert(0x121416);
  const surround = lambert(0x555354);
  const satin = standard(0x666768,{metalness:.18,roughness:.56});
  const leather = standard(0x363638, {roughness:.7,emissive:0x19191c});
  const vent = basic(0x121417);
  // The A pillars and dashboard are in the driver's frame, with the centre
  // console to the right. The animated dials use the same telemetry as the HUD.
  const dashboard = group(root);
  rounded(dashboard,dash,.273,-.471,-.846,1.86,.454,.404,.064);
  rounded(dashboard,black,.266,-.386,-.77,1.79,.264,.192,.077);
  rounded(dashboard,dash,.262,-.392,-.679,1.88,.219,.134,.045);
  rounded(dashboard,black,0,-.244,-.691,.448,.232,.032,.072);
  const cover=mesh(dashboard,surface(6,36,(u,v)=>{
    const a=u*Math.PI;
    return [.247*Math.cos(a),-.266+Math.sin(a)*.171-.079*v,-.578-v*.312];
  }),lambert(0x24272b,{side:THREE.DoubleSide}));
  cover.receiveShadow=true;
  const arc=Array.from({length:22},(_,i)=>[.247*Math.cos(i*Math.PI/21),-.266+Math.sin(i*Math.PI/21)*.171,-.578]);
  lineTube(dashboard,arc,.011,dash);
  rounded(dashboard,black,0,-.218,-.658,.405,.212,.04,.06);
  const speed=makeDial(dashboard,.083,'km/h',12,20,14);
  const rpm=makeDial(dashboard,-.083,'× 1000',7,1,6);
  const consoleBox=group(dashboard,.385,-.297,-.798);
  consoleBox.rotation.y=-.105;
  rounded(consoleBox,surround,0,0,0,.264,.281,.166,.034);
  rounded(consoleBox,dash,0,.111,-.035,.245,.114,.141,.034);
  rounded(consoleBox,black,0,.116,.079,.206,.063,.039,.012);
  const display=canvasTexture(512,112,(ctx,w,h)=>{
    ctx.fillStyle='#312317';ctx.fillRect(0,0,w,h);
    ctx.fillStyle='#ffb141';ctx.font='600 47px monospace';
    ctx.fillText('14:09    26°C',35,49);ctx.font='500 32px monospace';ctx.fillText('   INTERLAGOS',70,88);
  });
  panel(consoleBox,basic(0xffffff,{map:display}),0,.116,.100,.19,.042);
  for(const x of [-.063,.063]) {
    rounded(consoleBox,black,x,.032,.083,.105,.078,.03,.011);
    for(let i=0;i<6;i++) box(consoleBox,satin,x,.004+i*.011,.098,.088,.0034,.008);
  }
  box(consoleBox,basic(0x91291c),0,.038,.1,.018,.03,.012);
  box(consoleBox,vent,0,-.051,.082,.218,.062,.014);
  for(let i=0;i<3;i++) {
    const x=(i-1)*.077;
    mesh(consoleBox,new THREE.CircleGeometry(.027,22),black,x,-.112,.089);
    mesh(consoleBox,new THREE.CircleGeometry(.02,22),satin,x,-.112,.091);
    box(consoleBox,vent,x,-.103,.094,.003,.014,.002);
  }
  for(const k of [-1,1]) {
    const x = k === -1 ? -.501 : .944;
    lineTube(root,[[x*.805,-.316,-.36],[x,-.11,-.598],[x*.965,.20,-.468],[x*.83,.383,-.344]],.058,dash,false,10);
    lineTube(root,[[x*.804,-.316,-.365],[x*1.065,-.12,-.594],[x*1.048,.25,-.439],[x*.88,.38,-.35]],.053,black);
  }
  const hub=group(root,0,-.252,-.481);
  hub.rotation.x=-.20;
  const wheel=group(hub);
  mesh(wheel,new THREE.TorusGeometry(.187,.0165,13,72),leather);
  mesh(wheel,new THREE.TorusGeometry(.185,.01775,9,72),black,0,0,-.004);
  for (const k of [-1,1]) {
    lineTube(wheel, [[k*.177,.048,0],[k*.122,.035,.002],[k*.034,-.006,.003]],.025,leather,false,11);
    lineTube(wheel, [[k*.185,.005,0],[k*.177,.056,-.001],[k*.131,.13,0]],.019,leather,false,10);
  }
  lineTube(wheel, [[0,-.07,0],[0,-.105,.001],[0,-.179,.002]],.024,leather,false,10);
  rounded(wheel,leather,0,0,.009,.172,.126,.077,.041);
  rounded(wheel,leather,0,-.041,.001,.118,.11,.064,.031);
  makeEmblem(wheel,finishes,.025,0,.006,.048);
  // The mirror is a small rear-camera render target updated separately.
  const mirror = group(root,.299,.184,-.641);
  mirror.rotation.y=-.095;
  rounded(mirror,leather,0,0,0,.277,.086,.031,.014);
  lineTube(mirror,[[0,.015,-.01],[.019,.088,-.076],[.02,.147,-.123]],.014,black);
  const reflection = new THREE.WebGLRenderTarget(480,136, { depthBuffer:true });
  reflection.texture.repeat.x=-1;
  reflection.texture.offset.x=1;
  panel(mirror,basic(0xdadee3,{map:reflection.texture,toneMapped:false}),0,0,.016,.255,.066);
  const rearCamera = new THREE.PerspectiveCamera(23,480/136,.25,415);
  let last=-1;
  return {
    root,
    update(car) {
      speed(car.kmh);
      rpm(car.rpm/1000);
      wheel.rotation.z=clamp(-car.steer * 12.7,-6.4,6.4);
      root.position.x=car.ay*.0012;
      root.position.y=-car.ax*.001;
    },
    renderMirror(renderer,scene,car,seconds,lightMode) {
      if (seconds-last < (lightMode ? .12 : .061)) return;
      last=seconds;
      const yaw=car.yaw, road=car.road;
      rearCamera.position.set(car.x-Math.sin(yaw)*1.95,road.y+1.31,car.z+Math.cos(yaw)*1.95);
      rearCamera.rotation.set(-.07-road.grade, Math.PI-yaw, 0,'YXZ');
      root.visible=false;
      const old = renderer.getRenderTarget();
      renderer.setRenderTarget(reflection);
      renderer.render(scene,rearCamera);
      renderer.setRenderTarget(old);
      root.visible=true;
    },
  };
}
