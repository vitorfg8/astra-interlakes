import { canvasTexture } from './geometry.js';
import { TAU, randomSequence } from './math.js';

function polygon(c, color, ...points) {
  c.fillStyle = color;
  c.beginPath();
  for (let i = 0; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
  c.closePath();
  c.fill();
}

export function flagArt(c, w, h) {
  c.save();
  c.scale(w / 1000, h / 700);
  c.fillStyle = '#009c48';
  c.fillRect(0, 0, 1000, 700);
  polygon(c, '#ffdf16', 82,350, 500,80, 918,350, 500,620);
  c.beginPath(); c.arc(500, 350, 175, 0, TAU);
  c.fillStyle = '#162e7c'; c.fill(); c.clip();
  c.beginPath(); c.arc(395, 774, 477, 4.5, 5.55);
  c.lineWidth = 25; c.strokeStyle = '#fff'; c.stroke();
  c.font = '900 15px Arial';
  c.fillStyle = '#00834b';
  for (const [i, letter] of [...'ORDEM E PROGRESSO'].entries()) {
    c.save(); c.translate(395, 774); c.rotate(-.097 + i * .038); c.fillText(letter, 0, -471); c.restore();
  }
  c.fillStyle = 'white';
  for (const [x, y] of [[365,321],[387,377],[417,405],[432,457],[479,401],[520,445],[546,398],[598,465],[624,428],[592,285],[510,499]]) {
    c.beginPath(); c.arc(x, y, 6, 0, TAU); c.fill();
  }
  c.restore();
}

export function lettering(c, text, x, y, width, size, color = 'white', italic = true) {
  c.save();
  c.translate(x, y);
  if (italic) c.transform(1, 0, -.215, 1, 0, 0);
  c.font = '900 ' + size + 'px Inter, Arial, sans-serif';
  c.fillStyle = color;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.scale(width / c.measureText(text).width, 1);
  c.fillText(text, 0, size * .044);
  c.restore();
}

export function banner(text, accent = '#00ac67') {
  return canvasTexture(2048, 256, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, '#002e32');g.addColorStop(.39, '#071e2c');
    g.addColorStop(.71, '#061728');g.addColorStop(1, '#013636');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    for (let k = 0; k < 2; k++) {
      c.save();
      if (k) { c.translate(w, h); c.rotate(Math.PI); }
      polygon(c, '#008d5f', 0,0, 512,0, 285,256, 0,256);
      polygon(c, '#00ba76', 0,0, 442,0, 214,256, 0,256);
      polygon(c, '#104491', 0,0, 384,0, 138,256, 0,256);
      polygon(c, '#ffdf19', 0,0, 310,0, 94,256, 0,256);
      polygon(c, '#01824c', 0,0, 191,0, 4,256, 0,256);
      for (let i = 0; i < 9; i++) {
        const x = 520 + i * 8;
        polygon(c, '#2ae59a55', x,0, x+3,0, x-222,256, x-225,256);
      }
      c.restore();
    }
    lettering(c, text, 1024, 132, 1078, 150);
    c.fillStyle = accent; c.fillRect(0, 249, 2048, 7);
  });
}

export function wallAds(variant = 0) {
  return canvasTexture(2048, 128, (c, w, h) => {
    const rand = randomSequence(1234);
    const palettes = [
      ['#013d36','#027959','#fdf4cf','#ffc92d'],
      ['#112c4b','#0c2543','#fff','#43c69a'],
      ['#ffc71a','#ffcf1d','#162c37','#008957'],
    ];
    const [a, b, ink, mark] = palettes[variant];
    c.fillStyle = a; c.fillRect(0, 0, w, h);
    polygon(c, b, 0,0, 1100,0, 989,h, 0,h);
    polygon(c, mark, 963,h, 1074,0, 1096,0, 985,h);
    polygon(c, mark, 2014,h, 2048,86, 2048,128);
    lettering(c, variant === 2 ? 'BRASIL' : 'SÃO PAULO', 503, 65, 592, 84, ink);
    lettering(c, 'INTERLAGOS', 1540, 65, 705, 86, ink);
    for (const start of [120, 1907]) for (let j = 0; j < 3; j++) {
      const x = start + j * 22;
      polygon(c, [mark, ink, mark][j], x,35, x+16,35, x-18,92, x-34,92);
    }
    for (let j = 0; j < 9300; j++) {
      c.fillStyle = 'rgba(0,0,0,' + rand() * .24 + ')';
      c.fillRect(rand()*w, Math.sqrt(rand()) * h, rand() * 4, rand() * 2);
    }
    c.fillStyle = '#0003'; c.fillRect(0, 0, w, 5);
    c.fillStyle = '#0007'; c.fillRect(0, 119, w, 9);
  }, true);
}

export function fenceTexture() {
  return canvasTexture(256, 256, (c, w, h) => {
    for (let k = -w; k <= w; k += 32) {
      c.strokeStyle = 'rgba(44,49,56,.89)'; c.lineWidth = 2.35;
      c.beginPath(); c.moveTo(k, 0); c.lineTo(k + w, h); c.stroke();
      c.beginPath(); c.moveTo(k + w, 0); c.lineTo(k, h); c.stroke();
    }
  }, true);
}

export function spectatorsTexture() {
  return canvasTexture(2048, 128, (ctx, w, h) => {
    const rand = randomSequence(4017);
    const clothing = ['#dddde4','#617387','#174a9c','#c73121','#172535','#dfe4df','#d4a619','#1f5e5b','#121824','#ffcf2d','#358a6e'];
    const skins = ['#a36f48','#efbe98','#995940','#bd8d65','#78472c','#dd995e'];
    for (let i = 0; i < 38; i++) {
      const x = (i + .5) * w/38;
      ctx.fillStyle = ['#1e4e7a','#15304f','#285382'][Math.floor(rand() * 3)];
      ctx.beginPath(); ctx.roundRect(x - 23, 58, 46, 65, 9); ctx.fill();
      if (rand() < .1) continue;
      const cy = 59 + (rand() - .44) * 19, cx = x + rand() * 9 - 4;
      const shirt = clothing[Math.floor(rand() * clothing.length)];
      const skin = skins[Math.floor(rand() * skins.length)];
      ctx.fillStyle = '#101829'; ctx.fillRect(cx - 16, cy + 14, 32, 60);
      ctx.fillStyle = shirt;
      ctx.beginPath(); ctx.roundRect(cx - 19, cy - 5, 38, 47, 8); ctx.fill();
      ctx.lineCap = 'round';
      for (const s of [-1, 1]) {
        ctx.strokeStyle = skin; ctx.lineWidth = 7;
        ctx.beginPath(); ctx.moveTo(cx + s * 16, cy + 9);
        const up = rand() < .13;
        ctx.lineTo(cx+s*(up ? 24 : 17), cy+(up ? -34 : 29)); ctx.stroke();
      }
      ctx.fillStyle = skin;
      ctx.beginPath(); ctx.ellipse(cx, cy - 14, 10, 14, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = rand() < .59 ? '#251d1e' : shirt;
      ctx.beginPath(); ctx.arc(cx, cy - 16, 11, Math.PI, TAU); ctx.fill();
      if (rand() < .34) { ctx.fillStyle = '#192432'; ctx.fillRect(cx - 8, cy - 15, 16, 4); }
      const g = ctx.createLinearGradient(x,cy,x,128);
      g.addColorStop(0, '#050f2300');g.addColorStop(1, '#040820bb');
      ctx.fillStyle = g; ctx.fillRect(x - 27, cy, 54, 128-cy);
    }
  }, true);
}
