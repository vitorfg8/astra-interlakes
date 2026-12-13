import { canvasTexture } from './geometry.js';
import { lerp, randomSequence } from './math.js';

function fillRamp(c,x,y,w,h,colors,vertical=true){
  const g=c.createLinearGradient(x,y,vertical?x:x+w,vertical?y+h:y);
  colors.forEach((color,j)=>g.addColorStop(j/(colors.length-1),color));
  c.fillStyle=g;
  c.fillRect(x,y,w,h);
}

// Stamped, aluminised backing behind the three front optics. The alternating
// bright and dark returns are carried by a single UV atlas for the pair.
export function headBacking() {
  return canvasTexture(1024,384,(c,w,h)=>{
    const seed=randomSequence(1168);
    fillRamp(c,0,0,w,h,['#46454b','#babec5','#fbfbfc','#91949b','#f3f4f9','#848387','#515159','#d6d7da','#36363e','#e6e6e5','#fcfdff','#7e7f85']);
    for(const [x,y,rx,ry] of [[231,239,280,173],[502,212,173,159],[733,222,136,135]]){
      c.save();c.translate(x,y);c.scale(rx,ry);
      const g=c.createRadialGradient(0,-.09,.26,0,0,1);
      for(const [k,col] of [[0,'#131418'],[.42,'#37373e'],[.58,'#787679'],[.72,'#eceef2'],[.84,'#777a81'],[.91,'#f4f5fd'],[1,'#ced2d700']])g.addColorStop(k,col);
      c.fillStyle=g;c.fillRect(-1,-1,2,2);
      c.restore();
    }
    for(let i=0;i<48;i++) {
      const x=seed()*847,y=seed()*284;
      c.fillStyle=seed()>.5?'#28283133':'#f6f7fa46';
      c.beginPath();c.moveTo(x,y);c.lineTo(x+seed()*88+10,y-14);
      c.lineTo(x+seed()*97,y+33);c.lineTo(x+8,y+8);c.fill();
    }
    for(const top of [true,false]) {
      for(let i=0;i<165;i++){
        const x=7*i;
        const t=top?6:380, v=top?34+seed()*12:337+17*Math.cos(x*.021);
        c.strokeStyle=i%2?'#fafafa8f':'#37353e5b';c.lineWidth=2.7;
        c.beginPath();c.moveTo(x,t);c.lineTo(x+(top?-31:35),v);c.stroke();
      }
    }
    // Fluted side return, following the outer corner of the fender.
    fillRamp(c,803,0,221,h,['#f7f7fb','#969aa0','#f6f6f5','#b6bbbf','#898b8b','#4b4e4f'],false);
    for(let j=0;j<=h;j+=7){
      c.strokeStyle='#434347bc';c.lineWidth=3;
      c.beginPath();c.moveTo(805,j);c.lineTo(w,j-6);c.stroke();
      c.strokeStyle='#ffffffc8';c.lineWidth=1.4;
      c.beginPath();c.moveTo(805,j+2);c.lineTo(w,j-4);c.stroke();
    }
    c.strokeStyle='#29292e';c.lineWidth=14;c.strokeRect(0,0,w,h);
    c.strokeStyle='#e6e8e9';c.lineWidth=3;c.strokeRect(10,8,w-20,h-16);
  });
}

export function reflectorMap() {
  return canvasTexture(384,256,(c,w,h)=>{
    const seed=randomSequence(3252);
    fillRamp(c,0,0,w,h,['#5f6268','#fcfcfc','#79777a','#dedde1','#535358','#bfc4c9','#95949b'],false);
    for(let x=0;x<w;x+=12){
      c.fillStyle='rgba(7,12,21,'+(.04+seed()*.23)+')';c.fillRect(x,0,8,h);
      c.fillStyle='rgba(250,252,255,'+(.09+seed()*.27)+')';c.fillRect(x+8,0,4,h);
    }
    fillRamp(c,0,0,w,h,['#1d2129ab','#ffffff21','#ffffff29','#39404d8a','#f7fafc95']);
  },true);
}

// The housing has four separate optical chambers, a triangular eyebrow and a
// solid red retroreflector between the two clear chambers.
export const REAR_BANDS = [
  [.031,.213,.792,true], [.239,.397,.758,false],
  [.513,.672,.743,false], [.686,.84,.719,true],
];

