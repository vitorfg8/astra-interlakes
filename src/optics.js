import * as THREE from 'three';
import { end, lightBottom, lightStart, lightStop, lightTop } from './coachwork.js';
import { mesh, standard, surface } from './geometry.js';
import { lerp, smooth, TAU } from './math.js';
import { headBacking, rearBacking, reflectorMap, REAR_BANDS } from './lamp-textures.js';

const two={side:THREE.DoubleSide};
const frontSkin=(s,y,lift)=>end(s,y,false,lift,true);

// The clear outer lens follows the wing. The three optics behind it face
// forward, independently of the sweep of the surrounding polycarbonate.
function frontLens(sign,u,v,margin=0,lift=0) {
  const s=lerp(lightStart(v)-margin,lightStop(v)+margin,u);
  const y=lerp(lightBottom(s)-margin,lightTop(s)+margin,v);
  return frontSkin(s*sign,y,lift);
}

function headlamps(body,m,sign) {
  for (const h of [0,1]) {
    mesh(body,surface(2,25,(u,v)=>frontLens(sign,u,h,.0055*(1-v),.004+.003*v)),m.seal);
    mesh(body,surface(2,14,(u,v)=>frontLens(sign,h,u,.0055*(1-v),.004+.003*v)),m.seal);
  }
  // Fold the chrome bezel inwards to meet the recessed lamp apertures.
  mesh(body,surface(14,31,(u,v)=>{
    const s=lerp(lightStart(v),lightStop(v),u);
    const y=lerp(lightBottom(s),lightTop(s),v);
    const p=frontSkin(s*sign,y,.006);
    const depth=smooth(0,.113,u)*(1-smooth(.735,.94,u))*smooth(0,.151,v)*(1-smooth(.826,1,v));
    p[2]=lerp(p[2],-2.01+.135*(s-.55),depth);
    p[0]-=sign*.014*depth;
    return p;
  },sign>0),m.headBacking);
  // Wrap a ribbed return around the corner, outside the deep reflector well.
  const edge=surface(19,10,(u,v)=>frontLens(sign,lerp(.792,.998,u),v,.0006,.0073),sign>0);
  const uv=edge.getAttribute('uv');
  for(let i=0;i<uv.count;i++)uv.setX(i,.801+.198*uv.getX(i));
  mesh(body,edge,m.headBacking);

  // Profile coordinates are axial sections of the reflector, in metres.
  const optic=(x,y,z,section,mat,n=24)=>{
    const shell=surface(section.length-1,n,(u,v,j,i)=>{
      const [r,depth]=section[i];
      const dx=Math.cos(TAU*u)*r,dy=Math.sin(TAU*u)*r;
      return [sign*(x+dx),y+dy,z+depth+.076*dx+.059*dy];
    },sign<0);
    mesh(body,shell,mat);
  };
  // Inner main beam: open parabolic reflector, lamp and parking light.
  const high=(spec,mat,n)=>optic(.509,.636,-2.123,spec.map(([r,z])=>[r*.91,z]),mat,n);
  high([[.012,.082],[.05,.072],[.064,.046],[.064,.01],[.061,.001],[.056,-.001],[.054,.003]],m.chrome);
  high([[.055,.002],[.051,.009],[.043,.022],[.03,.034],[.015,.041],[.007,.044]],m.high,32);
  high([[.009,.046],[.008,.024],[.005,.017],[0,.016]],m.bulb,12);
  optic(.506,.61,-2.097,[[0,.001],[.008,.003],[.009,.011],[.0095,.021]],m.park,12);

  // The dipped beam has a dark convex projector, a deep barrel and a wide
  // polished ring. Its lens is seated behind the edge of the outer cover.
  const low=(spec,mat,n)=>optic(.625,.639,-2.076,spec,mat,n);
  low([[.025,.074],[.057,.058],[.063,.043],[.062,.037],[.058,.032],[.056,.007],[.055,.003]],m.fluted);
  low([[.057,.009],[.057,.002],[.054,-.003],[.045,-.004],[.041,-.002],[.04,.006]],m.chrome,32);
  low([[.042,.003],[.041,.006],[.039,.006],[.036,.001]],m.seal);
  low([[0,-.018],[.012,-.017],[.023,-.013],[.032,-.007],[.038,.001],[.039,.004]],m.low,32);
  low([[.041,.001],[.042,-.002],[.043,-.003]],m.fluted);

  // Turn indicator and the fluted return along the fender.
  const turn=(spec,mat,n)=>optic(.724,.637,-2.021,spec,mat,n);
  turn([[.03,.042],[.044,.033],[.044,.003],[.041,0],[.037,0],[.035,.004]],m.chrome,18);
  turn([[0,.023],[.016,.021],[.029,.014],[.037,.003]],m.turn,20);
  turn([[0,.002],[.008,.003],[.013,.011],[.012,.019]],m.indicator,16);

  // Narrow inner ledges, a clear rolled perimeter and a slightly convex cover.
  for(const h of [0,1]) {
    mesh(body,surface(2,26,(u,v)=>frontLens(sign,u,Math.abs(h-v*.03),0,.008+.003*Math.sin(v*Math.PI))),m.chrome);
  }
  mesh(body,surface(13,24,(u,v)=>frontLens(sign,u,v,0,.009+.009*Math.sin(Math.PI*u)*Math.sin(Math.PI*v)),sign>0),m.lens);
}

