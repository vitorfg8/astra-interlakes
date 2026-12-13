import * as THREE from 'three';
import { canvasTexture, mesh, standard, surface } from './geometry.js';
import { TAU, lerp, randomSequence } from './math.js';

// Cylindrical UV layout shared by all four tyres. The shoulders, siping and
// sidewall lettering are relief in the rubber instead of hundreds of tread blocks.
function tyreTexture() {
  const rand = randomSequence(49434);
  return canvasTexture(2048,512,(ctx,w,h) => {
    const tone=ctx.createLinearGradient(0,0,0,h);
    for(const [y,color] of [[0,'#101114'],[.064,'#242428'],[.19,'#343335'],[.284,'#242426'],[.4,'#303031'],[.717,'#29292a'],[.831,'#1a1a1b'],[1,'#111112']])tone.addColorStop(y,color);
    ctx.fillStyle=tone;ctx.fillRect(0,0,w,h);
    for (let i=0;i<19500;i++) {
      ctx.fillStyle=rand()>.5?'#00000023':'#ffffff0b';
      ctx.fillRect(rand()*w,rand()*h,rand()*3,1.7);
    }
    for (let x=-32;x<w+32;x+=32) {
      for (const side of [-1,1]) {
        const f=x+(side<0?0:13);
        ctx.beginPath();ctx.moveTo(f-13,264+side*20);ctx.lineTo(f-2,264+side*68);
        ctx.lineTo(f,264+side*86);ctx.lineTo(f+11,264+side*129);
        ctx.lineWidth=6;ctx.strokeStyle='#494849';ctx.stroke();
        ctx.lineWidth=4;ctx.strokeStyle='#060609';ctx.stroke();
        ctx.beginPath();ctx.moveTo(f+7,264+side*58);ctx.lineTo(f+23,264+side*121);
        ctx.lineWidth=1.7;ctx.strokeStyle='#101013';ctx.stroke();
      }
    }
    for (const y of [189,237,288,337]) {
      ctx.fillStyle='#4a494b';ctx.fillRect(0,y-1,w,10);
      ctx.fillStyle='#09090b';ctx.fillRect(0,y,w,8);
    }
    for (const y of [12,32,36,98,108,123,131,136,392,397]) {
      ctx.fillStyle='#444346';ctx.fillRect(0,y,w,2);
      ctx.fillStyle='#1c1c1e';ctx.fillRect(0,y+2,w,2);
    }
    ctx.textAlign='center';ctx.font='italic 900 39px Arial,sans-serif';
    for (let j=0;j<4;j++) {
      const text=j%2?'205/55 R16   91V':'SPORT TOURING';
      ctx.fillStyle='#151519';ctx.fillText(text,256+j*512,86);
      ctx.fillStyle='#505052';ctx.fillText(text,254+j*512,84);
    }
    ctx.font='bold 15px Arial';
    for (let j=0;j<4;j++) {
      ctx.fillStyle='#48474a';ctx.fillText('RADIAL  •  TUBELESS',510+j*512,72);
    }
  },true);
}

function coloured(geometry, shade) {
  const values=[];
  const uv=geometry.getAttribute('uv');
  const c=new THREE.Color();
  for(let i=0;i<uv.count;i++) {
    c.setHex(typeof shade==='function'?shade(uv.getX(i),uv.getY(i),i):shade);
    values.push(c.r,c.g,c.b);
  }
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(values,3));
  return geometry;
}

const polar=(a,r,z)=>[Math.sin(a)*r,Math.cos(a)*r,z];

