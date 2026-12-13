import { clamp, timeString } from './math.js';
import { frameAt, route, sectionAt, SPLITS } from './circuit.js';

export const el = id => document.getElementById(id);
const svg = (name, attrs, parent) => {
  const item = document.createElementNS('http://www.w3.org/2000/svg', name);
  for (const [key, val] of Object.entries(attrs)) item.setAttribute(key, val);
  parent.appendChild(item);
  return item;
};

function buildMap() {
  const map = el('minimap');
  const project = p => [-.5*p.x-.866*p.z, -.866*p.x+.5*p.z];
  const xy = route.map(project);
  const xs = xy.map(a => a[0]), ys = xy.map(a => a[1]);
  const minX = Math.min(...xs), minY = Math.min(...ys);
  const scale = Math.min(220/(Math.max(...xs)-minX),140/(Math.max(...ys)-minY));
  const position = p => {
    const [x, y] = project(p);
    return [(x-minX)*scale,(y-minY)*scale];
  };
  const path = 'M' + route.filter((_,i)=>i%5===0).map(p=>position(p).map(v=>v.toFixed(2)).join(',')).join('L')+'Z';
  const line = (color, width) => svg('path', { d:path, stroke:color, 'stroke-width':width, 'stroke-linejoin':'round', fill:'none' },map);
  line('rgba(3,9,18,0.74)',8.6);
  line('#f1f3f4',4.5);
  for(const s of SPLITS.slice(0,2)){
    const [x,y] = position(frameAt(s));
    svg('circle', {cx:x,cy:y,r:3.85, fill:'#d6dee4',stroke:'#273540','stroke-width':1.5},map);
  }
  const [x0,y0] = position(route[0]);
  const flag = svg('g', { transform:'translate('+x0+' '+y0+')'},map);
  svg('rect',{x:-.4,y:-19,width:14.2,height:10.3,rx:.7,fill:'#111821'},flag);
  svg('path',{d:'M0 0V-19',stroke:'#fff','stroke-width':1.4},flag);
  for(let j=0;j<3;j++) for(let i=0;i<4;i++) if((i+j)%2===0) {
    svg('rect',{x:i*3.3,y:-18.7+j*3.25,width:3.3,height:3.25,fill:'white'},flag);
  }
  const driver = svg('g',{},map);
  svg('circle',{r:8,fill:'#0e1216',stroke:'#fff','stroke-width':1.75},driver);
  svg('path',{d:'M0 -6.5 L5.4 5.2 L0 3.6 L-5.4 5.2 Z',fill:'#ffda32'},driver);
  return car => {
    const [x,y] = position(car);
    const rotation = car.yaw*180/Math.PI-120;
    driver.setAttribute('transform','translate('+x.toFixed(1)+' '+y.toFixed(1)+') rotate('+rotation.toFixed(1)+')');
  };
}

function tachometer() {
  const screen = el('tachometer');
  const pt = (value, radius) => {
    const angle = (146+248*value/8)*Math.PI/180;
    return [140+radius*Math.cos(angle),141+radius*Math.sin(angle)].map(n=>n.toFixed(3));
  };
  const arc = (a,b,r) => 'M'+pt(a,r)+'A'+r+','+r+' 0 '+(b-a>5.8?'1':'0')+' 1 '+pt(b,r);
  const stroke = (d, color, width) => svg('path',{d, fill:'none',stroke:color,'stroke-width':width},screen);
  const def = svg('defs',{},screen);
  const shade = svg('radialGradient',{id:'gauge-bg',cy:'55%',r:'57%'},def);
  for(const [d,a] of [[0,.87],[.72,.68],[1,0]]) {
    svg('stop',{offset:d,'stop-color':'#050b12','stop-opacity':a},shade);
  }
  svg('circle',{cx:140,cy:141,r:137,fill:'url(#gauge-bg)'},screen);
  stroke(arc(0,8,123),'#131b20c9',15);
  stroke(arc(0,6.4,123),'#b2c0c282',9);
  stroke(arc(6.4,8,123),'#f34740',9);
  stroke(arc(0,8,134),'#eef2f361',1.3);
  const current = stroke(arc(0,8,123),'#ffda32',11);
  current.setAttribute('pathLength','8000');
  current.setAttribute('stroke-dasharray','870 8000');
  for(let i=0;i<=80;i++){
    const v=i/10, size=i%10===0?13:i%5===0?8:4;
    stroke('M'+pt(v,114)+'L'+pt(v,114-size),v>=6.4?'#ff695c':'#ffffffd9',i%10===0?2.5:1);
    if(i%10===0){
      const [x,y]=pt(v,89);
      const label=svg('text',{x,y,dy:5,'text-anchor':'middle',fill:v>=6.4?'#ff7567':'#fff'},screen);
      label.textContent=v;
    }
    if(i%2===0)stroke('M'+pt(v,117)+'L'+pt(v,129),'#10191f',1.65);
  }
  const pointer = stroke('M0,0V1','#fff',3.1);
  let prev = -1;
  return rpm => {
    const v = clamp(Math.round(rpm),0,8000);
    if(prev===v) return;
    prev = v;
    current.setAttribute('stroke-dasharray',v+' 8000');
    pointer.setAttribute('d','M'+pt(v/1000,100)+'L'+pt(v/1000,134));
    el('cluster').classList.toggle('limit',v>5720);
  };
}

