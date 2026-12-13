import * as THREE from 'three';
import { angle, clamp, damp, smooth } from './math.js';
import { V, group } from './geometry.js';
import { lighting } from './lighting.js';
import { createTerrain, createTrack, createGuide, loadSurfaces } from './road.js';
import { buildTrackside } from './trackside.js';
import { landscape } from './landscape.js';
import { staticScenery } from './detail.js';
import { createAstra } from './astra.js';
import { cockpit } from './cockpit.js';
import { inspectionCamera } from './inspection.js';
import { ghostCar, tyreTraces } from './effects.js';

export const CAMERAS = ['Externa', 'Cockpit', 'Capô', 'Externa distante'];

function cameraRig(camera) {
  let yaw=0, horizon=0, bounce=0;
  const target=V();
  return (car, mode, input, orbit, paused, dt, snap, time, body) => {
    if(paused) {
      inspectionCamera(camera,body,orbit.view,target);
      return;
    }
    if(camera.view?.enabled) {
      camera.near=.072;
      camera.clearViewOffset();
    }
    const {road, speed} = car;
    const rear = input.rear && !paused;
    const tall = camera.aspect < 1;
    const speedZoom = smooth(4,58,speed);
    const x=car.x, y=road.y, z=car.z, a=car.yaw;
    const facing = a - road.yaw;
    const grade = Math.atan(road.grade*Math.cos(facing)+road.bank*Math.sin(facing));
    if (snap) {
      yaw = a;
      horizon = grade;
      bounce = 0;
    }
    yaw=angle(yaw+angle(a-yaw)*(1-Math.exp(-13*dt)));
    horizon=damp(horizon,grade,10,dt);
    bounce=damp(bounce,car.impact*.09+car.bob,25,dt);
    if (orbit.pointer===null) {
      orbit.yaw=damp(angle(orbit.yaw),0,9,dt);
      orbit.elevation=damp(orbit.elevation,0,9,dt);
    }
    let fov=52;
    if (!rear && (mode===1 || mode===2)) {
      const inside=mode===1;
      const lateral=inside?-.348:0;
      const forward=inside?.015:1.19;
      const height=(inside?1.237:1.093)+forward*grade;
      camera.position.set(x+lateral*Math.cos(a)+forward*Math.sin(a),y+height+bounce*.42,z+lateral*Math.sin(a)-forward*Math.cos(a));
      const pitch=(inside?-.042:-.073)+grade+car.pitch*.52;
      camera.rotation.set(pitch,-a,road.bank*.48+car.roll*.28,'YXZ');
      fov=(inside?64:61)+speedZoom*4;
    } else {
      const far=mode===3 && !rear;
      const phi=yaw+(rear?Math.PI:orbit.yaw);
      const distance=(far?8.92:6.49)+(tall?1.34:0);
      const level = horizon*Math.cos(phi-a);
      const height=(far?3.65:2.386)+orbit.elevation - level*distance + bounce*.6;
      const dx=-Math.sin(phi)*distance, dz=Math.cos(phi)*distance;
      const side=dx*road.rx+dz*road.rz;
      const margin=side>0?road.right-road.offset:road.left+road.offset;
      const avoid=clamp((Math.abs(side)+.75-margin)/Math.max(.05,Math.abs(side)));
      camera.position.set(x+dx,y+height+avoid*6.3,z+dz);
      target.set(x+Math.sin(phi)*3,y+(far?1.36:1.102)+level*3 + Math.sin(time*53)*bounce*.29,z-Math.cos(phi)*3);
      camera.lookAt(target);
      camera.rotateZ(car.roll*.115 + road.bank*.18);
      fov=(far?55.5:52)+speedZoom*6.8;
    }
    if(tall && !paused) fov+=clamp(1-camera.aspect)*24;
    if(camera.fov!==fov) { camera.fov=fov; camera.updateProjectionMatrix(); }
  };
}

function resolutionController(renderer,camera) {
  const gpu = renderer.getContext();
  const debug = gpu.getExtension('WEBGL_debug_renderer_info');
  const software = debug && /SwiftShader|llvmpipe|software/i.test(gpu.getParameter(debug.UNMASKED_RENDERER_WEBGL));
  let factor = 1, quality='auto', lightMode=false, sample=0, duration=0, fast=0;
  function resize(option=quality) {
    if (quality!==option) {factor=1;fast=duration=sample=0;}
    quality=option;
    lightMode=quality==='low' || (quality==='auto' && (factor<.73 || software));
    const budget=(quality==='high'?4.14:quality==='low'?1.05:2.56)*1e6;
    const ratio=Math.min(devicePixelRatio||1,quality==='high'?2:1.5,Math.sqrt(budget/(innerWidth*innerHeight)));
    renderer.setPixelRatio(Math.max(.45,ratio*factor));
    renderer.setSize(innerWidth,innerHeight,false);
    camera.aspect=innerWidth/innerHeight;
    camera.updateProjectionMatrix();
  }
  function sampleTime(dt) {
    if(quality!=='auto' || dt<=0) return;
    duration+=dt; sample++;
    if (duration<1.3 || sample<6) return;
    const fps=sample/duration;
    const before=factor;
    if (fps<43) {
      factor=Math.max(.55,factor-(fps<28?.2:.09));
      fast=0;
    } else if(fps>56) {
      if(++fast>=4) {factor=Math.min(1,factor+.07);fast=0;}
    } else fast=0;
    duration=sample=0;
    if(factor!==before) resize();
  }
  return { resize, sampleTime, get light(){return lightMode;}, software };
}

