import * as THREE from 'three';
import { fillet } from './body.js';
import { end, hatchLine, hatchTop, side, width } from './coachwork.js';
import { basic, box, canvasTexture, mesh, panel, standard, surface } from './geometry.js';
import { lerp, smooth, TAU } from './math.js';
import { frontBumper } from './bumpers.js';
import { optics } from './optics.js';

export function makeEmblem(parent, m, radius, x, y, z, angle = 0) {
  const logo = new THREE.Group();
  logo.rotation.y = angle;
  logo.position.set(x, y, z);
  logo.scale.setScalar(radius);
  parent.add(logo);
  const disk = new THREE.CylinderGeometry(.928, .94, .128, 40);
  mesh(logo, disk, m.trim).rotation.x = Math.PI / 2;
  mesh(logo, new THREE.TorusGeometry(.874, .103, 6, 28), m.chrome, 0, 0, .045);
  for (const outline of [true, false]) {
    const path = new THREE.Shape();
    path.moveTo(-.324, .382);
    for (const [a, b] of [[.324,.382],[.324,.187],[1.061,.187],[.889,-.188],[.324,-.188],[.324,-.393],[-.324,-.393],[-.324,-.188],[-1.06,-.188],[-.89,.187],[-.324,.187]]) path.lineTo(a, b);
    path.closePath();
    const symbol = mesh(logo, new THREE.ExtrudeGeometry(path, {
      depth: .025, bevelSegments: 1, bevelSize: .018, bevelThickness: .025,
    }), outline ? m.chrome : m.gold, 0, 0, outline ? .134 : .19);
    if (!outline) symbol.scale.set(.907, .78, 1);
  }
}

function nameplate(word, scale=1.3) {
  const map = canvasTexture(512,128,ctx=>{
    ctx.textAlign='center';
    ctx.font='italic 700 85px Arial,sans-serif';
    ctx.translate(256,94);
    ctx.scale(scale,1);
    ctx.lineJoin='round';
    ctx.lineWidth=7;
    ctx.strokeStyle='#231f1f';
    ctx.strokeText(word,0,4,486/scale);
    ctx.lineWidth=3;
    ctx.strokeStyle='#c0c8d0';
    ctx.strokeText(word,0,-1,486/scale);
    const g=ctx.createLinearGradient(0,-67,0,0);
    for(const [k,c] of [[0,'#fefefe'],[.41,'#ffffff'],[.48,'#696a6b'],[.7,'#d7dee1'],[1,'#fffcf8']])g.addColorStop(k,c);
    ctx.fillStyle=g;ctx.fillText(word,0,0,486/scale);
  });
  return basic(0xffffff,{map,transparent:true,depthWrite:false});
}

function plateMaterial() {
  const map=canvasTexture(1024,332,ctx=>{
    ctx.fillStyle='#cdd0cf';ctx.beginPath();ctx.roundRect(0,0,1024,332,19);ctx.fill();
    ctx.strokeStyle='#54585d';ctx.lineWidth=9;ctx.beginPath();ctx.roundRect(9,8,1006,315,18);ctx.stroke();
    ctx.fillStyle='#95999b';ctx.fillRect(201,16,622,51);
    ctx.fillStyle='#bfc4c3';ctx.fillRect(204,18,616,46);
    ctx.textAlign='center';ctx.fillStyle='#232527';ctx.font='bold 43px Arial,sans-serif';
    ctx.fillText('SP - SÃO PAULO',512,57);
    for(const x of [124,227,797,900]){
      ctx.beginPath();ctx.arc(x,42,x===124||x===900?11:6,0,TAU);ctx.fill();
    }
    ctx.translate(512,281);ctx.scale(.805,1);ctx.font='bold 251px Arial,sans-serif';
    ctx.fillStyle='#f6f9f8';ctx.fillText('AST-2009',4,5,1123);
    ctx.fillStyle='#14151a';ctx.fillText('AST-2009',0,0,1123);
  });
  return standard(0xffffff,{map,roughness:.59,alphaTest:.4});
}

function plates(body,m) {
  const mat=plateMaterial();
  for(const rear of [false,true]) {
    const y=rear?.387:.413,z=rear?1.909:-2.25;
    const angle=rear?0:Math.PI;
    const dir=rear?1:-1;
    fillet(body,m.trim,0,y,z-dir*.009,.417,.142,.016,.0075);
    panel(body,mat,0,y,z,.402,.131,angle);
    for(const x of [-.151,.151]){
      const pin=mesh(body,new THREE.CylinderGeometry(.0048,.005,.003,8),m.chrome,x,y+.049,z+dir*.001);
      pin.rotation.x=Math.PI/2;
    }
  }
}

function spoiler(body,m) {
  // Airfoil profile, with a closed rolled nose and tapered rounded tips.
  const sections=[[0,.004],[.048,.014],[.23,.019],[.69,.021],[.938,.017],[1,.01],[1,-.004],
    [.944,-.012],[.548,-.013],[.162,-.009],[.034,-.005],[0,.004]];
  const point=(u,v,j,i) => {
    const t=Math.sin((u-.5)*Math.PI), a=Math.abs(t), [q,h]=sections[i];
    const tip=smooth(.951,1,a);
    const x=.785*t;
    const y=1.103-.037*a**2.6+.014*q+h*(1-.85*tip)-.008*tip;
    const z=1.753 + .164*q - .128*a**3 - .049*a**6 + (.5-q)*.154*tip;
    return [x,y,z];
  };
  mesh(body,surface(sections.length-1,32,point,true),m.paint);
  for(const sign of [-1,1]){
    for(const edge of [true,false]) {
      const x = edge?.673:.465;
      const foot=fillet(body,m.paint,sign*x,edge?1.049:1.054,edge?1.715:1.813,edge?.073:.059,.085,.124,.018);
      foot.rotation.x=.25;foot.rotation.z=sign*-.138;
    }
  }
  fillet(body,m.trim,0,1.096,1.9,.414,.028,.023,.009);
  fillet(body,m.stop,0,1.096,1.914,.395,.017,.008,.004);
}

