import { frameAt, nearest } from './circuit.js';
import { angle, clamp, damp, lerp, smooth, TAU } from './math.js';

export const STEP = 1 / 120;
export const WHEEL_RADIUS = 0.314;
const MASS = 1180, WHEELBASE = 2.614, FRONT = 1.075, REAR = WHEELBASE - FRONT;
const INERTIA = 1760, G = 9.81, FINAL_DRIVE = 3.74;
const RATIOS = [3.31, 3.73, 2.14, 1.41, 1.12, 0.89];
const TORQUE = [[0, 90], [900, 131], [1600, 165], [2400, 192], [3500, 188],
  [4400, 184], [5200, 171], [5700, 151], [6100, 135], [6400, 70], [6500, 0]];

function torque(rpm) {
  for (let i = 1; i < TORQUE.length; i++) {
    const [r, t] = TORQUE[i], [r0, t0] = TORQUE[i - 1];
    if (rpm < r) return lerp(t0, t, (rpm - r0) / (r - r0));
  }
  return 0;
}

export function maxSteer(speed) {
  // An analogue rack with speed-sensitive travel keeps a digital key usable.
  return Math.min(0.56, 0.037 + 37 / (speed * speed + 52));
}

function tyre(alpha, stiffness, limit) {
  return -limit * Math.tanh(stiffness * alpha / Math.max(limit, 1));
}

export class Car {
  constructor() {
    this.manual = false;
    this.reset();
  }

  reset(s = 0, offset = 0) {
    const p = frameAt(s, offset);
    Object.assign(this, {
      x: p.x, z: p.z, yaw: p.yaw, road: { ...p, offset },
      forward: 0, lateral: 0, yawRate: 0, steer: 0, steering: 0, distance: 0,
      ax: 0, ay: 0, pitch: 0, roll: 0, bob: 0,
      gear: 1, rpm: 870, shiftTime: 0, shiftLock: 0, reverseDelay: 0,
      throttle: 0, brake: 0, handbrake: 0, impact: 0, slip: 0, dirt: 0, kerb: 0,
    });
  }

  get speed() { return Math.hypot(this.forward, this.lateral); }
  get kmh() { return this.speed * 3.6; }
  get wrongWay() { return this.forward * Math.cos(this.yaw - this.road.yaw) < -2.5; }

  changeGear(gear) {
    if (gear === this.gear || this.gear < 1 || this.shiftLock > 0 || gear < 1 || gear > 5) return;
    if (this.forward * RATIOS[gear] * FINAL_DRIVE * 60 / (TAU * WHEEL_RADIUS) > 6450) return;
    this.gear = gear;
    this.shiftTime = 0.245;
    this.shiftLock = 0.36;
  }

  driveInput(dt, input) {
    const gas = clamp(input.gas || 0), stop = clamp(input.brake || 0);
    let power = gas, brake = stop;
    if (this.gear === -1) {
      power = stop;
      brake = gas;
      if (gas > 0 && this.forward > -0.45) {
        this.gear = 1;
        this.reverseDelay = 0;
        brake = 0;
        power = gas;
      }
    } else if (stop > 0.25 && gas === 0 && this.forward < 0.38) {
      this.reverseDelay += dt;
      if (this.reverseDelay > 0.42) {
        this.gear = -1;
        power = stop;
        brake = 0;
      }
    } else {
      this.reverseDelay = 0;
    }
    this.throttle = damp(this.throttle, brake > 0.08 ? 0 : power, 13, dt);
    this.brake = damp(this.brake, brake, 22, dt);
    this.handbrake = damp(this.handbrake, input.handbrake ? 1 : 0, 16, dt);

    const demand = clamp(input.steer || 0, -1, 1);
    const rate = input.analog ? 15 : demand === 0 ? 9 : 5.7;
    this.steering = damp(this.steering, demand, rate, dt);
    this.steer = this.steering * maxSteer(this.speed);
  }

  powertrain(dt) {
    this.shiftTime = Math.max(0, this.shiftTime - dt);
    this.shiftLock = Math.max(0, this.shiftLock - dt);
    const ratio = RATIOS[Math.max(0, this.gear)] * FINAL_DRIVE;
    const rpm = Math.abs(this.forward) * ratio * 60 / (TAU * WHEEL_RADIUS);
    const rev = Math.max(865 + 1480 * this.throttle * clamp(1 - rpm / 3600), rpm);
    this.rpm = damp(this.rpm, Math.min(rev, 6500), this.shiftTime > 0 ? 10 : 22, dt);
    if (!this.manual && this.shiftLock <= 0 && this.gear > 0) {
      if (rpm > 5850 && this.throttle > 0.1) this.changeGear(this.gear + 1);
      else if (rpm < 1800 + this.throttle * 760) this.changeGear(this.gear - 1);
    }
    const dir = this.gear < 0 ? -1 : 1;
    const clutch = 1 - smooth(0, 0.12, this.shiftTime);
    const limit = this.gear === -1 ? 3500 : 6400;
    const drive = torque(rev) * this.throttle * (1 - smooth(limit - 220, limit, rpm));
    const compression = (1 - this.throttle) * smooth(1000, 1850, rpm) * (13 + rpm * 0.003);
    return (drive - compression) * ratio * 0.85 * dir * clutch / WHEEL_RADIUS;
  }

