import './ui.css';
import { Car, STEP } from './physics.js';
import { Stopwatch } from './timing.js';
import { Controls } from './controls.js';
import { EngineAudio } from './audio.js';
import { VehicleLights, LIGHT_LEVELS } from './vehicle-lights.js';
import { setupInspection } from './inspection.js';
import { createWorld, CAMERAS } from './world.js';
import { PAINTS } from './astra.js';
import { createHUD, el } from './hud.js';
import { clamp } from './math.js';

const STORAGE_KEY = 'interlagos.astra.prefs.v1';
const startSettings = { paint:0, quality:'auto', line:false, ghost:true, camera:0, manual:false, muted:false, volume:42 };
let storage=null;
try { storage=window.localStorage; } catch { /* Offline and private storage can be disabled. */ }
const options={...startSettings};
try {
  const stored=JSON.parse(storage?.getItem(STORAGE_KEY));
  if(stored) for (const key of Object.keys(options)) {
    if(typeof options[key]===typeof stored[key]) options[key]=stored[key];
  }
} catch { /* Defaults cover missing or invalid preferences. */ }
if(!['auto','low','high'].includes(options.quality)) options.quality='auto';
if(!PAINTS[options.paint]) options.paint=0;
if(!CAMERAS[options.camera]) options.camera=0;
options.volume=clamp(options.volume,0,100);
function save() {
  try { storage?.setItem(STORAGE_KEY,JSON.stringify(options)); } catch { /* Settings remain available until reload. */ }
}

const progress = (value,label) => {
  el('load-line').style.setProperty('--progress',value);
  el('load-text').textContent=label;
  return new Promise(resolve=>requestAnimationFrame(()=>resolve()));
};

