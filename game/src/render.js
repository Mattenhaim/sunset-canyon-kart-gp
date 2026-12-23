// Sunset Canyon GP — rendering: sunset sky, pseudo-3D road, karts, HUD.
// Everything is drawn with canvas shapes at runtime; there are no image
// assets, so the game plays offline from its own files.

import { CAMERA_DEPTH, CAMERA_HEIGHT, DRAW_DISTANCE, PLAYER_Z, ROAD_WIDTH, SEGMENT_LENGTH, TOTAL_LAPS, findSegment } from './track.js';
import { MAX_SPEED, PLAYER_COLOR } from './race.js';

const FOG_COLOR = '252,166,110';

function polygon(ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4);
  ctx.closePath(); ctx.fill();
}

function project(p, cameraX, cameraY, cameraZ, width, height) {
  p.camera.x = (p.world.x || 0) - cameraX;
  p.camera.y = (p.world.y || 0) - cameraY;
  p.camera.z = (p.world.z || 0) - cameraZ;
  p.screen.scale = CAMERA_DEPTH / Math.max(1, p.camera.z);
  p.screen.x = Math.round(width / 2 + (p.screen.scale * p.camera.x * width) / 2);
  p.screen.y = Math.round(height / 2 - (p.screen.scale * p.camera.y * height) / 2);
  p.screen.w = Math.round((p.screen.scale * ROAD_WIDTH * width) / 2);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, align = 'center', weight = 900) {
  ctx.font = `${weight} ${size}px "Arial Black", Arial, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(2, size / 9);
  ctx.strokeStyle = 'rgba(43,16,48,0.85)';
  ctx.strokeText(str, x, y);
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

// --- Roadside sprites, drawn as flat shapes scaled by perspective ---------

function drawCactus(ctx, x, y, w) {
  const h = w * 1.7;
  ctx.fillStyle = '#2e7d4f';
  roundRect(ctx, x - w * 0.14, y - h, w * 0.28, h, w * 0.14); ctx.fill();
  roundRect(ctx, x - w * 0.48, y - h * 0.72, w * 0.2, h * 0.34, w * 0.1); ctx.fill();
  roundRect(ctx, x + w * 0.28, y - h * 0.86, w * 0.2, h * 0.4, w * 0.1); ctx.fill();
  ctx.fillStyle = '#ff6b9d';
  ctx.beginPath(); ctx.arc(x, y - h - w * 0.05, w * 0.11, 0, Math.PI * 2); ctx.fill();
}

function drawRock(ctx, x, y, w) {
  ctx.fillStyle = '#9a5a44';
  ctx.beginPath();
  ctx.moveTo(x - w * 0.55, y); ctx.lineTo(x - w * 0.3, y - w * 0.62);
  ctx.lineTo(x + w * 0.12, y - w * 0.85); ctx.lineTo(x + w * 0.55, y - w * 0.3);
  ctx.lineTo(x + w * 0.6, y); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#b56f52';
  ctx.beginPath();
  ctx.moveTo(x - w * 0.3, y - w * 0.62); ctx.lineTo(x + w * 0.12, y - w * 0.85);
  ctx.lineTo(x + w * 0.2, y - w * 0.3); ctx.lineTo(x - w * 0.12, y - w * 0.25);
  ctx.closePath(); ctx.fill();
}

function drawBush(ctx, x, y, w) {
  ctx.fillStyle = '#7a8c3f';
  for (const [dx, dy, r] of [[-0.3, -0.22, 0.34], [0.05, -0.4, 0.42], [0.38, -0.2, 0.3]]) {
    ctx.beginPath(); ctx.arc(x + dx * w, y + dy * w, r * w, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#ffd76a';
  for (const [dx, dy] of [[-0.25, -0.35], [0.15, -0.55], [0.4, -0.3]]) {
    ctx.beginPath(); ctx.arc(x + dx * w, y + dy * w, w * 0.06, 0, Math.PI * 2); ctx.fill();
  }
}

function drawSign(ctx, x, y, w) {
  ctx.fillStyle = '#6b4632';
  ctx.fillRect(x - w * 0.05, y - w * 0.9, w * 0.1, w * 0.9);
  ctx.fillStyle = '#f4f1e6';
  roundRect(ctx, x - w * 0.42, y - w * 1.35, w * 0.84, w * 0.52, w * 0.08); ctx.fill();
  ctx.strokeStyle = '#d64541'; ctx.lineWidth = Math.max(1, w * 0.05); ctx.stroke();
  ctx.fillStyle = '#d64541';
  ctx.beginPath();
  ctx.moveTo(x - w * 0.24, y - w * 1.09); ctx.lineTo(x + w * 0.1, y - w * 1.09);
  ctx.lineTo(x + w * 0.1, y - w * 1.24); ctx.lineTo(x + w * 0.3, y - w * 1.09);
  ctx.lineTo(x + w * 0.1, y - w * 0.94); ctx.lineTo(x + w * 0.1, y - w * 1.09);
  ctx.closePath(); ctx.fill();
}

function drawTotem(ctx, x, y, w) {
  const h = w * 1.9;
  const bands = ['#d64541', '#f5b921', '#14c8b8', '#8b5cf6'];
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = bands[i];
    roundRect(ctx, x - w * 0.26, y - h + (h / 4) * i, w * 0.52, h / 4 - 2, w * 0.07); ctx.fill();
  }
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(x - w * 0.12, y - h * 0.87, w * 0.07, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(x + w * 0.12, y - h * 0.87, w * 0.07, 0, Math.PI * 2); ctx.fill();
}

function drawBillboard(ctx, x, y, w, label) {
  ctx.fillStyle = '#5a3a5e';
  ctx.fillRect(x - w * 0.42, y - w * 0.75, w * 0.09, w * 0.75);
  ctx.fillRect(x + w * 0.33, y - w * 0.75, w * 0.09, w * 0.75);
  const grad = ctx.createLinearGradient(x, y - w * 1.65, x, y - w * 0.7);
  grad.addColorStop(0, '#ff8c42'); grad.addColorStop(1, '#e63b6e');
  ctx.fillStyle = grad;
  roundRect(ctx, x - w * 0.85, y - w * 1.65, w * 1.7, w * 0.95, w * 0.1); ctx.fill();
  ctx.strokeStyle = '#fff3d6'; ctx.lineWidth = Math.max(1.5, w * 0.045); ctx.stroke();
  if (w > 34) text(ctx, label || 'SUNSET GP', x, y - w * 1.17, Math.min(w * 0.34, (w * 1.55) / Math.max(4, (label || '').length) * 1.7), '#fff7e0');
}

function drawGrandstand(ctx, x, y, w) {
  ctx.fillStyle = '#7c4a72';
  ctx.fillRect(x - w * 0.9, y - w * 0.85, w * 1.8, w * 0.85);
  const dots = ['#ffd76a', '#14c8b8', '#ef6fb0', '#f4f1e6', '#35a7e8'];
  for (let row = 0; row < 4; row++) {
    for (let i = 0; i < 10; i++) {
      ctx.fillStyle = dots[(row * 3 + i) % dots.length];
      ctx.beginPath();
      ctx.arc(x - w * 0.78 + i * w * 0.12, y - w * 0.72 + row * w * 0.18, Math.max(1, w * 0.038), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.fillStyle = '#e63b6e';
  ctx.beginPath();
  ctx.moveTo(x - w, y - w * 0.85); ctx.lineTo(x, y - w * 1.22); ctx.lineTo(x + w, y - w * 0.85);
  ctx.closePath(); ctx.fill();
}

function drawGantry(ctx, seg, width, height) {
  const scale = seg.p1.screen.scale;
  const roadW = seg.p1.screen.w;
  const cx = seg.p1.screen.x;
  const baseY = seg.p1.screen.y;
  const postH = scale * 2500 * height / 2;
  if (postH < 8 || postH > width) return;
  ctx.fillStyle = '#3b2b4f';
  ctx.fillRect(cx - roadW * 1.18, baseY - postH, Math.max(2, roadW * 0.07), postH);
  ctx.fillRect(cx + roadW * 1.11, baseY - postH, Math.max(2, roadW * 0.07), postH);
  const bannerH = postH * 0.30;
  const grad = ctx.createLinearGradient(cx, baseY - postH, cx, baseY - postH + bannerH);
  grad.addColorStop(0, '#14c8b8'); grad.addColorStop(1, '#0a7d72');
  ctx.fillStyle = grad;
  roundRect(ctx, cx - roadW * 1.22, baseY - postH, roadW * 2.44, bannerH, bannerH * 0.18); ctx.fill();
  ctx.strokeStyle = '#fff3d6'; ctx.lineWidth = Math.max(1.5, bannerH * 0.05); ctx.stroke();
  if (bannerH > 16) text(ctx, '★ SUNSET CANYON GP ★', cx, baseY - postH + bannerH / 2, bannerH * 0.52, '#ffffff');
  // Chequered flags on the posts.
  for (const side of [-1, 1]) {
    const fx = cx + side * roadW * 1.18;
    const fy = baseY - postH - bannerH * 0.42;
    const cell = bannerH * 0.16;
    for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) {
      ctx.fillStyle = (r + c) % 2 ? '#22222e' : '#f8f8f8';
      ctx.fillRect(fx + (side > 0 ? c : -c - 1) * cell, fy + r * cell, cell, cell);
    }
  }
}

function drawArch(ctx, seg, width) {
  const scale = seg.p1.screen.scale;
  const cx = seg.p1.screen.x + scale * 1.55 * ROAD_WIDTH * width / 2;
  const baseY = seg.p1.screen.y;
  const w = seg.p1.screen.w * 0.95;
  if (w < 10) return;
  ctx.strokeStyle = '#b56f52';
  ctx.lineWidth = w * 0.30;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.72, baseY);
  ctx.quadraticCurveTo(cx, baseY - w * 1.30, cx + w * 0.72, baseY);
  ctx.stroke();
  ctx.strokeStyle = '#d98a63';
  ctx.lineWidth = w * 0.13;
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.72, baseY);
  ctx.quadraticCurveTo(cx, baseY - w * 1.30, cx + w * 0.72, baseY);
  ctx.stroke();
}

function drawSprite(ctx, sprite, seg, width, height) {
  if (sprite.kind === 'gantry') { drawGantry(ctx, seg, width, height); return; }
  if (sprite.kind === 'arch') { drawArch(ctx, seg, width); return; }
  const scale = seg.p1.screen.scale;
  const destX = seg.p1.screen.x + (scale * sprite.offset * ROAD_WIDTH * width) / 2;
  const destY = seg.p1.screen.y;
  const w = scale * ROAD_WIDTH * width / 2 * 0.34 * (sprite.scale || 1);
  if (w < 2 || w > 350 || destX < -w * 2 || destX > width + w * 2) return;
  if (destY > seg.clip + 4) return;
  switch (sprite.kind) {
    case 'cactus': drawCactus(ctx, destX, destY, w); break;
    case 'rock': drawRock(ctx, destX, destY, w); break;
    case 'bush': drawBush(ctx, destX, destY, w); break;
    case 'sign': drawSign(ctx, destX, destY, w); break;
    case 'totem': drawTotem(ctx, destX, destY, w); break;
    case 'billboard': drawBillboard(ctx, destX, destY, w * 1.22, sprite.text); break;
    case 'grandstand': drawGrandstand(ctx, destX, destY, w * 1.18); break;
    default: break;
  }
}

// --- Karts -----------------------------------------------------------------

export function drawKart(ctx, x, y, w, color, dark, opts = {}) {
  const h = w * 0.72;
  ctx.save();
  ctx.translate(x, y);
  if (opts.spin) ctx.rotate(Math.sin(opts.spin * 14) * 0.5);
  else if (opts.tilt) ctx.rotate(opts.tilt);
  // Shadow
  ctx.fillStyle = 'rgba(60,20,40,0.35)';
  ctx.beginPath(); ctx.ellipse(0, 0, w * 0.56, h * 0.13, 0, 0, Math.PI * 2); ctx.fill();
  // Boost flames
  if (opts.flame) {
    for (const side of [-1, 1]) {
      const fx = side * w * 0.20;
      const len = h * (0.55 + Math.random() * 0.4);
      const grad = ctx.createLinearGradient(fx, -h * 0.16, fx, -h * 0.16 + len);
      grad.addColorStop(0, '#fff3b0'); grad.addColorStop(0.45, '#ff9f1c'); grad.addColorStop(1, 'rgba(230,59,78,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(fx - w * 0.075, -h * 0.18);
      ctx.lineTo(fx + w * 0.075, -h * 0.18);
      ctx.lineTo(fx, -h * 0.18 + len);
      ctx.closePath(); ctx.fill();
    }
  }
  // Rear wheels
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#22222e';
    roundRect(ctx, side * w * 0.50 - w * 0.11, -h * 0.42, w * 0.22, h * 0.42, w * 0.07); ctx.fill();
    ctx.fillStyle = '#f4f1e6';
    ctx.beginPath(); ctx.arc(side * w * 0.50, -h * 0.20, w * 0.062, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(side * w * 0.50, -h * 0.20, w * 0.032, 0, Math.PI * 2); ctx.fill();
  }
  // Body
  const bodyGrad = ctx.createLinearGradient(0, -h * 0.85, 0, 0);
  bodyGrad.addColorStop(0, color); bodyGrad.addColorStop(1, dark);
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(-w * 0.46, -h * 0.10);
  ctx.lineTo(-w * 0.40, -h * 0.52);
  ctx.lineTo(-w * 0.20, -h * 0.66);
  ctx.lineTo(w * 0.20, -h * 0.66);
  ctx.lineTo(w * 0.40, -h * 0.52);
  ctx.lineTo(w * 0.46, -h * 0.10);
  ctx.closePath(); ctx.fill();
  // Racing stripe + number roundel
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.fillRect(-w * 0.055, -h * 0.66, w * 0.11, h * 0.52);
  ctx.beginPath(); ctx.arc(0, -h * 0.34, w * 0.115, 0, Math.PI * 2); ctx.fill();
  if (w > 46) text(ctx, String(opts.number || ''), 0, -h * 0.335, w * 0.15, dark);
  // Exhausts
  ctx.fillStyle = '#8d99ae';
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.arc(side * w * 0.20, -h * 0.16, w * 0.055, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3b2b4f';
    ctx.beginPath(); ctx.arc(side * w * 0.20, -h * 0.16, w * 0.032, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#8d99ae';
  }
  // Seat + driver
  ctx.fillStyle = dark;
  roundRect(ctx, -w * 0.21, -h * 0.98, w * 0.42, h * 0.44, w * 0.09); ctx.fill();
  ctx.fillStyle = color;
  roundRect(ctx, -w * 0.17, -h * 0.94, w * 0.34, h * 0.36, w * 0.08); ctx.fill();
  // Arms to the wheel
  ctx.strokeStyle = color;
  ctx.lineWidth = w * 0.075;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-w * 0.16, -h * 0.82); ctx.lineTo(-w * 0.27, -h * 0.62); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(w * 0.16, -h * 0.82); ctx.lineTo(w * 0.27, -h * 0.62); ctx.stroke();
  // Helmet
  const helmGrad = ctx.createRadialGradient(-w * 0.06, -h * 1.22, w * 0.04, 0, -h * 1.08, w * 0.24);
  helmGrad.addColorStop(0, '#ffffff'); helmGrad.addColorStop(0.35, color); helmGrad.addColorStop(1, dark);
  ctx.fillStyle = helmGrad;
  ctx.beginPath(); ctx.arc(0, -h * 1.08, w * 0.205, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = dark;
  ctx.fillRect(-w * 0.020, -h * 1.285, w * 0.040, h * 0.30);
  // Spoiler
  ctx.fillStyle = dark;
  ctx.fillRect(-w * 0.34, -h * 0.80, w * 0.07, h * 0.24);
  ctx.fillRect(w * 0.27, -h * 0.80, w * 0.07, h * 0.24);
  const spoilGrad = ctx.createLinearGradient(-w * 0.5, 0, w * 0.5, 0);
  spoilGrad.addColorStop(0, dark); spoilGrad.addColorStop(0.5, color); spoilGrad.addColorStop(1, dark);
  ctx.fillStyle = spoilGrad;
  roundRect(ctx, -w * 0.46, -h * 0.88, w * 0.92, h * 0.11, h * 0.05); ctx.fill();
  // Bubble shield
  if (opts.shield) {
    ctx.strokeStyle = 'rgba(140,240,255,0.95)';
    ctx.lineWidth = Math.max(2, w * 0.028);
    ctx.fillStyle = 'rgba(140,240,255,0.16)';
    ctx.beginPath(); ctx.ellipse(0, -h * 0.58, w * 0.62, h * 0.72, 0, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.beginPath(); ctx.arc(-w * 0.28, -h * 1.05, w * 0.16, Math.PI * 0.9, Math.PI * 1.5); ctx.stroke();
  }
  ctx.restore();
  if (opts.label && w > 40 && w < 400) {
    ctx.font = `900 ${Math.max(11, w * 0.17)}px Arial, sans-serif`;
    const tw = ctx.measureText(opts.label).width + 14;
    ctx.fillStyle = 'rgba(35,16,48,0.72)';
    roundRect(ctx, x - tw / 2, y - h * 1.62, tw, Math.max(16, w * 0.24), 7); ctx.fill();
    text(ctx, opts.label, x, y - h * 1.62 + Math.max(16, w * 0.24) / 2, Math.max(11, w * 0.17), '#ffffff');
  }
}

// --- Item icons --------------------------------------------------------------

export function drawItemIcon(ctx, item, x, y, size) {
  ctx.save();
  ctx.translate(x, y);
  if (item === 'boost') {
    const grad = ctx.createLinearGradient(0, -size / 2, 0, size / 2);
    grad.addColorStop(0, '#fff3b0'); grad.addColorStop(0.55, '#ff9f1c'); grad.addColorStop(1, '#e63b4e');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, -size * 0.52);
    ctx.quadraticCurveTo(size * 0.42, -size * 0.08, size * 0.30, size * 0.30);
    ctx.quadraticCurveTo(size * 0.16, size * 0.52, 0, size * 0.52);
    ctx.quadraticCurveTo(-size * 0.16, size * 0.52, -size * 0.30, size * 0.30);
    ctx.quadraticCurveTo(-size * 0.42, -size * 0.08, 0, -size * 0.52);
    ctx.fill();
  } else if (item === 'shield') {
    ctx.strokeStyle = '#8cf0ff'; ctx.lineWidth = size * 0.09;
    ctx.fillStyle = 'rgba(140,240,255,0.25)';
    ctx.beginPath(); ctx.arc(0, 0, size * 0.42, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(-size * 0.14, -size * 0.16, size * 0.18, Math.PI * 0.9, Math.PI * 1.55); ctx.stroke();
  } else if (item === 'comet') {
    const grad = ctx.createLinearGradient(-size * 0.5, size * 0.3, size * 0.4, -size * 0.3);
    grad.addColorStop(0, 'rgba(139,92,246,0)'); grad.addColorStop(1, '#c4b5fd');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(size * 0.28, -size * 0.34);
    ctx.lineTo(-size * 0.52, size * 0.42);
    ctx.lineTo(size * 0.02, size * 0.28);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f5b921';
    ctx.beginPath(); ctx.arc(size * 0.22, -size * 0.18, size * 0.26, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff3b0';
    ctx.beginPath(); ctx.arc(size * 0.14, -size * 0.26, size * 0.11, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawItemBox(ctx, x, y, w, time) {
  const bob = Math.sin(time * 3.2 + x * 0.01) * w * 0.08;
  const s = w;
  ctx.save();
  ctx.translate(x, y - s * 0.75 + bob);
  ctx.rotate(Math.sin(time * 2.1) * 0.10);
  const grad = ctx.createLinearGradient(-s / 2, -s / 2, s / 2, s / 2);
  grad.addColorStop(0, '#ffe66d'); grad.addColorStop(0.5, '#ff9f1c'); grad.addColorStop(1, '#e63b6e');
  ctx.fillStyle = grad;
  roundRect(ctx, -s / 2, -s / 2, s, s, s * 0.18); ctx.fill();
  ctx.strokeStyle = '#fff7e0'; ctx.lineWidth = Math.max(1.5, s * 0.06); ctx.stroke();
  // Star
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? s * 0.17 : s * 0.34;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const px = Math.cos(a) * r; const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath(); ctx.fill();
  ctx.restore();
  // Glow on the road
  ctx.fillStyle = 'rgba(255,200,80,0.35)';
  ctx.beginPath(); ctx.ellipse(x, y, w * 0.62, w * 0.16, 0, 0, Math.PI * 2); ctx.fill();
}

function drawCoin(ctx, x, y, w, time) {
  const squish = Math.abs(Math.cos(time * 4 + x * 0.02)) * 0.75 + 0.25;
  ctx.save();
  ctx.translate(x, y - w * 0.55 + Math.sin(time * 3 + x) * w * 0.05);
  ctx.scale(squish, 1);
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath(); ctx.arc(0, 0, w * 0.42, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#d99a16'; ctx.lineWidth = Math.max(1.5, w * 0.09); ctx.stroke();
  ctx.fillStyle = '#fff3b0';
  ctx.beginPath(); ctx.arc(0, 0, w * 0.24, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// --- Sky ---------------------------------------------------------------------

function drawSky(ctx, width, height, skyOffset, time) {
  const horizon = height * 0.52;
  const grad = ctx.createLinearGradient(0, 0, 0, horizon);
  grad.addColorStop(0, '#2b1055');
  grad.addColorStop(0.38, '#7597de');
  grad.addColorStop(0.62, '#ff8c69');
  grad.addColorStop(0.85, '#ffb26b');
  grad.addColorStop(1, '#ffd9a0');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, horizon + 2);
  // Sun with a warm halo
  const sunX = width * 0.72 - skyOffset * width * 0.06;
  const sunY = horizon - height * 0.20;
  const halo = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, height * 0.34);
  halo.addColorStop(0, 'rgba(255,236,180,0.95)');
  halo.addColorStop(0.25, 'rgba(255,190,110,0.55)');
  halo.addColorStop(1, 'rgba(255,160,90,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, width, horizon);
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath(); ctx.arc(sunX, sunY, height * 0.062, 0, Math.PI * 2); ctx.fill();
  // Clouds
  ctx.fillStyle = 'rgba(255,214,190,0.52)';
  for (let i = 0; i < 7; i++) {
    const cx = ((i * 0.173 + 0.05 - skyOffset * 0.10) % 1.25) * width - width * 0.1;
    const cy = height * (0.07 + (i % 3) * 0.075);
    const cw = width * (0.038 + (i % 4) * 0.011);
    ctx.beginPath();
    ctx.ellipse(cx, cy, cw, cw * 0.22, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + cw * 0.5, cy + cw * 0.06, cw * 0.65, cw * 0.17, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Hot-air balloons
  const balloonColors = [['#e63b6e', '#ffd76a'], ['#14c8b8', '#f4f1e6'], ['#8b5cf6', '#ff9f1c']];
  for (let i = 0; i < 3; i++) {
    const bx = width * (0.16 + i * 0.30) - skyOffset * width * 0.05 + Math.sin(time * 0.3 + i * 2) * 8;
    const by = height * (0.16 + i * 0.05) + Math.cos(time * 0.4 + i) * 6;
    const br = height * 0.038;
    for (let s = 0; s < 5; s++) {
      ctx.fillStyle = balloonColors[i][s % 2];
      ctx.beginPath();
      ctx.ellipse(bx, by, br * Math.sin(((s + 0.5) / 5) * Math.PI) + 1, br, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(60,30,60,0.7)'; ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(bx - br * 0.5, by + br * 0.8); ctx.lineTo(bx - br * 0.22, by + br * 1.45);
    ctx.moveTo(bx + br * 0.5, by + br * 0.8); ctx.lineTo(bx + br * 0.22, by + br * 1.45);
    ctx.stroke();
    ctx.fillStyle = '#8a5a33';
    ctx.fillRect(bx - br * 0.26, by + br * 1.45, br * 0.52, br * 0.4);
  }
  // Mesas, two parallax layers
  const mesa = (baseY, hgt, color, offset, seed) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, horizon + 2);
    const step = width / 9;
    for (let i = 0; i <= 9; i++) {
      const xx = i * step - (offset % step);
      const hh = hgt * (0.55 + 0.45 * Math.abs(Math.sin(seed + i * 1.7)));
      ctx.lineTo(xx, baseY - hh);
      ctx.lineTo(xx + step * 0.55, baseY - hh);
      ctx.lineTo(xx + step * 0.8, baseY);
    }
    ctx.lineTo(width, horizon + 2);
    ctx.closePath(); ctx.fill();
  };
  mesa(horizon, height * 0.20, 'rgba(146,84,110,0.85)', skyOffset * width * 0.14, 1.3);
  mesa(horizon, height * 0.13, 'rgba(110,58,84,0.95)', skyOffset * width * 0.30, 4.1);
}

// --- Road ----------------------------------------------------------------------

function drawSegment(ctx, width, seg) {
  const p1 = seg.p1.screen;
  const p2 = seg.p2.screen;
  const c = seg.color;
  ctx.fillStyle = c.grass;
  ctx.fillRect(0, p2.y, width, p1.y - p2.y);
  const r1 = p1.w / 9;
  const r2 = p2.w / 9;
  polygon(ctx, p1.x - p1.w - r1, p1.y, p1.x - p1.w, p1.y, p2.x - p2.w, p2.y, p2.x - p2.w - r2, p2.y, c.rumble);
  polygon(ctx, p1.x + p1.w + r1, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x + p2.w + r2, p2.y, c.rumble);
  polygon(ctx, p1.x - p1.w, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x - p2.w, p2.y, c.road);
  // Shortcut shelf: a paved lane outside the right edge.
  if (seg.shortcut) {
    polygon(ctx,
      p1.x + p1.w * 1.06, p1.y, p1.x + p1.w * 2.02, p1.y,
      p2.x + p2.w * 2.02, p2.y, p2.x + p2.w * 1.06, p2.y, '#6b5a6e');
    if (seg.index % 6 < 3) {
      polygon(ctx,
        p1.x + p1.w * 1.50, p1.y, p1.x + p1.w * 1.60, p1.y,
        p2.x + p2.w * 1.60, p2.y, p2.x + p2.w * 1.50, p2.y, '#ffd76a');
    }
  }
  if (c.lane) {
    const l1 = p1.w / 42;
    const l2 = p2.w / 42;
    for (const off of [-0.5, 0, 0.5]) {
      polygon(ctx,
        p1.x + p1.w * off - l1, p1.y, p1.x + p1.w * off + l1, p1.y,
        p2.x + p2.w * off + l2, p2.y, p2.x + p2.w * off - l2, p2.y, c.lane);
    }
  }
  // Chequered start line
  if (seg.index === 0) {
    const cells = 10;
    for (let i = 0; i < cells; i++) {
      ctx.fillStyle = i % 2 ? '#22222e' : '#f8f8f8';
      const xa1 = p1.x - p1.w + (2 * p1.w * i) / cells;
      const xb1 = p1.x - p1.w + (2 * p1.w * (i + 1)) / cells;
      const xa2 = p2.x - p2.w + (2 * p2.w * i) / cells;
      const xb2 = p2.x - p2.w + (2 * p2.w * (i + 1)) / cells;
      polygon(ctx, xa1, p1.y, xb1, p1.y, xb2, p2.y, xa2, p2.y, ctx.fillStyle);
    }
  }
  // Boost pads glow on the tarmac
  for (const pad of seg.pads) {
    const cx1 = p1.x + p1.w * pad.x;
    const cx2 = p2.x + p2.w * pad.x;
    const w1 = p1.w * 0.34;
    const w2 = p2.w * 0.34;
    polygon(ctx, cx1 - w1, p1.y, cx1 + w1, p1.y, cx2 + w2, p2.y, cx2 - w2, p2.y, '#14c8b8');
    polygon(ctx, cx1 - w1 * 0.55, p1.y, cx1 + w1 * 0.55, p1.y, cx2 + w2 * 0.55, p2.y, cx2 - w2 * 0.55, p2.y, '#b8fff6');
  }
  if (seg.fog > 0.01) {
    ctx.fillStyle = `rgba(${FOG_COLOR},${Math.min(0.92, seg.fog)})`;
    ctx.fillRect(0, p2.y, width, p1.y - p2.y);
  }
}

// --- HUD -----------------------------------------------------------------------

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(35,16,48,0.66)';
  roundRect(ctx, x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,215,106,0.55)';
  ctx.lineWidth = 2; ctx.stroke();
}

function ordinal(n) {
  return ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'][n - 1] || `${n}th`;
}

function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(2).padStart(5, '0')}`;
}

