export const LIGHT_LEVELS = ['Luzes apagadas','Lanternas','Farol baixo','Farol alto'];
const DIRECTIONS={ leftSignal:-1, rightSignal:1, hazard:2 };

export class VehicleLights {
  constructor() {
    this.level=0;
    this.signal=0;
    this.flash=false;
    this.fog=false;
    this.phase=0;
    this.turned=false;
    // Brake and reverse overrides are for the stationary preview only.
    this.brake=false;
    this.reverse=false;
    this.preview=false;
  }
  select(level) {
    this.level=level;
    if(!level)this.fog=false;
    return LIGHT_LEVELS[level];
  }
  action(name) {
    if(name==='lights') return this.select((this.level+1)%4);
    if(name==='fog') {
      this.fog=!this.fog;
      if(this.fog && !this.level)this.select(1);
      return this.fog?'Lanterna de neblina ligada':'Lanterna de neblina desligada';
    }
    if(name in DIRECTIONS) {
      const signal=DIRECTIONS[name];
      this.signal=this.signal===signal?0:signal;
      this.phase=0;
      this.turned=false;
      this.flash=!!this.signal;
      return this.signal===0?'Setas desligadas':this.signal===2?'Pisca-alerta':this.signal<0?'Seta esquerda':'Seta direita';
    }
    return null;
  }
  tick(dt,steering) {
    if(!this.signal) return false;
    const before=this.flash;
    this.phase=(this.phase+dt)%.72;
    this.flash=this.phase<.36;
    if(!this.preview && Math.abs(this.signal)===1){
      if(steering*this.signal>.48)this.turned=true;
      if(this.turned && steering*this.signal<.08) {
        this.signal=0;
        this.flash=false;
        this.turned=false;
        return true;
      }
    }
    return this.flash!==before;
  }
}