function taillights(body,m,sign) {
  const lamp=(u,v,margin,lift)=>{
    const s=lerp(.496+.031*v**1.58-margin,.906-.026*v-.052*v*v-.014*v**8+margin,u);
    const y=.592+.389*v - (.054*u**1.7+.034*u**7)*v**3.02 + margin*(2*v-1);
    return end(sign*s,y,true,lift+.005*Math.sin(Math.PI*u),true);
  };
  const levels=[0];
  for(const [a,b] of REAR_BANDS)levels.push(a-.006,a,lerp(a,b,.18),(a+b)/2,lerp(a,b,.82),b,b+.006);
  levels.push(.903,.959,1);
  const geometry=surface(levels.length-1,24,(u,t,j,i)=>{
    const v=levels[i];
    let inset=0;
    for(const [a,b,w] of REAR_BANDS) {
      if(v<a||v>b)continue;
      inset=Math.sin(Math.PI*(v-a)/(b-a))*smooth(.015,.2,u)*(1-smooth(w-.32,w+.022,u));
    }
    return lamp(u,v,0,.008-.017*inset);
  },sign<0);
  // UV height follows the physical levels, even when extra rows form a bevel.
  const uv=geometry.getAttribute('uv');
  for(let i=0;i<uv.count;i++)uv.setY(i,levels[Math.floor(i/25)]);
  mesh(body,geometry,m.tail);
  for(const f of [0,1]) {
    mesh(body,surface(2,24,(u,v)=>lamp(u,f,.005*(1-v),.003+.006*v)),m.seal);
    mesh(body,surface(2,19,(u,v)=>lamp(f,u,.005*(1-v),.003+.006*v)),m.seal);
  }
  mesh(body,surface(16,24,(u,v)=>lamp(u,v,0,.011+.004*Math.sin(Math.PI*v)),sign<0),m.lens);
}

// Each chamber emits only through its own lens, without a screen-space glow
// pass. x and y in the signal uniform control the left and right hand units.
function emission(material,uniforms,key,code) {
  material.customProgramCacheKey=()=>key;
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,uniforms);
    shader.vertexShader='varying float lampSide;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nlampSide=step(0.0,position.x);');
    shader.fragmentShader='varying float lampSide;\nuniform vec2 indicators;\nuniform vec4 tailLight;\n'+shader.fragmentShader
      .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n float blink=mix(indicators.x,indicators.y,lampSide);\n'+code);
  };
}

