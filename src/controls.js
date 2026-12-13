import { clamp } from './math.js';
const keys = {
  KeyW:'gas', ArrowUp:'gas', KeyS:'brake', ArrowDown:'brake', KeyA:'left', ArrowLeft:'left',
  KeyD:'right', ArrowRight:'right', Space:'handbrake', KeyV:'rear',
};
const shortcuts = {
  KeyC:'camera', KeyM:'mute', KeyR:'reset', KeyF:'fullscreen', KeyP:'pause', Escape:'pause',
  KeyH:'lights', KeyZ:'leftSignal', KeyX:'rightSignal', KeyB:'hazard', KeyN:'fog',
  KeyQ:'downshift', KeyE:'upshift', KeyL:'line',
};
const buttons = { 1:'reset',2:'camera',4:'downshift',5:'upshift',9:'pause' };
const zero = () => ({ gas:0, brake:0, steer:0, handbrake:false, rear:false, analog:false });

export class Controls {
  constructor(action, unlock) {
    this.keys = new Set();
    this.touch = new Map();
    this.padKeys = new Set();
    this.state = zero();
    this.paused = false;
    this.action = action;
    this.orbit = { pointer:null, yaw:0, elevation:0 };

    addEventListener('keydown', e => {
      if (e.ctrlKey || e.altKey || e.metaKey || e.isComposing) return;
      if (this.paused && !['Escape','KeyP','KeyH','KeyZ','KeyX','KeyB','KeyN'].includes(e.code)) return;
      if (!(e.code in keys || e.code in shortcuts)) return;
      e.preventDefault();
      if (e.repeat) return;
      unlock();
      if (shortcuts[e.code]) action(shortcuts[e.code]);
      else this.keys.add(e.code);
    });
    addEventListener('keyup', e => this.keys.delete(e.code));
    addEventListener('pointerdown', unlock, { passive:true });
    addEventListener('contextmenu', e => e.preventDefault());
    for (const button of document.querySelectorAll('[data-hold]')) {
      button.addEventListener('pointerdown', e => {
        if(this.paused) return;
        e.preventDefault();
        button.setPointerCapture(e.pointerId);
        this.touch.set(e.pointerId,button.dataset.hold);
        button.classList.add('active');
      });
      const release = e => {
        this.touch.delete(e.pointerId);
        button.classList.remove('active');
      };
      for(const event of ['pointerup','pointercancel','lostpointercapture']) button.addEventListener(event,release);
    }
    for (const el of document.querySelectorAll('[data-shift]')) el.addEventListener('click',()=>action(+el.dataset.shift>0?'upshift':'downshift'));
    const canvas = document.getElementById('view');
    canvas.addEventListener('pointerdown',e=>{
      if(this.paused || e.button!==0 || this.orbit.pointer!==null) return;
      canvas.setPointerCapture(e.pointerId);
      Object.assign(this.orbit,{pointer:e.pointerId, startX:e.clientX, startY:e.clientY});
    });
    canvas.addEventListener('pointermove',e=>{
      if(e.pointerId!==this.orbit.pointer)return;
      this.orbit.yaw = (e.clientX-this.orbit.startX)*Math.PI*2.35 / innerWidth;
      this.orbit.elevation = clamp((e.clientY-this.orbit.startY)*4/innerHeight,-1.49,2.4);
    });
    canvas.addEventListener('lostpointercapture',()=>{this.orbit.pointer=null;});
  }

  clear() {
    this.keys.clear();
    this.touch.clear();
    this.orbit.pointer=null;
    Object.assign(this.state,zero());
    for(const pressed of document.querySelectorAll('[data-hold].active')) pressed.classList.remove('active');
  }

  read() {
    const s=this.state;
    s.gas=s.brake=s.steer=0;
    s.handbrake=s.rear=s.analog=false;
    const hold = name => {
      if (name==='right') s.steer=clamp(s.steer+1,-1,1);
      else if (name==='left') s.steer=clamp(s.steer-1,-1,1);
      else s[name] = 1;
    };
    if(!this.paused) {
      for(const code of this.keys) hold(keys[code]);
      for(const name of this.touch.values()) hold(name);
    }
    const pad = navigator.getGamepads?.()?.find(p=>p?.connected);
    if (!pad) {
      this.padKeys.clear();
      return s;
    }
    for(const id in buttons) {
      const pressed = pad.buttons[id]?.pressed;
      if(pressed && !this.padKeys.has(id)) {
        this.padKeys.add(id);
        this.action(buttons[id]);
      } else if (!pressed) this.padKeys.delete(id);
    }
    if(!this.paused) {
      const axis = pad.axes[0] || 0;
      if (Math.abs(axis)>.108 && s.steer===0) {
        s.steer=Math.sign(axis)*clamp((Math.abs(axis)-.108)/.892)**1.25;
        s.analog=true;
      }
      if (pad.buttons[14]?.pressed) s.steer=-1;
      if (pad.buttons[15]?.pressed) s.steer=1;
      s.gas=Math.max(s.gas,pad.buttons[7]?.value||0);
      s.brake=Math.max(s.brake,pad.buttons[6]?.value||0);
      s.handbrake ||= !!pad.buttons[0]?.pressed;
      s.rear ||= !!pad.buttons[3]?.pressed;
    }
    return s;
  }
}
