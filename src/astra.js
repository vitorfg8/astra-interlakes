import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { WHEEL_RADIUS } from './physics.js';
import { basic, box, canvasTexture, group, mesh, standard } from './geometry.js';
import { buildBody, fillet } from './body.js';
import { buildTrim } from './trim.js';
import { wheelMeshes } from './wheels.js';

export const PAINTS = [
  ['Vermelho', 0xc8090e], ['Prata', 0xc2c5c6], ['Preto', 0x202227],
  ['Azul', 0x164fa1], ['Branco', 0xf1f1e9], ['Champanhe', 0xb4a68e],
];

function materials() {
  const two = { side: THREE.DoubleSide };
  const smoked = { color: 0x122029, roughness: .095, metalness: .3, envMapIntensity: 1.3, transparent: true, depthWrite: false };
  return {
    paint: new THREE.MeshPhysicalMaterial({ color: PAINTS[0][1], metalness: .37, roughness: .275, clearcoat: .91, clearcoatRoughness: .11, envMapIntensity: .72, dithering: true, ...two }),
    seal: standard(0x0b1014, { roughness: .68, ...two }),
    trim: standard(0x1a1b1d, { roughness: .59, ...two }),
    vent: standard(0x444344, { metalness:.18,roughness:.46,envMapIntensity:.55,...two }),
    seam: basic(0x161318, { ...two, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }),
    rubber: standard(0x17181b, { roughness: .83, ...two }),
    glass: new THREE.MeshStandardMaterial({ ...smoked, opacity: .59 }),
    rearGlass: new THREE.MeshStandardMaterial({ ...smoked, opacity: .655 }),
    sideGlass: new THREE.MeshStandardMaterial({ ...smoked, opacity: .7 }),
    mirror: standard(0xb6c7da, { metalness: .99, roughness: .09 }),
    demister: standard(0x392626, { roughness: .82 }),
    chrome: standard(0xd7dbdc, { metalness: .78, roughness: .21, ...two }),
    gold: standard(0xffb220, { metalness: .53, roughness: .28, emissive: 0x573100 }),
    rim: standard(0xcdd0d1, { metalness: .69, roughness: .272 }),
    disc: standard(0x646363, { metalness: .49, roughness: .6 }),
    stop: standard(0x970312, { emissive: 0xff0812, emissiveIntensity: .05 }),
  };
}

// Keep rough irradiance in Three's prefiltered environment. A small unfiltered
// local probe contributes the crisp, grazing-angle reflection in the clear coat.
function clearReflection(mat, texture, glass) {
  mat.customProgramCacheKey = () => glass ? 'astraGlass' : 'astraPaint';
  mat.onBeforeCompile = shader => {
    shader.uniforms.localProbe = {value:texture};
    shader.fragmentShader = 'uniform samplerCube localProbe;\n' + shader.fragmentShader.replace(
      '#include <opaque_fragment>', `
      vec3 toCamera = normalize(vViewPosition);
      vec3 ray = inverseTransformDirection(reflect(-toCamera, normal), viewMatrix);
      vec3 localLight = textureCube(localProbe, ray).rgb;
      float fresnel = pow(1.0 - clamp(dot(toCamera, normal), 0.0, 1.0), 4.0);
      ${glass ? `
        diffuseColor.a = mix(diffuseColor.a, 0.94, fresnel);
        outgoingLight = mix(outgoingLight,localLight*vec3(0.88,0.96,1.0),0.17 + 0.62*fresnel);
      ` : `
        vec3 reflectionColor = localLight * mix(vec3(1.0), diffuseColor.rgb, 0.25);
        outgoingLight = mix(outgoingLight, reflectionColor, 0.061 + 0.32*fresnel);
      `}
      #include <opaque_fragment>
    `);
  };
}

// Merge each rigid assembly into one draw per finish. Brake lights, wheels
// and body motion stay independently controllable.
function combine(root) {
  const sets = new Map();
  root.updateMatrixWorld(true);
  const inverse = root.matrixWorld.clone().invert();
  root.traverse(obj => {
    if (!obj.isMesh) return;
    const geo = obj.geometry.clone();
    if (!geo.index) geo.setIndex(Array.from({ length: geo.getAttribute('position').count }, (_, i) => i));
    geo.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inverse, obj.matrixWorld));
    if (!sets.has(obj.material)) sets.set(obj.material, []);
    sets.get(obj.material).push(geo);
  });
  root.clear();
  for (const [mat, parts] of sets) {
    const result = mesh(root, mergeGeometries(parts, false), mat);
    result.name = 'SM_Astra_' + (mat.name || 'Acabamento');
    result.castShadow = mat.name === 'Carroceria' || mat.name === 'Pneu';
    result.receiveShadow = !mat.transparent;
    for (const g of parts) g.dispose();
  }
}