  step(dt, input) {
    this.driveInput(dt, input);
    const p = this.road, u = this.forward, v = this.lateral, r = this.yawRate;
    const absU = Math.abs(u), edge = Math.abs(p.offset) - p.width;
    const onKerb = Math.abs(p.curve) > 0.0028 && p.curve * p.offset > 0;
    this.kerb = onKerb ? smooth(-0.75, 0.26, edge) * (1 - smooth(1.25, 1.88, edge)) : 0;
    this.dirt = smooth(onKerb ? 0.65 : 0.32, onKerb ? 2 : 1.55, edge);
    const grip = 1.07 - 0.56 * this.dirt - 0.14 * this.kerb;
    const fzFront = MASS * (G * REAR - this.ax * 0.49) / WHEELBASE;
    const limitF = Math.max(900, grip * fzFront);
    const limitR = Math.max(850, grip * (MASS * G - fzFront));
    const direction = Math.sign(u);
    const braking = this.brake * MASS * 10.8 * direction;
    const frontRequest = this.powertrain(dt) - braking * 0.69;
    // Front-wheel drive and rear handbrake share grip with cornering.
    const fxF = clamp(frontRequest, -limitF * 0.95, limitF * 0.97);
    const fxR = clamp(-braking * 0.31 - direction * this.handbrake * limitR, -limitR, limitR);
    const speedRef = Math.max(4.8, absU);
    const slipF = Math.atan((v + FRONT * r) / speedRef) - this.steer * direction;
    const slipR = Math.atan((v - REAR * r) / speedRef);
    const fF = tyre(slipF, 84500, Math.sqrt(Math.max(0, limitF ** 2 - fxF ** 2)));
    const fyF = fF * Math.cos(this.steer) + fxF * Math.sin(this.steer);
    const fyR = tyre(slipR, 74800, Math.sqrt(Math.max(0, limitR ** 2 - fxR ** 2))) * (1 - 0.82 * this.handbrake);
    const drag = (0.41 * absU * absU + (157 + 2100 * this.dirt) * smooth(0, 1, absU)
      + 44 * this.dirt * absU) * direction;
    const dyaw = angle(this.yaw - p.yaw);
    const slope = p.grade * Math.cos(dyaw) + p.bank * Math.sin(dyaw);
    const camber = p.bank * Math.cos(dyaw) - p.grade * Math.sin(dyaw);
    const ax = (fxF * Math.cos(this.steer) - fF * Math.sin(this.steer) + fxR - drag) / MASS - G * slope;
    const ay = (fyF + fyR) / MASS - G * camber;
    const low = 1 - smooth(2, 7, absU);
    const yawAccel = (FRONT * fyF - REAR * fyR) / INERTIA;
    this.yawRate = clamp(r + (yawAccel - r * (0.48 + 1.8 * this.dirt)) * dt, -2.6, 2.6);
    this.yawRate = lerp(this.yawRate, u * Math.tan(this.steer) / WHEELBASE, low);
    this.lateral = lerp(v + (ay - u * r) * dt, REAR * this.yawRate, low);
    this.forward = u + (ax + v * r) * dt;
    if ((u * this.forward < 0 && (this.brake > 0.02 || this.handbrake > 0.02)) ||
        (absU < 0.15 && (this.throttle < 0.03 || this.handbrake > 0.5))) {
      this.forward = 0;
    }
    this.ax = damp(this.ax, ax, 12, dt);
    this.ay = damp(this.ay, ay, 12, dt);
    this.pitch = damp(this.pitch, this.ax * 0.0043, 7, dt);
    this.roll = damp(this.roll, this.ay * 0.007, 7, dt);
    this.distance += this.forward * dt;
    this.bob = (this.dirt * 0.024 + this.kerb * 0.036) * Math.sin(4.15 * this.distance) * smooth(0, 6, absU);
    const lateralSlip = smooth(0.082, 0.19, Math.max(Math.abs(slipF), Math.abs(slipR)));
    this.slip = damp(this.slip, Math.max(lateralSlip, this.handbrake, this.brake * 0.38) * smooth(2, 9, absU), 13, dt);
    this.yaw = angle(this.yaw + this.yawRate * dt);
    const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
    this.x += (this.forward * sin + this.lateral * cos) * dt;
    this.z += (this.lateral * sin - this.forward * cos) * dt;
    this.impact = Math.max(0, this.impact - dt * 2.45);
    this.road = nearest(this.x, this.z, p.s);
    this.collide();
  }

  collide() {
    const p = this.road, sign = Math.sign(p.offset);
    const delta = angle(this.yaw - p.yaw);
    const sin = Math.sin(delta), cos = Math.cos(delta);
    const size = Math.abs(sin) * 2.08 + Math.abs(cos) * 0.86;
    const penetration = Math.abs(p.offset) + size - (sign > 0 ? p.right : p.left);
    if (penetration <= 0) return;
    this.x -= p.rx * penetration * sign;
    this.z -= p.rz * penetration * sign;
    const normal = this.forward * sin + this.lateral * cos;
    if (normal * sign > 0) {
      const tangent = (this.forward * cos - this.lateral * sin) * 0.92;
      this.forward = tangent * cos - normal * sin * 0.14;
      this.lateral = -tangent * sin - normal * cos * 0.14;
      this.yawRate = -sign * Math.sign(cos) * clamp(Math.abs(normal) * 0.13, 0, 1.25);
      this.impact = Math.max(this.impact, clamp(Math.abs(normal) / 12));
    }
    this.road = nearest(this.x, this.z, p.s);
  }
}