export function optics(body,m) {
  const silver=reflectorMap();
  const head=headBacking(),tail=rearBacking();
  m.lens=standard(0xd1d9e3,{transparent:true,depthWrite:false,opacity:.134,metalness:.9,roughness:.054,envMapIntensity:1.66});
  m.headBacking=standard(0xfffffb,{...two,map:head,metalness:.69,roughness:.16,envMapIntensity:1.12,
    emissiveMap:head,emissive:0xe3dfda,emissiveIntensity:.52});
  m.fluted=standard(0xfffdfa,{...two,map:silver,emissiveMap:silver,emissive:0xefede9,emissiveIntensity:.32,metalness:.72,roughness:.17});
  m.turn=standard(0xfffdfa,{...two,map:silver,roughness:.146,metalness:.68});
  m.high=standard(0xe5e4df,{...two,roughness:.082,metalness:.93,envMapIntensity:1.7,emissiveMap:silver,emissive:0xffe6bb});
  m.bulb=standard(0x201e24,{...two,roughness:.15,metalness:.66,emissive:0xfff5cf});
  m.park=standard(0x373438,{...two,roughness:.27,metalness:.56,emissive:0xffc575});
  m.low=standard(0x454147,{...two,metalness:.46,roughness:.108,envMapIntensity:1.06,emissive:0xffe8bf});
  m.indicator=standard(0xaca49a,{...two,metalness:.72,roughness:.184});
  m.tail=standard(0xfdfdfa,{...two,map:tail,emissive:0xfff5f4,emissiveMap:tail,emissiveIntensity:.145,
    envMapIntensity:.42,roughness:.228,metalness:.08});
  const indicators={value:new THREE.Vector2()};
  const tailLight={value:new THREE.Vector4()};
  const uniforms={indicators,tailLight};
  emission(m.indicator,uniforms,'astraSignal','totalEmissiveRadiance += blink * vec3(4.8,1.08,0.023);');
  emission(m.turn,uniforms,'astraTurn','totalEmissiveRadiance += blink*vec3(1.0,0.17,0.002)*(0.33+diffuseColor.r*2.4);');
  emission(m.low,uniforms,'astraProjector',`
    vec3 n = normal;
    vec3 rayLocal = reflect(-normalize(vViewPosition),n);
    float iris = pow(max(0.0,dot(n,normalize(vViewPosition))),7.0);
    float shine = exp(-pow(abs(rayLocal.y-.39)*14.0,2.0));
    totalEmissiveRadiance *= 0.04 + iris;
    totalEmissiveRadiance += vec3(.22,.24,.27)*shine*(.25 + .6*iris);
    totalEmissiveRadiance += vec3(.045,.034,.022)*(1.-iris);
  `);
  emission(m.tail,uniforms,'astraTail',`
    vec2 st=vMapUv;
    float h=st.y;
    float x=st.x;
    float core=0.02+0.98*exp(-54.0*pow(abs(x-0.494),2.0));
    float edge=smoothstep(0.023,0.07,x)*(1.0-smoothstep(0.689,0.773,x));
    vec3 reflection = diffuseColor.rgb;
    float facet = 0.145 + reflection.r * 1.96;
    vec3 red = vec3(1.0,0.007,0.0009);
    float stop = smoothstep(0.023,0.047,h)*(1.0-smoothstep(0.204,0.228,h));
    float back = smoothstep(0.235,0.252,h)*(1.0-smoothstep(0.378,0.40,h));
    float signal = smoothstep(0.51,0.53,h)*(1.0-smoothstep(0.658,0.674,h));
    float fog = smoothstep(0.685,0.705,h)*(1.0-smoothstep(0.825,0.848,h));
    vec3 source = red * (stop*tailLight.x+fog*tailLight.z)
        + vec3(1.0,0.88,0.67)*back*tailLight.y + vec3(1.0,0.213,0.002)*signal*blink*2.85;
    float filament = exp(-180.0*pow(abs(h-.118),2.0))+exp(-410.0*pow(abs(h-.309),2.0))
        + exp(-410.0*pow(abs(h-.588),2.0))+exp(-350.0*pow(abs(h-.755),2.0));
    totalEmissiveRadiance += edge * (0.42*facet + core*filament*.72) * source;
    totalEmissiveRadiance += red*0.085*tailLight.x*exp(-85.0*pow(abs(h-.118),2.0));
  `);
  emission(m.headBacking,uniforms,'astraBezel',`
    vec2 st=vMapUv;
    vec2 d=(st-vec2(.69,.448))*vec2(1.0,.57);
    totalEmissiveRadiance += blink*vec3(1.0,.196,.004)*exp(-74.0*dot(d,d))*.49;
    totalEmissiveRadiance += blink*vec3(1.0,.179,.005)*smoothstep(.719,.95,st.x)*.47;
    vec2 q=(st-vec2(.403,.428))*vec2(1.0,.55);
    totalEmissiveRadiance += tailLight.w*vec3(.42,.336,.222)*exp(-32.0*dot(q,q));
  `);
  for (const sign of [-1,1]) {
    headlamps(body,m,sign);
    taillights(body,m,sign);
  }
  return (car,lights={})=>{
    const {level=0,signal=0,flash=false,fog=false,brake=false,reverse=false}=lights;
    const braking=lights.preview?+brake:car.brake;
    const dipped=level>=2;
    const high=level===3;
    indicators.value.set(+(flash && (signal===-1||signal===2)),+(flash && (signal===1||signal===2)));
    tailLight.value.set((level>0?.42:0)+braking*2.49,(lights.preview?reverse:car.gear<0)?2.8:0,fog?2.87:0,+dipped);
    m.park.emissiveIntensity=level>0?3.2:0;
    m.low.emissiveIntensity=dipped?4.9:0;
    m.high.emissiveIntensity=high?4.6:.112;
    m.bulb.emissiveIntensity=high?9:0;
    m.stop.emissiveIntensity=.029+braking*1.32;
  };
}