export function rearBacking(){
  const random=randomSequence(48206);
  return canvasTexture(896,896,(c,w,h)=>{
    fillRamp(c,0,0,w,h,['#55020c','#a0000e','#6a0106','#90000c','#b00011','#a20110','#75000c','#4e0006']);
    fillRamp(c,0,0,w,h,['#18000987','#ef102000','#ff404004','#b0062029','#20000577'],false);
    // Molded side lens: thin horizontal ribs and an edge reflector.
    for(let y=0;y<h;y+=5) {
      c.fillStyle='#f3434922';c.fillRect(611,y,w-611,1.6);
      c.fillStyle='#19010537';c.fillRect(657,y+2,w-657,1.25);
    }
    for(let y=353;y<548;y+=8){
      for(let x=19;x<699;x+=8) {
        const i=x+(y%16<8?4:0);
        c.fillStyle=y%16<8?'#dd0a20':'#c60113';
        c.beginPath();c.moveTo(i,y);c.lineTo(i+3,y+4);c.lineTo(i,y+8);c.lineTo(i-3,y+4);c.fill();
        c.fillStyle='#56000c';c.fillRect(i-3,y+4,2.3,2.1);
      }
    }
    for (const [lo,hi,stop,red] of REAR_BANDS) {
      const x0=27,y0=(1-hi)*h,bw=stop*w-x0,bh=(hi-lo)*h;
      c.save();c.translate(x0,y0);
      c.beginPath();c.roundRect(-4,-3,bw+8,bh+6,8);
      c.fillStyle=red?'#39000a':'#6f000b';c.fill();
      c.beginPath();c.roundRect(0,0,bw,bh,6);c.clip();
      fillRamp(c,0,0,bw,bh,red
        ? ['#270006','#940007','#410009','#98010b','#400009','#130006']
        : ['#2d2d30','#92949e','#cbced9','#4d4e56','#fafcff','#66686f','#151820']);
      const columns=19, rows=6;
      // Every prism has its own curved edge, dark return and angled glint.
      const point=(i,j)=>{
        const t=i/columns, p=j/rows;
        const x=.022+.958*t+Math.sin(Math.PI*p)*(.088*t-.055);
        const y=p+.113*Math.sin(Math.PI*t)*(1.12-p*1.96);
        return [bw*x,bh*y];
      };
      for(let i=0;i<columns;i++)for(let j=0;j<rows;j++){
        const a=point(i,j),b=point(i+1,j),d=point(i,j+1),e=point(i+1,j+1);
        const k=random(),lum=random();
        c.beginPath();c.moveTo(...a);c.lineTo(...b);c.lineTo(...e);c.lineTo(...d);c.closePath();
        const tint=c.createLinearGradient(a[0],a[1],b[0]+3,e[1]+4);
        tint.addColorStop(0,red?'#2d0208':'#151721');
        tint.addColorStop(.21,red?'#70000c':lum>.47?'#e8e4e7':'#79777f');
        tint.addColorStop(.48,red?k>.75?'#d5050c':'#5d0006':k>.46?'#dedfdf':'#5f626b');
        tint.addColorStop(.72,red?lum>.66?'#ba0014':'#4b0008':lum>.7?'#fffdf7':'#383a3d');
        tint.addColorStop(1,red?'#400008':'#272934');
        c.fillStyle=tint;c.fill();c.strokeStyle=red?'#52000d':'#24252d99';c.lineWidth=1.7;c.stroke();
        const midx=lerp(a[0],b[0],.37),midy=lerp(a[1],d[1],.31);
        c.fillStyle=red?'rgba(255,33,21,'+(.02+k**4*.84)+')':'rgba(255,255,255,'+(.06+k**3*.94)+')';
        c.beginPath();c.moveTo(midx,midy+4);c.lineTo(b[0]-4,b[1]+5);
        c.lineTo(e[0]-7,e[1]-4);c.lineTo(midx-2,d[1]-7);c.fill();
        c.strokeStyle=red?'#f92c2038':'#fff9';
        c.lineWidth=1.5+4*k;
        c.beginPath();c.moveTo(a[0]+2,a[1]+4);c.lineTo(d[0]+2,d[1]-3);c.stroke();
        if(lum>.72) {
          c.fillStyle=red?'#ec0718bc':'#fffefa';
          c.fillRect(midx,midy,(3+5*lum),2+9*k);
        }
      }
      const bx=bw*.655,by=bh*.56;
      const ring=c.createRadialGradient(bx-7,by-11,1,bx,by,bh*.34);
      ring.addColorStop(0,red?'#ff1613':'#ffffff');
      ring.addColorStop(.36,red?'#b3000b':'#cfcfcb');
      ring.addColorStop(.62,red?'#6e0007':'#a3a1a7');
      ring.addColorStop(.83,red?'#290005':'#3c3b42');
      ring.addColorStop(.94,red?'#bf0716':'#fafafa');
      ring.addColorStop(1,'#02020700');
      c.fillStyle=ring;c.fillRect(bx-bh*.4,0,bh*.8,bh);
      fillRamp(c,0,0,bw,bh,red?['#47000bd1','#bb000236','#45000ad5']:['#03061971','#ffffff17','#0909173d']);
      c.restore();
      c.strokeStyle=red?'#76010b':'#f1f4ffb0';c.lineWidth=2;c.beginPath();c.roundRect(x0,y0,bw,bh,7);c.stroke();
    }
    fillRamp(c,0,0,w,.159*h,['#48010e','#940716','#cd0b20','#ab0616','#5b020d']);
    fillRamp(c,0,0,w,h,['#18010799','#99000a00','#ff010100','#4802010a','#fd0a1044','#42001054'],false);
    c.lineWidth=11;c.strokeStyle='#2a0009cd';c.strokeRect(0,0,w,h);
  });
}
