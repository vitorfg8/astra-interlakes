import { angle, clamp } from './math.js';
import { el } from './hud.js';

// Inspection never alters the car simulation. Separate close views let the
// player compare both optical units at the same scale, including on touch.
const angles = {
  car:[.69,.176],
  bonnet:[Math.PI-.387,.689],
  bumper:[Math.PI-.289,.133],
  head:[Math.PI-.351,.109],
  tail:[.396,.109],
};

export function setupInspection(lights,redraw,action) {
  const view={full:false,part:'car',azimuth:0,pitch:0,zoom:1,width:0};
  const area=el('orbit-area'),drawer=el('drawer');
  const pointers=new Map();
  let pinch=0;
  function resize() {
    view.width=view.full?0:Math.min(drawer.offsetWidth,innerWidth-1);
    redraw();
  }
  function choose(part) {
    view.part=part;
    [view.azimuth,view.pitch]=angles[part];
    view.zoom=1;
    for(const b of document.querySelectorAll('[data-part]'))b.setAttribute('aria-pressed',b.dataset.part===part);
    redraw();
  }
  function rotate(x,y) {
    const body=view.part==='car';
    const centre=body||view.part==='tail'?0:Math.PI;
    const offset=angle(view.azimuth-centre+x);
    const panel=view.part==='bonnet'||view.part==='bumper';
    view.azimuth=centre+(body?offset:clamp(offset,panel?-1.25:-.78,panel?1.25:1.071));
    view.pitch=clamp(view.pitch+y,body||panel?-.045:-.45,body||panel?1.21:.57);
    redraw();
  }
  function zoom(scale) {
    view.zoom=clamp(view.zoom*scale,.7,view.part==='car'?2.24:2.78);
    redraw();
  }
  function open(on) {
    pointers.clear();
    view.full=on;
    drawer.hidden=on;
    el('inspection').hidden=!on;
    el('paused').classList.toggle('inspecting',on);
    lights.preview=on;
    lights.brake=lights.reverse=false;
    (on?el('studio-paints'):el('paint-place')).append(el('paints'));
    choose('car');
    resize();
    (on?el('studio-back'):el('view-model')).focus({preventScroll:true});
  }
  area.addEventListener('pointerdown',e=>{
    if(e.button!==0)return;
    area.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId,[e.clientX,e.clientY]);
    pinch=0;
  });
  area.addEventListener('lostpointercapture',e=>pointers.delete(e.pointerId));
  area.addEventListener('pointermove',e=>{
    const old=pointers.get(e.pointerId);
    if(!old)return;
    const x=e.clientX,y=e.clientY;
    pointers.set(e.pointerId,[x,y]);
    if(pointers.size===1) {
      const rate=view.part==='car'?5.4:2;
      rotate((x-old[0])*rate/area.clientWidth,(y-old[1])*1.68/innerHeight);
    } else {
      const [[ax,ay],[bx,by]]=[...pointers.values()];
      const d=Math.hypot(bx-ax,by-ay);
      if(pinch>5 && d>5)zoom(d/pinch);
      pinch=d;
    }
  });
  area.addEventListener('wheel',e=>{ e.preventDefault();zoom(Math.exp(-clamp(e.deltaY,-180,180)*.0014)); },{passive:false});
  area.addEventListener('dblclick',()=>view.full?choose(view.part):open(true));
  window.addEventListener('keydown',e=>{
    if(!view.full || e.ctrlKey || e.metaKey || e.altKey || e.target.tagName==='SELECT')return;
    const key=e.code;
    if(key==='ArrowLeft'||key==='ArrowRight')rotate(key==='ArrowLeft'?-.1:.1,0);
    else if(key==='ArrowUp'||key==='ArrowDown')rotate(0,key==='ArrowUp'?.05:-.05);
    else if(key==='Equal'||key==='NumpadAdd')zoom(1.096);
    else if(key==='Minus'||key==='NumpadSubtract')zoom(1/1.096);
    else if (key==='Home')choose(view.part);
    else return;
    e.preventDefault();
  });
  for(const button of document.querySelectorAll('[data-part]'))button.addEventListener('click',()=>choose(button.dataset.part));
  for(const b of document.querySelectorAll('[data-light]'))b.addEventListener('click',()=>{
    const name=b.dataset.light;
    if (name==='brake'||name==='reverse') {
      lights[name]=!lights[name];
      redraw();
    } else action(name);
  });
  el('lamp-mode').addEventListener('change',e=>{lights.select(+e.target.value);redraw();});
  el('studio-back').addEventListener('click',()=>open(false));
  el('view-model').addEventListener('click',()=>open(true));
  el('zoom-in').addEventListener('click',()=>zoom(1.17));
  el('zoom-out').addEventListener('click',()=>zoom(1/1.17));
  el('studio-reset').addEventListener('click',()=>choose(view.part));
  function status() {
    if(!view.full)return;
    el('lamp-mode').value=String(lights.level);
    for(const b of document.querySelectorAll('[data-light]')) {
      const name=b.dataset.light;
      b.setAttribute('aria-pressed',name==='hazard'?lights.signal===2:lights[name]);
    }
  }
  choose('car');
  return {view,open,resize,status,reset:()=>{choose('car');resize();}};
}

export function inspectionCamera(camera,body,view,centre) {
  const {part,azimuth:a,pitch:p,full,width,zoom}=view;
  const ca=Math.cos(a),sa=Math.sin(a),cp=Math.cos(p),sp=Math.sin(p);
  const aspect=Math.max(.34,(innerWidth-width)/innerHeight);
  const lens=part==='head'||part==='tail';
  const panel=part==='bonnet'||part==='bumper';
  const tangent=Math.tan((lens?24:panel?29:32)*Math.PI/360)*Math.max(1,(part==='car'?1.12:.73)/aspect);
  let distance;
  if(lens){
    const head=part==='head';
    centre.set(head?-.579:-.649,head?.65:.785,head?-2.091:1.862);
    distance=Math.max(head?1.1:1.54,(head?.397:.339)/aspect/tangent);
  }else if(panel){
    const hood=part==='bonnet';
    centre.set(0,hood?.846:.519,hood?-1.664:-2.113);
    distance=Math.max(hood?3.64:2.75,(hood?1.19:1.058)/aspect/tangent+.32);
  }else{
    centre.set(0,.757,-.137);
    const half=2.08*Math.abs(sa)+.842*Math.abs(ca);
    const deep=2.08*Math.abs(ca)+.842*Math.abs(sa);
    const horizontal=half/(tangent*aspect*(full?.867:.854))+Math.abs(1.879*Math.abs(ca)-.793*Math.abs(sa));
    const vertical=(.802*cp+sp*deep)/(tangent*(full?.612:.592));
    distance=Math.max(full?5.46:6.14,horizontal,vertical);
  }
  camera.position.set(-sa*cp,sp,ca*cp).multiplyScalar(distance).add(centre);
  body.localToWorld(camera.position);
  body.localToWorld(centre);
  camera.lookAt(centre);
  camera.near=.072;
  camera.fov=2*Math.atan(tangent/zoom)*180/Math.PI;
  const horizontalOffset=part==='car'?Math.sin(a*2)*Math.min(.072,(4.6/distance)**2*.107)*(innerWidth-width):0;
  camera.setViewOffset(innerWidth,innerHeight,width*.5+horizontalOffset,innerHeight*(full?.027:.073),innerWidth,innerHeight);
}