export function wheelMeshes(m) {
  const rim=new THREE.Group(), brake=new THREE.Group();
  const tread=tyreTexture();
  m.tyre = standard(0xe2e2e2, {
    map:tread, bumpMap:tread, bumpScale:.00074, roughness:.81, side:THREE.DoubleSide,
  });
  m.tyre.name='Pneu';
  m.rim.vertexColors=true;
  m.rim.side=THREE.DoubleSide;
  m.rim.color.setHex(0xffffff);
  const rubber = [
    [.205,-.086],[.255,-.102],[.288,-.093],[.305,-.081],
    [.313,-.069],[.314,-.055],[.314,-.034],[.314,-.01],[.314,.012],
    [.314,.035],[.314,.055],[.313,.069],[.306,.081],[.296,.092],
    [.274,.101],[.241,.1025],[.208,.095],
  ];
  const tyre=surface(16,48,(u,v,j,i)=>polar(u*TAU,...rubber[i]));
  mesh(rim,tyre,m.tyre);

  const part=(root,geo,shade,x=0,y=0,z=0)=>mesh(root,coloured(geo,shade),m.rim,x,y,z);
  const revolve=(root,profile,n=36) => {
    const geo=surface(profile.length-1,n,(u,v,j,i)=>polar(u*TAU,profile[i][0],profile[i][1]),true);
    return part(root,geo,(u,v,i)=>profile[Math.floor(i/(n+1))][2]);
  };
  // Rolled bead, barrel and raised hub. The brake calliper follows the steering
  // knuckle, and stays still as the wheel turns.
  revolve(rim,[
    [.211,-.091,0x4b4946],[.178,-.086,0x171619],[.18,.062,0x343334],
    [.182,.09,0x727172],[.189,.10,0xcdced0],[.195,.105,0xedeff0],
    [.201,.105,0xd8d9d9],[.205,.099,0xc1c2c2],[.209,.101,0xfaf9f9],
    [.214,.093,0x979797],[.213,.083,0x474848],
  ],40);
  revolve(rim,[
    [0,.097,0x323336],[.024,.097,0x292a2c],[.025,.098,0xc8c9c9],
    [.029,.097,0xedefee],[.03,.092,0x747475],[.032,.091,0x3f4143],[.037,.09,0xcccdce],
  ],20);
  const spokes=[
    [.035,.62832,.091],[.054,.62832,.092],[.074,.62832,.097],
    [.082,.497,.099],[.097,.394,.102],[.124,.294,.105],[.157,.229,.106],
    [.173,.227,.108],[.181,.254,.106],[.186,.302,.105],[.19,.41,.104],[.193,.63,.104],
  ];
  const edges=[-1,-.938,-.789,-.4,0,.4,.789,.938,1];
  for(let k=0;k<5;k++) {
    const offset=TAU*k/5;
    const point=(i,e,inside=0)=>{
      const [r,a,z]=spokes[i];
      const bevel= i>2 && i<11;
      const angle=offset+a*e+(bevel?Math.sign(e)*inside*.027:0);
      const crown = bevel ? -.003*e*e-.006*Math.abs(e)**15 : 0;
      return polar(angle,r,z+crown-.045*inside);
    };
    part(rim,surface(spokes.length-1,8,(u,v,j,i)=>point(i,edges[j])),
      (u,v)=>u<.01||u>.99?0xb9bbbd:0xe0e1df);
    for(const side of [-1,1]){
      part(rim,surface(1,9,(u,v,j)=>point(j+2,side,v)),(u,v)=>v===0?0xa9abac:0x4a4949);
    }
  }
  for(let j=0;j<4;j++) {
    const [x,y]=polar(.7854+TAU*j/4,.05,0);
    const hole=revolve(rim,[
      [0,.094,0x282828],[.009,.094,0x2c2a28],[.013,.0945,0x202023],
      [.014,.096,0x454547],[.016,.098,0xdedede],[.018,.091,0x909090],
    ],12);
    hole.position.set(x,y,0);
    const lug=part(rim,new THREE.CylinderGeometry(.006,.007,.006,6),0x8d8d8b,x,y,.096);
    lug.rotation.x=Math.PI/2;
  }
  part(rim,new THREE.BoxGeometry(.035,.007,.002),0xe8af28,0,0,.098);
  part(rim,new THREE.BoxGeometry(.013,.012,.002),0xffbb22,0,0,.0983);

  revolve(brake,[
    [.181,-.037,0x161719],[0,-.037,0x222326],[.04,.051,0x2b2b2b],[.091,.047,0x45403a],
    [.096,.044,0x726c62],[.104,.044,0x94918a],[.134,.044,0x99938b],[.14,.045,0x817f7f],[.143,.03,0x333333],
  ],28);
  part(brake,surface(3,8,(u,v,j,i)=>{
    const [r,z]=[[.103,.04],[.112,.055],[.158,.055],[.166,.009]][i];
    return polar(lerp(-1.998,-1.123,u),r,z);
  }),0x67645f);
  return {rim,brake};
}
