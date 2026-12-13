import { base, divider, end, FRONT, REAR, plateEdge, lightBottom } from './coachwork.js';
import { mesh, panelSurface, surface } from './geometry.js';
import { lerp, smooth, TAU } from './math.js';

// Metres. Each air opening includes the visible rolled edge, the depth of
// the return, an inset grille and the two independently profiled slats.
const low=.238, high=.361, corner=1.025;
const paint=(s,y,depth=0)=>end(s,y,false,-depth,true);
const bottom=s=>low+.006*s*s;
const top=s=>high+.017*s*s;
const outer=v=>.744-.068*(1-v)**5+.009*v;
function grilleFace(dir,u,v,inset=0,depth=0) {
  const y=lerp(low,high,v), t=divider(y);
  const s=dir===0?(u*2-1)*(t-.031-inset):dir*lerp(t+.041+inset,outer(v)-inset,u);
  return paint(s,lerp(bottom(s)+inset,top(s)-inset,v),depth);
}

function vent(body,m,dir) {
  const cols=dir?19:24;
  const opening=(u,v,r,d)=>grilleFace(dir,u,v,r,d);
  const lip=[[0,0],[.002,.0004],[.004,.0019],[.006,.006],[.007,.022],[.01,.062]];
  for(const axis of [0,1])for(const far of [0,1]){
    mesh(body,surface(lip.length-1,axis?12:cols,(u,v,j,i)=>{
      const [r,d]=lip[i];
      return opening(axis?far:u,axis?u:far,r,d);
    }),m.paint);
  }
  mesh(body,surface(8,cols,(u,v)=>opening(u,v,.009,.0615)),m.seam);
  const fins=[[-.006,.036],[-.006,.021],[-.004,.018],[.002,.018],[.004,.02],[.006,.055]];
  for(const at of [.315,.652]){
    mesh(body,surface(fins.length-1,cols,(u,v,j,i)=>{
      const [h,d]=fins[i];
      return opening(u*(dir?.642:1),at+h/(high-low),.0065,d);
    }),m.vent);
  }
  if (dir) {
    // The Advantage's blanking panels in the outer ends of the side grilles.
    mesh(body,surface(10,6,(u,v)=>opening(.616+.384*u,v,.006,.018)),m.seal);
    mesh(body,surface(10,7,(u,v)=>{
      const s=lerp(.665,.978,u);
      const q=1-(2*u-1)**6, h=1-(2*v-1)**8;
      return opening(s,.062+.88*v,.007,.013-.007*q*h);
    }),m.vent);
    mesh(body,surface(8,2,(u,v)=>opening(.616+.042*u,v,.007,.009)),m.trim);
  }
}

const symmetric=values=>values.slice(1).reverse().map(x=>-x).concat(values);
export const rearStations = symmetric([0,.084,.154,.224,.255,.272,.277,.279,.281,.284,.288,.295,.298,.30,
  .302,.308,.321,.342,.406,.462,.483,.496,.516,.534,.557,.595,.637,.671,.699,.706,.71,.717,.736,
  .76,.783,.8,.808,.816,.828,.841,.856,.883,.915,.95]);

export function rearBumper(body,m) {
  const rows=[base(REAR),.235,.242,.25,.26,.266,.268,.271,.276,.282,.285,.287,.293,
    .313,.345,.416,.458,.479,.485,.487,.49,.499,.503,.505,.506,.509,.514,.517,.52,
    .523,.526,.531,.535,.54,.547,.552,.556,.564,.576,.584,.592,.604];
  // Keep several narrow strips either side of the entire plate return,
  // including the four rounded corners. Blend back into fixed stations.
  mesh(body,panelSurface(rearStations,rows,(s,y)=>{
    const t=Math.abs(s);
    const w=smooth(.2,.261,t)*(1-smooth(.32,.412,t))*(1-smooth(.515,.602,y));
    const adjusted=s+Math.sign(s)*(plateEdge(y)-.3)*w;
    return end(adjusted,y,true);
  }),m.paint);
}
const across = t => symmetric([0,.076,.156,t-.063,t-.039,t-.031,t-.022,t-.015,t-.009,t+.011,t+.02,t+.025,t+.034,t+.041,t+.061,
  .466,.542,.606,.644,.673,.702,.724,.736,.751,.768,.783,.804,.83,.86,.891,.92,.951,.981,1.003,corner]);
export function frontBumper(body,m) {
  const heights=[.361,.379,.391,.423,.464,.508,.522,.529,.535,.539,.542,.548,.553,.556];
  const spans=heights.map(h=>across(divider(h)));
  mesh(body,surface(heights.length-1,spans[0].length-1,(u,v,j,i)=>{
    const s=spans[i][j], t=Math.abs(s);
    const y=heights[i]+(top(s)-high)*(1-smooth(.364,.406,heights[i]))
      +(lightBottom(t)-.556)*smooth(.514,.556,heights[i]);
    return paint(s,y);
  },true),m.paint);

  const levels=[base(FRONT),.198,.205,.211,.217,.228,.233,low];
  const lower=across(divider(low));
  mesh(body,surface(levels.length-1,lower.length-1,(u,v,j,i)=>{
    const s=lower[j];
    return paint(s,levels[i]+(bottom(s)-low)*smooth(.208,low,levels[i]));
  },true),m.paint);
  for(const dir of [-1,1]) {
    mesh(body,surface(12,9,(u,v,j)=>{
      const d=divider(lerp(low,high,v));
      const s=dir*(d+[-.031,-.023,-.017,-.012,-.006,.013,.019,.024,.032,.041][j]);
      return paint(s,lerp(bottom(s),top(s),v));
    },dir>0),m.paint);
    mesh(body,surface(12,13,(u,v)=>{
      const s=dir*lerp(outer(v),corner,u);
      return paint(s,lerp(bottom(s),top(s),v));
    },dir>0),m.paint);
  }
  for(const dir of [-1,0,1])vent(body,m,dir);
  // Body-coloured access cap with a thin, continuous shut line.
  mesh(body,surface(1,26,(u,v)=>{
    const r=.032+v*.00155;
    return paint(.516+r*Math.cos(u*TAU),.417+r*Math.sin(u*TAU),-.0018);
  }),m.trim);
}
