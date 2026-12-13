import { clamp, randomSequence, TAU } from './math.js';

// Two combustion events per crankshaft revolution. An independent subharmonic,
// filtered induction noise and tyre noise respond to load, surface and speed.
export class EngineAudio {
  constructor() {
    this.level = .42;
    this.muted = false;
    this.paused = false;
    this.lastImpact = 0;
  }

  unlock() {
    if (this.muted || this.level === 0 || !window.AudioContext) return;
    if (!this.ctx) this.init();
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  }

  init() {
    const ac = this.ctx = new AudioContext();
    const gain = (out, value = 0) => {
      const g = ac.createGain();
      g.gain.value = value;
      g.connect(out);
      return g;
    };
    const filter = (type, hz, q, out) => {
      const f = ac.createBiquadFilter();
      f.type = type;
      f.frequency.value = hz;
      f.Q.value = q;
      f.connect(out);
      return f;
    };
    const limiter = ac.createDynamicsCompressor();
    limiter.threshold.value = -12;
    limiter.knee.value = 9;
    limiter.ratio.value = 5;
    limiter.connect(ac.destination);
    this.master = gain(limiter);
    this.cabin = filter('lowpass', 9500, .29, this.master);
    this.muffler = filter('lowpass', 550, .68, this.cabin);
    const oscillator = (partials, out) => {
      const o = ac.createOscillator();
      const real = new Float32Array(partials.length);
      const imag = new Float32Array(partials.length);
      for (let i=1; i<partials.length; i++) {
        const phase = Math.sin(i * 3.56) * TAU;
        real[i] = Math.cos(phase) * partials[i];
        imag[i] = Math.sin(phase) * partials[i];
      }
      o.setPeriodicWave(ac.createPeriodicWave(real, imag));
      o.connect(out);
      o.start();
      return o;
    };
    this.motor = gain(this.muffler);
    this.engine = oscillator([0,1,.75,.32,.45,.18,.21,.19,.115,.11,.08,.044,.062,.036,.017], this.motor);
    this.low = oscillator([0,.50,.35,.49,.11,.23,.14,.063,.099], gain(this.motor,.41));
    this.skid = gain(this.cabin);
    this.squeal = oscillator([0,.9,.32,.25,.13,.08], this.skid);
    const buffer = this.buffer = ac.createBuffer(1,ac.sampleRate*3,ac.sampleRate);
    const samples = buffer.getChannelData(0), rnd = randomSequence(419);
    for (let i=0;i<samples.length;i++) samples[i] = rnd()*2-1;
    const noise = ac.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    this.induction = gain(this.cabin);
    this.air = filter('bandpass',700,1.5,this.induction);
    this.rolling = gain(this.cabin);
    this.wind = filter('lowpass',310,.58,this.rolling);
    this.grit = gain(this.cabin);
    noise.connect(this.air);
    noise.connect(this.wind);
    noise.connect(filter('bandpass',1700,.35,this.grit));
    noise.start();
    this.thumpFilter = filter('lowpass',280,.86,this.cabin);
  }

  hit(strength) {
    const ac = this.ctx;
    if (!ac || this.paused || this.muted) return;
    const src = ac.createBufferSource(), tap = ac.createGain();
    src.buffer = this.buffer;
    src.connect(tap).connect(this.thumpFilter);
    const now = ac.currentTime;
    tap.gain.setValueAtTime(strength * 2.6, now);
    tap.gain.exponentialRampToValueAtTime(.0001, now+.33);
    src.start(now);
    src.stop(now+.34);
    src.onended = () => { src.disconnect(); tap.disconnect(); };
  }

  volume() {
    if (this.ctx) this.master.gain.setTargetAtTime(this.paused || this.muted ? 0 : this.level, this.ctx.currentTime, .04);
  }

  update(car, inside) {
    if (!this.ctx || this.paused || this.muted) return;
    const t = this.ctx.currentTime;
    const set = (param, target) => param.setTargetAtTime(target, t, .038);
    this.volume();
    const tremolo = Math.sin(31.5*t) * .004 + Math.sin(18.3*t) * .006;
    const f = car.rpm/30 * (1 + tremolo);
    const load = car.throttle * (car.shiftTime>0 ? .17 : 1);
    const speed = clamp(car.speed/54);
    set(this.cabin.frequency,inside ? 1960 : 9800);
    set(this.engine.frequency,f);
    set(this.low.frequency,.502*f);
    set(this.motor.gain,.147+.23*load+.051*car.rpm/6500);
    set(this.muffler.frequency,265+f*4.1+load*900);
    set(this.induction.gain,.008+load*.106);
    set(this.air.frequency,430+4*f);
    set(this.wind.frequency,285+speed*950);
    set(this.rolling.gain,speed*.17+car.dirt*speed*.67+car.kerb*(.32+.16*Math.sin(62*t))*speed);
    set(this.skid.gain,car.slip**2 * .111 * (1-car.dirt));
    set(this.squeal.frequency,622+160*car.slip+60*Math.sin(t*28)+190*speed);
    set(this.grit.gain,car.dirt*speed*.16+car.slip*.085);
    if (car.impact>.14 && car.impact>this.lastImpact+.09) this.hit(car.impact);
    this.lastImpact = car.impact;
  }
}
