import { clamp, lerp, smooth } from './math.js';

// Metres, origin halfway between the axles. +Z points towards the hatch.
// Section data: z, half beam, belt line, top at rail, rail x and crown rise.
export const FRONT = -1.861, REAR = 1.734;
export const AXLE = 1.307, ARCH = .357, LIP = .418, HUB = .311;
const sections = [
  [FRONT, .835, .788, .788, .788, .051],
  [-1.71, .843, .818, .827, .743, .041],
  [-1.33, .845, .881, .891, .728, .035],
  [-1.098,.84,  .916, .930, .748, .036],
  [-.994, .839, .923, .956, .751, .04],
  [-.843, .838, .93, 1.054, .724, .05],
  [-.651, .837, .937,1.17, .68, .055],
  [-.434, .837, .945,1.288, .642, .055],
  [-.241, .837, .951,1.353, .616, .054],
  [.043,  .837, .961,1.378, .61,  .052],
  [.359,  .838, .972,1.383, .61, .048],
  [.648,  .839, .982,1.37,  .613,.048],
  [.848,  .841, .989,1.341, .622, .047],
  [1.012, .844, .995,1.291, .643, .043],
  [1.22,  .845, 1.002,1.205,.68, .04],
  [1.39,  .844, 1.008,1.136,.721, .035],
  [1.584, .84,  1.014,1.057,.76, .032],
  [1.66,  .836, 1.014,1.029,.777, .027],
  [REAR,  .83,  1.013,1.013,.783, .024],
];

// Non-uniform cubic Hermite interpolation keeps curves tangent through stations.
export function profile(points, z, col = 1) {
  if (z <= points[0][0]) return points[0][col];
  if (z >= points.at(-1)[0]) return points.at(-1)[col];
  let i = 1;
  while (points[i][0] < z) i++;
  const a = points[i - 1], b = points[i], p = points[i - 2] || a, q = points[i + 1] || b;
  const d = b[0] - a[0], t = (z - a[0]) / d;
  const m = d * (b[col] - p[col]) / (b[0] - p[0]);
  const n = d * (q[col] - a[col]) / (q[0] - a[0]);
  return lerp(a[col], b[col], smooth(0, 1, t)) + t * (1 - t) * ((1 - t) * m - t * n);
}

export const shoulder = z => profile(sections, z, 2);
export const rail = z => profile(sections, z, 3);
export const topWidth = z => profile(sections, z, 4);
export const base = z => .184 + .046 * smooth(.96, 1.87, z) + .013 * (1 - smooth(-2.05, -1.38, z));
const lower = [[.18,-.066],[.223,-.045],[.282,-.037],[.348,-.022],[.485,-.009],[.582,-.009],[.716,0],[.8,.003]];
const shoulderShape = [[0,-.047],[.02,-.023],[.047,-.008],[.079,0],[.112,.003],[.195,0]];

export function width(z, y) {
  const h = shoulder(z) - y;
  const s = profile(sections,z) + profile(lower, y);
  return s + (profile(shoulderShape,h) - .003) * (1 - smooth(.11,.26,h));
}

export function flare(z, y) {
  const d = Math.hypot(Math.abs(z) - AXLE, Math.max(0,y - HUB));
  return profile([[ARCH,-.004],[.362,.005],[.371,.014],[.391,.016],[.409,.008],[LIP,0]],d);
}

export function side(z, y, sign, lift = 0) {
  const edge = shoulder(z);
  if (y <= edge) return [sign * (width(z, y) + flare(z,y) + lift), y, z];
  const v = clamp((y - edge) / Math.max(.0001, rail(z) - edge));
  const crown = Math.min(.017, (rail(z) - edge) * .07) * Math.sin(v * Math.PI);
  return [sign * (lerp(width(z, edge), topWidth(z), v) + crown + lift), y, z];
}

export function upper(z, u, lift = 0) {
  const x = topWidth(z) * u;
  const y = rail(z) + profile(sections, z, 5) * (1 - u * u);
  return [x, y + lift, z];
}

// Straight facet with a small tangent radius at both ends of the stamping.
export function chamfer(a,b,x,round=.135) {
  const t=clamp((x-a)/(b-a));
  if(t<round)return t*t/(2*round*(1-round));
  if(t>1-round)return 1-(1-t)**2/(2*round*(1-round));
  return (t-round*.5)/(1-round);
}

