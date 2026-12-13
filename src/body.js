import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { lineTube, mesh, panelSurface, surface } from './geometry.js';
import { clamp, lerp, smooth, TAU } from './math.js';
import { rearBumper, rearStations } from './bumpers.js';
import {
  ARCH, AXLE, FRONT, HUB, LIP, REAR, base, edgeY, end, bonnet, hatchTop,
  lightBottom, lightStart, lightStop, lightTop, profile, rail, shoulder, side, topWidth, upper, width,
} from './coachwork.js';

const hoodRows=[0,.022,.054,.094,.128,.171,.214,.257,.296,.334,.39,.443,.509,
  .581,.646,.711,.766,.816,.857,.898,.928,.954,.98,1];

export function fillet(parent, mat, x, y, z, w, h, d, radius) {
  return mesh(parent, new RoundedBoxGeometry(w, h, d, 1, radius), mat, x, y, z);
}

// Flush joints sampled on the same curved surfaces as the sheet metal.
function joint(body, mat, count, point, size = .0037) {
  return mesh(body, surface(1, count, (u,v) => point(u,(v - .5) * size)), mat);
}

function wheelOpening(body,m,sign,center) {
  const radii = [ARCH,.362,.372,.389,.409,LIP];
  const arc = (u, r, lift=0) => {
    const a = Math.PI * u;
    return side(center + r * Math.cos(a), HUB + r * Math.sin(a), sign, lift);
  };
  mesh(body, surface(5,32,(u,v,j,i) => arc(u,radii[i]), sign < 0), m.paint);
  mesh(body, surface(1,32,(u,v) => arc(u,ARCH, -.242*v)), m.rubber);
  mesh(body, surface(1,32,(u,v) => {
    const [x, y, z] = arc(u,ARCH,-.241);
    return [x, lerp(.195,y,v),z];
  }), m.rubber);
  for (const dir of [-1,1]) {
    mesh(body, surface(5,5,(u,v,j) => {
      const z = center + dir * radii[j];
      return side(z,lerp(base(z),HUB,v),sign);
    }, sign * dir > 0),m.paint);
    mesh(body,surface(4,1,(u,v) => {
      const z = center + dir * ARCH;
      return side(z,lerp(base(z),HUB,v),sign,-.25*u);
    }),m.rubber);
  }
}

function lowerShell(body,m) {

  for (const sign of [-1,1]) {
    const intervals = [FRONT, -AXLE-LIP, -AXLE+LIP, AXLE-LIP, AXLE+LIP, REAR];
    for (let k=0;k<intervals.length-1;k++) {
      const a = intervals[k], b = intervals[k+1];
      const arc = k%2;
      mesh(body,surface(15,arc?32:k===2?17:7,(u,v,j,i) => {
        const z = lerp(a,b,arc?.5-.5*Math.cos(Math.PI*u):u);
        const h = shoulder(z);
        const bottom = arc ? HUB+Math.sin(Math.PI*u)*LIP : base(z);
        const levels = [bottom,.224,.265,.285,HUB,.355,.439,.489,.574,.642,h-.139,h-.112,h-.078,h-.047,h-.019,h];
        return side(z,Math.max(bottom,levels[i],i===10?.643:0),sign);
      },sign>0),m.paint);
    }
    for (const z of [-AXLE, AXLE]) wheelOpening(body,m,sign,z);

    // Rolled lower sill and the small folded return underneath it.
    const sill = [[.178,-.065],[.184,-.018],[.192,.006],[.203,.011],[.224,.015],
      [.24,.016],[.253,.014],[.264,.009],[.269,-.006],[.274,-.02]];
    mesh(body,surface(sill.length-1,21,(u,v,j,i) => {
      const z = .948 * Math.sin((u-.5)*Math.PI);
      const [y,d] = sill[i];
      const taper = smooth(.899,.948,Math.abs(z));
      return [sign * (.819 + d + .009 * z*z - .049*taper),y + .005*z*z,z];
    },sign>0),m.paint);
    joint(body,m.seam,18,(u,v)=>[sign*.814,.268+v+.005*(u*2-1)**2,lerp(-.92,.92,u)],.003);
    mesh(body,surface(1,10,(u,v)=>[sign*(.535+.25*v),.189,lerp(-.94,.94,u)]),m.rubber);
  }

  rearBumper(body,m);
  const knots = [0,.055,.102,.14,.191,.234,.262,.283,.304,.332,.363,.381,.403,.411,.415,.42,.43,
    .446,.454,.459,.463,.47,.472,.481,.497,.517,.538,.562,.58,.601,.646,.671,.692,.711,.729,
    .754,.78,.806,.832,.86,.898,.931,.958,.99,1.009,1.025];
  for (const rear of [true,false]) {
    const stations = rear ? rearStations : knots.slice(1).reverse().map(s=>-s).concat(knots);
    if (rear) {
      const heights=[.604,.616,.634,.696,.828,.837,.852,.862,.885,.905,.922,.955,.995,1.006];
      mesh(body,surface(heights.length,stations.length-1,(u,v,j,i) => {
        const s = stations[j];
        return end(s,heights[i]??edgeY(s,true),true);
      }),m.paint);
      mesh(body,surface(7,stations.length-1,(u,v,j)=>hatchTop(stations[j],v)),m.paint);
    } else {
      // Leave real openings in the painted panel. Both lamps share the exact
      // boundary samples with the fenders, including the swept inner corner.
      for (const dir of [-1,0,1]) {
        mesh(body,surface(14,dir?5:36,(u,v)=>{
          const s=dir?dir*lerp(lightStop(v),1.025,u):(u*2-1)*lightStart(v);
          return end(s,lerp(lightBottom(Math.abs(s)),lightTop(Math.abs(s)),v),false);
        },dir>=0),m.paint);
      }
      const levels = [-1,-.68,-.43,-.22,-.1,-.08,-.06,-.04,-.02,...hoodRows];
      mesh(body,panelSurface(stations,levels,bonnet,true),m.paint);
    }
    mesh(body,surface(1,stations.length-1,(u,v,j)=>{
      const p = end(stations[j],base(rear?REAR:FRONT),rear);
      return [p[0]*(1-.25*v),p[1]-.018*v,p[2]+(rear?-1:1)*.29*v];
    }),m.rubber);
  }
}