function drawMinimap(ctx, track, state, x, y, size) {
  panel(ctx, x, y, size, size * 0.82);
  const pad = size * 0.12;
  const px = (p) => x + pad + p.x * (size - pad * 2);
  const py = (p) => y + pad * 0.7 + p.y * (size * 0.82 - pad * 1.4);
  ctx.strokeStyle = 'rgba(255,243,214,0.9)';
  ctx.lineWidth = Math.max(3, size * 0.045);
  ctx.lineJoin = 'round';
  ctx.beginPath();
  track.minimap.forEach((p, i) => (i === 0 ? ctx.moveTo(px(p), py(p)) : ctx.lineTo(px(p), py(p))));
  ctx.closePath(); ctx.stroke();
  const dot = (total, color, r) => {
    const idx = Math.floor(((total % track.trackLength) + track.trackLength) % track.trackLength / SEGMENT_LENGTH) % track.minimap.length;
    const p = track.minimap[idx];
    ctx.fillStyle = color;
    ctx.strokeStyle = '#2b1030'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(px(p), py(p), r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  };
  for (const r of state.rivals) dot(r.total, r.color, size * 0.035);
  dot(state.player.total, '#ffffff', size * 0.05);
  dot(state.player.total, PLAYER_COLOR.color, size * 0.034);
}

function drawHud(ctx, width, height, track, state) {
  const p = state.player;
  const u = Math.min(width, height) / 720;
  // Lap, top-left
  panel(ctx, 16 * u, 14 * u, 196 * u, 76 * u);
  text(ctx, 'LAP', 34 * u, 38 * u, 21 * u, '#ffd76a', 'left');
  text(ctx, `${p.lap} / ${TOTAL_LAPS}`, 34 * u, 70 * u, 36 * u, '#ffffff', 'left');
  text(ctx, `◎ ${p.coins}`, 150 * u, 66 * u, 24 * u, '#ffd76a', 'left');
  // Position, top-right
  panel(ctx, width - 212 * u, 14 * u, 196 * u, 76 * u);
  text(ctx, 'POS', width - 194 * u, 38 * u, 21 * u, '#ffd76a', 'left');
  text(ctx, `${ordinal(p.position)}`, width - 194 * u, 70 * u, 38 * u, p.position === 1 ? '#7dff9a' : '#ffffff', 'left');
  text(ctx, '/ 8', width - 84 * u, 72 * u, 24 * u, '#ffd9a0', 'left');
  // Race name + clock, top-centre
  panel(ctx, width / 2 - 170 * u, 14 * u, 340 * u, 62 * u);
  text(ctx, 'SUNSET CANYON GP', width / 2, 36 * u, 24 * u, '#ffd76a');
  text(ctx, formatTime(state.raceTime), width / 2, 62 * u, 22 * u, '#ffffff');
  // Minimap under position
  drawMinimap(ctx, track, state, width - 168 * u, 102 * u, 152 * u);
  // Item slot, bottom-left
  const slot = 104 * u;
  panel(ctx, 18 * u, height - slot - 18 * u, slot, slot);
  text(ctx, 'ITEM', 18 * u + slot / 2, height - slot - 2 * u, 17 * u, '#ffd76a');
  if (p.roulette > 0) {
    const items = ['boost', 'shield', 'comet'];
    drawItemIcon(ctx, items[Math.floor(state.time * 14) % 3], 18 * u + slot / 2, height - slot / 2 - 8 * u, slot * 0.62);
  } else if (p.item) {
    drawItemIcon(ctx, p.item, 18 * u + slot / 2, height - slot / 2 - 8 * u, slot * 0.66);
    text(ctx, { boost: 'TURBO', shield: 'SHIELD', comet: 'COMET' }[p.item], 18 * u + slot / 2, height - 34 * u, 17 * u, '#ffffff');
  } else {
    text(ctx, '?', 18 * u + slot / 2, height - slot / 2 - 8 * u, 52 * u, 'rgba(255,255,255,0.35)');
  }
  text(ctx, 'SPACE', 18 * u + slot / 2, height - 16 * u, 14 * u, '#ffd9a0');
  // Speed, bottom-right
  const kmh = Math.round((p.speed / MAX_SPEED) * 168);
  panel(ctx, width - 212 * u, height - 104 * u, 196 * u, 86 * u);
  text(ctx, `${kmh}`, width - 196 * u, height - 66 * u, 46 * u, p.boost > 0 ? '#7dff9a' : '#ffffff', 'left');
  text(ctx, 'km/h', width - 84 * u, height - 52 * u, 20 * u, '#ffd9a0', 'left');
  // Drift charge bar
  if (p.drifting || p.driftCharge > 0) {
    const bw = 240 * u;
    panel(ctx, width / 2 - bw / 2, height - 58 * u, bw, 30 * u);
    ctx.fillStyle = p.driftCharge > 0.55 ? '#ff9f1c' : '#35a7e8';
    roundRect(ctx, width / 2 - bw / 2 + 5 * u, height - 53 * u, (bw - 10 * u) * Math.min(1, p.driftCharge / 1.1), 20 * u, 9 * u);
    ctx.fill();
    text(ctx, p.driftCharge > 0.55 ? 'RELEASE FOR BOOST!' : 'DRIFTING…', width / 2, height - 74 * u, 19 * u, '#ffffff');
  }
  if (p.onShortcut) text(ctx, 'SHORTCUT!', width / 2, height * 0.30, 34 * u, '#7dff9a');
  // Banner
  if (state.banner && state.time < state.bannerUntil) {
    const pop = 1 + Math.max(0, state.bannerUntil - state.time - 1.25) * 0.5;
    text(ctx, state.banner, width / 2, height * 0.215, 54 * u * pop, '#ffe66d');
  }
}

// --- Screens -------------------------------------------------------------------

function drawTitle(ctx, width, height, state) {
  const u = Math.min(width, height) / 720;
  ctx.fillStyle = 'rgba(43,16,85,0.30)';
  ctx.fillRect(0, 0, width, height);
  text(ctx, 'SUNSET CANYON', width / 2, height * 0.17, 92 * u, '#ffe66d');
  text(ctx, 'KART GRAND PRIX', width / 2, height * 0.17 + 86 * u, 64 * u, '#ffffff');
  text(ctx, '8 karts · 3 laps · items, drifts & a canyon shortcut', width / 2, height * 0.17 + 150 * u, 27 * u, '#ffd9a0');
  const bw = 560 * u;
  panel(ctx, width / 2 - bw / 2, height * 0.60, bw, 168 * u);
  const lines = [
    '↑ / W accelerate    ↓ / S brake    ← → steer',
    'SHIFT drift (release for boost)    SPACE use item',
    'Grab ★ boxes for TURBO, SHIELD & HOMING COMET',
  ];
  lines.forEach((line, i) => text(ctx, line, width / 2, height * 0.60 + (42 + i * 42) * u, 24 * u, '#ffffff'));
  if (Math.floor(state.time * 1.6) % 2 === 0) {
    text(ctx, 'PRESS ENTER OR CLICK TO RACE', width / 2, height * 0.60 + 210 * u, 34 * u, '#7dff9a');
  }
}

function drawCountdown(ctx, width, height, state) {
  const u = Math.min(width, height) / 720;
  const shown = Math.ceil(state.countdown - 0.6);
  // Start lights
  const lights = shown >= 3 ? 1 : shown === 2 ? 2 : 3;
  panel(ctx, width / 2 - 110 * u, height * 0.16, 220 * u, 74 * u);
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = i < lights ? '#e63b4e' : 'rgba(255,255,255,0.22)';
    ctx.beginPath();
    ctx.arc(width / 2 + (i - 1) * 62 * u, height * 0.16 + 37 * u, 24 * u, 0, Math.PI * 2);
    ctx.fill();
  }
  if (shown > 0) text(ctx, String(shown), width / 2, height * 0.40, 150 * u, '#ffffff');
}