function interior(body, m) {
  box(body, m.trim, 0, .46, 0, 1.275, .55, 3.56);
  box(body, m.seal, 0, .967, 1.26, 1.313, .044, .669);
  box(body, m.seal, 0, 1.314, .332, 1.101, .02, 1.005);
  fillet(body,m.seal,0,.849,-.741,1.338,.134,.477,.06);
  for (const side of [-1, 1]) {
    box(body,m.seal,side*.679,1.133,.142,.039,.398,.074).rotation.z=side*.41;
    box(body, m.seal, side * .717, .826, .137, .108, .183, 1.972);

  }
  for (const x of [-.368, .368]) {
    for (const z of [.02, .995]) {
      const seat = fillet(body,m.seal,x,.78,z,.467,.536,.153,.07);
      seat.rotation.x = .18;
      const head = fillet(body,m.trim,x,1.15,z+.067,.242,.159,.133,.061);
      head.rotation.x=.075;
      for (const d of [-.06, .06]) box(body, m.chrome, x + d, 1.055, z + .057, .011, .079, .011);
    }
  }
  // Steering wheel visible through the windscreen in exterior views.
  const steering=group(body,-.354,.916,-.395);
  steering.rotation.x=-.365;
  mesh(steering,new THREE.TorusGeometry(.175,.016,7,28),m.trim);
  fillet(steering,m.seal,0,0,0,.15,.127,.069,.031);
  box(steering,m.trim,0,.016,0,.325,.035,.029);
  box(steering,m.trim,0,-.094,0,.04,.144,.029);
}

function contactShadow(parent) {
  const map = canvasTexture(256, 512, ctx => {
    ctx.shadowColor = '#000';
    for (const r of [39, 21, 11]) {
      ctx.shadowBlur = r;
      ctx.fillStyle = 'rgba(0,0,0,.72)';
      ctx.beginPath(); ctx.roundRect(56, 62, 144, 391, 52); ctx.fill();
    }
    ctx.shadowBlur = 9;
    for (const x of [54, 202]) for (const y of [122, 390]) ctx.fillRect(x - 11, y - 13, 22, 26);
  });
  const shadow = mesh(parent, new THREE.PlaneGeometry(2.75, 5.5), basic(0xffffff, {
    map, transparent: true, opacity: .61, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1,
  }), 0, .028, -.115);
  shadow.rotation.x = -Math.PI / 2;
}

export function createAstra(scene) {
  const car = group(scene);
  const shadow = group(car);
  const body = group(car);
  const m = materials();
  car.name = 'SM_Astra_2009';
  body.name = 'SM_Astra_Body_LOD0';
  m.paint.name = 'Carroceria';
  m.rubber.name = 'Forro';
  m.glass.name = 'Para-brisa';
  m.rearGlass.name = 'VidroTraseiro';
  m.rim.name = 'Liga';
  buildBody(body, m);
  const setLights=buildTrim(body, m);
  setLights({brake:0,gear:1});
  interior(body, m);
  for (const [key, material] of Object.entries(m)) material.name ||= key;
  combine(body);
  contactShadow(shadow);
  const {rim: wheel, brake} = wheelMeshes(m), wheels = [];
  combine(wheel);
  combine(brake);
  for (const side of [-1, 1]) for (const z of [-1.307, 1.307]) {
    const joint = group(car, side * .756, WHEEL_RADIUS, z);
    joint.name = 'SM_Astra_Wheel_' + (z < 0 ? 'F' : 'R') + (side < 0 ? 'L' : 'R');
    const rim = wheel.clone();
    joint.rotation.y=side * Math.PI / 2;
    joint.add(rim, brake.clone());
    wheels.push({ joint, rim, side, front: z < 0 });
  }
  const finish = index => {
    m.paint.color.setHex(PAINTS[index]?.[1] ?? PAINTS[0][1]);
    m.paint.metalness = index===1 || index===5 ? .62 : .37;
  };
  function position(obj, state) {
    const d = state.yaw - state.road.yaw, { grade, bank, y } = state.road;
    const pitch = Math.atan(grade * Math.cos(d) + bank * Math.sin(d));
    const roll = Math.atan(bank * Math.cos(d) - grade * Math.sin(d));
    obj.position.set(state.x, y + .018, state.z);
    obj.rotation.set(pitch, -state.yaw, roll, 'YXZ');
  }
  function update(state, lights) {
    position(car, state);
    body.rotation.x = state.pitch;
    body.rotation.z = state.roll;
    body.position.y = state.bob;
    for (const { joint, rim, side, front } of wheels) {
      joint.rotation.y = side * Math.PI / 2 - (front ? state.steer : 0);
      rim.rotation.z = -side * state.distance / WHEEL_RADIUS;
    }
    setLights(state, lights);
  }
  function reflections(texture) {
    clearReflection(m.paint,texture,false);
    for (const mat of [m.glass,m.rearGlass,m.sideGlass]) clearReflection(mat,texture,true);
    for (const mat of [m.paint, m.glass, m.rearGlass, m.sideGlass, m.mirror, m.chrome, m.rim, m.tail, m.gold, m.lens, m.fluted, m.headBacking, m.low, m.high, m.turn, m.vent, m.indicator, m.bulb, m.park]) {
      mat.envMap = texture;
      mat.needsUpdate = true;
    }
  }
  return { root: car, body, finish, update, setLights, position, reflections, materials: m };
}