// The glass is a separate skin, with real apertures between the roof and pillars.
function roof(body,m) {
  const spans = [null,[-1.029,-.241],[-.241,.902],[.902,1.631],[1.631,REAR]];
  for (let i=1;i<spans.length;i++) {
    const [a,b] = spans[i];
    if (!(i%2)) {
      mesh(body,surface(i===4?4:15,24,(u,v)=>upper(lerp(a,b,v),2*u-1),true),m.paint);
      continue;
    }
    const rear = i===3;
    const frame = v => (rear?lerp(.917,.822,v):lerp(.955,.903,v))
      - .029*(smooth(.89,1,v)+1-smooth(0,.11,v));
    const windshield = (t,v,lift=0) => {
      const p = upper(lerp(a,b,v),t*frame(v),lift);
      const bow = (1-t*t) * Math.sin(Math.PI*v);
      p[1] += bow * .011;
      return p;
    };
    for (const sign of [-1,1]) {
      mesh(body,surface(18,4,(u,v)=>upper(lerp(a,b,v),sign*lerp(frame(v),1,u)),sign>0),m.paint);
      mesh(body,surface(18,2,(u,v)=>windshield(sign*(1.003-.057*u),v,.001)),m.trim);
      joint(body,m.seam,22,(u,v)=>upper(lerp(a,b,u),sign*(frame(u)+v),.002),.01);
    }
    for (const f of [0,.938]) {
      mesh(body,surface(2,28,(u,v)=>windshield(u*2-1,f+.062*v,.0015)),m.trim);
    }
    mesh(body,surface(18,22,(u,v)=>windshield(u*2-1,v),true),rear?m.rearGlass:m.glass);
    if (rear) {
      for (let k=0;k<10;k++) {
        const v = .142 + .079*k;
        joint(body,m.demister,16,(u,d)=>windshield((u*2-1)*.939,v+d,.002),.0025);
      }
      lineTube(body,[windshield(-.015,.976,.027),windshield(-.159,.918,.025),windshield(-.496,.851,.027)],.009,m.trim);
      lineTube(body,[windshield(-.244,.922,.021),windshield(-.522,.854,.021),windshield(-.862,.789,.02)],.0064,m.trim);
      const p=windshield(-.014,.977,.022);
      const foot=mesh(body,new THREE.SphereGeometry(1,10,6),m.trim,...p);
      foot.scale.set(.021,.019,.022);
    } else {
      for (const offset of [-.53,.454]) {
        lineTube(body,[windshield(offset-.34,.038,.021),windshield(offset+.068,.081,.022),windshield(offset+.463,.107,.024)],.0085,m.trim);
        lineTube(body,[windshield(offset-.146,.066,.015),windshield(offset+.249,.093,.016),windshield(offset+.455,.106,.016)],.005,m.trim);
      }
    }
  }
  for(const sign of [-1,1]) {
    // Roof gutters terminate ahead of the hatch.
    joint(body,m.trim,30,(u,v)=>upper(lerp(-.4,1.053,u),(.97+v)*sign,.004),.025);
    joint(body,m.seam,38,(u,v)=>{
      const t=u<.16?(u/.16-1):(u-.16)/.84;
      return bonnet((.703+.107*smooth(.23,1,t)+v)*sign,t,.0022);
    },.005);
  }
  const mount=mesh(body,new THREE.SphereGeometry(1,12,7),m.trim,0,1.404,.771);
  mount.scale.set(.03,.024,.062);
  const mast = [[0,1.417,.787],[0,1.504,.834],[0,1.723,.95]];
  lineTube(body,mast,.0048,m.trim);
  lineTube(body,mast.slice(0,2),.0095,m.trim);
}