function drawFinish(ctx, width, height, state, standings) {
  const u = Math.min(width, height) / 720;
  const p = state.player;
  ctx.fillStyle = 'rgba(35,10,52,0.55)';
  ctx.fillRect(0, 0, width, height);
  // Confetti
  const colors = ['#ffd76a', '#14c8b8', '#ef6fb0', '#35a7e8', '#7dff9a'];
  for (let i = 0; i < 90; i++) {
    const cx = ((i * 137.5) % width);
    const cy = ((i * 89.3 + state.time * (60 + (i % 5) * 22)) % (height + 30)) - 15;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(i + state.time * 2);
    ctx.fillStyle = colors[i % colors.length];
    ctx.fillRect(-6 * u, -3 * u, 12 * u, 6 * u);
    ctx.restore();
  }
  text(ctx, p.position === 1 ? '🏆 YOU WIN!' : `FINISH — ${ordinal(p.position)}`, width / 2, height * 0.105, 78 * u, '#ffe66d');
  text(ctx, `Sunset Canyon GP · ${TOTAL_LAPS} laps · ${formatTime(p.finishTime)} · ◎ ${p.coins} sun coins`, width / 2, height * 0.105 + 58 * u, 27 * u, '#ffffff');
  // Podium
  const baseY = height * 0.68;
  const podium = [
    { row: standings[1], x: width / 2 - 250 * u, h: 96 * u, label: '2' },
    { row: standings[0], x: width / 2, h: 150 * u, label: '1' },
    { row: standings[2], x: width / 2 + 250 * u, h: 66 * u, label: '3' },
  ];
  for (const spot of podium) {
    if (!spot.row) continue;
    ctx.fillStyle = spot.label === '1' ? '#f5b921' : spot.label === '2' ? '#c9d4e3' : '#d98a63';
    roundRect(ctx, spot.x - 92 * u, baseY - spot.h, 184 * u, spot.h, 10 * u); ctx.fill();
    text(ctx, spot.label, spot.x, baseY - spot.h / 2, 58 * u, 'rgba(43,16,48,0.75)');
    drawKart(ctx, spot.x, baseY - spot.h - 6 * u, 168 * u, spot.row.color, spot.row.color, { number: spot.label });
    text(ctx, spot.row.name, spot.x, baseY - spot.h - 168 * u * 0.72 - 58 * u, 30 * u, spot.row.you ? '#7dff9a' : '#ffffff');
  }
  // Full standings
  const panelW = 620 * u;
  panel(ctx, width / 2 - panelW / 2, height * 0.70, panelW, 196 * u);
  standings.forEach((row, i) => {
    const col = i < 4 ? 0 : 1;
    const rowIdx = i % 4;
    const x = width / 2 - panelW / 2 + 36 * u + col * (panelW / 2);
    const y = height * 0.70 + (38 + rowIdx * 42) * u;
    ctx.fillStyle = row.color;
    ctx.beginPath(); ctx.arc(x + 10 * u, y, 11 * u, 0, Math.PI * 2); ctx.fill();
    text(ctx, `${i + 1}. ${row.name}${row.finished ? `  ${formatTime(row.finishTime)}` : ''}`, x + 34 * u, y, 25 * u, row.you ? '#7dff9a' : '#ffffff', 'left');
  });
  text(ctx, 'PRESS R OR CLICK TO RACE AGAIN', width / 2, height * 0.70 + 232 * u, 28 * u, '#ffd76a');
}

