import { along, SPLITS, trackDistance } from './circuit.js';
import { angle, lerp } from './math.js';

const STORAGE_KEY = 'interlagos.astra.pb.v1';
const SAMPLE_RATE = 10;
const STRIDE = 4;

function readPersonalBest(store) {
  try {
    const value = JSON.parse(store?.getItem(STORAGE_KEY));
    if (Number.isFinite(value?.time) && value.time > 0 &&
        value.splits?.length === 3 && value.splits.every(Number.isFinite) &&
        Array.isArray(value.trace) && value.trace.length % STRIDE === 0 &&
        value.trace.every(Number.isFinite)) return value;
  } catch { /* Private tabs may refuse storage. Timing still works in memory. */ }
  return null;
}

export class Stopwatch {
  constructor(storage, notify = () => {}) {
    this.storage = storage;
    this.notify = notify;
    this.best = readPersonalBest(storage);
    this.restart();
  }

  restart() {
    this.history = [];
    this.lap = 1;
    this.active = false;
    this.newLap(0);
  }

  newLap(elapsed) {
    this.elapsed = elapsed;
    this.splits = [];
    this.invalid = false;
    this.progress = 0;
    this.trace = [];
    this.lastS = 0;
  }

  invalidate(reason) {
    if (!this.active || this.invalid) return;
    this.invalid = true;
    this.notify({ type: 'invalid', reason });
  }

  reposition(s) {
    if (!this.active) return;
    this.invalidate('Carro reposicionado');
    this.lastS = s;
  }

  update(dt, car, input) {
    const { s, offset, width } = car.road;
    if (!this.active) {
      if (!(input.gas > 0.01 || car.speed > 0.3)) return;
      this.active = true;
    }
    const delta = along(this.lastS, s);
    this.lastS = s;
    this.elapsed += dt;
    if (Math.abs(delta) > 12) this.invalidate('Trajeto interrompido');
    if (Math.abs(offset) > width + 1) this.invalidate('Limites de pista');
    this.progress += delta;
    if (!this.invalid && this.elapsed <= 1200 && this.trace.length / STRIDE <= this.elapsed * SAMPLE_RATE) {
      this.trace.push(Math.round(car.x * 100), Math.round(car.z * 100), Math.round(car.yaw * 10000), Math.round(s * 100));
    }

    const sector = this.splits.length;
    if (this.progress < SPLITS[sector] - 1e-6 || delta <= 0) return;
    const extra = this.progress - SPLITS[sector];
    const split = this.elapsed - dt * Math.max(0, extra) / delta;
    this.splits.push(split);
    const difference = this.best ? split - this.best.splits[sector] : null;
    if (sector < 2) {
      this.notify({ type: 'sector', sector: sector + 1, split, difference, invalid: this.invalid });
      return;
    }
    const record = !this.invalid && (!this.best || split < this.best.time);
    const lap = { time: split, splits: this.splits, invalid: this.invalid, number: this.lap };
    this.history.unshift(lap);
    this.history.length = Math.min(8, this.history.length);
    if (record) {
      this.best = { time: split, splits: this.splits, trace: this.trace };
      try { this.storage?.setItem(STORAGE_KEY, JSON.stringify(this.best)); }
      catch { /* Keep this session's record if the quota is full. */ }
    }
    this.notify({ type: 'lap', ...lap, record, difference });
    this.lap++;
    this.newLap(this.elapsed - split);
    this.lastS = s;
    this.progress = Math.max(0, extra);
  }

  ghostAt(seconds) {
    const trace = this.best?.trace;
    if (!trace || seconds < 0 || seconds >= this.best.time) return null;
    const frame = seconds * SAMPLE_RATE, t = frame % 1;
    const a = Math.floor(frame) * STRIDE, b = a + STRIDE;
    if (b >= trace.length) return null;
    return {
      x: lerp(trace[a], trace[b], t) / 100,
      z: lerp(trace[a + 1], trace[b + 1], t) / 100,
      yaw: trace[a + 2] / 10000 + angle((trace[b + 2] - trace[a + 2]) / 10000) * t,
      s: trackDistance((trace[a + 3] + along(trace[a + 3] / 100, trace[b + 3] / 100) * 100 * t) / 100),
    };
  }
}