const frontWindow = [[-.937,.967],[-.843,1.047],[-.691,1.128],[-.431,1.261],[-.226,1.316],[-.013,1.337],[.101,1.334]];
const backWindow = [[.197,1.332],[.454,1.331],[.676,1.312],[.842,1.268],[.926,1.205],[.967,1.099],[.971,1.028]];
function glazing(body,m,sign) {
  const full = (a,b,n) => mesh(body,surface(7,n,(u,v)=>{
    const z=lerp(a,b,u);
    return side(z,lerp(shoulder(z),rail(z),v),sign);
  },sign>0),m.paint);
  // Use identical longitudinal samples on both sides of the fender join.
  mesh(body,surface(4,hoodRows.length-1,(u,v,j)=>{
    const z=lerp(FRONT,-1.029,hoodRows[j]);
    return side(z,lerp(shoulder(z),rail(z),v),sign);
  },sign>0),m.paint);
  full(-1.029,-.937,4); full(.101,.197,4); full(.971,REAR,23);
  for(const window of [frontWindow,backWindow]) {
    const a = window[0][0], b=window.at(-1)[0];
    const cut = (u,v) => {
      const z=lerp(a,b,u);
      const edge=shoulder(z), roof=rail(z);
      const belt=edge+.01;
      const top=clamp(profile(window,z),belt+.009,roof-.016);
      return [z,edge,belt,Math.min(belt+.015,top),Math.max(top-.015,belt+.015),top,roof][v];
    };
    const parts = [[1,2,1,m.paint],[2,3,1,m.trim],[3,4,7,m.sideGlass],[4,5,1,m.trim],[5,6,2,m.paint]];
    for(const [low,high,count,mat] of parts) {
      mesh(body,surface(count,31,(u,v)=>{
        const z=cut(u,0);
        const y=Math.min(rail(z),lerp(cut(u,low),cut(u,high),v));
        return side(z,y,sign);
      },sign>0),mat);
    }
    for(const f of [0,1]){
      mesh(body,surface(9,2,(u,v)=>{
        const t=Math.abs(f-.017*u);
        return side(cut(t,0),lerp(cut(t,2),cut(t,5),v),sign,.0025);
      },sign>0),m.trim);
    }
    joint(body,m.seal,30,(u,v)=>side(cut(u,0),cut(u,2)+v,sign,.006),.012);
  }
  joint(body,m.trim,14,(u,d)=>side(.739-.08*u+d,lerp(1,1.312,u),sign,.0035),.025);
}

function handle(body,m,sign,z,y) {
  const x=width(z,y);
  const mount=fillet(body,m.paint,sign*(x-.002),y,z,.025,.084,.187,.012);
  mount.rotation.z=-sign*.115;
  const recess=mesh(body,new THREE.SphereGeometry(1,18,8),m.trim,sign*(x+.011),y-.002,z);
  recess.scale.set(.008,.027,.076);
  const grip=fillet(body,m.paint,sign*(x+.022),y+.007,z,.027,.032,.141,.012);
  grip.rotation.z=-sign*.15;
  for(const dz of [-.061,.061]) fillet(body,m.paint,sign*(x+.014),y+.008,z+dz,.028,.032,.023,.009);
  if(z<0) {
    const pin=mesh(body,new THREE.CylinderGeometry(.009,.009,.006,10),m.chrome,sign*(x+.013),y-.006,z+.082);
    pin.rotation.z=Math.PI/2;
  }
}