function rear(body,m) {
  mesh(body,surface(1,52,(u,v)=>{
    const s=Math.sin((u-.5)*Math.PI)*.496;
    const y=hatchLine(s)+.005*(v-.5);
    return end(s,y,true,.003);
  }),m.seam);
  for(const sign of [-1,1]) {
    mesh(body,surface(1,16,(u,v)=>end(sign*lerp(.49,.95,u),.592+.003*(v-.5),true,.003)),m.seam);
    mesh(body,surface(1,11,(u,v)=>end(sign*(.526+v*.004),lerp(.973,1.027,u),true,.004)),m.seam);
    mesh(body,surface(1,7,(u,v)=>hatchTop(sign*(.53+.004*v),u,.003)),m.seam);
  }
  makeEmblem(body,m,.0575,0,.795,end(0,.795,true)[2]+.011);
  fillet(body,m.trim,0,.671,1.90,.122,.091,.008,.004);
  fillet(body,m.paint,0,.671,1.905,.117,.087,.009,.004);
  fillet(body,m.trim,0,.648,1.911,.09,.025,.009,.004);
  mesh(body,new THREE.CircleGeometry(.012,16),m.chrome,0,.689,1.912);
  box(body,m.seam,0,.689,1.913,.002,.015,.003);
  for(const [word,x,y,w,h] of [['ASTRA',-.362,.79,.19,.043],['2.0',.404,.809,.13,.04],['FLEXPOWER',.381,.775,.164,.022]]) {
    panel(body,nameplate(word,word==='2.0'?1.62:1.53),x,y,end(x,y,true)[2]+.006,w,h,x*.14);
  }
  for(const x of [-.144,.144]) fillet(body,m.fluted,x,.492,1.933,.064,.011,.014,.005);
  // Stock downturned single exhaust. The opening is hollow and black inside.
  const profile=[[.03,-.167],[.031,.004],[.029,.006],[.026,.005],[.025,-.031]];
  const pipe=mesh(body,surface(4,24,(u,v,j,i)=>{
    const [r,z]=profile[i];
    return [Math.sin(u*TAU)*r,Math.cos(u*TAU)*r,z];
  }),m.disc,-.469,.168,1.931);
  pipe.rotation.x=.241;
  const tip=mesh(body,new THREE.CircleGeometry(.0275,24),m.seam,-.469,.17,1.924);
  tip.rotation.x=.241;
  spoiler(body,m);
}

function front(body,m) {
  const face=(s,y,h)=>end(s,y,false,h,true);
  const grille=(u,v,h=0)=>{
    const t=2*u-1;
    const s=t*(.281+.099*v-.023*(1-v)**7-.009*v**8);
    const y=.578+.144*v+.011*t**4*(1-v);
    return face(s,y,h);
  };
  // Small radiused grille surround, dark throat and two inset horizontal
  // blades with a fine specular edge on the upper face of each one.
  mesh(body,surface(8,27,(u,v)=>grille(u,v,-.026*Math.sin(Math.PI*u)*Math.sin(Math.PI*v)+.004)),m.seam);
  for(const axis of [false,true]) for(const back of [0,1]){
    const rim=(u,v,h)=>{
      const t=back?(1-v):v;
      return axis?grille(t,u,h):grille(u,t,h);
    };
    const steps=axis?12:27;
    mesh(body,surface(4,steps,(u,v,j,i)=>rim(u,[0,.016,.031,.048,.077][i],[.003,.009,.009,.002,-.002][i])),m.trim);
    mesh(body,surface(2,steps,(u,v)=>rim(u,.009+.019*v,.01+.002*Math.sin(Math.PI*v))),m.chrome);
  }
  const fin=[[0,-.016],[.011,.005],[.024,.008],[.061,.008],[.078,.005],[.097,-.012]];
  for (const f of [.184,.778]) {
    mesh(body,surface(fin.length-1,26,(u,v,j,i)=>grille(.026+.948*u,f+fin[i][0],fin[i][1])),m.vent);
  }
  mesh(body,surface(5,24,(u,v)=>grille(.014+.972*u,.417+.242*v,.012+.009*Math.sin(Math.PI*v))),m.chrome);
  makeEmblem(body,m,.074,0,.656,-2.24,Math.PI);
  frontBumper(body,m);
  mesh(body,surface(1,54,(u,v)=>{
    const s=lerp(-1.025,1.025,u);
    return face(s,.558+.004*(v-.5)+.006*s*s,.006);
  }),m.seam);
  const edition=nameplate('ADVANTAGE');
  for(const sign of [-1,1]) {
    const z=-1.083,y=.744;
    const base=fillet(body,m.trim,sign*width(z,y),y,z,.014,.036,.077,.007);
    base.rotation.x=.08;
    const signal=fillet(body,m.indicator,sign*(width(z,y)+.007),y,z,.013,.027,.069,.006);
    signal.rotation.x=.08;
    panel(body,edition,...side(-.76,.536,sign,.003),.192,.026,sign*Math.PI/2);
  }
}

export function buildTrim(body,m) {
  const lights=optics(body,m);
  rear(body,m);
  front(body,m);
  plates(body,m);
  return lights;
}