export async function createWorld(canvas, car, options, progress) {
  const renderer=new THREE.WebGLRenderer({ canvas, antialias:true, alpha:false, powerPreference:'high-performance' });
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1;
  const scene=new THREE.Scene();
  const camera=new THREE.PerspectiveCamera(52,innerWidth/innerHeight,.072,1500);
  const quality=resolutionController(renderer,camera);
  quality.resize(options.quality);
  const rig=cameraRig(camera);
  const environment=group(scene);
  const light=lighting(scene,renderer);
  const surfaces=await loadSurfaces();
  await progress(.36,'Montando o circuito…');
  createTrack(environment,surfaces);
  createTerrain(environment,surfaces);
  const materials=buildTrackside(environment);
  landscape(environment,materials);
  const detail=staticScenery(environment);
  await progress(.66,'Preparando a iluminação…');
  light.update(car);
  camera.position.set(car.x,car.road.y+2.4,car.z+6.5);
  detail(camera);
  const target=new THREE.WebGLCubeRenderTarget(quality.light ? 128 : 256,{
    minFilter:THREE.LinearMipmapLinearFilter,generateMipmaps:true,
  });
  const probe=new THREE.CubeCamera(.18,410,target);
  probe.position.set(car.x,car.road.y+1,car.z);
  probe.update(renderer,scene);
  const astra=createAstra(scene);
  astra.finish(options.paint);
  astra.reflections(target.texture);
  const cabin=cockpit(camera,astra.materials);
  scene.add(camera);
  const guide=createGuide(scene), ghost=ghostCar(scene), effects=tyreTraces(scene);
  await progress(.87,'Ajustando os espelhos…');
  if (renderer.extensions.has('KHR_parallel_shader_compile')) await renderer.compileAsync(scene,camera);
  else renderer.compile(scene,camera);
  let snap=true, lastShadow=-100;
  // Spread the four horizontal reflection faces over moving frames. Sky and
  // road already occupy the vertical faces. No per-frame PMREM or extra shadow.
  const faces=[0,1,4,5];
  const lastProbe=probe.position.clone();
  let face=0, lastReflection=-1;
  function reflect(car,seconds,paused) {
    const x=car.x, z=car.z;
    const travel=(lastProbe.x-x)**2+(lastProbe.z-z)**2;
    if (travel < 1.1 || (!paused && seconds-lastReflection<.032)) return;
    astra.root.visible=false;
    probe.position.set(x,car.road.y+1,z);
    probe.updateMatrixWorld();
    const count = paused || travel > 1600 ? 4 : 1;
    for(let i=0;i<count;i++) {
      const id=faces[face];
      target.texture.generateMipmaps=i===count-1;
      renderer.setRenderTarget(target,id);
      renderer.render(scene,probe.children[id]);
      face=(face+1)%4;
    }
    if(!face || count===4)lastProbe.copy(probe.position);
    renderer.setRenderTarget(null);
    lastReflection=seconds;
    astra.root.visible=true;
  }
  function draw(car, watch, controls, paused, dt, seconds) {
    const lightMode=quality.light;
    const input=controls.state;
    const mode=options.camera;
    const inside=mode===1 && !input.rear && !paused;
    astra.update(car,controls.lights);
    rig(car,mode,input,controls.orbit,paused,dt,snap,seconds,astra.body);
    detail(camera,lightMode);
    light.update(car);
    astra.root.visible=!inside;
    cabin.root.visible=inside;
    if(!paused) effects.update(car,dt);
    guide(car,options.line&&!paused);
    ghost(car,options.ghost && watch.active && !paused ? watch.ghostAt(watch.elapsed) : null);
    if(inside) {
      cabin.update(car);
      cabin.renderMirror(renderer,scene,car,seconds,lightMode);
    } else if (!lightMode || paused) reflect(car,seconds,paused);
    if (snap || !lightMode || seconds-lastShadow>.068) {
      renderer.shadowMap.needsUpdate=true;
      lastShadow=seconds;
    }
    renderer.render(scene,camera);
    snap=false;
  }
  return {
    draw, renderer, scene, camera, astra,
    resize(){quality.resize(options.quality);snap=true;},
    reset(){snap=true;effects.clear();},
    snap(){snap=true;},
    sampleTime:quality.sampleTime,
  };
}