const land=.411, shoulderEnd=.463;
function stamping(s,t) {
  const face=1-chamfer(land,shoulderEnd,s,.17);
  const valley=.0042*(1-smooth(shoulderEnd,.714,s));
  return lerp(-valley,.0225,face)*(1-smooth(.104,.928,t));
}

// Developed length around each end, x, z, direction of the outward normal,
// height at the leading edge and influence of the stamped bumper profile.
const nose = [
  [0,0,-2.239,0,.754,1],[.19,.19,-2.236,.036,.753,1],
  [.405,.403,-2.221,.11,.75,1],[.57,.566,-2.19,.253,.749,.993],
  [.682,.671,-2.149,.507,.749,.922],[.763,.737,-2.10,.79,.755,.758],
  [.838,.785,-2.038,1.078,.763,.518],[.934,.82,-1.95,1.339,.774,.194],
  [1.025,.835,FRONT,1.468,.788,0],
];
const tail = [
  [0,0,1.957,0,1.029,1],[.26,.26,1.953,.032,1.028,1],
  [.506,.505,1.941,.068,1.025,1],[.66,.656,1.922,.193,1.02,.98],
  [.758,.75,1.89,.53,1.015,.826],[.813,.792,1.852,1.05,1.014,.638],
  [.866,.814,1.804,1.307,1.013,.316],[.95,.83,REAR,1.46,1.013,0],
];
const wing = [[.662,.647],[.735,.707],[.80,.749],[.85,.766],
  [.91,.777],[.978,.784],[1.025,.788]];
// Local z offsets in the direction of the normal.
const chin = [
  [.184,-.067],[.198,-.038],[.211,-.019],[.218,-.013],[.233,-.008],
  [.247,-.007],[.28,-.007],[.36,-.003],[.391,-.001],[.458,.001],
  [.513,.001],[.529,-.001],[.536,-.004],[.541,-.011],[.548,-.026],
  [.556,-.036],[.569,-.038],[.614,-.045],[.704,-.079],[.732,-.094],
  [.749,-.112],[.765,-.127],[.79,-.148],
];
const hatch = [
  [.221,-.070],[.235,-.043],[.248,-.026],[.27,-.014],[.332,-.006],
  [.483,0],[.509,0],[.516,-.001],[.520,-.004],[.525,-.025],
  [.531,-.056],[.538,-.069],[.547,-.071],[.558,-.064],[.576,-.057],
  [.604,-.054],[.84,-.057],[.853,-.059],
  [.907,-.031],[.952,-.028],[.996,-.045],[1.015,-.052],[1.029,-.07],
];
export const endLength = rear => (rear ? tail : nose).at(-1)[0];
export const edgeY = (s, rear) => profile(rear ? tail : nose, Math.abs(s), 4)+(rear?0:stamping(Math.abs(s),0));
export const divider = y => .265+.378*(y-.236);
export const plateEdge = y => lerp(.284,.316,clamp((y-.27)/.229));
export const hatchLine = s => .552+.04*(Math.min(1,Math.abs(s)/.496))**18;
export const lightBottom = s => .556 + .012*smooth(.72,.951,s);
export const lightTop = s => .714 + .031*smooth(.428,.742,s) - .017*smooth(.854,.947,s);
export const lightStart = v => .338+.126*v+.041*v**8;
export const lightStop = v => .956-.013*v-.044*v**11;

