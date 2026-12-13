import * as THREE from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import skyData from '../assets/sky.hdr';
import { V, mesh } from './geometry.js';

const SUN = V(-0.77, 0.98, 0.55).normalize();

export function lighting(scene, renderer) {
  const hdr = new HDRLoader().parse(skyData.buffer);
  const texture = new THREE.DataTexture(hdr.data, hdr.width, hdr.height, THREE.RGBAFormat, THREE.HalfFloatType);
  texture.wrapS = THREE.RepeatWrapping;
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;

  const sky = mesh(scene, new THREE.SphereGeometry(900, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: { panorama: { value: texture } },
    vertexShader: `
      varying vec3 ray;
      void main() {
        ray = position;
        gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
        gl_Position.z = gl_Position.w;
      }`,
    fragmentShader: `
      uniform sampler2D panorama;
      varying vec3 ray;
      void main() {
        vec3 dir = normalize(ray);
        float u = -atan(dir.x,-dir.z) * 0.15915494 + 0.245;
        float v = 0.5 - asin(clamp(dir.y, 0.0, 1.0)) * 0.31830989;
        vec3 sky = texture2D(panorama, vec2(u, v)).rgb;
        sky = max(sky - vec3(0.057,0.047,0.019), 0.0) * vec3(1.23,1.96,2.29);
        sky = sky * (1.0 + sky * 0.23) / (0.91 + sky * 0.67);
        sky = mix(sky, vec3(0.8,0.845,0.9), 0.86 * exp(-max(0.,dir.y) * 14.));
        gl_FragColor = vec4(sky,1.0);
        #include <colorspace_fragment>
      }`,
  }));
  sky.frustumCulled = false;
  sky.renderOrder = 100;
  scene.fog = new THREE.FogExp2(0xd8e3ef, 0.00205);

  const ambient = new THREE.HemisphereLight(0xd4e6ff, 0xaf9e91, 1.71);
  const sun = new THREE.DirectionalLight(0xffedda, 3.53);
  scene.add(ambient, sun, sun.target);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  sun.shadow.radius = 1.38;
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -37, right: 37, top: 37, bottom: -37, near: 5, far: 162 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = 0.026;
  sun.shadow.bias = -0.00027;
  sun.shadow.intensity = 0.93;

  const update = car => {
    sun.target.position.set(car.x + Math.sin(car.yaw) * 12, car.road.y, car.z - Math.cos(car.yaw) * 12);
    sun.position.copy(sun.target.position).addScaledVector(SUN, 76);
  };
  return { update, sun };
}