// --- Main draw -------------------------------------------------------------------

export function draw(ctx, width, height, track, race) {
  const state = race.state;
  const p = state.player;
  const zPos = ((p.total % track.trackLength) + track.trackLength) % track.trackLength;
  const playerSegment = findSegment(track, zPos + PLAYER_Z);
  const playerPercent = ((zPos + PLAYER_Z) % SEGMENT_LENGTH) / SEGMENT_LENGTH;
  const playerY = playerSegment.p1.world.y + (playerSegment.p2.world.y - playerSegment.p1.world.y) * playerPercent;

  // Sky parallax follows the road's turning.
  drawSky(ctx, width, height, (p.total / track.trackLength) * 2.2 % 1, state.time);

  const baseSegment = findSegment(track, zPos);
  const basePercent = (zPos % SEGMENT_LENGTH) / SEGMENT_LENGTH;
  let maxY = height;
  let x = 0;
  let dx = -(baseSegment.curve * basePercent);

  for (let n = 0; n < DRAW_DISTANCE; n++) {
    const seg = track.segments[(baseSegment.index + n) % track.segments.length];
    seg.looped = seg.index < baseSegment.index;
    seg.fog = Math.pow(n / DRAW_DISTANCE, 2.1) * 0.95;
    seg.clip = maxY;
    const camZ = zPos - (seg.looped ? track.trackLength : 0);
    project(seg.p1, p.x * ROAD_WIDTH - x, CAMERA_HEIGHT + playerY, camZ, width, height);
    project(seg.p2, p.x * ROAD_WIDTH - x - dx, CAMERA_HEIGHT + playerY, camZ, width, height);
    x += dx;
    dx += seg.curve;
    if (seg.p1.camera.z <= CAMERA_DEPTH || seg.p2.screen.y >= seg.p1.screen.y || seg.p2.screen.y >= maxY) continue;
    drawSegment(ctx, width, seg);
    maxY = seg.p1.screen.y;
  }

  // Sprites, pickups and rival karts, far to near.
  for (let n = DRAW_DISTANCE - 1; n > 0; n--) {
    const seg = track.segments[(baseSegment.index + n) % track.segments.length];
    for (const sprite of seg.sprites) drawSprite(ctx, sprite, seg, width, height);
    const scale = seg.p1.screen.scale;
    const roadHalf = seg.p1.screen.w;
    for (const box of seg.itemBoxes) {
      if (!box.active) continue;
      const bx = seg.p1.screen.x + roadHalf * box.x;
      const bw = roadHalf * 0.30;
      if (bw > 3 && bw < 175 && seg.p1.screen.y <= seg.clip + 4) drawItemBox(ctx, bx, seg.p1.screen.y, bw, state.time);
    }
    for (const coin of seg.coins) {
      if (!coin.active) continue;
      const cx = seg.p1.screen.x + roadHalf * coin.x;
      const cw = roadHalf * 0.20;
      if (cw > 3 && cw < 95 && seg.p1.screen.y <= seg.clip + 4) drawCoin(ctx, cx, seg.p1.screen.y, cw, state.time);
    }
    for (const rival of state.rivals) {
      const rSeg = findSegment(track, rival.total);
      if (rSeg.index !== seg.index) continue;
      const percent = (rival.total % SEGMENT_LENGTH) / SEGMENT_LENGTH;
      const spriteScale = seg.p1.screen.scale + (seg.p2.screen.scale - seg.p1.screen.scale) * percent;
      const destX = seg.p1.screen.x + (seg.p2.screen.x - seg.p1.screen.x) * percent
        + (spriteScale * rival.x * ROAD_WIDTH * width) / 2;
      const destY = seg.p1.screen.y + (seg.p2.screen.y - seg.p1.screen.y) * percent;
      const kartW = (spriteScale * ROAD_WIDTH * width) / 2 * 0.47;
      if (kartW < 4 || kartW > 640 || destY > seg.clip + kartW * 0.4) continue;
      const number = state.rivals.indexOf(rival) + 2;
      drawKart(ctx, destX, destY, kartW, rival.color, rival.dark, {
        number,
        label: state.mode === 'race' ? rival.name : null,
        spin: rival.spin > 0 ? rival.spin : 0,
        tilt: Math.sin(state.time * 6 + rival.phase) * 0.02,
      });
    }
    // The homing comet in flight.
    if (state.comet) {
      const cometTotal = p.total + state.comet.gap;
      if (findSegment(track, cometTotal).index === seg.index) {
        const percent = (cometTotal % SEGMENT_LENGTH) / SEGMENT_LENGTH;
        const spriteScale = seg.p1.screen.scale + (seg.p2.screen.scale - seg.p1.screen.scale) * percent;
        const destX = seg.p1.screen.x + (seg.p2.screen.x - seg.p1.screen.x) * percent
          + (spriteScale * state.comet.x * ROAD_WIDTH * width) / 2;
        const destY = seg.p1.screen.y + (seg.p2.screen.y - seg.p1.screen.y) * percent;
        const size = Math.min(125, (spriteScale * ROAD_WIDTH * width) / 2 * 0.5);
        if (size > 4) drawItemIcon(ctx, 'comet', destX, destY - size * 0.55, size);
      }
    }
  }

  // Player kart, big in the foreground.
  const u = Math.min(width, height) / 720;
  const bounce = p.speed > 400 ? Math.sin(state.time * (p.offroad ? 42 : 18)) * (p.offroad ? 5 : 1.6) * u * (p.speed / MAX_SPEED) : 0;
  const kartW = 300 * u;
  const kartX = width / 2 + p.steer * 14 * u;
  const kartY = height - 26 * u + bounce;
  drawKart(ctx, kartX, kartY, kartW, PLAYER_COLOR.color, PLAYER_COLOR.dark, {
    number: 1,
    tilt: p.drifting ? p.driftDir * 0.16 : p.steer * 0.05,
    spin: p.spin > 0 ? p.spin : 0,
    flame: p.boost > 0,
    shield: p.shield > 0,
  });
  // Particles (drift smoke, sparks, dust, boost flamelets)
  for (const pt of state.particles) {
    const alpha = Math.min(0.55, pt.life * 1.3);
    ctx.fillStyle = pt.kind === 'spark' ? `rgba(255,190,60,${alpha})`
      : pt.kind === 'flame' ? `rgba(255,140,50,${alpha})`
        : pt.kind === 'dust' ? `rgba(232,180,120,${alpha * 0.8})`
          : `rgba(240,240,245,${alpha * 0.75})`;
    ctx.beginPath();
    ctx.arc(pt.x * width, pt.y * height, pt.size * u * (1.15 - pt.life * 0.5), 0, Math.PI * 2);
    ctx.fill();
  }
  // Speed lines while boosting
  if (p.boost > 0) {
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 3 * u;
    for (let i = 0; i < 10; i++) {
      const angle = (i / 10) * Math.PI * 2 + state.time * 0.7;
      const r1 = Math.min(width, height) * 0.42;
      const r2 = r1 + 70 * u + Math.sin(state.time * 22 + i) * 26 * u;
      ctx.beginPath();
      ctx.moveTo(width / 2 + Math.cos(angle) * r1 * 1.5, height / 2 + Math.sin(angle) * r1);
      ctx.lineTo(width / 2 + Math.cos(angle) * r2 * 1.5, height / 2 + Math.sin(angle) * r2);
      ctx.stroke();
    }
  }

  if (state.mode === 'race' || state.mode === 'countdown') drawHud(ctx, width, height, track, state);
  if (state.mode === 'title') drawTitle(ctx, width, height, state);
  else if (state.mode === 'countdown') drawCountdown(ctx, width, height, state);
  else if (state.mode === 'finished') drawFinish(ctx, width, height, state, race.standings());
}
