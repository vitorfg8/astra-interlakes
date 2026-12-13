import { angle, clamp } from '../src/math.js';
import { frameAt } from '../src/circuit.js';
import { maxSteer } from '../src/physics.js';

// A pursuit controller used exclusively for repeatable end-to-end physics tests.
// It can only apply the same steering, throttle and brake inputs as the player.
export function drive(car) {
  const lookAhead = 4 + car.speed * 0.48;
  const goal = frameAt(car.road.s + lookAhead);
  const delta = angle(Math.atan2(goal.x - car.x, car.z - goal.z) - car.yaw);
  const steer = 2 * (2.614 + 0.0029 * car.speed ** 2) * Math.sin(delta) / lookAhead;
  const target = frameAt(car.road.s + 5 + car.speed * 0.18).target * 0.88;
  return {
    analog: true, steer: clamp(steer / maxSteer(car.speed), -1, 1),
    gas: clamp((target - car.speed) * 1.8), brake: clamp((car.speed - target) * 0.8),
  };
}