function setText(target, text) {
  if (target.textContent !== text) target.textContent = text;
}

export function createHUD() {
  const moveDriver = buildMap();
  const gauge = tachometer();
  const timing = el('timing'), [clock, fraction] = el('current').children;
  const shortcuts = el('shortcuts'), notice = el('notice'), tip = el('tip');
  let noticeTimer, tipTimer, lastRoad = -1;
  function message(text, seconds=1.45) {
    clearTimeout(tipTimer);
    tip.hidden = false;
    tip.textContent = text;
    tipTimer = setTimeout(()=>{tip.hidden=true;}, seconds*1000);
  }
  function notify(event) {
    const {type, difference, invalid, record} = event;
    clearTimeout(noticeTimer);
    notice.replaceChildren();
    const heading = document.createElement('span');
    heading.textContent = type==='invalid' ? 'Volta inválida' : type==='lap'
      ? (invalid ? 'Volta inválida' : record ? 'Novo recorde' : 'Volta '+event.number)
      : 'Setor '+event.sector;
    notice.append(heading, type==='invalid'?event.reason:timeString(event.time ?? event.split));
    if (difference != null && !invalid) {
      const gap = document.createElement('i');
      gap.classList.toggle('slower',difference>0);
      gap.textContent = (difference>0?'+':'') + difference.toFixed(3);
      notice.appendChild(gap);
    }
    notice.hidden = false;
    noticeTimer = setTimeout(()=>{notice.hidden=true;}, type==='lap'?4800:2800);
  }
  function update(car, watch) {
    const time = timeString(watch.elapsed);
    setText(clock,time.slice(0,-4));
    setText(fraction,time.slice(-4));
    setText(el('lap'),String(watch.lap).padStart(2,'0'));
    setText(el('best'),timeString(watch.best?.time));
    timing.classList.toggle('invalid',watch.invalid);
    setText(el('session-type'),watch.invalid ? 'Inválida' : 'Treino livre');
    el('wrong-way').hidden = !car.wrongWay;
    const s = Math.floor(car.road.s);
    if (s !== lastRoad) {
      setText(el('section'),sectionAt(s));
      lastRoad = s;
    }
    moveDriver(car);
    gauge(car.rpm);
    setText(el('speed'), String(Math.round(car.kmh)));
    setText(el('gear'), car.gear < 0 ? 'R' : String(car.gear));
    el('gear').parentElement.classList.toggle('manual',car.manual);
    el('braking').style.transform = 'scaleX(' + Math.max(car.brake,car.handbrake).toFixed(3)+')';
    el('power').style.transform = 'scaleX('+car.throttle.toFixed(3)+')';
    shortcuts.classList.toggle('fade',watch.active && watch.elapsed>.8 || watch.lap>1);
  }
  function resize() {
    const scale = clamp(Math.min(innerWidth / 1260, innerHeight / 795),.65,1.32);
    document.documentElement.style.setProperty('--scale',scale);
  }
  function results(watch) {
    setText(el('personal'),timeString(watch.best?.time));
    el('records').replaceChildren();
    if (!watch.history.length) {
      const empty = document.createElement('p');
      empty.textContent = 'Complete uma volta para registrar o primeiro tempo.';
      el('records').appendChild(empty);
    }
    for(const lap of watch.history){
      const row = document.createElement('div');
      row.className = 'row';
      row.append('Volta '+lap.number);
      if (lap.invalid) {
        const flag = document.createElement('small');
        flag.textContent='Inválida';
        row.append(flag);
      }
      row.append(timeString(lap.time));
      el('records').append(row);
    }
  }
  resize();
  return { message, notify, update, resize, results, reset() {notice.hidden=tip.hidden=true;} };
}