export function end(s, y, rear, lift = 0, outer = false) {
  const points = rear ? tail : nose, edge = rear ? REAR : FRONT;
  const t = Math.abs(s);
  const a = profile(points, t, 3), k = profile(points,t,5);
  const turn = Math.sin(a);
  const inset = width(edge,y) - profile(sections,edge);
  const x = profile(points, t) + turn * lift + inset * smooth(.37, endLength(rear), t);
  let d = profile(rear ? hatch : chin,y);
  if (rear) {
    // Rounded trapezoid, with a steep fold around the plate and a lower
    // return that softens towards the ground.
    const r=.022, dx=r-(plateEdge(y)-t), dy=r-Math.min(y-.266,.506-y);
    const inside=r-Math.hypot(Math.max(dx,0),Math.max(dy,0))-Math.min(0,Math.max(dx,dy));
    d-=.065*chamfer(0,.021,inside,.18);
    const lip=smooth(.222,.282,y)*(1-smooth(.517,.542,y));
    d-=.035*chamfer(.706,.816,t,.09)*lip;
    d+=.006*chamfer(.63,.707,t)*lip;
    const shelf=smooth(.488,.512,t)*(1-smooth(.749,.872,t));
    d+=.012*shelf*smooth(.528,.543,y)*(1-smooth(.579,.59,y));
    // Fade the ridge of the hatch into the curved lamp lenses.
    const lamp = smooth(.48,.54,t) * smooth(.58,.63,y) * (1-smooth(.92,.98,y));
    d = lerp(d, -.053 + (y-.6)*.038, lamp);
    if(!outer) {
      const recess=smooth(.515,.567,t)*(1-smooth(.735,.85,t))*smooth(.599,.634,y)*(1-smooth(.861,.926,y));
      d-=recess*.031;
    }
  } else {
    const b=divider(y);
    const plateFace=chamfer(b-.019,b+.025,t);
    const flat=smooth(.212,.241,y)*(1-smooth(.532,.557,y));
    d-=.031*plateFace*flat*(1-smooth(.742,.915,t));
    d+=.012*smooth(.618,.725,t)*(1-smooth(.731,.79,t))*flat;
    // Carry the raised centre of the bonnet down each side of the grille.
    const crease=lerp(.306,land,clamp((y-.553)/.22));
    d+=.030*(1-chamfer(crease,crease+.054,t,.19))*smooth(.555,.622,y);
    if (!outer) {
      const radiator=(1-smooth(.292,.332,t-(y-.58)*.47))*smooth(.572,.604,y)
        *(1-smooth(.687,.719,y));
      d-=.052*radiator;
    }
  }
  const z = profile(points,t,2) + (rear ? 1 : -1) * (k * d + Math.cos(a) * lift);
  // A monotone rolled corner also prevents folded triangles on the bonnet.
  const corrected = rear ? x : lerp(x,profile(wing,t)+turn*lift,
    smooth(.707,.817,t)*(1-smooth(.984,1.025,t))*smooth(edgeY(s,false)-.021,edgeY(s,false),y));
  return [Math.sign(s) * corrected, y, z];
}

// The same contour is used to close the sheet metal and to fit the trim.
export function hatchTop(s,t,lift=0) {
  const [x,y,z]=end(s,edgeY(s,true),true);
  const rise=.007*Math.sin(Math.PI*t)*Math.min(1,Math.abs(REAR-z)*5);
  return [x,lerp(y,upper(REAR,x/topWidth(REAR))[1],t)+rise+lift,lerp(z,REAR,t)];
}

// The rows stay on each fold all the way to the cowl. This preserves narrow
// edge highlights as the facets taper, without increasing the entire grid.
const startX=s=>end(s,edgeY(s,false),false)[0];
const xInner=startX(land), xOuter=startX(shoulderEnd);
function hoodSurface(s,t) {
  const a=Math.abs(s), [x0,,z0]=end(a,edgeY(a,false),false);
  const z=lerp(z0,-1.029,t), w=topWidth(z);
  const inner=lerp(xInner,.605,t);
  const outer=inner+lerp(xOuter-xInner,.017,t);
  const x=a<land ? x0/xInner*inner : a<shoulderEnd
    ? lerp(inner,outer,(x0-xInner)/(xOuter-xInner))
    : lerp(outer,w,(x0-xOuter)/(.788-xOuter));
  let y=upper(z,x/w)[1];
  if(z<FRONT) {
    const k=(z-z0)/(FRONT-z0);
    const base=profile(nose,a,4);
    const tangent=(upper(FRONT+.002,x/topWidth(FRONT+.002))[1]-y)/.002;
    y=lerp(base,y,k)+k*(1-k)*(y-base-(FRONT-z0)*tangent);
  }
  return [Math.sign(s)*x,y+stamping(a,t),z];
}

// The small radius above the grille is a continuous, tangent roll from
// the upright front face into the long section of the bonnet. Keep the
// stamping in this fillet so that each crease flows into the nose.
export function bonnet(s,t,lift=0) {
  const a=Math.abs(s), edge=edgeY(s,false), trim=lightTop(a);
  const r=((1-smooth(.51,.97,a))*.022+.006)*(1-smooth(1,1.025,a));
  const h=edge-Math.min((edge-trim)*.55,r);
  let p;
  if(t<-.1) {
    p=end(s,lerp(trim,h,(t+1)/.9),false);
  } else if(t<0) {
    const u=1+t*10;
    const start=end(s,h,false), bend=end(s,edge,false), finish=hoodSurface(s,r);
    p=start.map((c,i)=>lerp(lerp(c,bend[i],u),lerp(bend[i],finish[i],u),u));
  } else {
    p=hoodSurface(s,lerp(r,1,t));
  }
  p[1]+=lift;
  return p;
}