function mirror(body,m,sign) {
  // Rounded trapezoid swept through the black carrier and the painted housing.
  const shape = [[-.114,-.04],[-.112,.023],[-.085,.059],[-.038,.074],[.041,.078],[.09,.065],
    [.114,.04],[.116,.007],[.111,-.036],[.091,-.05],[.013,-.056],[-.092,-.055]];
  const shell=(a,b,t)=> {
    const [x,y]=shape[t%shape.length];
    return [sign*(.954+x*a),.998+y*a,-.8+b+x*.2];
  };
  const band = (data,mat) => {
    const geo=surface(data.length-1,shape.length,(u,v,j,i)=>shell(...data[i],j),sign>0);
    // Weld the lighting at the seam and give the polar fan a single normal.
    const n=geo.getAttribute('normal'), normal=new THREE.Vector3();
    for (let i=0;i<data.length;i++) {
      const row=i*(shape.length+1);
      if(!data[i][0]) {
        normal.set(sign*.2,0,-1).normalize().multiplyScalar(i===0?1:-1);
        for(let j=0;j<=shape.length;j++)n.setXYZ(row+j,normal.x,normal.y,normal.z);
      } else {
        normal.fromBufferAttribute(n,row).add(new THREE.Vector3().fromBufferAttribute(n,row+shape.length)).normalize();
        for(const j of [row,row+shape.length])n.setXYZ(j,normal.x,normal.y,normal.z);
      }
    }
    return mesh(body,geo,mat);
  };
  band([[0,-.092],[.273,-.09],[.51,-.085],[.719,-.077],[.846,-.066],[.951,-.042],[1,-.005],[.991,.015]],m.paint);
  band([[.991,.015],[1,.026],[.981,.044],[.925,.047],[.862,.036],[0,.031]],m.trim);
  band([[.865,.038],[.466,.042],[0,.043]],m.mirror);
  const foot=fillet(body,m.trim,sign*.835,.968,-.845,.191,.075,.131,.034);
  foot.rotation.y=-.34*sign;
  mesh(body,surface(1,6,(u,v)=>{
    const z=lerp(-.946,-.758,u);
    return side(z,.934+v*(.015+.133*u),sign,.014);
  }),m.trim);
}

function doors(body,m) {
  for(const sign of [-1,1]) {
    glazing(body,m,sign);
    const cuts=[
      [[.263,-.83],[.429,-.878],[.682,-.896],[.84,-.913],[.912,-.956],[.958,-1.019]],
      [[.263,.129],[.516,.119],[.811,.121],[.967,.135],[1.22,.161],[1.36,.164]],
      [[.266,.904],[.475,.958],[.676,1.076],[.786,1.124],[.881,1.118],[.986,1.063],[1.176,1.008],[1.277,.944],[1.34,.839],[1.359,.697]],
    ];
    for(const path of cuts) {
      joint(body,m.seam,58,(u,d)=>{
        const y=lerp(path[0][0],path.at(-1)[0],u);
        return side(profile(path,y)+d,y,sign,.0028);
      });
    }
    for(const [z1,z2,y] of [[FRONT,-1.615,.558],[1.61,REAR,.592]]){
      joint(body,m.seam,22,(u,d)=>side(lerp(z1,z2,u),y+d,sign,.003));
    }
    for(const z of [-.052,.853]) handle(body,m,sign,z,shoulder(z)-.125);
    for(const [start,stop] of [[-.874,.111],[.131,.927]]) {
      mesh(body,surface(6,16,(u,v) => {
        const z=lerp(start,stop,.5-.5*Math.cos(Math.PI*u));
        const taper=Math.min(smooth(0,.017,z-start),smooth(0,.017,stop-z));
        return side(z,.466+.046*v+.019*z,sign,(-.003+.018*(Math.sin(Math.PI*v)**.44))*taper);
      },sign>0),m.paint);
    }
    mirror(body,m,sign);
  }
  joint(body,m.seam,36,(u,v)=>{
    const angle=TAU*u;
    return side(1.57+(.087+v)*Math.cos(angle),.82+(.087+v)*Math.sin(angle),1,.0025);
  },.0038);
}

export function buildBody(body,m) {
  lowerShell(body,m);
  roof(body,m);
  doors(body,m);
}