async function run() {
  await Promise.all([document.fonts.load('800 24px Inter'),document.fonts.load('italic 800 56px Barlow'),document.fonts.load('600 24px Barlow')]).catch(()=>{});
  await progress(.16,'Preparando o Astra 2009…');
  const car=new Car();
  car.manual=options.manual;
  const hud=createHUD();
  const watch=new Stopwatch(storage,hud.notify);
  const sound=new EngineAudio();
  const world=await createWorld(el('view'),car,options,progress);
  let paused=false,dirty=true,accumulator=0,previous=0,menu='settings';
  let restartDelay;
  const controls = new Controls(action,()=>sound.unlock());
  const lights=controls.lights=new VehicleLights();
  const inspection=setupInspection(lights,()=>{dirty=true;},action);
  controls.orbit.view=inspection.view;

  function icon(button,name,label,shortcut) {
    const elButton=el(button);
    elButton.querySelector('use').setAttribute('href','#i-'+name);
    elButton.setAttribute('aria-label',label);
    elButton.dataset.tip=label+' · '+shortcut;
  }
  function audioSettings() {
    sound.level=options.volume/100;
    sound.muted=options.muted || !sound.level;
    sound.paused=paused;
    sound.volume();
    el('volume').value=sound.muted?0:options.volume;
    icon('sound',sound.muted?'mute':'sound',sound.muted?'Ativar som':'Silenciar','M');
  }
  function undoConfirm() {
    clearTimeout(restartDelay);
    el('restart').classList.remove('confirm');
    el('restart').lastChild.textContent='Reiniciar treino';
  }
  function page(id) {
    menu=id;
    for(const name of ['settings','times','controls']) el(name).hidden=name!==id;
    if (id==='times') hud.results(watch);
    undoConfirm();
    document.querySelector('.drawer').scrollTop=0;
    if(paused) (id==='settings'?el('resume'):el(id).querySelector('button')).focus({preventScroll:true});
  }
  function pause(value) {
    if(value===paused)return;
    paused=value;
    dirty=true;
    controls.clear();
    controls.paused=paused;
    audioSettings();
    el('paused').hidden=!paused;
    el('hud').hidden=paused;
    if(paused) { page('settings'); inspection.reset(); }
    else {
      document.activeElement?.blur();
      controls.orbit.yaw=controls.orbit.elevation=0;
    }
    world.snap();
    previous=accumulator=0;
  }
  function changeLine(value) {
    options.line=value;
    el('line').checked=value;
    save();
    dirty=true;
  }
  function action(name) {
    if(name==='pause'){
      if (inspection.view.full) { inspection.open(false);return; }
      if(paused && menu!=='settings')page('settings');
      else pause(!paused);
      return;
    }
    const change=lights.action(name);
    if(change) {
      if(!paused)hud.message(change);
      dirty=true;
      return;
    }
    if(paused)return;
    if(name==='reset'){
      const at=car.road.s;
      watch.reposition(at);
      car.reset(at);
      world.reset();
      if (!watch.active || watch.invalid) hud.message('Carro reposicionado');
    }
    if(name==='camera'){
      options.camera=(options.camera+1)%CAMERAS.length;
      hud.message(CAMERAS[options.camera]);
      controls.orbit.yaw=controls.orbit.elevation=0;
      world.snap();
      save();
    }
    if(name==='upshift' || name==='downshift'){
      if(car.manual) car.changeGear(car.gear+(name==='upshift'?1:-1));
      else hud.message('Selecione o câmbio manual na pausa');
    }
    if(name==='line'){
      changeLine(!options.line);
      hud.message(options.line?'Traçado ideal ativado':'Traçado ideal desativado');
    }
    if(name==='fullscreen'){
      const request = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.();
      request?.catch(()=>hud.message('Tela cheia indisponível'));
    }
    if(name==='mute'){
      options.muted=!sound.muted;
      if(!options.volume) options.volume=42;
      audioSettings();
      if(!sound.muted) sound.unlock();
      save();
    }
    dirty=true;
  }

  for(const [id,name] of [['lights','lights'],['camera','camera'],['sound','mute'],['pause','pause'],['fullscreen','fullscreen'],['touch-reset','reset']]){
    el(id).addEventListener('click',()=>action(name));
  }
  el('fullscreen').hidden=!document.fullscreenEnabled;
  addEventListener('fullscreenchange',()=>{
    const full=!!document.fullscreenElement;
    icon('fullscreen',full?'shrink':'expand',full?'Sair da tela cheia':'Tela cheia','F');
  });
  for(const id of ['resume','close'])el(id).addEventListener('click',()=>pause(false));
  el('restart').addEventListener('click',()=>{
    if (watch.active && !el('restart').classList.contains('confirm')){
      el('restart').classList.add('confirm');
      el('restart').lastChild.textContent='Confirmar reinício';
      restartDelay=setTimeout(undoConfirm,3500);
      return;
    }
    watch.restart(); car.reset(); hud.reset(); world.reset(); pause(false);
  });
  el('show-controls').addEventListener('click',()=>page('controls'));
  el('show-times').addEventListener('click',()=>page('times'));
  document.querySelectorAll('[data-back]').forEach(button=>button.addEventListener('click',()=>page('settings')));
  for (const [i,[name,value]] of PAINTS.entries()) {
    const button=document.createElement('button');
    button.title=name;
    button.setAttribute('aria-label',name);
    button.setAttribute('aria-pressed',i===options.paint);
    button.style.backgroundColor='#'+value.toString(16).padStart(6,'0');
    button.addEventListener('click',()=>{
      options.paint=i;
      el('paints').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',button===b));
      world.astra.finish(i); dirty=true; save();
    });
    el('paints').append(button);
  }
  el('transmission').value=car.manual?'manual':'auto';
  el('touch-shift').hidden=!car.manual;
  el('transmission').addEventListener('change',e=>{
    car.manual=options.manual=e.target.value==='manual';
    el('touch-shift').hidden=!car.manual;
    save();
  });
  el('quality').value=options.quality;
  el('quality').addEventListener('change',e=>{
    options.quality=e.target.value;
    world.resize();dirty=true;save();
  });
  el('line').checked=options.line;
  el('line').addEventListener('change',e=>changeLine(e.target.checked));
  el('ghost').checked=options.ghost;
  el('ghost').addEventListener('change',e=>{options.ghost=e.target.checked;save();});
  el('volume').addEventListener('input',e=>{
    options.volume=+e.target.value;
    options.muted=options.volume===0;
    audioSettings();sound.unlock();save();
  });

  function focusLost(){
    controls.clear();
    if(watch.active || sound.ctx) pause(true);
  }
  addEventListener('blur',focusLost);
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden) focusLost();
    previous=0;
  });
  addEventListener('resize',()=>{
    world.resize();hud.resize();if(paused)inspection.resize();dirty=true;
  });
  window.addEventListener('keydown', e=>{
    if(!paused || e.key!=='Tab')return;
    const items=[...el('paused').querySelectorAll('button,input,select')].filter(e=>e.offsetParent);
    const index=items.indexOf(document.activeElement);
    if((index===0 && e.shiftKey) || (index===items.length-1 && !e.shiftKey)){
      e.preventDefault();items[e.shiftKey?items.length-1:0].focus();
    }
  });
  audioSettings();
  function render(dt,seconds) {
    world.draw(car,watch,controls,paused,dt,seconds);
    hud.update(car,watch);
    if (paused) inspection.status();
    const button=el('lights');
    if(button.dataset.mode!==String(lights.level)){
      button.dataset.mode=lights.level;
      button.dataset.tip=LIGHT_LEVELS[lights.level]+' · H';
      button.setAttribute('aria-label','Alternar faróis. '+LIGHT_LEVELS[lights.level]);
    }
    button.classList.toggle('fog',lights.fog);
    const arrows=el('blinkers').children;
    arrows[0].hidden=!lights.flash||lights.signal===1;
    arrows[1].hidden=!lights.flash||lights.signal===-1;
    el('hud').classList.toggle('inside',options.camera===1 && !controls.state.rear);
    dirty=false;
  }
  function frame(ms) {
    const raw=previous?(ms-previous)/1000:0;
    previous=ms;
    const dt=clamp(raw,0,.25);
    const input=controls.read();
    if(lights.tick(dt,car.steering))dirty=true;
    if(!paused) {
      const orbit=controls.orbit;
      const live=watch.active || input.gas>0 || input.brake>0 || input.steer!==0 || input.handbrake || input.rear
        || car.brake>.01 || car.handbrake>.01 || Math.abs(car.steering)>.002 || orbit.pointer!==null
        || Math.abs(orbit.yaw)>.001 || Math.abs(orbit.elevation)>.001;
      if(live || dirty || lastRear) {
        accumulator+=dt;
        while(accumulator>=STEP){
          car.step(STEP,input);
          watch.update(STEP,car,input);
          accumulator-=STEP;
        }
        dirty=true;
        if(watch.active && raw>0) world.sampleTime(raw);
      }
      if(sound.ctx) sound.update(car,options.camera===1);
      lastRear=input.rear;
    }
    if(dirty) render(dt,ms*.001);
  }
  let lastRear=false;
  await progress(.99,'Pronto para a pista');
  render(0,0);
  el('loading').hidden=true;
  el('hud').hidden=false;
  world.renderer.setAnimationLoop(frame);
  if(typeof __ASTRA_TEST__ !== 'undefined') __ASTRA_TEST__({world,car,watch,options,controls,action,pause,render,sound});
}

function failed(error){
  console.error(error);
  el('loading').hidden=false;
  el('load-text').textContent='Falha ao carregar a pista. Confira se a aceleração gráfica e o WebGL 2 estão disponíveis no navegador.';
  el('retry').hidden=false;
}
el('retry').addEventListener('click',()=>location.reload());
el('view').addEventListener('webglcontextlost',e=>{
  e.preventDefault();failed(new Error('O contexto WebGL foi interrompido.'));
});
run().catch(failed);
