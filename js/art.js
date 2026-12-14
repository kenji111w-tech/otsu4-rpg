// 絵：なめらかな陰影つきの仮の絵（ドット絵ではない）＋ ChatGPT／Gemini製の画像への差し替え
import { LOOKS } from './sprites.js';

export const Assets = { chars: {}, enemies: {}, bg: {} };
export async function loadAssets(base = '') {
  let list = { chars: [], enemies: [], bg: [] };
  try { list = await fetch(base + 'data/assets.json').then(r => r.json()); } catch (e) {}
  const load = (kind, id) => new Promise(res => { const im = new Image(); im.onload = () => { Assets[kind][id] = im; res(); }; im.onerror = () => res(); im.src = `${base}assets/${kind}/${id}.png`; });
  await Promise.all(['chars', 'enemies', 'bg'].flatMap(k => (list[k] || []).map(id => load(k, id))));
}

const shade = (hex, k) => { // k<0で暗く、k>0で明るく
  const n = parseInt(hex.replace('#', '').padEnd(6, '0').slice(0, 6), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const f = v => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k)));
  return `rgb(${f(r)},${f(g)},${f(b)})`;
};
function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
function lin(ctx, x0, y0, x1, y1, c) { const g = ctx.createLinearGradient(x0, y0, x1, y1); c.forEach((col, i) => g.addColorStop(i / (c.length - 1), col)); return g; }

// 人物（W×H、足元が下端）。3/4ビュー風のなめらかな絵
export function drawCharacter(ctx, W, H, lookKey, dir = 'down', useAsset = true, fr = 0) {
  const im = useAsset && Assets.chars[lookKey];
  if (im) { const s = Math.min(W / im.width, H / im.height); ctx.drawImage(im, (W - im.width * s) / 2, H - im.height * s, im.width * s, im.height * s); return; }
  const L = LOOKS[lookKey] || LOOKS.villager; const u = W / 100; const big = L.big ? 1.15 : 1, sm = L.small ? .85 : 1;
  ctx.save(); ctx.translate(W / 2, H); ctx.scale(sm, sm);
  const back = dir === 'up';
  if (dir === 'left' || dir === 'right') { drawCharacterSide(ctx, u, L, dir === 'left' ? -1 : 1, big, fr); ctx.restore(); return; }
  // 脚（歩くときは左右の足を交互に上げる）
  [-1, 1].forEach(s => { const lift = fr === 0 ? 0 : ((fr === 1) === (s < 0) ? 7 * u : 0);
    ctx.save(); ctx.translate(0, -lift); ctx.fillStyle = lin(ctx, s * 12 * u, 0, s * 12 * u + 10 * u, 0, [shade(L.cloth2, -.2), shade(L.cloth2, -.45)]); rr(ctx, s * 13 * u - 7 * u, -40 * u, 14 * u, 36 * u, 6 * u); ctx.fill();
    ctx.fillStyle = lin(ctx, 0, -8 * u, 0, 0, ['#6a4428', '#3a2414']); rr(ctx, s * 13 * u - 9 * u, -10 * u, 18 * u, 10 * u, 4 * u); ctx.fill(); ctx.restore(); });
  if (fr) ctx.translate(0, -2 * u); // 歩くときは体が少し上下する
  // 胴
  const bw = 46 * u * big; ctx.fillStyle = lin(ctx, -bw / 2, 0, bw / 2, 0, [shade(L.cloth, .18), L.cloth, shade(L.cloth, -.35)]);
  rr(ctx, -bw / 2, -92 * u, bw, 56 * u, 14 * u); ctx.fill();
  ctx.fillStyle = lin(ctx, 0, -50 * u, 0, -42 * u, [L.accent, shade(L.accent, -.3)]); ctx.fillRect(-bw / 2, -50 * u, bw, 7 * u);
  if (!back) { ctx.fillStyle = shade(L.cloth, -.25); ctx.fillRect(-2 * u, -90 * u, 4 * u, 40 * u); }
  // 腕
  [-1, 1].forEach(s => { ctx.fillStyle = lin(ctx, s * bw / 2, 0, s * (bw / 2 + 12 * u), 0, [shade(L.cloth, .05), shade(L.cloth, -.35)]); rr(ctx, s > 0 ? bw / 2 - 4 * u : -bw / 2 - 10 * u, -88 * u, 14 * u, 40 * u, 7 * u); ctx.fill();
    ctx.fillStyle = lin(ctx, 0, -52 * u, 0, -40 * u, [L.skin, shade(L.skin, -.2)]); ctx.beginPath(); ctx.arc(s * (bw / 2 + 3 * u), -46 * u, 7 * u, 0, 7); ctx.fill(); });
  // 持ち物
  if (L.scroll && !back) { ctx.fillStyle = lin(ctx, 0, -70 * u, 0, -50 * u, ['#fbf1d0', '#d9c58c']); rr(ctx, bw / 2 - 2 * u, -72 * u, 26 * u, 18 * u, 5 * u); ctx.fill(); ctx.fillStyle = '#9a6a2a'; ctx.fillRect(bw / 2 - 2 * u, -72 * u, 26 * u, 3 * u); }
  if (L.flask && !back) { const g = ctx.createRadialGradient(-bw / 2 - 6 * u, -50 * u, 1, -bw / 2 - 6 * u, -50 * u, 12 * u); g.addColorStop(0, '#d8fff8'); g.addColorStop(1, '#3fb8a8'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(-bw / 2 - 6 * u, -48 * u, 10 * u, 0, 7); ctx.fill(); ctx.fillStyle = '#ddd'; ctx.fillRect(-bw / 2 - 9 * u, -64 * u, 6 * u, 8 * u); }
  if (L.big && !back) { ctx.fillStyle = lin(ctx, 0, -120 * u, 0, -90 * u, ['#b07a40', '#6a4420']); rr(ctx, bw / 2 - 18 * u, -124 * u, 30 * u, 34 * u, 6 * u); ctx.fill(); ctx.fillStyle = '#444'; ctx.fillRect(bw / 2 - 18 * u, -114 * u, 30 * u, 3 * u); ctx.fillRect(bw / 2 - 18 * u, -100 * u, 30 * u, 3 * u); }
  // 頭（かわいらしく：頭を大きめに）
  ctx.save(); ctx.translate(0, -118 * u); ctx.scale(1.22, 1.22); ctx.translate(0, 118 * u);
  const hy = -122 * u, hr = 30 * u;
  const sk = ctx.createRadialGradient(-8 * u, hy - 8 * u, 4 * u, 0, hy, hr * 1.1); sk.addColorStop(0, shade(L.skin, .25)); sk.addColorStop(1, shade(L.skin, -.18));
  ctx.fillStyle = sk; ctx.beginPath(); ctx.ellipse(0, hy, hr * .95, hr, 0, 0, 7); ctx.fill();
  const hair = lin(ctx, 0, hy - hr, 0, hy + hr * .3, [shade(L.hair, .25), L.hair, shade(L.hair, -.35)]);
  if (!back) {
    // 目・口
    [-1, 1].forEach(s => { const ex = s * 11.5 * u, ey = hy + 5 * u;
      // 大きめの目：白目→色のついた瞳→黒目→光（大・小）→上のまつげ
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(ex, ey, 7 * u, 8.8 * u, 0, 0, 7); ctx.fill();
      const ir = ctx.createLinearGradient(0, ey - 8 * u, 0, ey + 8 * u); ir.addColorStop(0, '#22263a'); ir.addColorStop(.55, L.eye || '#4a5f9a'); ir.addColorStop(1, shade(L.eye || '#4a5f9a', .35)); ctx.fillStyle = ir; ctx.beginPath(); ctx.ellipse(ex + s * .6 * u, ey + 1 * u, 5.4 * u, 7.4 * u, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#14141f'; ctx.beginPath(); ctx.ellipse(ex + s * .6 * u, ey + 1.5 * u, 2.6 * u, 3.8 * u, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(ex - 1.6 * u, ey - 2.8 * u, 2.4 * u, 2.8 * u, 0, 0, 7); ctx.fill(); ctx.beginPath(); ctx.arc(ex + 2 * u, ey + 3.6 * u, 1.1 * u, 0, 7); ctx.fill();
      ctx.strokeStyle = '#2a1e1a'; ctx.lineWidth = 1.8 * u; ctx.lineCap = 'round'; ctx.beginPath(); ctx.ellipse(ex, ey, 7.2 * u, 9 * u, 0, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke();
      ctx.fillStyle = 'rgba(255,110,125,.38)'; ctx.beginPath(); ctx.ellipse(s * 20 * u, hy + 15 * u, 5.5 * u, 3.2 * u, 0, 0, 7); ctx.fill(); });
    ctx.strokeStyle = shade(L.skin, -.55); ctx.lineWidth = 1.7 * u; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(0, hy + 14 * u, 3.4 * u, .35, 2.8); ctx.stroke();
    if (L.glasses) { ctx.strokeStyle = '#334'; ctx.lineWidth = 2 * u; [-1, 1].forEach(s => { rr(ctx, s * 11 * u - 9 * u, hy - 3 * u, 18 * u, 14 * u, 4 * u); ctx.stroke(); }); ctx.beginPath(); ctx.moveTo(-2 * u, hy + 2 * u); ctx.lineTo(2 * u, hy + 2 * u); ctx.stroke(); }
    if (L.beard) { ctx.fillStyle = lin(ctx, 0, hy + 10 * u, 0, hy + 50 * u, ['#ffffff', '#cfcfd6']); ctx.beginPath(); ctx.moveTo(-22 * u, hy + 8 * u); ctx.quadraticCurveTo(-20 * u, hy + 46 * u, 0, hy + 54 * u); ctx.quadraticCurveTo(20 * u, hy + 46 * u, 22 * u, hy + 8 * u); ctx.quadraticCurveTo(0, hy + 22 * u, -22 * u, hy + 8 * u); ctx.fill(); }
  }
  // 髪
  ctx.fillStyle = hair;
  const st = L.style;
  if (st === 'spiky') { ctx.beginPath(); ctx.moveTo(-32 * u, hy + 4 * u); for (let i = 0; i <= 8; i++) { const a = Math.PI + i / 8 * Math.PI; const r1 = hr * 1.25, r0 = hr * .9; ctx.lineTo(Math.cos(a - .1) * r0, hy - 4 * u + Math.sin(a - .1) * r0); ctx.lineTo(Math.cos(a) * r1, hy - 6 * u + Math.sin(a) * r1); } ctx.lineTo(32 * u, hy + 4 * u); ctx.quadraticCurveTo(0, hy - 18 * u, -32 * u, hy + 4 * u); ctx.fill(); }
  else if (st === 'neat') { ctx.beginPath(); ctx.moveTo(-31 * u, hy + 8 * u); ctx.quadraticCurveTo(-34 * u, hy - 34 * u, 0, hy - 33 * u); ctx.quadraticCurveTo(34 * u, hy - 34 * u, 31 * u, hy + 8 * u); ctx.quadraticCurveTo(18 * u, hy - 16 * u, -6 * u, hy - 14 * u); ctx.quadraticCurveTo(-24 * u, hy - 10 * u, -31 * u, hy + 8 * u); ctx.fill(); }
  else if (st === 'bald') { ctx.beginPath(); ctx.ellipse(-28 * u, hy + 2 * u, 6 * u, 10 * u, 0, 0, 7); ctx.ellipse(28 * u, hy + 2 * u, 6 * u, 10 * u, 0, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.beginPath(); ctx.ellipse(-8 * u, hy - 20 * u, 10 * u, 5 * u, -.3, 0, 7); ctx.fill(); }
  else if (st === 'hood') { ctx.fillStyle = lin(ctx, 0, hy - 40 * u, 0, hy + 30 * u, [shade(L.cloth2, .2), L.cloth2]); ctx.beginPath(); ctx.moveTo(-36 * u, hy + 28 * u); ctx.quadraticCurveTo(-40 * u, hy - 44 * u, 0, hy - 42 * u); ctx.quadraticCurveTo(40 * u, hy - 44 * u, 36 * u, hy + 28 * u); ctx.lineTo(26 * u, hy + 28 * u); ctx.quadraticCurveTo(28 * u, hy - 22 * u, 0, hy - 22 * u); ctx.quadraticCurveTo(-28 * u, hy - 22 * u, -26 * u, hy + 28 * u); ctx.fill(); ctx.fillStyle = hair; ctx.beginPath(); ctx.ellipse(0, hy - 18 * u, 22 * u, 8 * u, 0, 0, 7); ctx.fill(); }
  else if (st === 'band') { ctx.beginPath(); ctx.ellipse(0, hy - 14 * u, 31 * u, 20 * u, 0, Math.PI, 0); ctx.fill(); ctx.fillStyle = lin(ctx, 0, hy - 16 * u, 0, hy - 8 * u, ['#e53935', '#a01818']); ctx.fillRect(-31 * u, hy - 16 * u, 62 * u, 8 * u); }
  else if (st === 'helmet') { ctx.fillStyle = lin(ctx, 0, hy - 44 * u, 0, hy - 4 * u, [shade(L.cloth, .3), shade(L.cloth, -.3)]); ctx.beginPath(); ctx.ellipse(0, hy - 10 * u, 36 * u, 30 * u, 0, Math.PI, 0); ctx.fill(); ctx.fillRect(-40 * u, hy - 12 * u, 80 * u, 6 * u); ctx.fillStyle = L.accent; ctx.fillRect(-4 * u, hy - 40 * u, 8 * u, 28 * u); }
  if (back && st !== 'bald' && st !== 'hood') { ctx.fillStyle = hair; ctx.beginPath(); ctx.ellipse(0, hy, hr * .97, hr, 0, 0, 7); ctx.fill(); }
  ctx.restore(); // 頭の拡大
  ctx.restore();
}

// 横向きの人物（右向きに描き、左向きは左右反転）
function drawCharacterSide(ctx, u, L, side, big, fr) {
  ctx.scale(side, 1);
  const sw = fr === 0 ? 0 : (fr === 1 ? 1 : -1); // 歩くときは足と腕を前後に振る
  [[-1, '#3a2414'], [1, '#6a4428']].forEach(([s, shoe]) => { const off = s * sw * 9 * u;
    ctx.fillStyle = lin(ctx, -8 * u, 0, 8 * u, 0, [shade(L.cloth2, s < 0 ? -.45 : -.2), shade(L.cloth2, s < 0 ? -.6 : -.4)]); rr(ctx, off - 7 * u, -40 * u, 14 * u, 36 * u, 6 * u); ctx.fill();
    ctx.fillStyle = shoe; rr(ctx, off - 7 * u, -10 * u, 22 * u, 10 * u, 4 * u); ctx.fill(); });
  if (fr) ctx.translate(0, -2 * u);
  const bw = 32 * u * big;
  if (L.big) { ctx.fillStyle = lin(ctx, 0, -120 * u, 0, -60 * u, ['#b07a40', '#6a4420']); rr(ctx, -bw / 2 - 18 * u, -100 * u, 22 * u, 50 * u, 6 * u); ctx.fill(); }
  // 奥の腕
  ctx.save(); ctx.translate(0, -86 * u); ctx.rotate(-sw * .35); ctx.fillStyle = shade(L.cloth, -.45); rr(ctx, -6 * u, 0, 12 * u, 38 * u, 6 * u); ctx.fill(); ctx.restore();
  ctx.fillStyle = lin(ctx, -bw / 2, 0, bw / 2, 0, [shade(L.cloth, -.3), L.cloth, shade(L.cloth, .12)]); rr(ctx, -bw / 2, -92 * u, bw, 56 * u, 13 * u); ctx.fill();
  ctx.fillStyle = lin(ctx, 0, -50 * u, 0, -42 * u, [L.accent, shade(L.accent, -.3)]); ctx.fillRect(-bw / 2, -50 * u, bw, 7 * u);
  // 手前の腕
  ctx.save(); ctx.translate(0, -86 * u); ctx.rotate(sw * .35); ctx.fillStyle = lin(ctx, -6 * u, 0, 6 * u, 0, [shade(L.cloth, .05), shade(L.cloth, -.25)]); rr(ctx, -6 * u, 0, 12 * u, 38 * u, 6 * u); ctx.fill();
  ctx.fillStyle = L.skin; ctx.beginPath(); ctx.arc(0, 40 * u, 7 * u, 0, 7); ctx.fill(); ctx.restore();
  if (L.scroll) { ctx.fillStyle = lin(ctx, 0, -70 * u, 0, -50 * u, ['#fbf1d0', '#d9c58c']); rr(ctx, 4 * u, -58 * u, 22 * u, 14 * u, 4 * u); ctx.fill(); }
  // 頭（かわいらしく：頭を大きめに）
  ctx.save(); ctx.translate(0, -118 * u); ctx.scale(1.22, 1.22); ctx.translate(0, 118 * u);
  const hy = -122 * u, hr = 30 * u;
  const sk = ctx.createRadialGradient(8 * u, hy - 8 * u, 4 * u, 0, hy, hr * 1.1); sk.addColorStop(0, shade(L.skin, .25)); sk.addColorStop(1, shade(L.skin, -.18));
  ctx.fillStyle = sk; ctx.beginPath(); ctx.ellipse(0, hy, hr * .92, hr, 0, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.ellipse(hr * .85, hy + 6 * u, 5 * u, 6 * u, 0, 0, 7); ctx.fill(); // 鼻
  const ex = 14 * u, ey = hy + 4 * u;
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(ex, ey, 5.6 * u, 8.6 * u, 0, 0, 7); ctx.fill();
  ctx.fillStyle = L.eye || '#3a4a7a'; ctx.beginPath(); ctx.ellipse(ex + 1.5 * u, ey + 1 * u, 4.2 * u, 7 * u, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#14141f'; ctx.beginPath(); ctx.ellipse(ex + 2 * u, ey + 1.5 * u, 2.2 * u, 3.8 * u, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(ex, ey - 2.6 * u, 2 * u, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,110,125,.36)'; ctx.beginPath(); ctx.ellipse(10 * u, hy + 14 * u, 5 * u, 3 * u, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = shade(L.skin, -.5); ctx.lineWidth = 1.8 * u; ctx.beginPath(); ctx.moveTo(18 * u, hy + 16 * u); ctx.lineTo(24 * u, hy + 15 * u); ctx.stroke();
  if (L.glasses) { ctx.strokeStyle = '#334'; ctx.lineWidth = 2 * u; rr(ctx, ex - 8 * u, hy - 3 * u, 16 * u, 14 * u, 4 * u); ctx.stroke(); ctx.beginPath(); ctx.moveTo(ex - 8 * u, hy + 2 * u); ctx.lineTo(-10 * u, hy); ctx.stroke(); }
  if (L.beard) { ctx.fillStyle = lin(ctx, 0, hy + 10 * u, 0, hy + 50 * u, ['#ffffff', '#cfcfd6']); ctx.beginPath(); ctx.moveTo(-6 * u, hy + 10 * u); ctx.quadraticCurveTo(0, hy + 50 * u, 16 * u, hy + 52 * u); ctx.quadraticCurveTo(30 * u, hy + 30 * u, 26 * u, hy + 10 * u); ctx.fill(); }
  // 髪（後ろ側を広くおおう）
  const hair = lin(ctx, 0, hy - hr, 0, hy + hr * .3, [shade(L.hair, .25), L.hair, shade(L.hair, -.35)]);
  const st = L.style;
  if (st === 'helmet') { ctx.fillStyle = lin(ctx, 0, hy - 44 * u, 0, hy - 4 * u, [shade(L.cloth, .3), shade(L.cloth, -.3)]); ctx.beginPath(); ctx.ellipse(0, hy - 10 * u, 34 * u, 30 * u, 0, Math.PI, 0); ctx.fill(); ctx.fillRect(-36 * u, hy - 12 * u, 76 * u, 6 * u); ctx.fillStyle = L.accent; ctx.fillRect(-4 * u, hy - 40 * u, 8 * u, 28 * u); return; }
  if (st === 'hood') { ctx.fillStyle = lin(ctx, 0, hy - 40 * u, 0, hy + 30 * u, [shade(L.cloth2, .2), L.cloth2]); ctx.beginPath(); ctx.moveTo(-34 * u, hy + 30 * u); ctx.quadraticCurveTo(-40 * u, hy - 42 * u, 6 * u, hy - 40 * u); ctx.quadraticCurveTo(30 * u, hy - 36 * u, 22 * u, hy - 14 * u); ctx.quadraticCurveTo(0, hy - 20 * u, -4 * u, hy + 30 * u); ctx.fill(); return; }
  ctx.fillStyle = hair;
  if (st === 'bald') { ctx.beginPath(); ctx.ellipse(-20 * u, hy + 4 * u, 8 * u, 12 * u, 0, 0, 7); ctx.fill(); ctx.restore(); return; }
  ctx.beginPath(); ctx.moveTo(26 * u, hy - 12 * u);
  if (st === 'spiky') { for (let i = 0; i <= 6; i++) { const a = -Math.PI * .15 - i / 6 * Math.PI * .95; ctx.lineTo(Math.cos(a) * hr * 1.25, hy - 6 * u + Math.sin(a) * hr * 1.25); ctx.lineTo(Math.cos(a - .12) * hr * .95, hy - 4 * u + Math.sin(a - .12) * hr * .95); } }
  else ctx.quadraticCurveTo(10 * u, hy - 40 * u, -24 * u, hy - 24 * u);
  ctx.quadraticCurveTo(-36 * u, hy, -26 * u, hy + 20 * u); ctx.quadraticCurveTo(-8 * u, hy + 10 * u, -4 * u, hy - 6 * u); ctx.quadraticCurveTo(10 * u, hy - 14 * u, 26 * u, hy - 12 * u); ctx.fill();
  if (st === 'band') { ctx.fillStyle = lin(ctx, 0, hy - 16 * u, 0, hy - 8 * u, ['#e53935', '#a01818']); ctx.fillRect(-30 * u, hy - 16 * u, 58 * u, 8 * u); ctx.fillRect(-36 * u, hy - 14 * u, 10 * u, 18 * u); }
  ctx.restore(); // 頭の拡大
}

// ---- 魔物（なめらかな描き方）。画像があれば画像を使う ----
const glow = (ctx, x, y, r, c0, c1) => { const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, c0); g.addColorStop(1, c1); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); };
function eyes(ctx, cx, cy, gap, r, look = 0) {
  // かわいらしい目：白目→色のついた瞳→黒目→光（大・小）→上のふち
  [-1, 1].forEach(s => { const x = cx + s * gap; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(x, cy, r, r * 1.2, 0, 0, 7); ctx.fill();
    const ix = x + look * r * .3, iy = cy + r * .18, ir = ctx.createLinearGradient(0, iy - r, 0, iy + r); ir.addColorStop(0, '#1c1c30'); ir.addColorStop(.6, '#3a3f6a'); ir.addColorStop(1, '#6a78b8');
    ctx.fillStyle = ir; ctx.beginPath(); ctx.ellipse(ix, iy, r * .66, r * .88, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#0e0e18'; ctx.beginPath(); ctx.ellipse(ix, iy + r * .08, r * .32, r * .44, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(ix - r * .26, iy - r * .34, r * .26, r * .3, 0, 0, 7); ctx.fill(); ctx.beginPath(); ctx.arc(ix + r * .26, iy + r * .38, r * .12, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(20,16,24,.85)'; ctx.lineWidth = Math.max(1.2, r * .16); ctx.lineCap = 'round'; ctx.beginPath(); ctx.ellipse(x, cy, r * 1.02, r * 1.22, 0, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); });
}
function goo(ctx, cx, cy, R, base) {
  const g = ctx.createRadialGradient(cx - R * .35, cy - R * .4, R * .1, cx, cy, R * 1.15); g.addColorStop(0, shade(base, .55)); g.addColorStop(.55, base); g.addColorStop(1, shade(base, -.45));
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(cx - R, cy + R * .6); ctx.bezierCurveTo(cx - R * 1.15, cy - R * .2, cx - R * .5, cy - R * 1.15, cx, cy - R * 1.05); ctx.bezierCurveTo(cx + R * .5, cy - R * 1.15, cx + R * 1.15, cy - R * .2, cx + R, cy + R * .6); ctx.quadraticCurveTo(cx, cy + R * .85, cx - R, cy + R * .6); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.beginPath(); ctx.ellipse(cx - R * .42, cy - R * .5, R * .14, R * .26, -.5, 0, 7); ctx.fill();
}
export const ENEMY_HQ = {
  kemurin(ctx, cx, cy, R, t) {
    for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28 + t / 30, rr2 = R * (.42 + .06 * Math.sin(t / 9 + i)); glow(ctx, cx + Math.cos(a) * R * .48, cy + Math.sin(a) * R * .32, rr2, 'rgba(210,210,220,.95)', 'rgba(120,120,135,0)'); }
    glow(ctx, cx, cy, R * .62, 'rgba(225,225,232,1)', 'rgba(150,150,165,.2)');
    eyes(ctx, cx, cy - R * .05, R * .2, R * .1); ctx.strokeStyle = '#334'; ctx.lineWidth = R * .04; ctx.beginPath(); ctx.arc(cx, cy + R * .13, R * .1, .3, 2.8); ctx.stroke();
  },
  // ヒバナ：線香花火・グラインダーの火花。丸い顔や放射状の輪は描かない
  hibana(ctx, cx, cy, R, t) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const n = 26;
    for (let i = 0; i < n; i++) {
      const seed = (i * 97.13) % 1, life = ((t * 0.035 + i / n) % 1);
      const ang = -0.35 + (seed - .5) * 1.4 + Math.sin(i * 3.1) * .25; // 右上〜右下へ流れる
      const dist = R * (.25 + life * 1.25), len = R * (.18 + .3 * (1 - life));
      const x1 = cx + Math.cos(ang) * dist, y1 = cy + Math.sin(ang) * dist + life * life * R * .35;
      const x0 = x1 - Math.cos(ang) * len, y0 = y1 - Math.sin(ang) * len;
      const g = ctx.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, 'rgba(255,140,30,0)'); g.addColorStop(1, `rgba(255,240,180,${1 - life})`);
      ctx.strokeStyle = g; ctx.lineWidth = R * (STYLE.dot ? .07 : .035) * (1 - life * .6); ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
      if (life > .6 && i % 3 === 0) { ctx.strokeStyle = `rgba(255,220,120,${(1 - life) * 1.5})`; ctx.lineWidth = R * .015; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x1 + R * .08, y1 - R * .06); ctx.moveTo(x1, y1); ctx.lineTo(x1 + R * .07, y1 + R * .07); ctx.stroke(); }
    }
    if (!STYLE.dot) glow(ctx, cx, cy, R * .55, 'rgba(255,170,60,.55)', 'rgba(255,90,0,0)');
    glow(ctx, cx, cy, R * (STYLE.dot ? .1 : .2), 'rgba(255,255,240,1)', 'rgba(255,220,120,.2)');
    ctx.restore();
    // 小さな芯にいたずらっぽい目
    ctx.fillStyle = '#3a1500'; [-1, 1].forEach(s => { ctx.beginPath(); ctx.ellipse(cx + s * R * .07, cy - R * .02, R * .025, R * .04, 0, 0, 7); ctx.fill(); });
  },
  nazono(ctx, cx, cy, R, t) {
    const hue = (t * 2) % 360; ctx.save(); ctx.globalAlpha = .9; goo(ctx, cx, cy + R * .1, R, hslToHex(hue, .6, .55)); ctx.restore();
    ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.font = `bold ${R * .6}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('?', cx, cy + R * .2);
    eyes(ctx, cx, cy - R * .25, R * .32, R * .11);
  },
  niselabel(ctx, cx, cy, R, t) {
    goo(ctx, cx, cy + R * .1, R, '#3fb45a');
    ctx.save(); ctx.translate(cx + R * .12, cy + R * .25); ctx.rotate(-.15 + Math.sin(t / 20) * .05);
    ctx.fillStyle = lin(ctx, 0, -R * .2, 0, R * .2, ['#fffbea', '#e8dcb0']); ctx.fillRect(-R * .45, -R * .2, R * .9, R * .4); ctx.strokeStyle = '#a33'; ctx.lineWidth = R * .03; ctx.strokeRect(-R * .42, -R * .17, R * .84, R * .34);
    ctx.fillStyle = '#a33'; ctx.font = `bold ${R * .2}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('灯油?', 0, 0); ctx.restore();
    eyes(ctx, cx, cy - R * .32, R * .3, R * .12, Math.sin(t / 15));
  },
  hakarin(ctx, cx, cy, R, t) {
    const brass = (x0, y0, x1, y1) => lin(ctx, x0, y0, x1, y1, ['#fff0b0', '#d9a83a', '#8a6418']);
    const tilt = Math.sin(t / 18) * .22;
    ctx.fillStyle = brass(cx - R * .1, 0, cx + R * .1, 0); ctx.fillRect(cx - R * .07, cy - R * .6, R * .14, R * 1.3);
    ctx.fillStyle = brass(0, cy + R * .6, 0, cy + R * .85); ctx.beginPath(); ctx.ellipse(cx, cy + R * .75, R * .5, R * .12, 0, 0, 7); ctx.fill();
    ctx.save(); ctx.translate(cx, cy - R * .6); ctx.rotate(tilt); ctx.fillStyle = brass(0, -R * .05, 0, R * .05); ctx.fillRect(-R * .9, -R * .04, R * 1.8, R * .08);
    [-1, 1].forEach(sd => { ctx.strokeStyle = '#8a6418'; ctx.lineWidth = R * .02; ctx.beginPath(); ctx.moveTo(sd * R * .8, 0); ctx.lineTo(sd * R * .8 - R * .2, R * .45); ctx.moveTo(sd * R * .8, 0); ctx.lineTo(sd * R * .8 + R * .2, R * .45); ctx.stroke();
      ctx.fillStyle = brass(0, R * .4, 0, R * .55); ctx.beginPath(); ctx.ellipse(sd * R * .8, R * .48, R * .3, R * .09, 0, 0, 7); ctx.fill(); });
    ctx.restore(); glow(ctx, cx, cy - R * .1, R * .34, '#ffe9a0', '#b8862a'); eyes(ctx, cx, cy - R * .14, R * .13, R * .08);
  },
  mimic(ctx, cx, cy, R, t) {
    const open = (Math.sin(t / 10) + 1) * .1 + .1, wood = (y0, y1) => lin(ctx, 0, y0, 0, y1, ['#b07a40', '#6a4420']);
    ctx.fillStyle = wood(cy - R * .1, cy + R * .8); rr(ctx, cx - R, cy - R * .1, R * 2, R * .9, R * .08); ctx.fill();
    ctx.fillStyle = '#3a0a10'; ctx.fillRect(cx - R * .9, cy - R * .1 - R * open * 2, R * 1.8, R * open * 2);
    ctx.fillStyle = '#f4f0e0'; for (let i = 0; i < 8; i++) { ctx.beginPath(); ctx.moveTo(cx - R * .88 + i * R * .22, cy - R * .1); ctx.lineTo(cx - R * .77 + i * R * .22, cy - R * .26); ctx.lineTo(cx - R * .66 + i * R * .22, cy - R * .1); ctx.fill(); }
    ctx.save(); ctx.translate(cx, cy - R * .1 - R * open * 2); ctx.fillStyle = wood(-R * .5, 0); rr(ctx, -R, -R * .5, R * 2, R * .5, R * .1); ctx.fill(); ctx.fillStyle = '#e8b830'; ctx.fillRect(-R, -R * .3, R * 2, R * .07); ctx.restore();
    ctx.fillStyle = '#e8b830'; ctx.fillRect(cx - R, cy + R * .3, R * 2, R * .07); rr(ctx, cx - R * .1, cy + R * .08, R * .2, R * .28, R * .04); ctx.fill();
    eyes(ctx, cx, cy - R * .1 - R * open * 2 - R * .28, R * .4, R * .1);
  },
  ogre(ctx, cx, cy, R, t) {
    const b = Math.sin(t / 12) * R * .03, skin = (x0, x1) => lin(ctx, x0, 0, x1, 0, ['#9ab05a', '#6b7a3a', '#3e4a1e']);
    ctx.fillStyle = skin(cx - R * .7, cx + R * .7); ctx.beginPath(); ctx.ellipse(cx, cy + R * .25 + b, R * .72, R * .66, 0, 0, 7); ctx.fill();
    ctx.fillStyle = lin(ctx, 0, cy + R * .4, 0, cy + R * .7, ['#7a5530', '#4a3018']); ctx.fillRect(cx - R * .6, cy + R * .45 + b, R * 1.2, R * .2);
    glow(ctx, cx, cy - R * .5 + b, R * .4, '#a8c06a', '#56662a');
    ctx.fillStyle = lin(ctx, 0, cy - R * 1.05, 0, cy - R * .8, ['#fff', '#cfc8b0']); [-1, 1].forEach(s => { ctx.beginPath(); ctx.moveTo(cx + s * R * .25, cy - R * .8 + b); ctx.lineTo(cx + s * R * .18, cy - R * 1.08 + b); ctx.lineTo(cx + s * R * .08, cy - R * .82 + b); ctx.fill(); });
    eyes(ctx, cx, cy - R * .55 + b, R * .14, R * .08); ctx.fillStyle = '#2a1a0a'; rr(ctx, cx - R * .16, cy - R * .36 + b, R * .32, R * .06, R * .03); ctx.fill();
    ctx.fillStyle = lin(ctx, cx + R * .45, 0, cx + R * .95, 0, ['#c08a50', '#7a5028']); rr(ctx, cx + R * .45, cy - R * .2 + b, R * .5, R * .72, R * .08); ctx.fill();
    ctx.fillStyle = '#444'; ctx.fillRect(cx + R * .45, cy - R * .05 + b, R * .5, R * .05); ctx.fillRect(cx + R * .45, cy + R * .32 + b, R * .5, R * .05);
    ctx.fillStyle = '#fffbea'; ctx.fillRect(cx + R * .53, cy + R * .04 + b, R * .34, R * .2); ctx.fillStyle = '#a33'; ctx.font = `bold ${R * .14}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('仮', cx + R * .7, cy + R * .14 + b);
  },
  // カクレタンク：姿を変えるタンク（地下・移動・屋外…）
  kakuretank(ctx, cx, cy, R, t) {
    const ph = Math.floor(t / 90) % 3, steel = (x0, x1) => lin(ctx, x0, 0, x1, 0, ['#d8dde6', '#9aa4b4', '#5a6474']);
    if (ph === 1) { // 移動タンク（車）
      ctx.fillStyle = steel(cx - R, cx + R); ctx.beginPath(); ctx.ellipse(cx + R * .1, cy, R * .75, R * .38, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#c0392b'; rr(ctx, cx - R * 1.0, cy - R * .25, R * .4, R * .55, R * .06); ctx.fill(); ctx.fillStyle = '#9ad'; ctx.fillRect(cx - R * .95, cy - R * .18, R * .22, R * .18);
      ctx.fillStyle = '#222'; [-.75, -.1, .55].forEach(k => { ctx.beginPath(); ctx.arc(cx + k * R, cy + R * .38, R * .14, 0, 7); ctx.fill(); });
    } else { // 屋外タンク（円筒）
      const h = ph === 2 ? .45 : .8;
      ctx.fillStyle = steel(cx - R * .7, cx + R * .7); ctx.fillRect(cx - R * .7, cy - R * h, R * 1.4, R * (h + .45));
      ctx.fillStyle = '#c8ced8'; ctx.beginPath(); ctx.ellipse(cx, cy - R * h, R * .7, R * .16, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#8a929e'; ctx.beginPath(); ctx.ellipse(cx, cy + R * .45, R * .7, R * .16, 0, 0, Math.PI); ctx.fill();
      if (ph === 2) { ctx.fillStyle = lin(ctx, 0, cy + R * .3, 0, cy + R * .8, ['#7a5a3a', '#4a3420']); ctx.fillRect(cx - R, cy + R * .35, R * 2, R * .45); }
    }
    eyes(ctx, cx + (ph === 1 ? R * .1 : 0), cy - R * .12, R * .2, R * .1, Math.sin(t / 20));
  },
  // ムキョカ・ゴーレム：許可なく積み上げたれんがの体
  mukyoka(ctx, cx, cy, R, t) {
    const b = Math.sin(t / 14) * R * .03;
    const brick = (x, y, w, h) => { ctx.fillStyle = lin(ctx, x, y, x + w, y + h, ['#c8724a', '#8a4428']); rr(ctx, x, y, w, h, R * .03); ctx.fill(); ctx.strokeStyle = 'rgba(60,30,20,.6)'; ctx.lineWidth = R * .015; ctx.stroke(); };
    brick(cx - R * .55, cy - R * .2 + b, R * 1.1, R * .75); brick(cx - R * .35, cy - R * .78 + b, R * .7, R * .55);
    brick(cx - R * .95, cy - R * .15 + b, R * .35, R * .55); brick(cx + R * .6, cy - R * .15 + b, R * .35, R * .55);
    brick(cx - R * .5, cy + R * .55, R * .35, R * .35); brick(cx + R * .15, cy + R * .55, R * .35, R * .35);
    eyes(ctx, cx, cy - R * .52 + b, R * .15, R * .08);
    ctx.save(); ctx.translate(cx, cy + R * .15 + b); ctx.rotate(-.08); ctx.fillStyle = '#fffbea'; ctx.fillRect(-R * .38, -R * .14, R * .76, R * .28); ctx.strokeStyle = '#c33'; ctx.lineWidth = R * .03; ctx.strokeRect(-R * .36, -R * .12, R * .72, R * .24);
    ctx.fillStyle = '#c33'; ctx.font = `bold ${R * .16}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('無許可', 0, 0); ctx.restore();
  },
  // ミケンサ・ゴースト：検査前のタンクにとりつく幽霊
  mikensa(ctx, cx, cy, R, t) {
    const b = Math.sin(t / 12) * R * .06;
    ctx.fillStyle = lin(ctx, 0, cy - R, 0, cy + R * .7, ['rgba(255,255,255,.95)', 'rgba(200,210,235,.75)']);
    ctx.beginPath(); ctx.moveTo(cx - R * .6, cy + R * .6 + b); ctx.bezierCurveTo(cx - R * .75, cy - R * .4 + b, cx - R * .4, cy - R * .95 + b, cx, cy - R * .95 + b); ctx.bezierCurveTo(cx + R * .4, cy - R * .95 + b, cx + R * .75, cy - R * .4 + b, cx + R * .6, cy + R * .6 + b);
    for (let i = 0; i < 4; i++) ctx.quadraticCurveTo(cx + R * (.45 - i * .3), cy + R * (.85 + (i % 2) * .1) + b, cx + R * (.3 - i * .3), cy + R * .6 + b); ctx.fill();
    ctx.fillStyle = '#223'; [-1, 1].forEach(s2 => { ctx.beginPath(); ctx.ellipse(cx + s2 * R * .2, cy - R * .35 + b, R * .07, R * .12, 0, 0, 7); ctx.fill(); });
    ctx.beginPath(); ctx.ellipse(cx, cy - R * .12 + b, R * .1, R * .07, 0, 0, 7); ctx.fill();
    ctx.save(); ctx.translate(cx + R * .45, cy + R * .1 + b); ctx.rotate(.2); ctx.fillStyle = '#ffe9a0'; ctx.fillRect(-R * .2, -R * .26, R * .4, R * .52); ctx.fillStyle = '#a33'; ctx.font = `bold ${R * .12}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('未検査', 0, 0); ctx.restore();
  },
  // トドケワスレ・バット：届出の封筒を落としていくこうもり
  todokewasure(ctx, cx, cy, R, t) {
    const f = Math.sin(t / 5) * .35;
    [-1, 1].forEach(s2 => { ctx.save(); ctx.translate(cx + s2 * R * .25, cy - R * .1); ctx.rotate(s2 * f); ctx.fillStyle = lin(ctx, 0, -R * .4, 0, R * .3, ['#6a4a8a', '#2a1a40']);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(s2 * R * .5, -R * .55, s2 * R * .95, -R * .2); ctx.quadraticCurveTo(s2 * R * .75, -R * .05, s2 * R * .8, R * .15); ctx.quadraticCurveTo(s2 * R * .55, R * .02, s2 * R * .5, R * .22); ctx.quadraticCurveTo(s2 * R * .3, R * .05, 0, R * .2); ctx.fill(); ctx.restore(); });
    glow(ctx, cx, cy - R * .05, R * .3, '#8a6aaa', '#3a2a5a'); [-1, 1].forEach(s2 => { ctx.fillStyle = '#4a3a6a'; ctx.beginPath(); ctx.moveTo(cx + s2 * R * .18, cy - R * .25); ctx.lineTo(cx + s2 * R * .28, cy - R * .5); ctx.lineTo(cx + s2 * R * .06, cy - R * .3); ctx.fill(); });
    eyes(ctx, cx, cy - R * .1, R * .1, R * .07);
    const fall = (t * 2) % (R * 1.2); ctx.save(); ctx.translate(cx + R * .1, cy + R * .3 + fall * .5); ctx.rotate(.3); ctx.fillStyle = '#fffbea'; ctx.fillRect(-R * .16, -R * .1, R * .32, R * .2); ctx.strokeStyle = '#a33'; ctx.lineWidth = R * .015; ctx.beginPath(); ctx.moveTo(-R * .16, -R * .1); ctx.lineTo(0, R * .02); ctx.lineTo(R * .16, -R * .1); ctx.stroke(); ctx.restore();
  },
  // カッテカイゾウ・トロール：勝手に改造する大男（スパナと継ぎはぎの配管）
  troll(ctx, cx, cy, R, t) {
    const b = Math.sin(t / 12) * R * .03, skin = lin(ctx, cx - R * .7, 0, cx + R * .7, 0, ['#8aa0b4', '#5a7084', '#34465a']);
    ctx.fillStyle = skin; ctx.beginPath(); ctx.ellipse(cx, cy + R * .2 + b, R * .72, R * .7, 0, 0, 7); ctx.fill();
    ctx.fillStyle = lin(ctx, 0, cy + R * .3, 0, cy + R * .7, ['#a07a40', '#6a4a20']); ctx.fillRect(cx - R * .6, cy + R * .35 + b, R * 1.2, R * .25);
    glow(ctx, cx, cy - R * .55 + b, R * .36, '#9ab0c4', '#4a6074');
    eyes(ctx, cx, cy - R * .58 + b, R * .13, R * .08); ctx.fillStyle = '#eee'; [-1, 1].forEach(s2 => { ctx.beginPath(); ctx.moveTo(cx + s2 * R * .12, cy - R * .38 + b); ctx.lineTo(cx + s2 * R * .08, cy - R * .28 + b); ctx.lineTo(cx + s2 * R * .03, cy - R * .38 + b); ctx.fill(); });
    ctx.save(); ctx.translate(cx + R * .75, cy - R * .1 + b); ctx.rotate(-.6 + Math.sin(t / 10) * .2); ctx.fillStyle = lin(ctx, -R * .05, 0, R * .05, 0, ['#e0e4ea', '#8a929e']); ctx.fillRect(-R * .05, -R * .55, R * .1, R * .6);
    ctx.beginPath(); ctx.arc(0, -R * .6, R * .14, 0, 7); ctx.fill(); ctx.fillStyle = '#34465a'; ctx.fillRect(-R * .05, -R * .78, R * .1, R * .16); ctx.restore();
    ctx.strokeStyle = '#b07a3a'; ctx.lineWidth = R * .07; ctx.beginPath(); ctx.moveTo(cx - R * .6, cy); ctx.lineTo(cx - R * .25, cy); ctx.lineTo(cx - R * .25, cy + R * .3); ctx.stroke();
    ctx.fillStyle = '#c0392b'; ctx.beginPath(); ctx.arc(cx - R * .25, cy, R * .06, 0, 7); ctx.fill();
  },
  // ムシカク・ゴブリン：資格なしで油の樽を運ぶ小鬼
  mushikaku(ctx, cx, cy, R, t) {
    const b = Math.abs(Math.sin(t / 8)) * R * .05;
    ctx.fillStyle = lin(ctx, cx - R * .5, 0, cx + R * .5, 0, ['#b8c86a', '#7a8a3a']); ctx.beginPath(); ctx.ellipse(cx, cy + R * .3 - b, R * .45, R * .5, 0, 0, 7); ctx.fill();
    glow(ctx, cx, cy - R * .35 - b, R * .38, '#c8d87a', '#6a7a2a');
    [-1, 1].forEach(s2 => { ctx.fillStyle = '#9aaa4a'; ctx.beginPath(); ctx.moveTo(cx + s2 * R * .3, cy - R * .45 - b); ctx.lineTo(cx + s2 * R * .75, cy - R * .6 - b); ctx.lineTo(cx + s2 * R * .35, cy - R * .25 - b); ctx.fill(); });
    eyes(ctx, cx, cy - R * .38 - b, R * .14, R * .09, .5); ctx.strokeStyle = '#3a2a10'; ctx.lineWidth = R * .03; ctx.beginPath(); ctx.arc(cx, cy - R * .18 - b, R * .12, .2, 2.9); ctx.stroke();
    ctx.fillStyle = lin(ctx, cx + R * .35, 0, cx + R * .85, 0, ['#c08a50', '#7a5028']); rr(ctx, cx + R * .35, cy - R * .05 - b, R * .48, R * .62, R * .08); ctx.fill(); ctx.fillStyle = '#444'; ctx.fillRect(cx + R * .35, cy + R * .1 - b, R * .48, R * .05);
    ctx.save(); ctx.translate(cx - R * .55, cy + R * .1 - b); ctx.rotate(-.2); ctx.fillStyle = '#fffbea'; ctx.fillRect(-R * .2, -R * .12, R * .4, R * .24); ctx.fillStyle = '#c33'; ctx.font = `bold ${R * .12}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('無資格', 0, 0); ctx.restore();
  },
  // ジュウネン・ミイラ：色あせた免状を持つミイラ
  furumenjo(ctx, cx, cy, R, t) {
    const sw = Math.sin(t / 15) * R * .04;
    ctx.fillStyle = lin(ctx, cx - R * .45, 0, cx + R * .45, 0, ['#efe6cc', '#c8b890', '#9a8a66']); rr(ctx, cx - R * .42 + sw, cy - R * .85, R * .84, R * 1.7, R * .3); ctx.fill();
    ctx.strokeStyle = 'rgba(120,100,70,.6)'; ctx.lineWidth = R * .03; for (let i = 0; i < 9; i++) { ctx.beginPath(); ctx.moveTo(cx - R * .42 + sw, cy - R * .7 + i * R * .18); ctx.lineTo(cx + R * .42 + sw, cy - R * .62 + i * R * .18); ctx.stroke(); }
    ctx.fillStyle = '#1a1208'; [-1, 1].forEach(s2 => { ctx.beginPath(); ctx.ellipse(cx + s2 * R * .14 + sw, cy - R * .5, R * .07, R * .05, 0, 0, 7); ctx.fill(); }); ctx.fillStyle = '#ffcc33'; [-1, 1].forEach(s2 => { ctx.beginPath(); ctx.arc(cx + s2 * R * .14 + sw, cy - R * .5, R * .025, 0, 7); ctx.fill(); });
    ctx.save(); ctx.translate(cx + R * .5, cy); ctx.rotate(.15); ctx.fillStyle = '#e8dcb8'; ctx.fillRect(-R * .25, -R * .17, R * .5, R * .34); ctx.fillStyle = '#b0a080'; ctx.fillRect(-R * .2, -R * .1, R * .14, R * .18); ctx.fillStyle = '#8a7a5a'; ctx.fillRect(-R * .02, -R * .08, R * .2, R * .03); ctx.fillRect(-R * .02, 0, R * .2, R * .03); ctx.restore();
  },
  // サンネン・サボリン：講習をさぼって寝てばかりの丸い魔物
  saborin(ctx, cx, cy, R, t) {
    const br = Math.sin(t / 20) * R * .03;
    ctx.fillStyle = lin(ctx, 0, cy - R * .6, 0, cy + R * .6, ['#ffc8a0', '#e08a60']); ctx.beginPath(); ctx.ellipse(cx, cy + R * .1, R * .7 + br, R * .55 + br, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#4a6ad8'; ctx.beginPath(); ctx.moveTo(cx - R * .5, cy - R * .25); ctx.quadraticCurveTo(cx, cy - R * 1.0, cx + R * .45, cy - R * .3); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(cx + R * .48, cy - R * .32, R * .08, 0, 7); ctx.fill();
    ctx.strokeStyle = '#3a2010'; ctx.lineWidth = R * .04; [-1, 1].forEach(s2 => { ctx.beginPath(); ctx.arc(cx + s2 * R * .22, cy - R * .02, R * .1, .2, 2.9); ctx.stroke(); });
    ctx.fillStyle = '#3a2010'; ctx.beginPath(); ctx.ellipse(cx, cy + R * .22, R * .1, R * .06, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = `bold ${R * (.18 + .04 * Math.sin(t / 10))}px sans-serif`; ctx.textAlign = 'center'; ctx.fillText('Zzz', cx + R * .65, cy - R * .6);
  },
  // イチネン・ロボ：点検されずさびついた機械
  hottarakashi(ctx, cx, cy, R, t) {
    const j = (Math.floor(t / 6) % 2) * R * .02;
    const metal = (x0, x1) => lin(ctx, x0, 0, x1, 0, ['#c8b8a0', '#8a7a64', '#5a4a3a']);
    ctx.fillStyle = metal(cx - R * .55, cx + R * .55); rr(ctx, cx - R * .55 + j, cy - R * .25, R * 1.1, R * .8, R * .08); ctx.fill();
    ctx.fillStyle = metal(cx - R * .35, cx + R * .35); rr(ctx, cx - R * .35, cy - R * .8 + j, R * .7, R * .5, R * .08); ctx.fill();
    ctx.fillStyle = 'rgba(160,80,30,.7)'; [[-.3, .1], [.25, .3], [-.1, -.6], [.35, -.05]].forEach(([a, b2]) => { ctx.beginPath(); ctx.arc(cx + a * R, cy + b2 * R, R * .09, 0, 7); ctx.fill(); });
    ctx.fillStyle = '#222'; ctx.fillRect(cx - R * .25, cy - R * .65 + j, R * .5, R * .16); ctx.fillStyle = Math.floor(t / 20) % 2 ? '#f33' : '#600'; [-1, 1].forEach(s2 => { ctx.beginPath(); ctx.arc(cx + s2 * R * .12, cy - R * .57 + j, R * .05, 0, 7); ctx.fill(); });
    ctx.strokeStyle = '#5a4a3a'; ctx.lineWidth = R * .06; ctx.beginPath(); ctx.moveTo(cx, cy - R * .8); ctx.lineTo(cx + R * .1, cy - R * 1.0); ctx.stroke();
    ctx.fillStyle = '#5a4a3a'; [-1, 1].forEach(s2 => { ctx.fillRect(cx + s2 * R * .25 - R * .08, cy + R * .55, R * .16, R * .3); });
    ctx.save(); ctx.translate(cx + R * .05, cy + R * .1); ctx.rotate(-.1); ctx.fillStyle = '#fffbea'; ctx.fillRect(-R * .3, -R * .1, R * .6, R * .2); ctx.fillStyle = '#c33'; ctx.font = `bold ${R * .11}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('点検未実施', 0, 0); ctx.restore();
  },
  // ロッカゲツ・ハリボテ：板でできた張りぼての監督官
  haribote(ctx, cx, cy, R, t) {
    const sw = Math.sin(t / 18) * .05;
    ctx.save(); ctx.translate(cx, cy + R * .9); ctx.rotate(sw);
    ctx.fillStyle = '#7a5a3a'; ctx.fillRect(-R * .05, -R * .2, R * .1, R * .2);
    ctx.fillStyle = lin(ctx, -R * .6, 0, R * .6, 0, ['#e8d4a8', '#c8a878', '#9a7a4a']); ctx.fillRect(-R * .6, -R * 1.25, R * 1.2, R * 1.05);
    ctx.strokeStyle = '#7a5a3a'; ctx.lineWidth = R * .03; ctx.strokeRect(-R * .6, -R * 1.25, R * 1.2, R * 1.05);
    ctx.fillStyle = '#2a3550'; ctx.fillRect(-R * .45, -R * .95, R * .9, R * .7);
    ctx.fillStyle = '#f3c99f'; ctx.beginPath(); ctx.arc(0, -R * 1.35, R * .32, 0, 7); ctx.fill(); ctx.fillStyle = '#2a3550'; ctx.fillRect(-R * .36, -R * 1.7, R * .72, R * .16); ctx.fillRect(-R * .25, -R * 1.85, R * .5, R * .18);
    ctx.fillStyle = '#e0b030'; ctx.beginPath(); ctx.arc(0, -R * 1.76, R * .06, 0, 7); ctx.fill();
    eyes(ctx, 0, -R * 1.36, R * .11, R * .06);
    ctx.fillStyle = '#e0b030'; ctx.fillRect(-R * .3, -R * .82, R * .6, R * .12); ctx.fillStyle = '#2a1a00'; ctx.font = `bold ${R * .09}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('保安監督者？', 0, -R * .76);
    ctx.restore();
  },
  // ジュウメートル・ゾンビ：保安距離を無視して家や学校に近づく
  chikazuki(ctx, cx, cy, R, t) {
    const lean = Math.sin(t / 14) * R * .05;
    ctx.fillStyle = lin(ctx, 0, cy - R, 0, cy + R, ['#9ab88a', '#5a7a4a']);
    ctx.beginPath(); ctx.ellipse(cx + lean, cy + R * .15, R * .42, R * .62, .12, 0, 7); ctx.fill();
    ctx.fillStyle = '#6a5a8a'; ctx.beginPath(); ctx.moveTo(cx - R * .45 + lean, cy + R * .1); ctx.lineTo(cx + R * .5 + lean, cy + R * .05); ctx.lineTo(cx + R * .42, cy + R * .8); ctx.lineTo(cx - R * .38, cy + R * .8); ctx.fill();
    ctx.fillStyle = '#4a3a5a'; [[-.3, .55], [.15, .4], [.3, .7]].forEach(([a, b]) => { ctx.fillRect(cx + a * R, cy + b * R, R * .1, R * .06); });
    ctx.fillStyle = '#a8c898'; ctx.beginPath(); ctx.arc(cx + lean * 1.4, cy - R * .55, R * .33, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff'; [-1, 1].forEach(k => { ctx.beginPath(); ctx.arc(cx + lean * 1.4 + k * R * .12, cy - R * .58, R * .08, 0, 7); ctx.fill(); });
    ctx.fillStyle = '#c03030'; [-1, 1].forEach(k => { ctx.beginPath(); ctx.arc(cx + lean * 1.4 + k * R * .12, cy - R * .57, R * .035, 0, 7); ctx.fill(); });
    ctx.strokeStyle = '#3a4a2a'; ctx.lineWidth = R * .04; ctx.beginPath(); ctx.moveTo(cx - R * .1 + lean, cy - R * .4); ctx.lineTo(cx + R * .12 + lean, cy - R * .42); ctx.stroke();
    ctx.strokeStyle = '#9ab88a'; ctx.lineWidth = R * .13; ctx.lineCap = 'round';
    [-1, 1].forEach(k => { ctx.beginPath(); ctx.moveTo(cx + k * R * .3 + lean, cy - R * .1); ctx.lineTo(cx + k * R * .15 + R * .75 + lean * 2, cy - R * .2 + k * R * .08); ctx.stroke(); });
    ctx.lineCap = 'butt';
    { const hx = cx + R * .95, hy = cy + R * .55; ctx.fillStyle = '#e8d8b0'; ctx.fillRect(hx - R * .2, hy - R * .25, R * .4, R * .3); ctx.fillStyle = '#b5523b'; ctx.beginPath(); ctx.moveTo(hx - R * .27, hy - R * .25); ctx.lineTo(hx, hy - R * .48); ctx.lineTo(hx + R * .27, hy - R * .25); ctx.fill(); ctx.fillStyle = '#6a8ad0'; ctx.fillRect(hx - R * .06, hy - R * .17, R * .12, R * .1);
      ctx.strokeStyle = '#ff4030'; ctx.lineWidth = R * .035; ctx.beginPath(); ctx.moveTo(cx + R * .35, cy + R * .88); ctx.lineTo(hx - R * .2, cy + R * .88); ctx.stroke(); ctx.fillStyle = '#ff4030'; ctx.font = `bold ${R * .14}px sans-serif`; ctx.textAlign = 'center'; ctx.fillText('距離？', (cx + R * .35 + hx - R * .2) / 2, cy + R * .82); }
    ctx.save(); ctx.translate(cx - R * .62, cy + R * .45); ctx.rotate(-.5); ctx.fillStyle = '#f0d020'; ctx.fillRect(0, 0, R * .5, R * .1); ctx.fillStyle = '#222'; for (let i = 0; i < 5; i++) ctx.fillRect(R * (.05 + i * .09), 0, R * .015, R * .05); ctx.restore();
  },
  // アキチツブシ・ゴーレム：保有空地に樽や箱を詰め込んだ塊
  tsumekomi(ctx, cx, cy, R, t) {
    const j = Math.sin(t / 16) * R * .02;
    const box = (x, y, w, h, c) => { ctx.fillStyle = lin(ctx, x, 0, x + w, 0, c); ctx.fillRect(x, y, w, h); ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = R * .02; ctx.strokeRect(x, y, w, h); };
    const wood = ['#c89a5a', '#8a6030'], drum = ['#d84a3a', '#8a2a20'];
    ctx.save(); ctx.strokeStyle = '#fff'; ctx.lineWidth = R * .03; ctx.setLineDash([R * .08, R * .06]); ctx.beginPath(); ctx.ellipse(cx, cy + R * .82, R * 1.0, R * .16, 0, 0, 7); ctx.stroke(); ctx.restore();
    box(cx - R * .7, cy + R * .2 + j, R * .5, R * .6, wood); box(cx - R * .2, cy + R * .1 + j, R * .45, R * .7, drum); box(cx + R * .25, cy + R * .25 + j, R * .48, R * .55, wood);
    box(cx - R * .5, cy - R * .4 + j, R * .55, R * .55, drum); box(cx + R * .05, cy - R * .45 + j, R * .5, R * .6, wood);
    box(cx - R * .3, cy - R * .95 + j, R * .6, R * .52, wood);
    ctx.fillStyle = '#ffeb6a'; [-1, 1].forEach(k => { ctx.beginPath(); ctx.arc(cx + k * R * .14, cy - R * .7 + j, R * .07, 0, 7); ctx.fill(); });
    ctx.fillStyle = '#2a1a0a'; ctx.fillRect(cx - R * .15, cy - R * .55 + j, R * .3, R * .05);
    ctx.fillStyle = '#5a4030'; [-1, 1].forEach(k => ctx.fillRect(cx + k * R * .78 - R * .08, cy - R * .2 + j, R * .16, R * .5));
    ctx.fillStyle = '#fff'; ctx.font = `bold ${R * .13}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('空地', cx + R * .02, cy + R * .45 + j); ctx.fillStyle = '#ff4030'; ctx.font = `bold ${R * .2}px sans-serif`; ctx.fillText('×', cx + R * .3, cy + R * .45 + j);
  },
  // レイテンサン・プレート：文字も色もでたらめな看板の魔物
  muhyouji(ctx, cx, cy, R, t) {
    const sw = Math.sin(t / 20) * .06;
    ctx.save(); ctx.translate(cx, cy + R * .9); ctx.rotate(sw);
    ctx.fillStyle = '#6a5a4a'; ctx.fillRect(-R * .06, -R * .9, R * .12, R * .9);
    ctx.fillStyle = '#e8e8e0'; rr(ctx, -R * .75, -R * 1.65, R * 1.5, R * .85, R * .06); ctx.fill(); ctx.strokeStyle = '#555'; ctx.lineWidth = R * .04; ctx.stroke();
    const blink = Math.floor(t / 25) % 2;
    ctx.fillStyle = blink ? '#3a6ad8' : '#e0c020'; ctx.fillRect(-R * .62, -R * 1.52, R * 1.24, R * .3);
    ctx.fillStyle = blink ? '#f0e040' : '#3a3a3a'; ctx.font = `bold ${R * .2}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('火気？？', 0, -R * 1.37);
    ctx.fillStyle = '#222'; [-1, 1].forEach(k => { ctx.beginPath(); ctx.ellipse(k * R * .25, -R * 1.05, R * .09, R * .06, 0, 0, 7); ctx.fill(); });
    ctx.strokeStyle = '#222'; ctx.lineWidth = R * .04; ctx.beginPath(); ctx.moveTo(-R * .35, -R * 1.2); ctx.lineTo(-R * .12, -R * 1.12); ctx.moveTo(R * .35, -R * 1.2); ctx.lineTo(R * .12, -R * 1.12); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, -R * .88, R * .12, 3.5, 5.9); ctx.stroke();
    ctx.strokeStyle = '#6a5a4a'; ctx.lineWidth = R * .08; [-1, 1].forEach(k => { ctx.beginPath(); ctx.moveTo(k * R * .7, -R * 1.2); ctx.lineTo(k * R * 1.0, -R * (1.0 + .15 * Math.sin(t / 9 + k))); ctx.stroke(); });
    ctx.restore();
  },
  // ショウカマゼ・ガーゴイル：消火設備の種類をごちゃまぜにする石像
  mazekoze(ctx, cx, cy, R, t) {
    const fl = Math.sin(t / 8) * .25;
    ctx.fillStyle = '#5a5664'; [-1, 1].forEach(k => { ctx.beginPath(); ctx.moveTo(cx + k * R * .2, cy - R * .2); ctx.lineTo(cx + k * R * (1.0 + fl * .1), cy - R * (.75 + fl * .2)); ctx.lineTo(cx + k * R * .85, cy + R * .1); ctx.lineTo(cx + k * R * .6, cy - R * .05); ctx.lineTo(cx + k * R * .45, cy + R * .2); ctx.fill(); });
    ctx.fillStyle = lin(ctx, 0, cy - R * .5, 0, cy + R * .8, ['#a8a4b0', '#68646e']); ctx.beginPath(); ctx.ellipse(cx, cy + R * .2, R * .42, R * .55, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(cx, cy - R * .48, R * .3, 0, 7); ctx.fill();
    ctx.fillStyle = '#8a8694'; [-1, 1].forEach(k => { ctx.beginPath(); ctx.moveTo(cx + k * R * .15, cy - R * .7); ctx.lineTo(cx + k * R * .3, cy - R * 1.0); ctx.lineTo(cx + k * R * .28, cy - R * .62); ctx.fill(); });
    ctx.fillStyle = '#ff6a2a'; [-1, 1].forEach(k => { ctx.beginPath(); ctx.arc(cx + k * R * .11, cy - R * .5, R * .055, 0, 7); ctx.fill(); });
    ctx.fillStyle = '#2a2830'; ctx.fillRect(cx - R * .12, cy - R * .36, R * .24, R * .05);
    // 左手にバケツ、右手に小さな消火器
    ctx.fillStyle = '#3a6ad8'; ctx.beginPath(); ctx.moveTo(cx - R * .78, cy + R * .2); ctx.lineTo(cx - R * .48, cy + R * .2); ctx.lineTo(cx - R * .52, cy + R * .52); ctx.lineTo(cx - R * .74, cy + R * .52); ctx.fill();
    ctx.fillStyle = '#d83030'; rr(ctx, cx + R * .5, cy + R * .05, R * .2, R * .5, R * .06); ctx.fill(); ctx.fillStyle = '#222'; ctx.fillRect(cx + R * .55, cy - R * .02, R * .1, R * .08);
    ctx.fillStyle = '#fff'; ctx.font = `bold ${R * .14}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('第?種', cx, cy + R * .3);
    const tag = (x, y, txt) => { ctx.fillStyle = '#fffbea'; ctx.fillRect(x - R * .17, y - R * .08, R * .34, R * .16); ctx.fillStyle = '#c02020'; ctx.font = `bold ${R * .11}px sans-serif`; ctx.fillText(txt, x, y); };
    const sw2 = Math.floor(t / 30) % 2; tag(cx - R * .63, cy + R * .02, sw2 ? '第1種' : '第3種'); tag(cx + R * .6, cy - R * .2, sw2 ? '第2種' : '第4種');
  },
  // キジュンクズシ将軍：ゆがんだ物差しの剣を持つ砦の主
  kijunkuzushi(ctx, cx, cy, R, t) {
    const br = Math.sin(t / 18) * R * .02;
    ctx.fillStyle = '#8a1a20'; ctx.beginPath(); ctx.moveTo(cx - R * .5, cy - R * .5); ctx.quadraticCurveTo(cx - R * .95, cy + R * .4, cx - R * .7, cy + R * .95); ctx.lineTo(cx + R * .7, cy + R * .95); ctx.quadraticCurveTo(cx + R * .95, cy + R * .4, cx + R * .5, cy - R * .5); ctx.fill();
    const steel = (x0, x1) => lin(ctx, x0, 0, x1, 0, ['#d8dce8', '#8a90a0', '#4a5060']);
    ctx.fillStyle = steel(cx - R * .5, cx + R * .5); rr(ctx, cx - R * .48, cy - R * .5 + br, R * .96, R * 1.0, R * .12); ctx.fill();
    ctx.fillStyle = '#c8a030'; ctx.fillRect(cx - R * .48, cy - R * .05 + br, R * .96, R * .08);
    ctx.fillStyle = steel(cx - R * .6, cx + R * .6); [-1, 1].forEach(k => { ctx.beginPath(); ctx.ellipse(cx + k * R * .52, cy - R * .42 + br, R * .2, R * .14, 0, 0, 7); ctx.fill(); });
    ctx.fillStyle = steel(cx - R * .3, cx + R * .3); ctx.beginPath(); ctx.arc(cx, cy - R * .78 + br, R * .3, Math.PI, 0); ctx.lineTo(cx + R * .3, cy - R * .55 + br); ctx.lineTo(cx - R * .3, cy - R * .55 + br); ctx.fill();
    ctx.fillStyle = '#1a1a22'; ctx.fillRect(cx - R * .2, cy - R * .78 + br, R * .4, R * .07);
    ctx.fillStyle = '#ff3a2a'; [-1, 1].forEach(k => { ctx.beginPath(); ctx.arc(cx + k * R * .09, cy - R * .745 + br, R * .03, 0, 7); ctx.fill(); });
    ctx.fillStyle = '#c8302a'; ctx.beginPath(); ctx.moveTo(cx, cy - R * 1.08 + br); ctx.quadraticCurveTo(cx + R * .35, cy - R * 1.3, cx + R * .25, cy - R * .95); ctx.fill();
    // ゆがんだ物差しの剣
    ctx.save(); ctx.translate(cx + R * .62, cy - R * .1 + br); ctx.rotate(-.5 + Math.sin(t / 22) * .08);
    ctx.fillStyle = '#f0d030'; ctx.beginPath(); ctx.moveTo(-R * .05, 0); ctx.quadraticCurveTo(R * .15, -R * .55, -R * .02, -R * 1.05); ctx.lineTo(R * .1, -R * 1.05); ctx.quadraticCurveTo(R * .27, -R * .55, R * .07, 0); ctx.fill();
    ctx.fillStyle = '#222'; for (let i = 1; i < 9; i++) { const y = -R * .11 * i, x = Math.sin(i / 9 * Math.PI) * R * .1; ctx.fillRect(x - R * .02, y, R * (i % 2 ? .06 : .1), R * .015); }
    ctx.fillStyle = '#6a4a2a'; ctx.fillRect(-R * .03, 0, R * .1, R * .22); ctx.fillStyle = '#c8a030'; ctx.fillRect(-R * .12, -R * .02, R * .28, R * .05);
    ctx.restore();
    ctx.fillStyle = steel(cx - R * .3, cx + R * .3); [-1, 1].forEach(k => ctx.fillRect(cx + k * R * .22 - R * .1, cy + R * .48, R * .2, R * .42));
  },
  // キュウジュウハチ・ボトル：口いっぱいまで詰めてあふれている容器
  tsumesugi(ctx, cx, cy, R, t) {
    const wob = Math.sin(t / 12) * .05;
    ctx.save(); ctx.translate(cx, cy + R * .2); ctx.rotate(wob);
    ctx.fillStyle = lin(ctx, -R * .45, 0, R * .45, 0, ['#d0e8f0', '#90b8c8', '#5a8090']); rr(ctx, -R * .45, -R * .55, R * .9, R * 1.2, R * .15); ctx.fill();
    ctx.fillStyle = '#e8b020'; ctx.fillRect(-R * .45, -R * .55, R * .9, R * 1.2); ctx.globalAlpha = .9; ctx.fillStyle = lin(ctx, 0, -R * .55, 0, R * .6, ['#ffd84a', '#d89a10']); ctx.fillRect(-R * .43, -R * .53, R * .86, R * 1.15); ctx.globalAlpha = 1;
    ctx.fillStyle = '#5a8090'; ctx.fillRect(-R * .2, -R * .8, R * .4, R * .27);
    ctx.fillStyle = '#ffd84a'; for (let i = 0; i < 4; i++) { const ph = (t / 8 + i * 1.6) % 6; ctx.beginPath(); ctx.ellipse((i - 1.5) * R * .2 + Math.sin(ph) * R * .05, -R * .82 + ph * R * .25, R * .07, R * .1, 0, 0, 7); ctx.fill(); }
    ctx.beginPath(); ctx.ellipse(0, -R * .85, R * .25, R * .1, 0, 0, 7); ctx.fill();
    eyes(ctx, 0, -R * .15, R * .18, R * .09);
    ctx.strokeStyle = '#3a2a00'; ctx.lineWidth = R * .04; ctx.beginPath(); ctx.arc(0, R * .1, R * .14, .2, 2.9); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = `bold ${R * .2}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('100%', 0, R * .4);
    ctx.restore();
  },
  // マゼヅミ・スライム：ちがう類のびんや缶を体にまぜて積んだスライム
  mazezumi(ctx, cx, cy, R, t) {
    const sq = Math.sin(t / 10) * R * .04;
    ctx.fillStyle = 'rgba(150,90,200,.85)'; ctx.beginPath(); ctx.moveTo(cx - R * .8, cy + R * .7); ctx.quadraticCurveTo(cx - R * .9 - sq, cy - R * .3, cx, cy - R * .8 + sq); ctx.quadraticCurveTo(cx + R * .9 + sq, cy - R * .3, cx + R * .8, cy + R * .7); ctx.closePath(); ctx.fill();
    const can = (x, y, c, lbl) => { ctx.fillStyle = c; rr(ctx, x - R * .14, y - R * .2, R * .28, R * .4, R * .05); ctx.fill(); ctx.fillStyle = '#fff'; ctx.font = `bold ${R * .16}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(lbl, x, y); };
    can(cx - R * .35, cy + R * .3, '#d83a2a', '4'); can(cx + R * .35, cy + R * .32, '#e8e030', '6'); can(cx, cy + R * .45, '#3a7ad8', '1');
    ctx.strokeStyle = '#fff'; ctx.lineWidth = R * .05; const zz = Math.floor(t / 8) % 2; if (zz) { ctx.beginPath(); ctx.moveTo(cx - R * .1, cy + R * .1); ctx.lineTo(cx, cy + R * .2); ctx.lineTo(cx - R * .05, cy + R * .25); ctx.lineTo(cx + R * .08, cy + R * .35); ctx.stroke(); }
    eyes(ctx, cx, cy - R * .3, R * .2, R * .1);
    ctx.fillStyle = 'rgba(255,255,255,.4)'; ctx.beginPath(); ctx.ellipse(cx - R * .4, cy - R * .35, R * .1, R * .18, -.5, 0, 7); ctx.fill();
  },
  // ヒョウシキナシ・カート：「危」の標識がない、積みすぎの荷車
  hyoshikinashi(ctx, cx, cy, R, t) {
    const b = Math.abs(Math.sin(t / 7)) * R * .04;
    ctx.fillStyle = '#7a5230'; ctx.fillRect(cx - R * .85, cy + R * .2 - b, R * 1.7, R * .2);
    const drum = (x, y) => { ctx.fillStyle = lin(ctx, x - R * .2, 0, x + R * .2, 0, ['#4a8ad0', '#2a5a9a']); ctx.fillRect(x - R * .2, y - R * .45, R * .4, R * .45); ctx.fillStyle = '#1a3a6a'; ctx.fillRect(x - R * .2, y - R * .32, R * .4, R * .04); ctx.fillRect(x - R * .2, y - R * .15, R * .4, R * .04); };
    drum(cx - R * .55, cy + R * .2 - b); drum(cx - R * .1, cy + R * .2 - b); drum(cx + R * .35, cy + R * .2 - b); drum(cx - R * .32, cy - R * .25 - b); drum(cx + R * .13, cy - R * .25 - b);
    ctx.fillStyle = '#2a2a2a'; [-1, 1].forEach(k => { ctx.beginPath(); ctx.arc(cx + k * R * .55, cy + R * .55, R * .2, 0, 7); ctx.fill(); ctx.fillStyle = '#888'; ctx.beginPath(); ctx.arc(cx + k * R * .55, cy + R * .55, R * .08, 0, 7); ctx.fill(); ctx.fillStyle = '#2a2a2a'; });
    // 何も書いていない黒い板（本来は「危」）
    ctx.fillStyle = '#111'; ctx.fillRect(cx + R * .7, cy - R * .2 - b, R * .3, R * .3); ctx.strokeStyle = '#ff4030'; ctx.lineWidth = R * .05; ctx.beginPath(); ctx.moveTo(cx + R * .7, cy - R * .2 - b); ctx.lineTo(cx + R, cy + R * .1 - b); ctx.stroke();
    eyes(ctx, cx - R * .1, cy + R * .3 - b, R * .25, R * .07);
  },
  // フタリノリ・ローリー：資格者のいない一人走りのタンクローリー
  wanman(ctx, cx, cy, R, t) {
    const b = Math.sin(t / 6) * R * .02;
    ctx.fillStyle = lin(ctx, 0, cy - R * .5, 0, cy + R * .3, ['#f0f0f0', '#b8b8c0']); ctx.beginPath(); ctx.ellipse(cx - R * .15, cy - R * .05 + b, R * .65, R * .35, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#d83a2a'; ctx.fillRect(cx - R * .8, cy - R * .08 + b, R * 1.3, R * .07);
    ctx.fillStyle = lin(ctx, 0, cy - R * .5, 0, cy + R * .3, ['#e05a2a', '#a03010']); rr(ctx, cx + R * .45, cy - R * .4 + b, R * .45, R * .7, R * .08); ctx.fill();
    ctx.fillStyle = '#a8d8f0'; ctx.fillRect(cx + R * .55, cy - R * .32 + b, R * .28, R * .22);
    ctx.fillStyle = '#ff3a2a'; [.62, .76].forEach(x => { ctx.beginPath(); ctx.arc(cx + R * x, cy - R * .22 + b, R * .035, 0, 7); ctx.fill(); });
    ctx.fillStyle = '#333'; ctx.fillRect(cx - R * .85, cy + R * .3, R * 1.75, R * .08);
    ctx.fillStyle = '#1a1a1a'; [-.55, -.1, .65].forEach(x => { ctx.beginPath(); ctx.arc(cx + R * x, cy + R * .45, R * .16, 0, 7); ctx.fill(); });
    ctx.fillStyle = '#111'; ctx.fillRect(cx + R * .8, cy - R * .6 + b, R * .18, R * .18); ctx.fillStyle = '#f0d020'; ctx.font = `bold ${R * .15}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('危', cx + R * .89, cy - R * .51 + b);
    ctx.fillStyle = '#fff'; ctx.font = `bold ${R * .16}px sans-serif`; ctx.fillText('1人', cx - R * .15, cy - R * .2 + b);
  },
  // サンメートル団長：背中に山ほど荷を積んだ運び屋の大男
  muchahakobi(ctx, cx, cy, R, t) {
    const sw = Math.sin(t / 16) * .06;
    ctx.save(); ctx.translate(cx, cy + R * 1.0); ctx.rotate(sw); ctx.scale(.72, .72);
    const box = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = R * .02; ctx.strokeRect(x, y, w, h); };
    box(-R * .7, -R * 2.0, R * .5, R * .45, '#4a8ad0'); box(-R * .2, -R * 2.1, R * .45, R * .55, '#d83a2a'); box(R * .25, -R * 1.95, R * .45, R * .4, '#e8e030');
    box(-R * .55, -R * 2.45, R * .5, R * .45, '#9a6a3a'); box(-R * .05, -R * 2.55, R * .45, R * .45, '#3aa860');
    ctx.fillStyle = '#c87a40'; ctx.beginPath(); ctx.ellipse(0, -R * .95, R * .58, R * .65, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#5a3a1e'; ctx.fillRect(-R * .58, -R * .7, R * 1.16, R * .14);
    ctx.fillStyle = '#e8b888'; ctx.beginPath(); ctx.arc(0, -R * 1.62, R * .3, 0, 7); ctx.fill();
    ctx.fillStyle = '#2a2a2a'; ctx.fillRect(-R * .32, -R * 1.9, R * .64, R * .12);
    eyes(ctx, 0, -R * 1.62, R * .1, R * .05); ctx.strokeStyle = '#3a1a0a'; ctx.lineWidth = R * .04; ctx.beginPath(); ctx.arc(0, -R * 1.48, R * .1, .1, 3); ctx.stroke();
    ctx.strokeStyle = '#c87a40'; ctx.lineWidth = R * .16; ctx.lineCap = 'round'; [-1, 1].forEach(k => { ctx.beginPath(); ctx.moveTo(k * R * .5, -R * 1.2); ctx.lineTo(k * R * .65, -R * 1.9); ctx.stroke(); }); ctx.lineCap = 'butt';
    ctx.fillStyle = '#5a3a1e'; [-1, 1].forEach(k => ctx.fillRect(k * R * .25 - R * .12, -R * .4, R * .24, R * .4));
    ctx.restore();
  },
  // ナイショハイシ・ネズミ：閉めた施設の鍵をくわえて逃げ回る
  naishohaishi(ctx, cx, cy, R, t) {
    const run = Math.sin(t / 5) * R * .05;
    ctx.strokeStyle = '#c88a9a'; ctx.lineWidth = R * .06; ctx.beginPath(); ctx.moveTo(cx - R * .55, cy + R * .3); ctx.quadraticCurveTo(cx - R * 1.0, cy + R * .1 + run, cx - R * .9, cy - R * .3); ctx.stroke();
    ctx.fillStyle = lin(ctx, 0, cy - R * .4, 0, cy + R * .6, ['#a8a0b0', '#68607a']); ctx.beginPath(); ctx.ellipse(cx, cy + R * .2, R * .62, R * .45, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(cx + R * .5, cy - R * .05, R * .32, R * .28, -.3, 0, 7); ctx.fill();
    ctx.fillStyle = '#e8b0c0'; [[.32, -.32], [.62, -.32]].forEach(([x, y]) => { ctx.beginPath(); ctx.arc(cx + R * x, cy + R * y, R * .14, 0, 7); ctx.fill(); });
    ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(cx + R * .58, cy - R * .08, R * .05, 0, 7); ctx.fill(); ctx.fillStyle = '#e88aa0'; ctx.beginPath(); ctx.arc(cx + R * .82, cy + R * .02, R * .05, 0, 7); ctx.fill();
    // 口にくわえた鍵
    ctx.fillStyle = '#f0c030'; ctx.beginPath(); ctx.arc(cx + R * .9, cy + R * .18, R * .09, 0, 7); ctx.fill(); ctx.fillRect(cx + R * .9, cy + R * .15, R * .3, R * .06); ctx.fillRect(cx + R * 1.1, cy + R * .2, R * .04, R * .08);
    // 背中の「閉鎖」の札
    ctx.fillStyle = '#fffbea'; ctx.fillRect(cx - R * .35, cy - R * .2, R * .5, R * .3); ctx.fillStyle = '#c02020'; ctx.font = `bold ${R * .17}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('閉鎖', cx - R * .1, cy - R * .05);
    ctx.fillStyle = '#5a5070'; [-.35, .25].forEach(x => ctx.fillRect(cx + R * x, cy + R * .55 + (x < 0 ? run : -run), R * .12, R * .2));
  },
  // キテイナシ・ゴースト：白紙の予防規程の巻物を持つ亡霊
  kiteinashi(ctx, cx, cy, R, t) {
    const fl = Math.sin(t / 15) * R * .06;
    ctx.fillStyle = 'rgba(220,230,255,.85)'; ctx.beginPath(); ctx.moveTo(cx - R * .5, cy + R * .6 + fl); ctx.quadraticCurveTo(cx - R * .6, cy - R * .8 + fl, cx, cy - R * .85 + fl); ctx.quadraticCurveTo(cx + R * .6, cy - R * .8 + fl, cx + R * .5, cy + R * .6 + fl);
    for (let i = 0; i < 4; i++) ctx.quadraticCurveTo(cx + R * (.375 - i * .25), cy + R * (.85 + (i % 2) * .1) + fl, cx + R * (.25 - i * .25), cy + R * .6 + fl); ctx.fill();
    ctx.fillStyle = '#2a2a50'; [-1, 1].forEach(k => { ctx.beginPath(); ctx.ellipse(cx + k * R * .17, cy - R * .35 + fl, R * .08, R * .12, 0, 0, 7); ctx.fill(); });
    ctx.beginPath(); ctx.ellipse(cx, cy - R * .08 + fl, R * .08, R * .1, 0, 0, 7); ctx.fill();
    // 白紙の巻物
    ctx.fillStyle = '#c8a060'; ctx.fillRect(cx + R * .35, cy - R * .1 + fl, R * .08, R * .65); ctx.fillRect(cx + R * .87, cy - R * .1 + fl, R * .08, R * .65);
    ctx.fillStyle = '#fffbea'; ctx.fillRect(cx + R * .43, cy - R * .05 + fl, R * .44, R * .55);
    ctx.fillStyle = '#8a7a5a'; ctx.font = `bold ${R * .11}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('予防規程', cx + R * .65, cy + R * .05 + fl); ctx.fillStyle = '#ccc'; ctx.fillText('（白紙）', cx + R * .65, cy + R * .3 + fl);
  },
  // チラカシ・ゴブリン：くずやぼろ布を散らかす小鬼
  chirakashi(ctx, cx, cy, R, t) {
    const hop = Math.abs(Math.sin(t / 8)) * R * .06;
    ctx.fillStyle = '#6a5a3a'; [[-.7, .75], [-.4, .82], [.5, .8], [.78, .72], [0, .9]].forEach(([x, y], i) => { ctx.save(); ctx.translate(cx + R * x, cy + R * y); ctx.rotate(i); ctx.fillRect(-R * .12, -R * .05, R * .24, R * .1); ctx.restore(); });
    ctx.fillStyle = '#8ab04a'; ctx.beginPath(); ctx.ellipse(cx, cy + R * .15 - hop, R * .42, R * .45, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(cx, cy - R * .45 - hop, R * .32, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.moveTo(cx - R * .28, cy - R * .5 - hop); ctx.lineTo(cx - R * .6, cy - R * .7 - hop); ctx.lineTo(cx - R * .25, cy - R * .38 - hop); ctx.fill(); ctx.beginPath(); ctx.moveTo(cx + R * .28, cy - R * .5 - hop); ctx.lineTo(cx + R * .6, cy - R * .7 - hop); ctx.lineTo(cx + R * .25, cy - R * .38 - hop); ctx.fill();
    eyes(ctx, cx, cy - R * .47 - hop, R * .12, R * .07);
    ctx.fillStyle = '#3a2a10'; ctx.beginPath(); ctx.arc(cx, cy - R * .3 - hop, R * .12, 0, 3.1); ctx.fill();
    // 油じみたぼろ布を振り回す
    ctx.save(); ctx.translate(cx + R * .45, cy - hop); ctx.rotate(Math.sin(t / 6) * .6); ctx.fillStyle = '#c8a878'; ctx.fillRect(0, -R * .1, R * .45, R * .25); ctx.fillStyle = '#6a4a20'; ctx.beginPath(); ctx.arc(R * .2, R * .03, R * .07, 0, 7); ctx.fill(); ctx.restore();
    ctx.fillStyle = '#5a7a2a'; [-1, 1].forEach(k => ctx.fillRect(cx + k * R * .18 - R * .07, cy + R * .52 - hop, R * .14, R * .22));
  },
  // ナガレッパナシ・スライム：漏れた油を流しっぱなしにする黒いスライム
  nagareppanashi(ctx, cx, cy, R, t) {
    const sp = (t % 60) / 60;
    ctx.fillStyle = 'rgba(30,25,20,.55)'; ctx.beginPath(); ctx.ellipse(cx, cy + R * .75, R * (.9 + sp * .25), R * (.16 + sp * .05), 0, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(255,0,180,.35)'; ctx.lineWidth = R * .03; ctx.beginPath(); ctx.ellipse(cx, cy + R * .75, R * .7, R * .1, 0, 0, 7); ctx.stroke(); ctx.strokeStyle = 'rgba(0,220,255,.35)'; ctx.beginPath(); ctx.ellipse(cx, cy + R * .75, R * .5, R * .07, 0, 0, 7); ctx.stroke();
    ctx.fillStyle = lin(ctx, 0, cy - R * .6, 0, cy + R * .7, ['#5a5048', '#1a1612']); ctx.beginPath(); ctx.moveTo(cx - R * .65, cy + R * .7); ctx.quadraticCurveTo(cx - R * .7, cy - R * .4, cx, cy - R * .65); ctx.quadraticCurveTo(cx + R * .7, cy - R * .4, cx + R * .65, cy + R * .7); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.beginPath(); ctx.ellipse(cx - R * .3, cy - R * .3, R * .08, R * .16, -.5, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff'; [-1, 1].forEach(k => { ctx.beginPath(); ctx.arc(cx + k * R * .17, cy - R * .15, R * .1, 0, 7); ctx.fill(); }); ctx.fillStyle = '#111'; [-1, 1].forEach(k => { ctx.beginPath(); ctx.arc(cx + k * R * .17, cy - R * .12, R * .05, 0, 7); ctx.fill(); });
    ctx.strokeStyle = '#ddd'; ctx.lineWidth = R * .03; ctx.beginPath(); ctx.arc(cx, cy + R * .08, R * .15, .3, 2.8); ctx.stroke();
    ctx.fillStyle = '#1a1612'; for (let i = 0; i < 3; i++) { const y = ((t / 3 + i * 20) % 60) / 60; ctx.beginPath(); ctx.ellipse(cx + R * (.5 + i * .12), cy + R * (.1 + y * .6), R * .05, R * .08, 0, 0, 7); ctx.fill(); }
  },
  // ムトドケ：届出書をすべて破り捨てる、法令の城の主
  mutodoke(ctx, cx, cy, R, t) {
    const br = Math.sin(t / 20) * R * .02;
    ctx.fillStyle = '#4a1a5a'; ctx.beginPath(); ctx.moveTo(cx - R * .55, cy - R * .45); ctx.lineTo(cx - R * .85, cy + R * .95); ctx.lineTo(cx + R * .85, cy + R * .95); ctx.lineTo(cx + R * .55, cy - R * .45); ctx.fill();
    ctx.fillStyle = lin(ctx, cx - R * .5, 0, cx + R * .5, 0, ['#7a2a8a', '#4a1a5a']); rr(ctx, cx - R * .45, cy - R * .5 + br, R * .9, R * 1.3, R * .15); ctx.fill();
    ctx.fillStyle = '#f0c030'; ctx.fillRect(cx - R * .05, cy - R * .45 + br, R * .1, R * 1.2);
    ctx.fillStyle = '#d8b8a0'; ctx.beginPath(); ctx.arc(cx, cy - R * .72 + br, R * .28, 0, 7); ctx.fill();
    ctx.fillStyle = '#f0c030'; ctx.beginPath(); ctx.moveTo(cx - R * .3, cy - R * .9 + br); for (let i = 0; i < 5; i++) { ctx.lineTo(cx - R * .3 + i * R * .15, cy - R * (1.2 - (i % 2) * .15) + br); } ctx.lineTo(cx + R * .3, cy - R * .9 + br); ctx.fill();
    ctx.fillStyle = '#c02020'; ctx.beginPath(); ctx.arc(cx, cy - R * 1.05 + br, R * .05, 0, 7); ctx.fill();
    ctx.strokeStyle = '#2a1a1a'; ctx.lineWidth = R * .04; [-1, 1].forEach(k => { ctx.beginPath(); ctx.moveTo(cx + k * R * .2, cy - R * .82 + br); ctx.lineTo(cx + k * R * .06, cy - R * .76 + br); ctx.stroke(); });
    ctx.fillStyle = '#2a1a1a'; [-1, 1].forEach(k => { ctx.beginPath(); ctx.arc(cx + k * R * .12, cy - R * .72 + br, R * .035, 0, 7); ctx.fill(); });
    ctx.beginPath(); ctx.arc(cx, cy - R * .56 + br, R * .1, 3.4, 6); ctx.stroke();
    // 破れた届出書が舞う
    for (let i = 0; i < 4; i++) { const a = t / 25 + i * 1.6, x = cx + Math.cos(a) * R * .85, y = cy + Math.sin(a * 1.3) * R * .4; ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.fillStyle = '#fffbea'; ctx.fillRect(-R * .12, -R * .08, R * .2, R * .16); ctx.fillStyle = '#c02020'; ctx.fillRect(-R * .1, -R * .02, R * .16, R * .02); ctx.restore(); }
    ctx.save(); ctx.translate(cx - R * .6, cy + R * .1 + br); ctx.rotate(-.2); ctx.fillStyle = '#fffbea'; ctx.fillRect(-R * .2, -R * .25, R * .4, R * .5); ctx.strokeStyle = '#c02020'; ctx.lineWidth = R * .05; ctx.beginPath(); ctx.moveTo(-R * .15, -R * .2); ctx.lineTo(R * .15, R * .2); ctx.moveTo(R * .15, -R * .2); ctx.lineTo(-R * .15, R * .2); ctx.stroke(); ctx.fillStyle = '#333'; ctx.font = `bold ${R * .1}px sans-serif`; ctx.textAlign = 'center'; ctx.fillText('届出', 0, -R * .28); ctx.restore();
  },
  // レイテンロク・モグラ：地下タンクを浅く埋めるモグラ
  asabori(ctx, cx, cy, R, t) {
    const dig = Math.sin(t / 6) * .3;
    ctx.fillStyle = '#7a5a3a'; ctx.beginPath(); ctx.ellipse(cx, cy + R * .78, R * .95, R * .16, 0, 0, 7); ctx.fill();
    ctx.fillStyle = lin(ctx, 0, 0, 0, 1, ['#c8c8d0', '#8a8a98']); ctx.fillStyle = '#9aa0ac'; rr(ctx, cx + R * .15, cy + R * .45, R * .75, R * .32, R * .15); ctx.fill(); ctx.fillStyle = '#6a7080'; ctx.fillRect(cx + R * .15, cy + R * .58, R * .75, R * .04);
    ctx.fillStyle = lin(ctx, 0, cy - R * .5, 0, cy + R * .7, ['#6a5a5a', '#3a2e2e']); ctx.beginPath(); ctx.ellipse(cx - R * .2, cy + R * .2, R * .48, R * .55, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#e8a0a0'; ctx.beginPath(); ctx.ellipse(cx - R * .2, cy - R * .02, R * .12, R * .08, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#111'; [-1, 1].forEach(k => { ctx.beginPath(); ctx.arc(cx - R * .2 + k * R * .13, cy - R * .16, R * .035, 0, 7); ctx.fill(); });
    ctx.fillStyle = '#f0c020'; ctx.beginPath(); ctx.ellipse(cx - R * .2, cy - R * .32, R * .36, R * .2, 0, Math.PI, 0); ctx.fill(); ctx.fillRect(cx - R * .6, cy - R * .34, R * .8, R * .05);
    ctx.save(); ctx.translate(cx - R * .6, cy + R * .2); ctx.rotate(-.6 + dig); ctx.fillStyle = '#8a6a3a'; ctx.fillRect(-R * .03, -R * .6, R * .06, R * .6); ctx.fillStyle = '#aaa'; ctx.beginPath(); ctx.moveTo(-R * .12, -R * .6); ctx.lineTo(R * .12, -R * .6); ctx.lineTo(0, -R * .82); ctx.fill(); ctx.restore();
    ctx.fillStyle = '#e8b0b0'; [-1, 1].forEach(k => { ctx.beginPath(); ctx.ellipse(cx - R * .2 + k * R * .35, cy + R * .3, R * .12, R * .08, 0, 0, 7); ctx.fill(); });
  },
  // ヒャクジュウ・ガエル：防油堤をけずるカエル
  tsutsumiyaburi(ctx, cx, cy, R, t) {
    const hop = Math.abs(Math.sin(t / 9)) * R * .08;
    ctx.fillStyle = '#9a9aa8'; ctx.fillRect(cx - R * .95, cy + R * .45, R * .35, R * .35); ctx.fillRect(cx + R * .6, cy + R * .6, R * .35, R * .2);
    ctx.fillStyle = '#6a6a78'; ctx.fillRect(cx + R * .62, cy + R * .45, R * .1, R * .15); ctx.fillRect(cx + R * .78, cy + R * .5, R * .08, R * .1);
    ctx.fillStyle = 'rgba(40,30,20,.6)'; ctx.beginPath(); ctx.ellipse(cx + R * .85, cy + R * .86, R * .25, R * .06, 0, 0, 7); ctx.fill();
    ctx.fillStyle = lin(ctx, 0, cy - R * .4, 0, cy + R * .7, ['#7ac850', '#3a8a2a']); ctx.beginPath(); ctx.ellipse(cx, cy + R * .25 - hop, R * .55, R * .42, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#e8f0b0'; ctx.beginPath(); ctx.ellipse(cx, cy + R * .38 - hop, R * .35, R * .25, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#7ac850'; [-1, 1].forEach(k => { ctx.beginPath(); ctx.arc(cx + k * R * .27, cy - R * .2 - hop, R * .17, 0, 7); ctx.fill(); });
    ctx.fillStyle = '#fff'; [-1, 1].forEach(k => { ctx.beginPath(); ctx.arc(cx + k * R * .27, cy - R * .22 - hop, R * .11, 0, 7); ctx.fill(); }); ctx.fillStyle = '#111'; [-1, 1].forEach(k => { ctx.beginPath(); ctx.arc(cx + k * R * .27, cy - R * .2 - hop, R * .055, 0, 7); ctx.fill(); });
    ctx.strokeStyle = '#2a5a1a'; ctx.lineWidth = R * .04; ctx.beginPath(); ctx.arc(cx, cy + R * .02 - hop, R * .28, .3, 2.8); ctx.stroke();
    ctx.fillStyle = '#5aa83a'; [-1, 1].forEach(k => { ctx.beginPath(); ctx.ellipse(cx + k * R * .55, cy + R * .62, R * .22, R * .1, 0, 0, 7); ctx.fill(); });
  },
  // ヨンセンリットル・タンク：仕切り板を放り出したふくれたタンク
  shikirinashi(ctx, cx, cy, R, t) {
    const pu = Math.sin(t / 10) * R * .04;
    ctx.fillStyle = lin(ctx, 0, cy - R * .5, 0, cy + R * .4, ['#f4f4f8', '#a8acb8']); ctx.beginPath(); ctx.ellipse(cx, cy, R * (.78 + pu / R), R * (.48 + pu / R), 0, 0, 7); ctx.fill();
    ctx.strokeStyle = '#d83a2a'; ctx.lineWidth = R * .06; ctx.beginPath(); ctx.ellipse(cx, cy, R * .7, R * .1, 0, 0, Math.PI); ctx.stroke();
    eyes(ctx, cx, cy - R * .12, R * .25, R * .1);
    ctx.strokeStyle = '#333'; ctx.lineWidth = R * .04; ctx.beginPath(); ctx.arc(cx, cy + R * .12, R * .14, .2, 2.9); ctx.stroke();
    ctx.fillStyle = '#1a1a1a'; [-.5, .45].forEach(x => { ctx.beginPath(); ctx.arc(cx + R * x, cy + R * .55, R * .14, 0, 7); ctx.fill(); });
    for (let i = 0; i < 3; i++) { const a = t / 18 + i * 2.1; ctx.save(); ctx.translate(cx + Math.cos(a) * R * .9, cy - R * .55 + Math.sin(a) * R * .2); ctx.rotate(a); ctx.fillStyle = '#7a8090'; ctx.fillRect(-R * .04, -R * .2, R * .08, R * .4); ctx.restore(); }
    ctx.fillStyle = '#111'; ctx.fillRect(cx + R * .55, cy - R * .4, R * .18, R * .18); ctx.fillStyle = '#f0d020'; ctx.font = `bold ${R * .14}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('危', cx + R * .64, cy - R * .31);
  },
  // セマスギ・スタンド：入口をせまくする給油機
  semasugi(ctx, cx, cy, R, t) {
    const sw = Math.sin(t / 12) * .08;
    ctx.fillStyle = '#d8d8e0'; rr(ctx, cx - R * .35, cy - R * .6, R * .7, R * 1.3, R * .1); ctx.fill();
    ctx.fillStyle = '#d83a2a'; ctx.fillRect(cx - R * .35, cy - R * .6, R * .7, R * .25);
    ctx.fillStyle = '#1a2a3a'; ctx.fillRect(cx - R * .24, cy - R * .25, R * .48, R * .3);
    ctx.fillStyle = '#ff5a3a'; [-1, 1].forEach(k => { ctx.beginPath(); ctx.arc(cx + k * R * .1, cy - R * .1, R * .045, 0, 7); ctx.fill(); });
    ctx.save(); ctx.translate(cx + R * .35, cy - R * .1); ctx.rotate(sw); ctx.strokeStyle = '#222'; ctx.lineWidth = R * .06; ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(R * .4, R * .3, R * .3, R * .6); ctx.stroke(); ctx.fillStyle = '#444'; ctx.fillRect(R * .22, R * .55, R * .16, R * .1); ctx.restore();
    // 入口をふさぐ看板
    [-.8, .8].forEach(x => { ctx.fillStyle = '#e8c030'; ctx.beginPath(); ctx.moveTo(cx + R * x - R * .15, cy + R * .75); ctx.lineTo(cx + R * x, cy + R * .25); ctx.lineTo(cx + R * x + R * .15, cy + R * .75); ctx.fill(); ctx.fillStyle = '#222'; ctx.fillRect(cx + R * x - R * .02, cy + R * .4, R * .04, R * .15); });
    ctx.strokeStyle = '#ff3a2a'; ctx.lineWidth = R * .04; ctx.setLineDash([R * .06, R * .05]); ctx.beginPath(); ctx.moveTo(cx - R * .95, cy + R * .85); ctx.lineTo(cx - R * .6, cy + R * .85); ctx.moveTo(cx + R * .6, cy + R * .85); ctx.lineTo(cx + R * .95, cy + R * .85); ctx.stroke(); ctx.setLineDash([]);
  },
  // ニカイダテ・ゴースト：タンクを2階へ運ぶ亡霊
  nikaidate(ctx, cx, cy, R, t) {
    const fl = Math.sin(t / 14) * R * .05;
    ctx.fillStyle = '#7a6a5a'; for (let i = 0; i < 4; i++) ctx.fillRect(cx - R * .95 + i * R * .2, cy + R * .8 - i * R * .2, R * .22, R * .2 + i * R * .2);
    ctx.fillStyle = 'rgba(200,220,240,.85)'; ctx.beginPath(); ctx.moveTo(cx - R * .4, cy + R * .55 + fl); ctx.quadraticCurveTo(cx - R * .5, cy - R * .6 + fl, cx + R * .05, cy - R * .65 + fl); ctx.quadraticCurveTo(cx + R * .55, cy - R * .6 + fl, cx + R * .45, cy + R * .55 + fl); ctx.quadraticCurveTo(cx + R * .25, cy + R * .35 + fl, cx + R * .05, cy + R * .6 + fl); ctx.quadraticCurveTo(cx - R * .15, cy + R * .35 + fl, cx - R * .4, cy + R * .55 + fl); ctx.fill();
    ctx.fillStyle = '#2a2a50'; [-1, 1].forEach(k => { ctx.beginPath(); ctx.ellipse(cx + R * .05 + k * R * .14, cy - R * .25 + fl, R * .06, R * .1, 0, 0, 7); ctx.fill(); });
    ctx.fillStyle = lin(ctx, 0, cy - R, 0, cy - R * .6, ['#e0e4ec', '#8a90a0']); rr(ctx, cx - R * .25, cy - R * 1.05 + fl, R * .6, R * .38, R * .1); ctx.fill(); ctx.fillStyle = '#d83a2a'; ctx.fillRect(cx - R * .25, cy - R * .9 + fl, R * .6, R * .05);
    ctx.fillStyle = '#fff'; ctx.font = `bold ${R * .18}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('2F', cx + R * .7, cy - R * .7);
  },
  // ロッピャク・ポット：4つ目の小さなタンクを頭にのせるポット
  yottsume(ctx, cx, cy, R, t) {
    const b = Math.sin(t / 10) * R * .03;
    ctx.fillStyle = lin(ctx, cx - R * .5, 0, cx + R * .5, 0, ['#c8d0e0', '#7a8498']); ctx.beginPath(); ctx.ellipse(cx, cy + R * .35, R * .5, R * .45, 0, 0, 7); ctx.fill();
    eyes(ctx, cx, cy + R * .25, R * .2, R * .09); ctx.strokeStyle = '#333'; ctx.lineWidth = R * .04; ctx.beginPath(); ctx.arc(cx, cy + R * .45, R * .12, .2, 2.9); ctx.stroke();
    const tank = (x, y, c) => { ctx.fillStyle = c; rr(ctx, x - R * .14, y - R * .2, R * .28, R * .32, R * .06); ctx.fill(); ctx.fillStyle = '#333'; ctx.fillRect(x - R * .03, y - R * .26, R * .06, R * .07); };
    tank(cx - R * .42, cy - R * .2 + b, '#e05a3a'); tank(cx - R * .14, cy - R * .25 - b, '#e8c030'); tank(cx + R * .14, cy - R * .25 + b, '#3a8ad8'); tank(cx + R * .42, cy - R * .2 - b, '#e05a3a');
    ctx.fillStyle = '#c02020'; ctx.font = `bold ${R * .16}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('4', cx + R * .42, cy - R * .2 - b);
  },
  // ノザラシ・ドラム：ガソリンを野ざらしにするさびたドラム缶
  nozarashi(ctx, cx, cy, R, t) {
    const sw = Math.sin(t / 15) * .05;
    ctx.save(); ctx.translate(cx, cy + R * .2); ctx.rotate(sw);
    ctx.fillStyle = lin(ctx, -R * .45, 0, R * .45, 0, ['#a85a2a', '#d8803a', '#7a3a1a']); ctx.fillRect(-R * .45, -R * .65, R * .9, R * 1.3);
    ctx.fillStyle = '#5a2a10'; [-.4, 0, .4].forEach(y => ctx.fillRect(-R * .45, R * y - R * .03, R * .9, R * .06));
    ctx.fillStyle = '#4a2a1a'; ctx.beginPath(); ctx.ellipse(0, -R * .65, R * .45, R * .1, 0, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(60,40,20,.5)'; [[-.3, .2], [.2, -.3], [.25, .45]].forEach(([x, y]) => { ctx.beginPath(); ctx.arc(R * x, R * y, R * .08, 0, 7); ctx.fill(); });
    ctx.fillStyle = '#ffeb6a'; [-1, 1].forEach(k => { ctx.beginPath(); ctx.arc(k * R * .17, -R * .18, R * .08, 0, 7); ctx.fill(); }); ctx.fillStyle = '#111'; [-1, 1].forEach(k => { ctx.beginPath(); ctx.arc(k * R * .17, -R * .16, R * .04, 0, 7); ctx.fill(); });
    ctx.fillStyle = '#2a1a0a'; ctx.fillRect(-R * .2, R * .05, R * .4, R * .06);
    ctx.restore();
    ctx.strokeStyle = 'rgba(180,200,120,.6)'; ctx.lineWidth = R * .03; for (let i = 0; i < 3; i++) { const y = cy - R * .55 - ((t / 2 + i * 15) % 40) / 40 * R * .5; ctx.beginPath(); ctx.moveTo(cx - R * .1 + i * R * .1, y); ctx.quadraticCurveTo(cx + i * R * .1, y - R * .1, cx - R * .1 + i * R * .1, y - R * .2); ctx.stroke(); }
    ctx.fillStyle = '#5a8a3a'; [-.8, -.6, .65, .85].forEach(x => { ctx.beginPath(); ctx.moveTo(cx + R * x, cy + R * .9); ctx.lineTo(cx + R * x + R * .05, cy + R * .65); ctx.lineTo(cx + R * x + R * .1, cy + R * .9); ctx.fill(); });
  },
  // ジュウゴバイ・ショウニン：店で詰め替えをする商人
  tsumekae(ctx, cx, cy, R, t) {
    const pour = Math.sin(t / 8) * .1;
    ctx.fillStyle = '#7a5a3a'; ctx.fillRect(cx - R * .9, cy + R * .45, R * 1.8, R * .12);
    ctx.fillStyle = '#3a6a8a'; rr(ctx, cx - R * .35, cy - R * .3, R * .7, R * .8, R * .15); ctx.fill();
    ctx.fillStyle = '#f0e0c0'; ctx.fillRect(cx - R * .2, cy - R * .2, R * .4, R * .6);
    ctx.fillStyle = '#e8c098'; ctx.beginPath(); ctx.arc(cx, cy - R * .5, R * .25, 0, 7); ctx.fill();
    ctx.fillStyle = '#3a2a1a'; ctx.beginPath(); ctx.ellipse(cx, cy - R * .68, R * .3, R * .1, 0, 0, 7); ctx.fill(); ctx.fillRect(cx - R * .18, cy - R * .85, R * .36, R * .18);
    eyes(ctx, cx, cy - R * .5, R * .09, R * .05); ctx.strokeStyle = '#3a1a0a'; ctx.lineWidth = R * .03; ctx.beginPath(); ctx.arc(cx, cy - R * .38, R * .08, .2, 2.9); ctx.stroke();
    ctx.save(); ctx.translate(cx - R * .55, cy + R * .05); ctx.rotate(.9 + pour); ctx.fillStyle = '#d83a2a'; ctx.fillRect(-R * .15, -R * .2, R * .3, R * .4); ctx.restore();
    ctx.strokeStyle = '#e8c040'; ctx.lineWidth = R * .04; ctx.beginPath(); ctx.moveTo(cx - R * .45, cy + R * .2); ctx.lineTo(cx - R * .45, cy + R * .3); ctx.stroke();
    ctx.fillStyle = 'rgba(200,230,255,.8)'; [-.45, .55, .75].forEach(x => { rr(ctx, cx + R * x - R * .07, cy + R * .25, R * .14, R * .2, R * .03); ctx.fill(); });
  },
  // サンヨウソ・ドラゴン：3つの首（燃える物・酸素・火のもと）の竜
  sanyouso(ctx, cx, cy, R, t) {
    ctx.fillStyle = lin(ctx, 0, cy - R * .2, 0, cy + R * .8, ['#d8503a', '#8a2a1a']); ctx.beginPath(); ctx.ellipse(cx, cy + R * .4, R * .5, R * .4, 0, 0, 7); ctx.fill();
    const heads = [[-.55, -.35, '#8a5a2a', '木'], [0, -.6, '#4ab8e8', 'O₂'], [.55, -.35, '#ffb020', '火']];
    heads.forEach(([hx, hy, col, lb], i) => { const sw = Math.sin(t / 10 + i * 2) * R * .05;
      ctx.strokeStyle = '#b8402a'; ctx.lineWidth = R * .16; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(cx + hx * R * .4, cy + R * .15); ctx.quadraticCurveTo(cx + hx * R * .8, cy + hy * R * .3, cx + hx * R + sw, cy + hy * R); ctx.stroke(); ctx.lineCap = 'butt';
      ctx.fillStyle = '#c8482e'; ctx.beginPath(); ctx.ellipse(cx + hx * R + sw, cy + hy * R, R * .2, R * .15, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#ffe04a'; ctx.beginPath(); ctx.arc(cx + hx * R + sw + R * .06, cy + hy * R - R * .04, R * .04, 0, 7); ctx.fill();
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(cx + hx * R + sw, cy + hy * R - R * .26, R * .11, 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.font = `bold ${R * .1}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(lb, cx + hx * R + sw, cy + hy * R - R * .26); });
    ctx.fillStyle = '#8a2a1a'; [-1, 1].forEach(k => ctx.fillRect(cx + k * R * .28 - R * .08, cy + R * .7, R * .16, R * .2));
  },
  // ヨツモエ・ランタン：4つの火口＝燃焼の四要素（可燃物・火源・酸素・高温の維持）
  yotsumoe(ctx, cx, cy, R, t) {
    ctx.fillStyle = '#3a3a44'; ctx.fillRect(cx - R * .05, cy - R * 1.0, R * .1, R * .25); ctx.beginPath(); ctx.arc(cx, cy - R * 1.0, R * .1, 0, 7); ctx.strokeStyle = '#3a3a44'; ctx.lineWidth = R * .04; ctx.stroke();
    ctx.fillStyle = lin(ctx, cx - R * .5, 0, cx + R * .5, 0, ['#c8a050', '#8a6020']); rr(ctx, cx - R * .45, cy - R * .75, R * .9, R * 1.45, R * .1); ctx.fill();
    ctx.fillStyle = 'rgba(255,240,200,.25)'; rr(ctx, cx - R * .36, cy - R * .62, R * .72, R * 1.2, R * .06); ctx.fill();
    const fl = [['#ff6a1a', -.18, -.3], ['#4a9aff', .18, -.3], ['#ffd02a', -.18, .25], ['#ff3a3a', .18, .25]];
    fl.forEach(([c, x, y], i) => { const h = R * (.2 + .05 * Math.sin(t / 5 + i)); ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(cx + x * R, cy + y * R, R * .1, h, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#fff6c0'; ctx.beginPath(); ctx.ellipse(cx + x * R, cy + y * R + h * .3, R * .04, h * .4, 0, 0, 7); ctx.fill(); });
    ctx.fillStyle = '#5a3a10'; ctx.fillRect(cx - R * .45, cy - R * .05, R * .9, R * .05); ctx.fillRect(cx - R * .025, cy - R * .62, R * .05, R * 1.2);
    eyes(ctx, cx, cy + R * .58, R * .16, R * .06);
  },
  // インカテン・ウィスプ：温度計を引きずる青い火の玉
  inkaten(ctx, cx, cy, R, t) {
    const fl = Math.sin(t / 9) * R * .06;
    ctx.fillStyle = 'rgba(60,140,255,.35)'; ctx.beginPath(); ctx.ellipse(cx, cy + R * .85, R * .7, R * .1, 0, 0, 7); ctx.fill();
    const g = ctx.createRadialGradient(cx, cy - R * .1 + fl, R * .05, cx, cy - R * .1 + fl, R * .6); g.addColorStop(0, '#e8f8ff'); g.addColorStop(.4, '#6ac8ff'); g.addColorStop(1, 'rgba(40,100,255,0)'); ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(cx, cy - R * .9 + fl); ctx.quadraticCurveTo(cx + R * .55, cy - R * .2 + fl, cx + R * .35, cy + R * .3 + fl); ctx.quadraticCurveTo(cx, cy + R * .55 + fl, cx - R * .35, cy + R * .3 + fl); ctx.quadraticCurveTo(cx - R * .55, cy - R * .2 + fl, cx, cy - R * .9 + fl); ctx.fill();
    ctx.fillStyle = '#1a3a6a'; [-1, 1].forEach(k => { ctx.beginPath(); ctx.ellipse(cx + k * R * .13, cy - R * .05 + fl, R * .06, R * .09, 0, 0, 7); ctx.fill(); });
    ctx.save(); ctx.translate(cx + R * .45, cy + R * .3 + fl); ctx.rotate(.5); ctx.fillStyle = '#f0f0f0'; rr(ctx, -R * .05, -R * .45, R * .1, R * .5, R * .05); ctx.fill(); ctx.fillStyle = '#e02020'; ctx.fillRect(-R * .02, -R * .2, R * .04, R * .25); ctx.beginPath(); ctx.arc(0, R * .07, R * .07, 0, 7); ctx.fill(); ctx.restore();
  },
  // ジネンモエ・ボロ：油のしみたぼろ布のかたまり（うっすら煙）
  jinenmoe(ctx, cx, cy, R, t) {
    ctx.fillStyle = '#8a7a5a'; const rag = (x, y, w, h, a, c) => { ctx.save(); ctx.translate(cx + x * R, cy + y * R); ctx.rotate(a); ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(-w * R / 2, -h * R / 2); for (let i = 0; i <= 6; i++) ctx.lineTo(-w * R / 2 + i * w * R / 6, h * R / 2 + (i % 2 ? R * .05 : 0)); ctx.lineTo(w * R / 2, -h * R / 2); ctx.fill(); ctx.restore(); };
    rag(0, .5, 1.3, .4, 0, '#a8946a'); rag(-.1, .2, 1.1, .4, .1, '#c8b080'); rag(.1, -.1, .95, .4, -.15, '#9a845a'); rag(0, -.38, .75, .35, .08, '#b8a070');
    ctx.fillStyle = 'rgba(90,60,20,.45)'; [[-.3, .3], [.25, 0], [-.1, -.35], [.3, .45]].forEach(([x, y]) => { ctx.beginPath(); ctx.ellipse(cx + x * R, cy + y * R, R * .12, R * .07, 0, 0, 7); ctx.fill(); });
    eyes(ctx, cx, cy - R * .1, R * .16, R * .07);
    ctx.fillStyle = 'rgba(200,200,200,.5)'; for (let i = 0; i < 3; i++) { const p = ((t / 3 + i * 20) % 60) / 60; ctx.beginPath(); ctx.arc(cx + (i - 1) * R * .3 + Math.sin(p * 6) * R * .05, cy - R * .6 - p * R * .5, R * (.06 + p * .08), 0, 7); ctx.fill(); }
    if (Math.floor(t / 20) % 3 === 0) { ctx.fillStyle = '#ff8a2a'; ctx.beginPath(); ctx.ellipse(cx + R * .3, cy - R * .5, R * .05, R * .09, 0, 0, 7); ctx.fill(); }
  },
  // モエサカル王：炎のマントの王
  moesakaru(ctx, cx, cy, R, t) {
    const fl = t / 5;
    ctx.fillStyle = '#c8301a'; ctx.beginPath(); ctx.moveTo(cx - R * .5, cy - R * .4); for (let i = 0; i <= 8; i++) ctx.lineTo(cx - R * .9 + i * R * .225, cy + R * (.9 + (i % 2 ? .1 * Math.sin(fl + i) : -.05))); ctx.lineTo(cx + R * .5, cy - R * .4); ctx.fill();
    ctx.fillStyle = '#ff8a1a'; for (let i = 0; i < 6; i++) { const x = cx - R * .8 + i * R * .32, h = R * (.25 + .1 * Math.sin(fl + i * 1.3)); ctx.beginPath(); ctx.moveTo(x - R * .1, cy + R * .9); ctx.quadraticCurveTo(x, cy + R * .9 - h * 2, x + R * .1, cy + R * .9); ctx.fill(); }
    ctx.fillStyle = lin(ctx, cx - R * .4, 0, cx + R * .4, 0, ['#5a1a10', '#8a2a1a']); rr(ctx, cx - R * .38, cy - R * .45, R * .76, R * 1.2, R * .12); ctx.fill();
    ctx.fillStyle = '#f0c030'; ctx.fillRect(cx - R * .38, cy - R * .05, R * .76, R * .07);
    ctx.fillStyle = '#e8a878'; ctx.beginPath(); ctx.arc(cx, cy - R * .68, R * .25, 0, 7); ctx.fill();
    ctx.fillStyle = '#ff5a1a'; ctx.beginPath(); ctx.moveTo(cx - R * .25, cy - R * .78); ctx.quadraticCurveTo(cx - R * .35, cy - R * .4, cx - R * .15, cy - R * .5); ctx.lineTo(cx + R * .15, cy - R * .5); ctx.quadraticCurveTo(cx + R * .35, cy - R * .4, cx + R * .25, cy - R * .78); ctx.fill();
    ctx.fillStyle = '#2a1a1a'; [-1, 1].forEach(k => { ctx.beginPath(); ctx.arc(cx + k * R * .1, cy - R * .72, R * .035, 0, 7); ctx.fill(); });
    ctx.fillStyle = '#f0c030'; ctx.beginPath(); ctx.moveTo(cx - R * .28, cy - R * .88); for (let i = 0; i < 5; i++) ctx.lineTo(cx - R * .28 + i * R * .14, cy - R * (1.18 - (i % 2) * .15)); ctx.lineTo(cx + R * .28, cy - R * .88); ctx.fill();
    ctx.fillStyle = Math.floor(t / 6) % 2 ? '#ff3a1a' : '#ffd02a'; ctx.beginPath(); ctx.arc(cx, cy - R * 1.0, R * .06, 0, 7); ctx.fill();
  },
  // キエヌ・トーチ：消えない松明
  kienu(ctx, cx, cy, R, t) {
    ctx.fillStyle = lin(ctx, cx - R * .1, 0, cx + R * .1, 0, ['#8a5a2a', '#5a3a1a']); ctx.fillRect(cx - R * .1, cy - R * .2, R * .2, R * 1.1);
    ctx.fillStyle = '#3a2a1a'; ctx.fillRect(cx - R * .16, cy - R * .25, R * .32, R * .14);
    for (let i = 0; i < 3; i++) { const h = R * (.6 + .12 * Math.sin(t / 4 + i * 2)); const c = ['#ff4a1a', '#ff9a2a', '#ffe06a'][i]; const w = R * (.38 - i * .1); ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(cx - w, cy - R * .25); ctx.quadraticCurveTo(cx - w * .8, cy - R * .25 - h * .6, cx + Math.sin(t / 6) * R * .06, cy - R * .25 - h); ctx.quadraticCurveTo(cx + w * .8, cy - R * .25 - h * .6, cx + w, cy - R * .25); ctx.fill(); }
    eyes(ctx, cx, cy - R * .5, R * .13, R * .06);
    ctx.strokeStyle = '#5a3a1a'; ctx.lineWidth = R * .07; ctx.lineCap = 'round'; [-1, 1].forEach(k => { ctx.beginPath(); ctx.moveTo(cx, cy + R * .2); ctx.lineTo(cx + k * R * .4, cy + R * .05 + Math.sin(t / 8 + k) * R * .05); ctx.stroke(); }); ctx.lineCap = 'butt';
  },
  // マチガイ・ショウカキ：中身とラベルがちぐはぐな消火器
  machigai(ctx, cx, cy, R, t) {
    ctx.fillStyle = lin(ctx, cx - R * .3, 0, cx + R * .3, 0, ['#f04a3a', '#a02018']); rr(ctx, cx - R * .3, cy - R * .5, R * .6, R * 1.3, R * .18); ctx.fill();
    ctx.fillStyle = '#222'; ctx.fillRect(cx - R * .12, cy - R * .72, R * .24, R * .24); ctx.fillStyle = '#ddd'; ctx.fillRect(cx - R * .25, cy - R * .78, R * .5, R * .07);
    ctx.fillStyle = '#fffbea'; ctx.fillRect(cx - R * .22, cy - R * .1, R * .44, R * .4); ctx.fillStyle = '#c02020'; ctx.font = `bold ${R * .14}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('みず？', cx, cy + R * .1);
    eyes(ctx, cx, cy - R * .3, R * .12, R * .06);
    ctx.strokeStyle = '#222'; ctx.lineWidth = R * .07; ctx.beginPath(); ctx.moveTo(cx + R * .1, cy - R * .6); ctx.quadraticCurveTo(cx + R * .7, cy - R * .6, cx + R * .6, cy + R * .1); ctx.stroke();
    ctx.fillStyle = '#5ac8ff'; for (let i = 0; i < 3; i++) { const p = ((t / 2 + i * 10) % 30) / 30; ctx.beginPath(); ctx.ellipse(cx + R * .6, cy + R * (.15 + p * .6), R * .04, R * .07, 0, 0, 7); ctx.fill(); }
  },
  // エービーシー・スライム：A・B・Cのマークを貼り替えるスライム
  abckonran(ctx, cx, cy, R, t) {
    ctx.fillStyle = lin(ctx, 0, cy - R * .6, 0, cy + R * .7, ['#c8e8ff', '#6aa8e0']); ctx.beginPath(); ctx.moveTo(cx - R * .7, cy + R * .7); ctx.quadraticCurveTo(cx - R * .75, cy - R * .4, cx, cy - R * .65); ctx.quadraticCurveTo(cx + R * .75, cy - R * .4, cx + R * .7, cy + R * .7); ctx.closePath(); ctx.fill();
    eyes(ctx, cx, cy - R * .2, R * .2, R * .09);
    const k = Math.floor(t / 25) % 3, marks = [['#fff', '#222', 'A'], ['#f0d020', '#222', 'B'], ['#3a7ad8', '#fff', 'C']];
    [[-.4, .3], [0, .45], [.4, .3]].forEach(([x, y], i) => { const [bg, fg, l] = marks[(i + k) % 3]; ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(cx + x * R, cy + y * R, R * .15, 0, 7); ctx.fill(); ctx.strokeStyle = '#333'; ctx.lineWidth = R * .02; ctx.stroke(); ctx.fillStyle = fg; ctx.font = `bold ${R * .17}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(l, cx + x * R, cy + y * R); });
  },
  // セイデンキ・ネコ：毛が逆立ち、火花を散らすネコ
  seidenki(ctx, cx, cy, R, t) {
    ctx.fillStyle = '#e8e0d0'; ctx.beginPath(); for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2, r = R * (i % 2 ? .55 : .7); ctx.lineTo(cx + Math.cos(a) * r, cy + R * .2 + Math.sin(a) * r * .8); } ctx.fill();
    ctx.beginPath(); for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, r = R * (i % 2 ? .3 : .38); ctx.lineTo(cx + Math.cos(a) * r, cy - R * .4 + Math.sin(a) * r); } ctx.fill();
    ctx.beginPath(); ctx.moveTo(cx - R * .32, cy - R * .5); ctx.lineTo(cx - R * .25, cy - R * .85); ctx.lineTo(cx - R * .1, cy - R * .62); ctx.moveTo(cx + R * .32, cy - R * .5); ctx.lineTo(cx + R * .25, cy - R * .85); ctx.lineTo(cx + R * .1, cy - R * .62); ctx.fill();
    ctx.fillStyle = '#3ac83a'; [-1, 1].forEach(k => { ctx.beginPath(); ctx.ellipse(cx + k * R * .13, cy - R * .42, R * .06, R * .08, 0, 0, 7); ctx.fill(); }); ctx.fillStyle = '#111'; [-1, 1].forEach(k => ctx.fillRect(cx + k * R * .13 - R * .012, cy - R * .48, R * .024, R * .12));
    ctx.fillStyle = '#e88a9a'; ctx.beginPath(); ctx.moveTo(cx - R * .04, cy - R * .32); ctx.lineTo(cx + R * .04, cy - R * .32); ctx.lineTo(cx, cy - R * .27); ctx.fill();
    ctx.strokeStyle = '#7ad8ff'; ctx.lineWidth = R * .035; for (let i = 0; i < 4; i++) { if ((Math.floor(t / 4) + i) % 3) continue; const a = i * 1.6 + t / 20, x = cx + Math.cos(a) * R * .8, y = cy + Math.sin(a) * R * .6; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + R * .08, y + R * .08); ctx.lineTo(x - R * .02, y + R * .12); ctx.lineTo(x + R * .1, y + R * .22); ctx.stroke(); }
  },
  // ミズブッカケ大将：何にでも水をかけるバケツの大将
  mizubukkake(ctx, cx, cy, R, t) {
    const sw = Math.sin(t / 14) * .1;
    ctx.fillStyle = lin(ctx, cx - R * .4, 0, cx + R * .4, 0, ['#3a5a8a', '#1a3a6a']); rr(ctx, cx - R * .4, cy - R * .3, R * .8, R * 1.1, R * .15); ctx.fill();
    ctx.fillStyle = '#f0c030'; ctx.fillRect(cx - R * .4, cy + R * .15, R * .8, R * .07);
    ctx.fillStyle = '#e8b888'; ctx.beginPath(); ctx.arc(cx, cy - R * .5, R * .25, 0, 7); ctx.fill();
    ctx.fillStyle = '#2a2a2a'; ctx.fillRect(cx - R * .3, cy - R * .78, R * .6, R * .1); ctx.fillRect(cx - R * .2, cy - R * .92, R * .4, R * .16);
    eyes(ctx, cx, cy - R * .5, R * .1, R * .05); ctx.strokeStyle = '#3a1a0a'; ctx.lineWidth = R * .04; ctx.beginPath(); ctx.moveTo(cx - R * .12, cy - R * .35); ctx.lineTo(cx + R * .12, cy - R * .35); ctx.stroke();
    ctx.save(); ctx.translate(cx + R * .6, cy - R * .55); ctx.rotate(.6 + sw); ctx.fillStyle = '#8a9aaa'; ctx.beginPath(); ctx.moveTo(-R * .25, -R * .2); ctx.lineTo(R * .25, -R * .2); ctx.lineTo(R * .18, R * .2); ctx.lineTo(-R * .18, R * .2); ctx.fill(); ctx.fillStyle = '#5ac8ff'; ctx.fillRect(-R * .22, -R * .22, R * .44, R * .06); ctx.restore();
    ctx.fillStyle = 'rgba(90,200,255,.8)'; for (let i = 0; i < 5; i++) { const p = ((t / 2 + i * 7) % 35) / 35; ctx.beginPath(); ctx.ellipse(cx + R * (.75 + p * .15), cy - R * .4 + p * R * 1.2, R * .05, R * .08, 0, 0, 7); ctx.fill(); }
    ctx.fillStyle = '#1a2a4a'; [-1, 1].forEach(k => ctx.fillRect(cx + k * R * .2 - R * .1, cy + R * .78, R * .2, R * .15));
  },
  // ミツガワリ・スライム：頭は氷、体は水、背中から湯気
  mitsugawari(ctx, cx, cy, R, t) {
    ctx.fillStyle = lin(ctx, 0, cy - R * .3, 0, cy + R * .8, ['#7ac8f8', '#2a78c8']); ctx.beginPath(); ctx.moveTo(cx - R * .75, cy + R * .8); ctx.quadraticCurveTo(cx - R * .8, cy - R * .15, cx, cy - R * .25); ctx.quadraticCurveTo(cx + R * .8, cy - R * .15, cx + R * .75, cy + R * .8); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.beginPath(); ctx.ellipse(cx - R * .35, cy + R * .1, R * .12, R * .2, -.4, 0, 7); ctx.fill();
    ctx.fillStyle = '#e8f8ff'; ctx.strokeStyle = '#9ad0f0'; ctx.lineWidth = R * .03; [[-.3, -.4, .28], [.05, -.55, .32], [.35, -.38, .26]].forEach(([x, y, w]) => { ctx.beginPath(); ctx.moveTo(cx + x * R - w * R / 2, cy + y * R + w * R / 2); ctx.lineTo(cx + x * R, cy + y * R - w * R / 2); ctx.lineTo(cx + x * R + w * R / 2, cy + y * R + w * R / 2); ctx.closePath(); ctx.fill(); ctx.stroke(); });
    eyes(ctx, cx, cy + R * .25, R * .2, R * .08);
    ctx.fillStyle = 'rgba(230,230,230,.6)'; for (let i = 0; i < 4; i++) { const p = ((t / 2.5 + i * 15) % 60) / 60; ctx.beginPath(); ctx.arc(cx + (i - 1.5) * R * .3 + Math.sin(p * 7 + i) * R * .08, cy - R * .7 - p * R * .5, R * (.07 + p * .1), 0, 7); ctx.fill(); }
  },
  // ウキシズミ・ガメ：甲羅に「1」と書かれた、浮いたり沈んだりするカメ
  ukishizumi(ctx, cx, cy, R, t) {
    const b = Math.sin(t / 15) * R * .18;
    ctx.fillStyle = lin(ctx, 0, cy + R * .1, 0, cy + R * .9, ['#4a9ae0', '#1a4a9a']); ctx.beginPath(); ctx.ellipse(cx, cy + R * .45, R * .95, R * .42, 0, 0, 7); ctx.fill(); ctx.strokeStyle = '#bfe4ff'; ctx.lineWidth = R * .03; ctx.beginPath(); ctx.ellipse(cx, cy + R * .1, R * .75, R * .06, 0, 0, 7); ctx.stroke();
    ctx.fillStyle = '#6a9a4a'; [-1, 1].forEach(k => { ctx.beginPath(); ctx.ellipse(cx + k * R * .5, cy + R * .2 + b, R * .14, R * .08, k * .4, 0, 7); ctx.fill(); });
    ctx.beginPath(); ctx.ellipse(cx + R * .7, cy - R * .05 + b, R * .18, R * .14, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(cx + R * .76, cy - R * .1 + b, R * .03, 0, 7); ctx.fill();
    ctx.fillStyle = lin(ctx, 0, cy - R * .4 + b, 0, cy + R * .2 + b, ['#8ab85a', '#4a7a2a']); ctx.beginPath(); ctx.ellipse(cx, cy + b, R * .55, R * .35, 0, Math.PI, 0); ctx.fill(); ctx.fillRect(cx - R * .55, cy + b - R * .01, R * 1.1, R * .08);
    ctx.fillStyle = '#fffbe0'; ctx.beginPath(); ctx.arc(cx, cy - R * .15 + b, R * .15, 0, 7); ctx.fill(); ctx.fillStyle = '#2a4a1a'; ctx.font = `bold ${R * .2}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('1', cx, cy - R * .14 + b);
    ctx.fillStyle = '#ffb020'; ctx.beginPath(); ctx.arc(cx - R * .55, cy + R * .5, R * .07, 0, 7); ctx.fill(); ctx.fillStyle = '#8a4a2a'; ctx.beginPath(); ctx.arc(cx + R * .45, cy + R * .78, R * .07, 0, 7); ctx.fill();
  },
  // ヨンテンニ・ナベ：ふたを鳴らし、かまどの熱を食べる大なべ
  netsukui(ctx, cx, cy, R, t) {
    const j = Math.floor(t / 4) % 2 ? R * .04 : 0;
    ctx.fillStyle = '#5a4a3a'; ctx.fillRect(cx - R * .7, cy + R * .6, R * 1.4, R * .3);
    for (let i = 0; i < 4; i++) { const h = R * (.2 + .06 * Math.sin(t / 4 + i)); ctx.fillStyle = i % 2 ? '#ffb030' : '#ff5a1a'; ctx.beginPath(); ctx.moveTo(cx - R * .45 + i * R * .3 - R * .1, cy + R * .62); ctx.quadraticCurveTo(cx - R * .45 + i * R * .3, cy + R * .62 - h * 2, cx - R * .45 + i * R * .3 + R * .1, cy + R * .62); ctx.fill(); }
    ctx.fillStyle = lin(ctx, cx - R * .6, 0, cx + R * .6, 0, ['#5a5a6a', '#2a2a34']); ctx.beginPath(); ctx.moveTo(cx - R * .62, cy - R * .2); ctx.lineTo(cx + R * .62, cy - R * .2); ctx.quadraticCurveTo(cx + R * .6, cy + R * .55, cx, cy + R * .55); ctx.quadraticCurveTo(cx - R * .6, cy + R * .55, cx - R * .62, cy - R * .2); ctx.fill();
    ctx.fillStyle = '#3a3a44'; [-1, 1].forEach(k => ctx.fillRect(cx + k * R * .66 - R * .08, cy - R * .12, R * .16, R * .08));
    ctx.fillStyle = '#6a6a7a'; ctx.beginPath(); ctx.ellipse(cx, cy - R * .25 - j, R * .62, R * .1, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#2a2a34'; ctx.fillRect(cx - R * .08, cy - R * .4 - j, R * .16, R * .12);
    ctx.fillStyle = '#ffe04a'; [-1, 1].forEach(k => { ctx.beginPath(); ctx.arc(cx + k * R * .2, cy + R * .1, R * .07, 0, 7); ctx.fill(); }); ctx.fillStyle = '#c02010'; ctx.beginPath(); ctx.ellipse(cx, cy + R * .32, R * .18, R * .07, 0, 0, Math.PI); ctx.fill();
    ctx.fillStyle = 'rgba(240,240,240,.6)'; for (let i = 0; i < 3; i++) { const p = ((t / 2 + i * 12) % 36) / 36; ctx.beginPath(); ctx.arc(cx + (i - 1) * R * .4, cy - R * .45 - p * R * .5, R * (.06 + p * .09), 0, 7); ctx.fill(); }
  },
  // フクラミ・ドラム：温まってぱんぱんにふくらんだドラム缶
  fukurami(ctx, cx, cy, R, t) {
    const sw = 1 + Math.sin(t / 10) * .06;
    ctx.save(); ctx.translate(cx, cy + R * .1); ctx.scale(sw, 1);
    ctx.fillStyle = lin(ctx, -R * .6, 0, R * .6, 0, ['#e85a3a', '#8a2a1a']); ctx.beginPath(); ctx.moveTo(-R * .45, -R * .75); ctx.quadraticCurveTo(-R * .8, 0, -R * .45, R * .75); ctx.lineTo(R * .45, R * .75); ctx.quadraticCurveTo(R * .8, 0, R * .45, -R * .75); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#5a1a10'; ctx.lineWidth = R * .05; [-.3, .3].forEach(y => { ctx.beginPath(); ctx.moveTo(-R * .62, y * R); ctx.quadraticCurveTo(0, y * R + R * .05, R * .62, y * R); ctx.stroke(); });
    ctx.restore();
    ctx.fillStyle = '#c8c8c8'; ctx.beginPath(); ctx.ellipse(cx, cy - R * .65, R * .45, R * .08, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#333'; ctx.beginPath(); ctx.arc(cx + R * .22, cy - R * .66, R * .06, 0, 7); ctx.fill();
    ctx.fillStyle = '#d8a030'; for (let i = 0; i < 3; i++) { const p = ((t / 2 + i * 9) % 27) / 27; ctx.beginPath(); ctx.ellipse(cx + R * (.25 + p * .2), cy - R * .66 + p * R * .9, R * .04, R * .07, 0, 0, 7); ctx.fill(); }
    eyes(ctx, cx, cy + R * .05, R * .17, R * .08); ctx.strokeStyle = '#3a0a0a'; ctx.lineWidth = R * .04; ctx.beginPath(); ctx.arc(cx, cy + R * .3, R * .12, 3.4, 6); ctx.stroke();
    ctx.strokeStyle = '#ff8a3a'; ctx.lineWidth = R * .03; [-1, 1].forEach(k => { for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(cx + k * R * (.75 + i * .07), cy - R * .2 + i * R * .2); ctx.lineTo(cx + k * R * (.88 + i * .07), cy - R * .2 + i * R * .2); ctx.stroke(); } });
  },
  // フットウ大魔人：体じゅうが煮えたぎる大魔人
  futtou(ctx, cx, cy, R, t) {
    ctx.fillStyle = lin(ctx, 0, cy - R * .6, 0, cy + R * .9, ['#ff7a2a', '#a82a10']); ctx.beginPath(); ctx.moveTo(cx - R * .75, cy + R * .9); ctx.quadraticCurveTo(cx - R * .85, cy - R * .2, cx - R * .45, cy - R * .5); ctx.quadraticCurveTo(cx, cy - R * .8, cx + R * .45, cy - R * .5); ctx.quadraticCurveTo(cx + R * .85, cy - R * .2, cx + R * .75, cy + R * .9); ctx.closePath(); ctx.fill();
    for (let i = 0; i < 9; i++) { const p = ((t / 3 + i * 11) % 40) / 40, x = cx + Math.sin(i * 2.3) * R * .55, y = cy + R * .8 - p * R * 1.2; ctx.fillStyle = `rgba(255,220,140,${.8 - p * .6})`; ctx.beginPath(); ctx.arc(x, y, R * (.04 + .05 * (i % 3) / 2), 0, 7); ctx.fill(); }
    ctx.fillStyle = '#3a0a0a'; [-1, 1].forEach(k => { ctx.beginPath(); ctx.moveTo(cx + k * R * .32, cy - R * .25); ctx.lineTo(cx + k * R * .1, cy - R * .18); ctx.lineTo(cx + k * R * .28, cy - R * .1); ctx.fill(); });
    ctx.fillStyle = '#ffe04a'; [-1, 1].forEach(k => { ctx.beginPath(); ctx.arc(cx + k * R * .22, cy - R * .12, R * .05, 0, 7); ctx.fill(); });
    ctx.fillStyle = '#3a0a0a'; ctx.beginPath(); ctx.ellipse(cx, cy + R * .15, R * .25, R * .12, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; for (let i = 0; i < 4; i++) ctx.fillRect(cx - R * .18 + i * R * .1, cy + R * .05, R * .06, R * .06);
    ctx.fillStyle = '#c8301a'; [-1, 1].forEach(k => { ctx.beginPath(); ctx.moveTo(cx + k * R * .35, cy - R * .55); ctx.lineTo(cx + k * R * .5, cy - R * .95); ctx.lineTo(cx + k * R * .2, cy - R * .62); ctx.fill(); });
    ctx.fillStyle = 'rgba(235,235,235,.55)'; for (let i = 0; i < 4; i++) { const p = ((t / 2 + i * 10) % 40) / 40; ctx.beginPath(); ctx.arc(cx + (i - 1.5) * R * .25 + Math.sin(p * 5) * R * .1, cy - R * .8 - p * R * .45, R * (.08 + p * .12), 0, 7); ctx.fill(); }
  },
  // ゴチャマゼ・ツボ：いろいろな液や粉がまざったツボ
  gochamaze(ctx, cx, cy, R, t) {
    ctx.fillStyle = lin(ctx, cx - R * .6, 0, cx + R * .6, 0, ['#c88a4a', '#7a4a1a']); ctx.beginPath(); ctx.moveTo(cx - R * .3, cy - R * .55); ctx.quadraticCurveTo(cx - R * .85, cy - R * .1, cx - R * .5, cy + R * .8); ctx.lineTo(cx + R * .5, cy + R * .8); ctx.quadraticCurveTo(cx + R * .85, cy - R * .1, cx + R * .3, cy - R * .55); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#5a3a1a'; ctx.beginPath(); ctx.ellipse(cx, cy - R * .55, R * .34, R * .09, 0, 0, 7); ctx.fill();
    const cols = ['#e84a8a', '#4ac8e8', '#f0d020', '#6ad04a'];
    for (let i = 0; i < 4; i++) { const a = t / 10 + i * 1.57; ctx.fillStyle = cols[i]; ctx.beginPath(); ctx.arc(cx + Math.cos(a) * R * .16, cy - R * .6 + Math.sin(a) * R * .04 - R * .05, R * .09, 0, 7); ctx.fill(); }
    for (let i = 0; i < 5; i++) { const p = ((t / 2 + i * 9) % 45) / 45; ctx.fillStyle = cols[i % 4]; ctx.globalAlpha = 1 - p; ctx.beginPath(); ctx.arc(cx + Math.sin(i * 2.1 + p * 4) * R * .25, cy - R * .7 - p * R * .5, R * .05, 0, 7); ctx.fill(); } ctx.globalAlpha = 1;
    eyes(ctx, cx, cy + R * .05, R * .18, R * .08); ctx.strokeStyle = '#3a1a0a'; ctx.lineWidth = R * .04; ctx.beginPath(); ctx.moveTo(cx - R * .15, cy + R * .35); for (let i = 1; i <= 6; i++) ctx.lineTo(cx - R * .15 + i * R * .05, cy + R * (.35 + (i % 2 ? .04 : 0))); ctx.stroke();
  },
  // カズアワズ・ハカセ：左右の数が合わない式を書く博士
  kazuawazu(ctx, cx, cy, R, t) {
    ctx.fillStyle = '#2a4a3a'; ctx.fillRect(cx - R * .95, cy - R * .95, R * 1.0, R * .6); ctx.strokeStyle = '#8a6a3a'; ctx.lineWidth = R * .04; ctx.strokeRect(cx - R * .95, cy - R * .95, R * 1.0, R * .6);
    ctx.fillStyle = '#f0f0e0'; ctx.font = `bold ${R * .14}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('H₂+O₂', cx - R * .45, cy - R * .78); ctx.fillText('→H₂O ?', cx - R * .45, cy - R * .55);
    ctx.fillStyle = '#f4f4f4'; rr(ctx, cx - R * .1, cy - R * .2, R * .7, R * 1.05, R * .15); ctx.fill(); ctx.strokeStyle = '#bbb'; ctx.lineWidth = R * .02; ctx.stroke();
    ctx.fillStyle = '#e8c098'; ctx.beginPath(); ctx.arc(cx + R * .25, cy - R * .42, R * .24, 0, 7); ctx.fill();
    ctx.fillStyle = '#e8e8e8'; [-1, 1].forEach(k => { ctx.beginPath(); ctx.arc(cx + R * .25 + k * R * .22, cy - R * .5, R * .11, 0, 7); ctx.fill(); });
    ctx.strokeStyle = '#333'; ctx.lineWidth = R * .03; [-1, 1].forEach(k => { ctx.beginPath(); ctx.arc(cx + R * .25 + k * R * .09, cy - R * .45, R * .07, 0, 7); ctx.stroke(); }); ctx.beginPath(); ctx.moveTo(cx + R * .23, cy - R * .45); ctx.lineTo(cx + R * .27, cy - R * .45); ctx.stroke();
    ctx.fillStyle = '#333'; [-1, 1].forEach(k => { ctx.beginPath(); ctx.arc(cx + R * .25 + k * R * .09, cy - R * .45, R * .025, 0, 7); ctx.fill(); });
    ctx.strokeStyle = '#e8c098'; ctx.lineWidth = R * .08; ctx.lineCap = 'round'; const sw = Math.sin(t / 6) * R * .08; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx - R * .35, cy - R * .3 + sw); ctx.stroke(); ctx.lineCap = 'butt';
    ctx.fillStyle = '#fff'; ctx.fillRect(cx - R * .42, cy - R * .36 + sw, R * .06, R * .1);
  },
  // サビツキ・ナイト：全身さびついた騎士
  sabitsuki(ctx, cx, cy, R, t) {
    const rust = (x, y, w, h) => { ctx.fillStyle = 'rgba(160,70,20,.75)'; ctx.beginPath(); ctx.ellipse(cx + x * R, cy + y * R, w * R, h * R, 0, 0, 7); ctx.fill(); };
    ctx.fillStyle = lin(ctx, cx - R * .4, 0, cx + R * .4, 0, ['#9a8a7a', '#5a4a3a']); rr(ctx, cx - R * .38, cy - R * .3, R * .76, R * .8, R * .1); ctx.fill();
    ctx.fillRect(cx - R * .3, cy + R * .5, R * .22, R * .4); ctx.fillRect(cx + R * .08, cy + R * .5, R * .22, R * .4);
    ctx.beginPath(); ctx.arc(cx, cy - R * .5, R * .28, Math.PI, 0); ctx.lineTo(cx + R * .28, cy - R * .3); ctx.lineTo(cx - R * .28, cy - R * .3); ctx.fill();
    ctx.fillStyle = '#1a1a1a'; ctx.fillRect(cx - R * .2, cy - R * .5, R * .4, R * .06); ctx.fillStyle = '#ff6a2a'; [-1, 1].forEach(k => { ctx.beginPath(); ctx.arc(cx + k * R * .09, cy - R * .47, R * .025, 0, 7); ctx.fill(); });
    rust(-.15, -.1, .12, .08); rust(.2, .2, .1, .12); rust(-.2, .65, .07, .1); rust(.15, -.6, .08, .05); rust(.2, .75, .06, .08);
    ctx.save(); ctx.translate(cx + R * .55, cy); ctx.rotate(-.5 + Math.sin(t / 12) * .1); ctx.fillStyle = '#8a5a3a'; ctx.fillRect(-R * .04, -R * .8, R * .08, R * .75); ctx.fillStyle = 'rgba(170,80,20,.8)'; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc((i % 2 ? 1 : -1) * R * .03, -R * (.2 + i * .15), R * .04, 0, 7); ctx.fill(); } ctx.fillStyle = '#4a3a2a'; ctx.fillRect(-R * .12, -R * .07, R * .24, R * .06); ctx.restore();
    ctx.fillStyle = '#a04a1a'; for (let i = 0; i < 3; i++) { const p = ((t / 3 + i * 12) % 36) / 36; ctx.fillRect(cx - R * .2 + i * R * .2, cy + R * .4 + p * R * .5, R * .03, R * .03); }
  },
  // ペーハーナナ・ゼリー：半分すっぱい（黄）、半分にがい（青）のゼリー
  suppaniga(ctx, cx, cy, R, t) {
    const w = Math.sin(t / 8) * R * .03;
    ctx.save(); ctx.beginPath(); ctx.moveTo(cx - R * .7, cy + R * .75); ctx.quadraticCurveTo(cx - R * .8 - w, cy - R * .3, cx, cy - R * .6); ctx.quadraticCurveTo(cx + R * .8 + w, cy - R * .3, cx + R * .7, cy + R * .75); ctx.closePath(); ctx.clip();
    ctx.fillStyle = '#f0d83a'; ctx.fillRect(cx - R, cy - R, R, R * 2); ctx.fillStyle = '#4a7ad8'; ctx.fillRect(cx, cy - R, R, R * 2);
    ctx.fillStyle = 'rgba(255,255,255,.3)'; ctx.beginPath(); ctx.ellipse(cx - R * .35, cy - R * .2, R * .1, R * .2, -.3, 0, 7); ctx.fill(); ctx.restore();
    ctx.fillStyle = '#fff'; ctx.font = `bold ${R * .13}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('pH3', cx - R * .35, cy + R * .45); ctx.fillText('pH11', cx + R * .35, cy + R * .45);
    ctx.fillStyle = '#222'; ctx.beginPath(); ctx.moveTo(cx - R * .32, cy - R * .12); ctx.lineTo(cx - R * .12, cy - R * .05); ctx.lineTo(cx - R * .32, cy + R * .02); ctx.fill();
    ctx.beginPath(); ctx.ellipse(cx + R * .22, cy - R * .05, R * .07, R * .05, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = '#222'; ctx.lineWidth = R * .04; ctx.beginPath(); ctx.moveTo(cx - R * .15, cy + R * .2); ctx.quadraticCurveTo(cx - R * .05, cy + R * .1, cx, cy + R * .2); ctx.quadraticCurveTo(cx + R * .08, cy + R * .3, cx + R * .15, cy + R * .2); ctx.stroke();
  },
  // タンソクサリ大王：炭素の玉の鎖を巻きつけた大王
  tansokusari(ctx, cx, cy, R, t) {
    ctx.fillStyle = lin(ctx, cx - R * .5, 0, cx + R * .5, 0, ['#4a4a5a', '#1a1a24']); rr(ctx, cx - R * .45, cy - R * .4, R * .9, R * 1.3, R * .15); ctx.fill();
    ctx.fillStyle = '#d8b8a0'; ctx.beginPath(); ctx.arc(cx, cy - R * .6, R * .26, 0, 7); ctx.fill();
    ctx.fillStyle = '#e8c030'; ctx.beginPath(); ctx.moveTo(cx - R * .28, cy - R * .78); for (let i = 0; i < 5; i++) ctx.lineTo(cx - R * .28 + i * R * .14, cy - R * (1.1 - (i % 2) * .15)); ctx.lineTo(cx + R * .28, cy - R * .78); ctx.fill();
    ctx.fillStyle = '#222'; [-1, 1].forEach(k => { ctx.beginPath(); ctx.arc(cx + k * R * .1, cy - R * .62, R * .035, 0, 7); ctx.fill(); }); ctx.fillStyle = '#5a2a1a'; ctx.fillRect(cx - R * .1, cy - R * .48, R * .2, R * .04);
    const sw = t / 15;
    for (let i = 0; i < 9; i++) { const u = i / 8, x = cx - R * .8 + u * R * 1.6, y = cy + R * (.1 + .25 * Math.sin(u * 3.14 + sw)); if (i) { ctx.strokeStyle = '#888'; ctx.lineWidth = R * .03; const pu = (i - 1) / 8; ctx.beginPath(); ctx.moveTo(cx - R * .8 + pu * R * 1.6, cy + R * (.1 + .25 * Math.sin(pu * 3.14 + sw))); ctx.lineTo(x, y); ctx.stroke(); }
      ctx.fillStyle = '#2a2a2a'; ctx.beginPath(); ctx.arc(x, y, R * .09, 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.font = `bold ${R * .09}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('C', x, y); }
    ctx.fillStyle = '#1a1a24'; [-1, 1].forEach(k => ctx.fillRect(cx + k * R * .22 - R * .1, cy + R * .85, R * .2, R * .12));
  },
  // ルイチガイ・キメラ：6つの類の頭をもつ獣
  ruichigai(ctx, cx, cy, R, t) {
    ctx.fillStyle = lin(ctx, 0, cy, 0, cy + R * .9, ['#8a6a5a', '#4a3a2a']); ctx.beginPath(); ctx.ellipse(cx, cy + R * .45, R * .6, R * .38, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#3a2a1a'; [-.4, -.15, .15, .4].forEach(x => ctx.fillRect(cx + x * R - R * .06, cy + R * .7, R * .12, R * .22));
    const H = [['#f4f4f4', '1'], ['#e8c830', '2'], ['#b8c0c8', '3'], ['#e88a2a', '4'], ['#d83a5a', '5'], ['#8ad8f0', '6']];
    H.forEach(([c, n], i) => { const a = Math.PI * (1.08 + i * .168), sw = Math.sin(t / 9 + i) * R * .04; const hx = cx + Math.cos(a) * R * .72 + sw, hy = cy + R * .2 + Math.sin(a) * R * .8;
      ctx.strokeStyle = '#6a5040'; ctx.lineWidth = R * .09; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * R * .25, cy + R * .25); ctx.lineTo(hx, hy); ctx.stroke();
      ctx.fillStyle = c; ctx.beginPath(); ctx.arc(hx, hy, R * .15, 0, 7); ctx.fill(); ctx.strokeStyle = '#333'; ctx.lineWidth = R * .02; ctx.stroke();
      ctx.fillStyle = '#222'; ctx.font = `bold ${R * .13}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(n, hx, hy + R * .01);
      ctx.fillStyle = '#c02020'; ctx.beginPath(); ctx.arc(hx - R * .06, hy - R * .08, R * .025, 0, 7); ctx.arc(hx + R * .06, hy - R * .08, R * .025, 0, 7); ctx.fill(); });
  },
  // アブラウキ・スライム：水に浮く虹色の油のスライム
  aburauki(ctx, cx, cy, R, t) {
    ctx.fillStyle = lin(ctx, 0, cy + R * .4, 0, cy + R, ['#3a7ac8', '#1a3a7a']); ctx.beginPath(); ctx.ellipse(cx, cy + R * .7, R * .95, R * .25, 0, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(160,140,120,.35)'; for (let i = 0; i < 3; i++) { const p = ((t / 2 + i * 15) % 45) / 45; ctx.beginPath(); ctx.ellipse(cx + R * (.4 + p * .5), cy + R * .82, R * (.15 + p * .2), R * .05, 0, 0, 7); ctx.fill(); }
    const g = ctx.createLinearGradient(cx - R * .6, cy - R * .5, cx + R * .6, cy + R * .5); ['#e8a83a', '#e86a8a', '#8a6ae8', '#4ac8a8', '#e8d83a'].forEach((c, i) => g.addColorStop(i / 4, c)); ctx.fillStyle = g;
    const b = Math.sin(t / 10) * R * .04; ctx.beginPath(); ctx.moveTo(cx - R * .65, cy + R * .6 + b); ctx.quadraticCurveTo(cx - R * .7, cy - R * .4 + b, cx, cy - R * .5 + b); ctx.quadraticCurveTo(cx + R * .7, cy - R * .4 + b, cx + R * .65, cy + R * .6 + b); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.4)'; ctx.beginPath(); ctx.ellipse(cx - R * .3, cy - R * .15 + b, R * .1, R * .18, -.4, 0, 7); ctx.fill();
    eyes(ctx, cx, cy + R * .05 + b, R * .2, R * .08);
  },
  // ヒバナマキ・コゾウ：火花をまくいたずら小僧
  hibanamaki(ctx, cx, cy, R, t) {
    ctx.fillStyle = '#c8c8c8'; ctx.save(); ctx.translate(cx - R * .6, cy + R * .78); ctx.rotate(Math.sin(t / 6) * .3); rr(ctx, -R * .12, -R * .16, R * .24, R * .32, R * .03); ctx.fill(); ctx.fillStyle = '#d83a2a'; ctx.fillRect(-R * .12, -R * .04, R * .24, R * .08); ctx.restore();
    ctx.fillStyle = '#e8702a'; rr(ctx, cx - R * .3, cy - R * .15, R * .6, R * .7, R * .12); ctx.fill(); ctx.fillStyle = '#3a4a8a'; ctx.fillRect(cx - R * .3, cy + R * .4, R * .6, R * .25); ctx.fillStyle = '#2a2a2a'; [-1, 1].forEach(k => ctx.fillRect(cx + k * R * .15 - R * .08, cy + R * .65, R * .16, R * .22));
    ctx.fillStyle = '#f0c49a'; ctx.beginPath(); ctx.arc(cx, cy - R * .4, R * .27, 0, 7); ctx.fill();
    ctx.fillStyle = '#c03a1a'; ctx.beginPath(); for (let i = 0; i < 7; i++) ctx.lineTo(cx - R * .3 + i * R * .1, cy - R * (.6 + (i % 2 ? .18 : 0))); ctx.lineTo(cx + R * .3, cy - R * .5); ctx.lineTo(cx - R * .3, cy - R * .5); ctx.fill();
    ctx.fillStyle = '#222'; [-1, 1].forEach(k => { ctx.beginPath(); ctx.arc(cx + k * R * .1, cy - R * .4, R * .035, 0, 7); ctx.fill(); }); ctx.strokeStyle = '#3a1a0a'; ctx.lineWidth = R * .035; ctx.beginPath(); ctx.arc(cx + R * .03, cy - R * .3, R * .09, .3, 2.6); ctx.stroke();
    for (let i = 0; i < 7; i++) { const a = t / 6 + i * .9, d = R * (.4 + ((t / 2 + i * 7) % 20) / 40); const x = cx + R * .35 + Math.cos(a) * d * .6, y = cy - R * .05 + Math.sin(a) * d * .5; ctx.fillStyle = i % 2 ? '#ffe04a' : '#ff8a2a'; ctx.beginPath(); for (let k = 0; k < 8; k++) { const rr2 = k % 2 ? R * .02 : R * .06; ctx.lineTo(x + Math.cos(k * .785) * rr2, y + Math.sin(k * .785) * rr2); } ctx.fill(); }
  },
  // アワツブシ・ガニ：消火の泡をつぶす大きなカニ
  awatsubushi(ctx, cx, cy, R, t) {
    ctx.fillStyle = 'rgba(255,255,255,.85)'; for (let i = 0; i < 9; i++) { const x = cx + Math.sin(i * 2.7) * R * .8, y = cy - R * .6 + Math.cos(i * 1.9) * R * .25, pop = (Math.floor(t / 10) + i) % 5 === 0; if (pop) continue; ctx.beginPath(); ctx.arc(x, y, R * (.06 + (i % 3) * .03), 0, 7); ctx.fill(); }
    ctx.strokeStyle = '#a82a1a'; ctx.lineWidth = R * .06; for (let k = -1; k <= 1; k += 2) for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(cx + k * R * .35, cy + R * .3 + i * R * .1); ctx.lineTo(cx + k * R * .75, cy + R * .55 + i * R * .12); ctx.lineTo(cx + k * R * .8, cy + R * .8 + i * R * .05); ctx.stroke(); }
    ctx.fillStyle = lin(ctx, 0, cy, 0, cy + R * .6, ['#e84a2a', '#a82a1a']); ctx.beginPath(); ctx.ellipse(cx, cy + R * .3, R * .55, R * .32, 0, 0, 7); ctx.fill();
    const sn = Math.abs(Math.sin(t / 5)) * .4;
    [-1, 1].forEach(k => { ctx.save(); ctx.translate(cx + k * R * .6, cy - R * .2); ctx.fillStyle = '#d83a1a'; ctx.beginPath(); ctx.ellipse(0, 0, R * .2, R * .14, 0, 0, 7); ctx.fill(); ctx.rotate(-k * sn); ctx.beginPath(); ctx.ellipse(k * R * .05, -R * .14, R * .14, R * .07, 0, 0, 7); ctx.fill(); ctx.restore();
      ctx.strokeStyle = '#a82a1a'; ctx.lineWidth = R * .07; ctx.beginPath(); ctx.moveTo(cx + k * R * .35, cy + R * .15); ctx.lineTo(cx + k * R * .55, cy - R * .1); ctx.stroke(); });
    ctx.strokeStyle = '#a82a1a'; ctx.lineWidth = R * .04; [-1, 1].forEach(k => { ctx.beginPath(); ctx.moveTo(cx + k * R * .12, cy + R * .05); ctx.lineTo(cx + k * R * .15, cy - R * .15); ctx.stroke(); ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(cx + k * R * .15, cy - R * .18, R * .05, 0, 7); ctx.fill(); });
  },
  // ダイヨンルイ将軍：「4」の紋章の鎧の将軍
  yonrui(ctx, cx, cy, R, t) {
    ctx.fillStyle = '#5a5a6a'; ctx.beginPath(); ctx.ellipse(cx - R * .55, cy - R * .1, R * .2, R * .45, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#e88a2a'; ctx.fillRect(cx - R * .65, cy - R * .2, R * .2, R * .08);
    ctx.fillStyle = lin(ctx, cx - R * .4, 0, cx + R * .4, 0, ['#c88a2a', '#7a4a10']); rr(ctx, cx - R * .4, cy - R * .35, R * .8, R * .95, R * .12); ctx.fill();
    ctx.fillStyle = '#2a2a2a'; [-1, 1].forEach(k => ctx.fillRect(cx + k * R * .18 - R * .1, cy + R * .6, R * .2, R * .3));
    ctx.fillStyle = '#f0e0a0'; ctx.beginPath(); ctx.arc(cx, cy + R * .1, R * .2, 0, 7); ctx.fill(); ctx.fillStyle = '#8a2a10'; ctx.font = `bold ${R * .3}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('4', cx, cy + R * .12);
    ctx.fillStyle = '#9a6a2a'; ctx.beginPath(); ctx.arc(cx, cy - R * .58, R * .27, Math.PI, 0); ctx.lineTo(cx + R * .27, cy - R * .38); ctx.lineTo(cx - R * .27, cy - R * .38); ctx.fill();
    ctx.fillStyle = '#d83a2a'; ctx.beginPath(); ctx.moveTo(cx, cy - R * .85); ctx.quadraticCurveTo(cx + R * .25 + Math.sin(t / 8) * R * .05, cy - R * 1.1, cx + R * .4, cy - R * .95); ctx.quadraticCurveTo(cx + R * .2, cy - R * .9, cx, cy - R * .8); ctx.fill();
    ctx.fillStyle = '#111'; ctx.fillRect(cx - R * .2, cy - R * .55, R * .4, R * .08); ctx.fillStyle = '#ffd02a'; [-1, 1].forEach(k => { ctx.beginPath(); ctx.arc(cx + k * R * .09, cy - R * .51, R * .025, 0, 7); ctx.fill(); });
    ctx.save(); ctx.translate(cx + R * .55, cy); ctx.rotate(-.3 + Math.sin(t / 12) * .1); ctx.fillStyle = '#c8c8d8'; ctx.fillRect(-R * .03, -R * .8, R * .06, R * .8); ctx.fillStyle = '#7a4a10'; ctx.fillRect(-R * .1, -R * .05, R * .2, R * .06); ctx.restore();
  },
  // ── 特殊引火物（黒紫・毒の短剣・鎧の数字50）──
  tokushu(ctx, cx, cy, R, t) {
    ctx.fillStyle = 'rgba(90,40,120,.35)'; for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(cx + Math.sin(t / 15 + i) * R * .6, cy + R * .7, R * (.2 + i * .03), 0, 7); ctx.fill(); }
    ctx.fillStyle = lin(ctx, 0, cy - R * .5, 0, cy + R * .9, ['#4a2a6a', '#1a0a2a']); ctx.beginPath(); ctx.moveTo(cx, cy - R * .85); ctx.lineTo(cx + R * .45, cy - R * .35); ctx.lineTo(cx + R * .5, cy + R * .85); ctx.lineTo(cx - R * .5, cy + R * .85); ctx.lineTo(cx - R * .45, cy - R * .35); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#0a0410'; ctx.beginPath(); ctx.ellipse(cx, cy - R * .4, R * .22, R * .18, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#c86aff'; [-1, 1].forEach(k => { ctx.beginPath(); ctx.ellipse(cx + k * R * .09, cy - R * .42, R * .05, R * .025, 0, 0, 7); ctx.fill(); });
    ctx.fillStyle = '#6a4a8a'; rr(ctx, cx - R * .2, cy, R * .4, R * .25, R * .05); ctx.fill(); ctx.fillStyle = '#fff'; ctx.font = `bold ${R * .18}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('50', cx, cy + R * .13);
    ctx.save(); ctx.translate(cx + R * .5, cy + R * .1); ctx.rotate(.6 + Math.sin(t / 7) * .2); ctx.fillStyle = '#c8c8d8'; ctx.beginPath(); ctx.moveTo(0, -R * .4); ctx.lineTo(R * .05, -R * .05); ctx.lineTo(-R * .05, -R * .05); ctx.fill(); ctx.fillStyle = '#7ad84a'; ctx.beginPath(); ctx.arc(0, -R * .2, R * .03, 0, 7); ctx.fill(); ctx.fillStyle = '#3a1a4a'; ctx.fillRect(-R * .09, -R * .05, R * .18, R * .04); ctx.fillRect(-R * .025, -R * .01, R * .05, R * .12); ctx.restore();
  },
  ether(ctx, cx, cy, R, t) {
    for (let i = 0; i < 6; i++) { const a = t / 20 + i, d = R * (.55 + .1 * Math.sin(t / 9 + i)); ctx.strokeStyle = `rgba(180,140,220,${.25 + .1 * (i % 2)})`; ctx.lineWidth = R * .03; ctx.beginPath(); ctx.arc(cx, cy, d, a, a + 1.2); ctx.stroke(); }
    ctx.fillStyle = lin(ctx, 0, cy - R * .5, 0, cy + R * .6, ['#7a5aa8', '#3a1a5a']); ctx.beginPath(); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283, r = R * (.45 + (i % 2) * .08 + Math.sin(t / 8 + i) * .02); ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r * .9); } ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#1a0a2a'; ctx.lineWidth = R * .04; [-1, 1].forEach(k => { ctx.beginPath(); ctx.arc(cx + k * R * .15, cy - R * .05, R * .08, .2, 2.9); ctx.stroke(); });
    ctx.fillStyle = '#1a0a2a'; ctx.beginPath(); ctx.ellipse(cx, cy + R * .2, R * .1, R * (.06 + .04 * Math.abs(Math.sin(t / 15))), 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#e8d8ff'; ctx.font = `bold ${R * .18}px sans-serif`; ctx.textAlign = 'center'; const z = (t / 3) % 30; ctx.globalAlpha = 1 - z / 30; ctx.fillText('Z', cx + R * .45 + z * R * .01, cy - R * .5 - z * R * .015); ctx.fillText('z', cx + R * .3, cy - R * .35 - z * R * .01); ctx.globalAlpha = 1;
    ctx.save(); ctx.translate(cx - R * .5, cy + R * .2); ctx.rotate(-.5); ctx.fillStyle = '#c8c8d8'; ctx.beginPath(); ctx.moveTo(0, -R * .3); ctx.lineTo(R * .04, 0); ctx.lineTo(-R * .04, 0); ctx.fill(); ctx.fillStyle = '#3a1a4a'; ctx.fillRect(-R * .07, 0, R * .14, R * .03); ctx.restore();
  },
  nisuika(ctx, cx, cy, R, t) {
    ctx.fillStyle = lin(ctx, 0, cy + R * .3, 0, cy + R, ['#3a6ab8', '#1a2a5a']); ctx.beginPath(); ctx.ellipse(cx, cy + R * .65, R * .95, R * .32, 0, 0, 7); ctx.fill();
    const b = Math.sin(t / 12) * R * .05;
    ctx.fillStyle = lin(ctx, 0, cy - R * .6, 0, cy + R * .6, ['#5a2a7a', '#2a0a3a']); ctx.beginPath(); ctx.moveTo(cx - R * .45, cy + R * .6); ctx.quadraticCurveTo(cx - R * .55, cy - R * .4 + b, cx, cy - R * .5 + b); ctx.quadraticCurveTo(cx + R * .55, cy - R * .4 + b, cx + R * .45, cy + R * .6); ctx.fill();
    ctx.fillStyle = '#3a1a4a'; [-1, 1].forEach(k => { ctx.beginPath(); ctx.moveTo(cx + k * R * .25, cy - R * .42 + b); ctx.lineTo(cx + k * R * .4, cy - R * .8 + b); ctx.lineTo(cx + k * R * .12, cy - R * .48 + b); ctx.fill(); });
    ctx.fillStyle = '#ffe04a'; [-1, 1].forEach(k => { ctx.beginPath(); ctx.arc(cx + k * R * .15, cy - R * .2 + b, R * .06, 0, 7); ctx.fill(); });
    ctx.fillStyle = '#1a0a1a'; ctx.beginPath(); ctx.ellipse(cx, cy + R * .05 + b, R * .17, R * .07, 0, 0, Math.PI); ctx.fill();
    ctx.strokeStyle = '#a8d8ff'; ctx.lineWidth = R * .03; ctx.beginPath(); ctx.ellipse(cx, cy + R * .45, R * .55, R * .1, 0, 0, 7); ctx.stroke();
    ctx.fillStyle = 'rgba(230,210,60,.5)'; for (let i = 0; i < 4; i++) { const p = ((t / 2 + i * 10) % 40) / 40; ctx.beginPath(); ctx.arc(cx + (i - 1.5) * R * .25, cy - R * .5 - p * R * .4 + b, R * (.05 + p * .08), 0, 7); ctx.fill(); }
    ctx.save(); ctx.translate(cx + R * .55, cy); ctx.rotate(.4); ctx.fillStyle = '#c8c8d8'; ctx.beginPath(); ctx.moveTo(0, -R * .35); ctx.lineTo(R * .04, 0); ctx.lineTo(-R * .04, 0); ctx.fill(); ctx.fillStyle = '#3a1a4a'; ctx.fillRect(-R * .07, 0, R * .14, R * .03); ctx.restore();
  },
  futago(ctx, cx, cy, R, t) {
    const sp = R * (.32 + .06 * Math.sin(t / 8));
    [-1, 1].forEach((k, j) => { const x = cx + k * sp, y = cy + R * .15;
      ctx.fillStyle = j ? '#6a3a9a' : '#4a2a7a'; ctx.beginPath(); ctx.ellipse(x, y + R * .2, R * .22, R * .3, 0, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(x, y - R * .25, R * .2, 0, 7); ctx.fill();
      ctx.fillStyle = '#3a1a5a'; ctx.beginPath(); ctx.moveTo(x - R * .12, y - R * .38); ctx.lineTo(x - R * .18, y - R * .6); ctx.lineTo(x - R * .04, y - R * .42); ctx.fill(); ctx.beginPath(); ctx.moveTo(x + R * .12, y - R * .38); ctx.lineTo(x + R * .18, y - R * .6); ctx.lineTo(x + R * .04, y - R * .42); ctx.fill();
      ctx.fillStyle = '#ffd8ff'; ctx.beginPath(); ctx.arc(x - R * .07, y - R * .27, R * .035, 0, 7); ctx.arc(x + R * .07, y - R * .27, R * .035, 0, 7); ctx.fill();
      ctx.fillStyle = '#8a8aa0'; ctx.beginPath(); ctx.ellipse(x + k * R * .2, y + R * .25, R * .1, R * .14, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#4ab0ff'; ctx.beginPath(); ctx.moveTo(x + k * R * .2, y + R * .15); ctx.quadraticCurveTo(x + k * R * .27, y + R * .28, x + k * R * .2, y + R * .33); ctx.quadraticCurveTo(x + k * R * .13, y + R * .28, x + k * R * .2, y + R * .15); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = `bold ${R * .1}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('50', x - k * R * .02, y + R * .1); });
    ctx.strokeStyle = '#4a2a7a'; ctx.lineWidth = R * .07; ctx.beginPath(); ctx.moveTo(cx - sp + R * .15, cy + R * .25); ctx.lineTo(cx + sp - R * .15, cy + R * .25); ctx.stroke();
    ctx.fillStyle = 'rgba(160,220,255,.6)'; for (let i = 0; i < 3; i++) { const p = ((t / 2 + i * 8) % 24) / 24; ctx.beginPath(); ctx.arc(cx + (i - 1) * R * .15, cy - R * .6 - p * R * .3, R * .04, 0, 7); ctx.fill(); }
  },
  mitsuhikui(ctx, cx, cy, R, t) {
    ctx.fillStyle = lin(ctx, 0, cy - R * .1, 0, cy + R * .9, ['#4a2a6a', '#1a0a2a']); ctx.beginPath(); ctx.ellipse(cx, cy + R * .45, R * .55, R * .45, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#6a4a8a'; rr(ctx, cx - R * .2, cy + R * .35, R * .4, R * .22, R * .05); ctx.fill(); ctx.fillStyle = '#fff'; ctx.font = `bold ${R * .16}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('50', cx, cy + R * .46);
    [['引火', -1], ['発火', 0], ['沸', 1]].forEach(([lab, k], i) => { const sw = Math.sin(t / 10 + i * 2) * R * .05, hx = cx + k * R * .5 + sw, hy = cy - R * (.45 + (k === 0 ? .2 : 0));
      ctx.strokeStyle = '#3a1a5a'; ctx.lineWidth = R * .12; ctx.beginPath(); ctx.moveTo(cx + k * R * .2, cy + R * .1); ctx.quadraticCurveTo(cx + k * R * .35, cy - R * .1, hx, hy); ctx.stroke();
      ctx.fillStyle = '#5a3a7a'; ctx.beginPath(); ctx.ellipse(hx, hy, R * .2, R * .16, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#ff5ad8'; [-1, 1].forEach(e => { ctx.beginPath(); ctx.arc(hx + e * R * .07, hy - R * .03, R * .03, 0, 7); ctx.fill(); });
      ctx.fillStyle = '#f0e0b0'; rr(ctx, hx - R * .14, hy + R * .1, R * .28, R * .12, R * .02); ctx.fill(); ctx.fillStyle = '#3a1a1a'; ctx.font = `bold ${R * .09}px sans-serif`; ctx.fillText(lab, hx, hy + R * .16);
      ctx.fillStyle = '#e8c030'; ctx.beginPath(); ctx.moveTo(hx - R * .12, hy - R * .12); ctx.lineTo(hx - R * .06, hy - R * .25); ctx.lineTo(hx, hy - R * .14); ctx.lineTo(hx + R * .06, hy - R * .25); ctx.lineTo(hx + R * .12, hy - R * .12); ctx.fill(); });
    ctx.save(); ctx.translate(cx + R * .65, cy + R * .4); ctx.rotate(.5); ctx.fillStyle = '#c8c8d8'; ctx.beginPath(); ctx.moveTo(0, -R * .35); ctx.lineTo(R * .045, 0); ctx.lineTo(-R * .045, 0); ctx.fill(); ctx.fillStyle = '#7ad84a'; ctx.beginPath(); ctx.arc(0, -R * .18, R * .03, 0, 7); ctx.fill(); ctx.fillStyle = '#3a1a4a'; ctx.fillRect(-R * .08, 0, R * .16, R * .035); ctx.restore();
  },
  // ── 第1石油類（赤・細い剣・鎧の数字200／水溶性400）──
  fencer21(ctx, cx, cy, R, t) {
    ctx.fillStyle = '#2a2a2a'; [-1, 1].forEach(k => ctx.fillRect(cx + k * R * .14 - R * .07, cy + R * .5, R * .14, R * .4));
    ctx.fillStyle = lin(ctx, cx - R * .3, 0, cx + R * .3, 0, ['#e83a2a', '#8a1a10']); rr(ctx, cx - R * .3, cy - R * .25, R * .6, R * .8, R * .1); ctx.fill();
    ctx.fillStyle = '#ffe0d0'; rr(ctx, cx - R * .16, cy - R * .12, R * .32, R * .2, R * .04); ctx.fill(); ctx.fillStyle = '#8a1a10'; ctx.font = `bold ${R * .15}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('21', cx, cy - R * .02);
    ctx.fillStyle = '#c0c0c0'; rr(ctx, cx - R * .18, cy + R * .18, R * .36, R * .17, R * .03); ctx.fill(); ctx.fillStyle = '#5a0a0a'; ctx.font = `bold ${R * .12}px sans-serif`; ctx.fillText('200', cx, cy + R * .27);
    ctx.fillStyle = '#f0c49a'; ctx.beginPath(); ctx.arc(cx, cy - R * .45, R * .2, 0, 7); ctx.fill(); ctx.fillStyle = '#c0201a'; ctx.beginPath(); ctx.ellipse(cx, cy - R * .6, R * .24, R * .09, 0, 0, 7); ctx.fill(); ctx.fillRect(cx - R * .14, cy - R * .78, R * .28, R * .18);
    ctx.fillStyle = '#222'; [-1, 1].forEach(k => { ctx.beginPath(); ctx.arc(cx + k * R * .07, cy - R * .45, R * .025, 0, 7); ctx.fill(); });
    const a = -.9 + Math.sin(t / 6) * .25; ctx.save(); ctx.translate(cx + R * .35, cy); ctx.rotate(a); ctx.fillStyle = '#e8e8f0'; ctx.fillRect(-R * .015, -R * .85, R * .03, R * .8); ctx.fillStyle = '#d8a020'; ctx.beginPath(); ctx.arc(0, -R * .03, R * .07, Math.PI, 0); ctx.fill(); ctx.fillRect(-R * .02, -R * .03, R * .04, R * .12); ctx.restore();
  },
  gasoline(ctx, cx, cy, R, t) {
    ctx.fillStyle = 'rgba(255,150,40,.45)'; for (let i = 0; i < 5; i++) { const p = ((t / 2 + i * 8) % 40) / 40; ctx.beginPath(); ctx.arc(cx - R * .5 - p * R * .5, cy + R * .3 - p * R * .3, R * (.06 + p * .14), 0, 7); ctx.fill(); }
    const sp = t / 3; [-1, 1].forEach(k => { ctx.save(); ctx.translate(cx + k * R * .38, cy + R * .55); ctx.fillStyle = '#2a2a2a'; ctx.beginPath(); ctx.arc(0, 0, R * .2, 0, 7); ctx.fill(); ctx.strokeStyle = '#e83a2a'; ctx.lineWidth = R * .04; ctx.rotate(sp); for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(R * .15 * Math.cos(i * 2.09), R * .15 * Math.sin(i * 2.09)); ctx.stroke(); } ctx.restore(); });
    ctx.fillStyle = lin(ctx, 0, cy - R * .3, 0, cy + R * .5, ['#ff7a2a', '#c0201a']); rr(ctx, cx - R * .55, cy - R * .1, R * 1.1, R * .55, R * .15); ctx.fill();
    ctx.fillStyle = '#ffcf9a'; rr(ctx, cx - R * .25, cy - R * .35, R * .5, R * .3, R * .1); ctx.fill(); ctx.fillStyle = '#222'; [-1, 1].forEach(k => { ctx.beginPath(); ctx.arc(cx + k * R * .1, cy - R * .2, R * .04, 0, 7); ctx.fill(); }); ctx.strokeStyle = '#222'; ctx.lineWidth = R * .03; ctx.beginPath(); ctx.moveTo(cx - R * .08, cy - R * .1); ctx.lineTo(cx + R * .12, cy - R * .12); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = `bold ${R * .14}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('200', cx, cy + R * .2);
    ctx.save(); ctx.translate(cx + R * .55, cy - R * .05); ctx.rotate(-.4 + Math.sin(t / 5) * .3); ctx.fillStyle = '#e8e8f0'; ctx.fillRect(-R * .015, -R * .7, R * .03, R * .65); ctx.fillStyle = '#d8a020'; ctx.fillRect(-R * .06, -R * .06, R * .12, R * .04); ctx.restore();
  },
  benzen(ctx, cx, cy, R, t) {
    ctx.fillStyle = 'rgba(160,220,120,.3)'; for (let i = 0; i < 5; i++) { const p = ((t / 2 + i * 9) % 45) / 45; ctx.beginPath(); ctx.arc(cx + Math.sin(i * 2 + p * 3) * R * .6, cy - R * .2 - p * R * .7, R * (.06 + p * .12), 0, 7); ctx.fill(); }
    ctx.fillStyle = lin(ctx, 0, cy, 0, cy + R * .9, ['#d83a2a', '#7a1a10']); rr(ctx, cx - R * .3, cy + R * .05, R * .6, R * .75, R * .1); ctx.fill();
    ctx.fillStyle = '#e85a3a'; ctx.strokeStyle = '#5a0a0a'; ctx.lineWidth = R * .04; ctx.beginPath(); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + Math.PI / 6; ctx.lineTo(cx + Math.cos(a) * R * .38, cy - R * .3 + Math.sin(a) * R * .38); } ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy - R * .3, R * .2, 0, 7); ctx.stroke();
    ctx.fillStyle = '#ffe04a'; [-1, 1].forEach(k => { ctx.beginPath(); ctx.arc(cx + k * R * .12, cy - R * .35, R * .045, 0, 7); ctx.fill(); }); ctx.fillStyle = '#5a0a0a'; ctx.beginPath(); ctx.arc(cx, cy - R * .2, R * .07, 0, Math.PI); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = `bold ${R * .13}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('200', cx, cy + R * .4);
    ctx.save(); ctx.translate(cx - R * .45, cy + R * .3); ctx.rotate(.5); ctx.fillStyle = '#e8e8f0'; ctx.fillRect(-R * .015, -R * .65, R * .03, R * .6); ctx.fillStyle = '#d8a020'; ctx.fillRect(-R * .06, -R * .06, R * .12, R * .04); ctx.restore();
  },
  aseton(ctx, cx, cy, R, t) {
    ctx.fillStyle = lin(ctx, 0, cy - R * .5, 0, cy + R * .8, ['#f05a4a', '#9a1a10']); ctx.beginPath(); ctx.ellipse(cx, cy + R * .15, R * .5, R * .65, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#7ad0ff'; for (let i = 0; i < 5; i++) { const p = ((t / 2 + i * 7) % 35) / 35, x = cx + (i - 2) * R * .18, y = cy - R * .35 + p * R * .8; ctx.globalAlpha = 1 - p; ctx.beginPath(); ctx.moveTo(x, y - R * .06); ctx.quadraticCurveTo(x + R * .04, y, x, y + R * .03); ctx.quadraticCurveTo(x - R * .04, y, x, y - R * .06); ctx.fill(); } ctx.globalAlpha = 1;
    ctx.fillStyle = '#fff'; [-1, 1].forEach(k => { ctx.beginPath(); ctx.arc(cx + k * R * .15, cy - R * .15, R * .09, 0, 7); ctx.fill(); }); ctx.fillStyle = '#222'; [-1, 1].forEach(k => { ctx.beginPath(); ctx.arc(cx + k * R * .15, cy - R * .12, R * .045, 0, 7); ctx.fill(); });
    ctx.strokeStyle = '#4a0a0a'; ctx.lineWidth = R * .035; ctx.beginPath(); ctx.moveTo(cx - R * .12, cy + R * .12); ctx.quadraticCurveTo(cx, cy + R * .05, cx + R * .12, cy + R * .12); ctx.stroke();
    ctx.fillStyle = '#9a9ab0'; ctx.beginPath(); ctx.ellipse(cx - R * .5, cy + R * .35, R * .18, R * .24, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#3aa8ff'; ctx.beginPath(); ctx.moveTo(cx - R * .5, cy + R * .2); ctx.quadraticCurveTo(cx - R * .38, cy + R * .4, cx - R * .5, cy + R * .48); ctx.quadraticCurveTo(cx - R * .62, cy + R * .4, cx - R * .5, cy + R * .2); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = `bold ${R * .14}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('400', cx + R * .1, cy + R * .45);
    ctx.save(); ctx.translate(cx + R * .5, cy + R * .2); ctx.rotate(.3 + Math.sin(t / 7) * .2); ctx.fillStyle = '#e8e8f0'; ctx.fillRect(-R * .015, -R * .65, R * .03, R * .6); ctx.fillStyle = '#d8a020'; ctx.fillRect(-R * .06, -R * .06, R * .12, R * .04); ctx.restore();
  },
  ichiseki(ctx, cx, cy, R, t) {
    ctx.fillStyle = '#3a1a1a'; [-1, 1].forEach(k => ctx.fillRect(cx + k * R * .2 - R * .1, cy + R * .6, R * .2, R * .32));
    ctx.fillStyle = lin(ctx, cx - R * .45, 0, cx + R * .45, 0, ['#e83a2a', '#7a0a0a']); rr(ctx, cx - R * .45, cy - R * .3, R * .9, R * .95, R * .12); ctx.fill();
    ctx.fillStyle = '#d8a020'; ctx.fillRect(cx - R * .45, cy + R * .1, R * .9, R * .06);
    ctx.fillStyle = '#f0f0f0'; rr(ctx, cx - R * .24, cy - R * .2, R * .48, R * .24, R * .04); ctx.fill(); ctx.fillStyle = '#8a0a0a'; ctx.font = `bold ${R * .2}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('200', cx, cy - R * .08);
    ctx.fillStyle = '#c0201a'; ctx.beginPath(); ctx.arc(cx, cy - R * .55, R * .27, Math.PI, 0); ctx.lineTo(cx + R * .27, cy - R * .35); ctx.lineTo(cx - R * .27, cy - R * .35); ctx.fill();
    ctx.fillStyle = '#d8a020'; ctx.beginPath(); ctx.moveTo(cx - R * .3, cy - R * .6); ctx.lineTo(cx - R * .45, cy - R * .95); ctx.lineTo(cx - R * .15, cy - R * .7); ctx.fill(); ctx.beginPath(); ctx.moveTo(cx + R * .3, cy - R * .6); ctx.lineTo(cx + R * .45, cy - R * .95); ctx.lineTo(cx + R * .15, cy - R * .7); ctx.fill();
    ctx.fillStyle = '#111'; ctx.fillRect(cx - R * .18, cy - R * .52, R * .36, R * .07); ctx.fillStyle = '#ffd02a'; [-1, 1].forEach(k => { ctx.beginPath(); ctx.arc(cx + k * R * .08, cy - R * .49, R * .025, 0, 7); ctx.fill(); });
    [-1, 1].forEach(k => { ctx.save(); ctx.translate(cx + k * R * .55, cy + R * .1); ctx.rotate(k * (-.6 + Math.sin(t / 8 + k) * .2)); ctx.fillStyle = '#e8e8f0'; ctx.fillRect(-R * .02, -R * .9, R * .04, R * .85); ctx.fillStyle = '#d8a020'; ctx.fillRect(-R * .08, -R * .06, R * .16, R * .05); ctx.restore(); });
  },
  // ── アルコール類（青白く透ける・杖・見えにくい炎・鎧の数字400）──
  sukesuke(ctx, cx, cy, R, t) { alcBody(ctx, cx, cy, R, t, 0); alcStaff(ctx, cx + R * .5, cy, R, t, '#8ad8ff'); alcPlate(ctx, cx, cy + R * .25, R, '400');
    ctx.fillStyle = 'rgba(200,235,255,.85)'; ctx.beginPath(); ctx.moveTo(cx - R * .3, cy - R * .55); ctx.lineTo(cx, cy - R * 1.0); ctx.lineTo(cx + R * .3, cy - R * .55); ctx.fill(); },
  metano(ctx, cx, cy, R, t) { alcBody(ctx, cx, cy, R, t, 1); alcStaff(ctx, cx + R * .5, cy, R, t, '#b04ad8');
    ctx.fillStyle = 'rgba(160,60,200,.8)'; for (let i = 0; i < 3; i++) { const p = ((t / 2 + i * 9) % 27) / 27; ctx.beginPath(); ctx.arc(cx + R * .62, cy - R * .5 + p * R * .9, R * .035, 0, 7); ctx.fill(); }
    ctx.strokeStyle = '#5a1a7a'; ctx.lineWidth = R * .04; [-1, 1].forEach(k => { ctx.beginPath(); ctx.moveTo(cx + k * R * .2, cy - R * .22); ctx.lineTo(cx + k * R * .06, cy - R * .16); ctx.stroke(); }); alcPlate(ctx, cx, cy + R * .25, R, '400'); },
  etano(ctx, cx, cy, R, t) { const sw = Math.sin(t / 10) * .12; ctx.save(); ctx.translate(cx, cy + R * .8); ctx.rotate(sw); ctx.translate(-cx, -cy - R * .8); alcBody(ctx, cx, cy, R, t, 2);
    ctx.fillStyle = 'rgba(255,120,140,.6)'; [-1, 1].forEach(k => { ctx.beginPath(); ctx.ellipse(cx + k * R * .22, cy - R * .08, R * .08, R * .05, 0, 0, 7); ctx.fill(); }); alcPlate(ctx, cx, cy + R * .25, R, '400'); ctx.restore();
    ctx.save(); ctx.translate(cx + R * .55, cy + R * .1); ctx.rotate(.2); ctx.fillStyle = '#6a4a2a'; ctx.fillRect(-R * .03, -R * .6, R * .06, R * .8); ctx.fillStyle = 'rgba(120,200,120,.85)'; rr(ctx, -R * .1, -R * .85, R * .2, R * .28, R * .05); ctx.fill(); ctx.fillRect(-R * .04, -R * .95, R * .08, R * .12); ctx.restore(); },
  kagebi(ctx, cx, cy, R, t) {
    for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283 + t / 20, h = R * (.25 + .08 * Math.sin(t / 5 + i)); ctx.fillStyle = 'rgba(140,190,255,.28)'; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * R * .5 - R * .07, cy + Math.sin(a) * R * .35); ctx.quadraticCurveTo(cx + Math.cos(a) * R * .55, cy + Math.sin(a) * R * .35 - h * 2, cx + Math.cos(a) * R * .5 + R * .07, cy + Math.sin(a) * R * .35); ctx.fill(); }
    ctx.fillStyle = 'rgba(210,235,255,.8)'; ctx.beginPath(); ctx.moveTo(cx - R * .38, cy + R * .7); ctx.quadraticCurveTo(cx - R * .45, cy - R * .5, cx, cy - R * .55); ctx.quadraticCurveTo(cx + R * .45, cy - R * .5, cx + R * .38, cy + R * .7); for (let i = 0; i < 4; i++) ctx.lineTo(cx + R * (.28 - i * .19), cy + R * (i % 2 ? .82 : .65)); ctx.fill();
    ctx.fillStyle = '#2a4a8a'; [-1, 1].forEach(k => { ctx.beginPath(); ctx.ellipse(cx + k * R * .14, cy - R * .15, R * .06, R * .09, 0, 0, 7); ctx.fill(); }); ctx.beginPath(); ctx.ellipse(cx, cy + R * .08, R * .07, R * .1, 0, 0, 7); ctx.fill();
    alcStaff(ctx, cx + R * .5, cy, R, t, '#bfe4ff'); alcPlate(ctx, cx, cy + R * .4, R, '400'); },
  arukoru(ctx, cx, cy, R, t) {
    ctx.fillStyle = 'rgba(200,230,255,.82)'; ctx.beginPath(); ctx.moveTo(cx - R * .5, cy + R * .9); ctx.lineTo(cx - R * .3, cy - R * .3); ctx.lineTo(cx + R * .3, cy - R * .3); ctx.lineTo(cx + R * .5, cy + R * .9); ctx.fill();
    ctx.fillStyle = 'rgba(120,170,230,.8)'; ctx.fillRect(cx - R * .06, cy - R * .3, R * .12, R * 1.2);
    ctx.fillStyle = 'rgba(225,240,255,.9)'; ctx.beginPath(); ctx.arc(cx, cy - R * .48, R * .2, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(170,210,255,.95)'; ctx.beginPath(); ctx.moveTo(cx - R * .2, cy - R * .6); ctx.lineTo(cx, cy - R * 1.05); ctx.lineTo(cx + R * .2, cy - R * .6); ctx.fill();
    ctx.fillStyle = '#2a4a8a'; [-1, 1].forEach(k => { ctx.beginPath(); ctx.arc(cx + k * R * .07, cy - R * .48, R * .025, 0, 7); ctx.fill(); });
    alcPlate(ctx, cx, cy + R * .2, R * 1.2, '400');
    ctx.save(); ctx.translate(cx + R * .6, cy + R * .3); ctx.fillStyle = '#c8a050'; ctx.fillRect(-R * .03, -R * 1.1, R * .06, R * 1.4);
    [0, 1, 2].forEach(i => { const a = -1.2 + i * 1.2, x = Math.cos(a - 1.57) * R * .16, y = -R * 1.15 + Math.sin(a - 1.57) * R * .16; ctx.fillStyle = `rgba(150,210,255,${.6 + .3 * Math.sin(t / 6 + i)})`; ctx.beginPath(); ctx.arc(x, y, R * .08, 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.font = `bold ${R * .08}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('C', x, y); }); ctx.restore(); },
  // ── 第2石油類（黄・槍・霧の炎・鎧の数字1000／水溶性2000）──
  niseki(ctx, cx, cy, R, t) { mist(ctx, cx, cy, R, t);
    ctx.fillStyle = '#3a3a2a'; [-1, 1].forEach(k => ctx.fillRect(cx + k * R * .14 - R * .07, cy + R * .5, R * .14, R * .4));
    ctx.fillStyle = lin(ctx, cx - R * .3, 0, cx + R * .3, 0, ['#f0d030', '#a88a10']); rr(ctx, cx - R * .3, cy - R * .25, R * .6, R * .8, R * .1); ctx.fill();
    ctx.fillStyle = '#f0c49a'; ctx.beginPath(); ctx.arc(cx, cy - R * .45, R * .2, 0, 7); ctx.fill(); ctx.fillStyle = '#d8b020'; ctx.beginPath(); ctx.arc(cx, cy - R * .5, R * .22, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#222'; [-1, 1].forEach(k => { ctx.beginPath(); ctx.arc(cx + k * R * .07, cy - R * .43, R * .025, 0, 7); ctx.fill(); });
    plate(ctx, cx, cy + R * .15, R, '1000', '#7a6a10'); spear(ctx, cx + R * .45, cy, R, t); },
  touyu(ctx, cx, cy, R, t) { mist(ctx, cx, cy - R * .5, R, t);
    ctx.fillStyle = lin(ctx, 0, cy - R * .5, 0, cy + R * .8, ['#f8e050', '#b89a20']); rr(ctx, cx - R * .42, cy - R * .45, R * .84, R * 1.25, R * .15); ctx.fill();
    ctx.fillStyle = '#3a3a3a'; rr(ctx, cx - R * .3, cy + R * .1, R * .6, R * .35, R * .05); ctx.fill(); ctx.fillStyle = '#ff8a2a'; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(cx - R * .2 + i * R * .13, cy + R * .3, R * (.04 + .015 * Math.sin(t / 4 + i)), 0, 7); ctx.fill(); }
    ctx.fillStyle = '#222'; [-1, 1].forEach(k => { ctx.beginPath(); ctx.arc(cx + k * R * .14, cy - R * .2, R * .05, 0, 7); ctx.fill(); }); ctx.beginPath(); ctx.ellipse(cx, cy - R * .02, R * .08, R * .05, 0, 0, 7); ctx.fill();
    plate(ctx, cx, cy + R * .62, R, '1000', '#7a6a10'); spear(ctx, cx + R * .55, cy, R, t); },
  keiyu(ctx, cx, cy, R, t) {
    [-1, 1].forEach(k => { ctx.fillStyle = '#2a2a2a'; ctx.beginPath(); ctx.arc(cx + k * R * .45, cy + R * .6, R * .17, 0, 7); ctx.fill(); ctx.fillStyle = '#888'; ctx.beginPath(); ctx.arc(cx + k * R * .45, cy + R * .6, R * .07, 0, 7); ctx.fill(); });
    ctx.fillStyle = '#c8a020'; rr(ctx, cx - R * .7, cy - R * .05, R * .85, R * .55, R * .05); ctx.fill(); ctx.fillStyle = '#8a5a2a'; [0, 1, 2].forEach(i => { rr(ctx, cx - R * .62 + i * R * .26, cy - R * .25, R * .22, R * .25, R * .04); ctx.fill(); });
    ctx.fillStyle = lin(ctx, 0, cy - R * .4, 0, cy + R * .5, ['#f8e050', '#b89a20']); rr(ctx, cx + R * .15, cy - R * .4, R * .55, R * .9, R * .1); ctx.fill();
    ctx.fillStyle = '#bfe4ff'; rr(ctx, cx + R * .25, cy - R * .3, R * .36, R * .25, R * .04); ctx.fill(); ctx.fillStyle = '#222'; [0, 1].forEach(i => { ctx.beginPath(); ctx.arc(cx + R * (.35 + i * .16), cy - R * .18, R * .035, 0, 7); ctx.fill(); });
    plate(ctx, cx + R * .42, cy + R * .2, R, '1000', '#7a6a10'); ctx.save(); ctx.translate(cx + R * .7, cy - R * .2); ctx.rotate(.9); spearShape(ctx, R); ctx.restore(); },
  sakusan(ctx, cx, cy, R, t) {
    ctx.fillStyle = lin(ctx, 0, cy - R * .5, 0, cy + R * .8, ['#f8e050', '#c8a020']); ctx.beginPath(); ctx.ellipse(cx, cy + R * .15, R * .48, R * .62, 0, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(220,240,255,.9)'; [[-.15, -.5], [.05, -.55], [.2, -.48]].forEach(([x, y]) => { ctx.beginPath(); ctx.moveTo(cx + x * R - R * .06, cy + y * R + R * .04); ctx.lineTo(cx + x * R, cy + y * R - R * .08); ctx.lineTo(cx + x * R + R * .06, cy + y * R + R * .04); ctx.fill(); });
    ctx.strokeStyle = '#4a3a0a'; ctx.lineWidth = R * .045; [-1, 1].forEach(k => { ctx.beginPath(); ctx.moveTo(cx + k * R * .22, cy - R * .12); ctx.lineTo(cx + k * R * .08, cy - R * .06); ctx.lineTo(cx + k * R * .22, cy); ctx.stroke(); });
    ctx.fillStyle = '#4a3a0a'; ctx.beginPath(); ctx.arc(cx, cy + R * .15, R * .05, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(160,200,80,.6)'; ctx.lineWidth = R * .03; for (let i = 0; i < 3; i++) { const p = ((t / 2 + i * 10) % 30) / 30; ctx.beginPath(); ctx.moveTo(cx - R * .5 - p * R * .3, cy - R * .3 + i * R * .2); ctx.quadraticCurveTo(cx - R * .6 - p * R * .3, cy - R * .35 + i * R * .2, cx - R * .7 - p * R * .3, cy - R * .3 + i * R * .2); ctx.stroke(); }
    ctx.fillStyle = '#9a9ab0'; ctx.beginPath(); ctx.ellipse(cx - R * .5, cy + R * .4, R * .17, R * .23, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#3aa8ff'; ctx.beginPath(); ctx.moveTo(cx - R * .5, cy + R * .26); ctx.quadraticCurveTo(cx - R * .38, cy + R * .45, cx - R * .5, cy + R * .52); ctx.quadraticCurveTo(cx - R * .62, cy + R * .45, cx - R * .5, cy + R * .26); ctx.fill();
    plate(ctx, cx + R * .08, cy + R * .48, R, '2000', '#7a6a10'); spear(ctx, cx + R * .5, cy + R * .1, R, t); },
  nisekio(ctx, cx, cy, R, t) { mist(ctx, cx, cy, R * 1.2, t);
    ctx.fillStyle = '#c89a10'; ctx.beginPath(); ctx.moveTo(cx - R * .55, cy + R * .9); ctx.lineTo(cx - R * .35, cy - R * .3); ctx.lineTo(cx + R * .35, cy - R * .3); ctx.lineTo(cx + R * .55, cy + R * .9); ctx.fill();
    ctx.fillStyle = lin(ctx, cx - R * .35, 0, cx + R * .35, 0, ['#ffe860', '#c8a010']); rr(ctx, cx - R * .35, cy - R * .3, R * .7, R * .85, R * .1); ctx.fill();
    ctx.fillStyle = '#f0c49a'; ctx.beginPath(); ctx.arc(cx, cy - R * .5, R * .22, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffd820'; ctx.beginPath(); ctx.moveTo(cx - R * .24, cy - R * .62); for (let i = 0; i < 5; i++) ctx.lineTo(cx - R * .24 + i * R * .12, cy - R * (.95 - (i % 2) * .18)); ctx.lineTo(cx + R * .24, cy - R * .62); ctx.fill();
    ctx.fillStyle = '#222'; [-1, 1].forEach(k => { ctx.beginPath(); ctx.arc(cx + k * R * .08, cy - R * .5, R * .028, 0, 7); ctx.fill(); }); ctx.fillStyle = '#7a4a2a'; ctx.fillRect(cx - R * .1, cy - R * .38, R * .2, R * .04);
    plate(ctx, cx, cy + R * .1, R * 1.2, '1000', '#7a6a10'); ctx.save(); ctx.translate(cx + R * .6, cy + R * .2); ctx.rotate(-.15 + Math.sin(t / 10) * .08); ctx.scale(1.3, 1.3); spearShape(ctx, R, '#ffd820'); ctx.restore(); },
  // ── 第3石油類（茶・斧・熱すると燃える・2000／水溶性4000）、第4石油類（灰・大槌・6000）──
  sanseki(ctx, cx, cy, R, t) {
    ctx.fillStyle = '#3a2a1a'; [-1, 1].forEach(k => ctx.fillRect(cx + k * R * .16 - R * .08, cy + R * .5, R * .16, R * .4));
    ctx.fillStyle = lin(ctx, cx - R * .35, 0, cx + R * .35, 0, ['#a8703a', '#5a3a1a']); rr(ctx, cx - R * .35, cy - R * .25, R * .7, R * .82, R * .1); ctx.fill();
    ctx.fillStyle = '#f0c49a'; ctx.beginPath(); ctx.arc(cx, cy - R * .45, R * .21, 0, 7); ctx.fill(); ctx.fillStyle = '#7a4a2a'; ctx.beginPath(); ctx.arc(cx, cy - R * .52, R * .22, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#222'; [-1, 1].forEach(k => { ctx.beginPath(); ctx.arc(cx + k * R * .07, cy - R * .43, R * .025, 0, 7); ctx.fill(); });
    plate(ctx, cx, cy + R * .15, R, '2000', '#5a3a1a'); axe(ctx, cx + R * .5, cy, R, t, true); },
  juuyu(ctx, cx, cy, R, t) {
    ctx.fillStyle = 'rgba(220,200,60,.35)'; for (let i = 0; i < 3; i++) { const p = ((t / 3 + i * 10) % 30) / 30; ctx.beginPath(); ctx.arc(cx - R * .2 + i * R * .2, cy - R * .6 - p * R * .4, R * (.06 + p * .1), 0, 7); ctx.fill(); }
    ctx.fillStyle = lin(ctx, 0, cy - R * .5, 0, cy + R * .8, ['#6a4a2a', '#2a1a0a']); ctx.beginPath(); ctx.moveTo(cx - R * .6, cy + R * .8); ctx.quadraticCurveTo(cx - R * .65, cy - R * .4, cx, cy - R * .5); ctx.quadraticCurveTo(cx + R * .65, cy - R * .4, cx + R * .6, cy + R * .8); for (let i = 0; i < 5; i++) ctx.quadraticCurveTo(cx + R * (.48 - i * .24), cy + R * (i % 2 ? .95 : .82), cx + R * (.36 - i * .24), cy + R * .8); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.beginPath(); ctx.ellipse(cx - R * .25, cy - R * .2, R * .08, R * .18, -.3, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffb030'; [-1, 1].forEach(k => { ctx.beginPath(); ctx.arc(cx + k * R * .15, cy - R * .1, R * .05, 0, 7); ctx.fill(); });
    plate(ctx, cx, cy + R * .35, R, '2000', '#3a2a1a'); axe(ctx, cx - R * .55, cy + R * .2, R, t, false); },
  glycol(ctx, cx, cy, R, t) {
    const b = Math.sin(t / 10) * R * .03; ctx.fillStyle = lin(ctx, 0, cy - R * .4, 0, cy + R * .8, ['#c89a6a', '#8a5a2a']); ctx.beginPath(); ctx.ellipse(cx, cy + R * .25 + b, R * .55, R * .5, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.moveTo(cx - R * .1, cy - R * .25); ctx.quadraticCurveTo(cx, cy - R * .55 + b, cx + R * .1, cy - R * .25); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.3)'; ctx.beginPath(); ctx.ellipse(cx - R * .25, cy + R * .05, R * .1, R * .15, -.4, 0, 7); ctx.fill();
    ctx.fillStyle = '#3a1a0a'; [-1, 1].forEach(k => { ctx.beginPath(); ctx.arc(cx + k * R * .16, cy + R * .1 + b, R * .045, 0, 7); ctx.fill(); }); ctx.fillStyle = '#ff8aa0'; [-1, 1].forEach(k => { ctx.beginPath(); ctx.ellipse(cx + k * R * .28, cy + R * .22 + b, R * .07, R * .04, 0, 0, 7); ctx.fill(); });
    ctx.strokeStyle = '#3a1a0a'; ctx.lineWidth = R * .03; ctx.beginPath(); ctx.arc(cx, cy + R * .22 + b, R * .07, .3, 2.8); ctx.stroke();
    ctx.fillStyle = '#9a9ab0'; ctx.beginPath(); ctx.ellipse(cx - R * .58, cy + R * .45, R * .16, R * .22, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#3aa8ff'; ctx.beginPath(); ctx.moveTo(cx - R * .58, cy + R * .32); ctx.quadraticCurveTo(cx - R * .47, cy + R * .5, cx - R * .58, cy + R * .57); ctx.quadraticCurveTo(cx - R * .69, cy + R * .5, cx - R * .58, cy + R * .32); ctx.fill();
    plate(ctx, cx + R * .05, cy + R * .52, R, '4000', '#5a3a1a'); axe(ctx, cx + R * .55, cy + R * .2, R, t, false); },
  yonseki(ctx, cx, cy, R, t) {
    ctx.fillStyle = '#4a4a52'; [-1, 1].forEach(k => ctx.fillRect(cx + k * R * .22 - R * .12, cy + R * .5, R * .24, R * .42));
    ctx.fillStyle = lin(ctx, cx - R * .45, 0, cx + R * .45, 0, ['#a8a8b8', '#5a5a68']); rr(ctx, cx - R * .45, cy - R * .3, R * .9, R * .85, R * .12); ctx.fill();
    ctx.strokeStyle = '#3a3a44'; ctx.lineWidth = R * .04; ctx.save(); ctx.translate(cx - R * .2, cy + R * .3); ctx.rotate(t / 20); for (let i = 0; i < 8; i++) { ctx.rotate(.785); ctx.beginPath(); ctx.moveTo(R * .08, 0); ctx.lineTo(R * .13, 0); ctx.stroke(); } ctx.beginPath(); ctx.arc(0, 0, R * .08, 0, 7); ctx.stroke(); ctx.restore();
    ctx.fillStyle = '#8a8a98'; rr(ctx, cx - R * .25, cy - R * .7, R * .5, R * .42, R * .08); ctx.fill(); ctx.fillStyle = '#ff6a2a'; [-1, 1].forEach(k => { ctx.beginPath(); ctx.arc(cx + k * R * .1, cy - R * .52, R * .04, 0, 7); ctx.fill(); });
    plate(ctx, cx + R * .08, cy + R * .02, R, '6000', '#3a3a44');
    ctx.save(); ctx.translate(cx + R * .55, cy + R * .3); ctx.rotate(-.3 + Math.sin(t / 12) * .15); ctx.fillStyle = '#6a4a2a'; ctx.fillRect(-R * .035, -R * .9, R * .07, R * 1.1); ctx.fillStyle = '#5a5a68'; rr(ctx, -R * .2, -R * 1.1, R * .4, R * .28, R * .04); ctx.fill(); ctx.restore(); },
  omoabura(ctx, cx, cy, R, t) {
    ctx.fillStyle = '#3a2a1a'; [-1, 1].forEach(k => ctx.fillRect(cx + k * R * .25 - R * .13, cy + R * .55, R * .26, R * .38));
    ctx.fillStyle = lin(ctx, cx - R * .5, 0, cx + R * .5, 0, ['#8a5a2a', '#6a6a78']); rr(ctx, cx - R * .5, cy - R * .35, R, R * .95, R * .15); ctx.fill();
    ctx.fillStyle = 'rgba(40,20,10,.5)'; for (let i = 0; i < 4; i++) { const p = ((t / 3 + i * 9) % 36) / 36; ctx.beginPath(); ctx.ellipse(cx - R * .3 + i * R * .2, cy - R * .3 + p * R * .8, R * .03, R * .06, 0, 0, 7); ctx.fill(); }
    ctx.fillStyle = '#7a6a5a'; rr(ctx, cx - R * .28, cy - R * .78, R * .56, R * .45, R * .1); ctx.fill(); ctx.fillStyle = '#ffb030'; [-1, 1].forEach(k => { ctx.beginPath(); ctx.arc(cx + k * R * .11, cy - R * .58, R * .045, 0, 7); ctx.fill(); }); ctx.fillStyle = '#2a1a0a'; ctx.fillRect(cx - R * .12, cy - R * .45, R * .24, R * .05);
    plate(ctx, cx - R * .2, cy + R * .1, R, '2000', '#5a3a1a'); plate(ctx, cx + R * .2, cy + R * .35, R, '6000', '#3a3a44');
    axe(ctx, cx - R * .6, cy + R * .1, R, t, true);
    ctx.save(); ctx.translate(cx + R * .62, cy + R * .3); ctx.rotate(-.2 + Math.sin(t / 12) * .1); ctx.fillStyle = '#6a4a2a'; ctx.fillRect(-R * .035, -R * .9, R * .07, R * 1.1); ctx.fillStyle = '#5a5a68'; rr(ctx, -R * .2, -R * 1.1, R * .4, R * .28, R * .04); ctx.fill(); ctx.restore(); },
  // ── 動植物油類（緑・弓とつる・布にしみて自然に燃える・10000）──
  archer(ctx, cx, cy, R, t) {
    ctx.fillStyle = '#2a3a1a'; [-1, 1].forEach(k => ctx.fillRect(cx + k * R * .14 - R * .07, cy + R * .5, R * .14, R * .4));
    ctx.fillStyle = lin(ctx, cx - R * .3, 0, cx + R * .3, 0, ['#5ab84a', '#2a6a1a']); rr(ctx, cx - R * .3, cy - R * .25, R * .6, R * .8, R * .1); ctx.fill();
    ctx.fillStyle = '#f0c49a'; ctx.beginPath(); ctx.arc(cx, cy - R * .45, R * .2, 0, 7); ctx.fill(); ctx.fillStyle = '#3a8a2a'; ctx.beginPath(); ctx.moveTo(cx - R * .25, cy - R * .5); ctx.lineTo(cx + R * .05, cy - R * .85); ctx.lineTo(cx + R * .25, cy - R * .5); ctx.fill();
    ctx.fillStyle = '#222'; [-1, 1].forEach(k => { ctx.beginPath(); ctx.arc(cx + k * R * .07, cy - R * .43, R * .025, 0, 7); ctx.fill(); });
    plate(ctx, cx, cy + R * .15, R, '10000', '#2a5a1a'); bow(ctx, cx - R * .45, cy, R, t); },
  yousoka(ctx, cx, cy, R, t) {
    ctx.strokeStyle = '#3a8a2a'; ctx.lineWidth = R * .09; ctx.lineCap = 'round';
    for (let i = 0; i < 5; i++) { const a = -2.6 + i * .52 + Math.sin(t / 12 + i) * .1; ctx.beginPath(); ctx.moveTo(cx, cy + R * .7); ctx.quadraticCurveTo(cx + Math.cos(a) * R * .3, cy + R * .2, cx + Math.cos(a) * R * .65, cy + Math.sin(a) * R * .75 + R * .1); ctx.stroke();
      ctx.fillStyle = '#8a3ab8'; ctx.beginPath(); ctx.arc(cx + Math.cos(a) * R * .65, cy + Math.sin(a) * R * .75 + R * .1, R * .09, 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.font = `bold ${R * .08}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('I', cx + Math.cos(a) * R * .65, cy + Math.sin(a) * R * .75 + R * .1); }
    ctx.lineCap = 'butt'; ctx.fillStyle = '#4aa83a'; ctx.beginPath(); ctx.ellipse(cx, cy + R * .45, R * .35, R * .3, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff'; [-1, 1].forEach(k => { ctx.beginPath(); ctx.arc(cx + k * R * .12, cy + R * .38, R * .07, 0, 7); ctx.fill(); }); ctx.fillStyle = '#222'; [-1, 1].forEach(k => { ctx.beginPath(); ctx.arc(cx + k * R * .12, cy + R * .4, R * .035, 0, 7); ctx.fill(); });
    plate(ctx, cx, cy + R * .62, R, '10000', '#2a5a1a'); },
  amani(ctx, cx, cy, R, t) {
    ctx.fillStyle = lin(ctx, 0, cy - R * .5, 0, cy + R * .8, ['#9ac85a', '#5a7a2a']); rr(ctx, cx - R * .4, cy - R * .5, R * .8, R * 1.25, R * .3); ctx.fill();
    ctx.strokeStyle = 'rgba(60,70,20,.7)'; ctx.lineWidth = R * .025; for (let i = 0; i < 7; i++) { const x = cx - R * .3 + (i * 37 % 60) / 100 * R, y = cy - R * .35 + (i * 53 % 100) / 100 * R; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + R * .08, y + R * .06); ctx.lineTo(x + R * .05, y + R * .14); ctx.stroke(); }
    ctx.fillStyle = '#222'; [-1, 1].forEach(k => { ctx.beginPath(); ctx.arc(cx + k * R * .14, cy - R * .2, R * .045, 0, 7); ctx.fill(); }); ctx.strokeStyle = '#2a3a0a'; ctx.lineWidth = R * .035; ctx.beginPath(); ctx.moveTo(cx - R * .1, cy - R * .02); ctx.lineTo(cx + R * .1, cy - R * .02); ctx.stroke();
    ctx.fillStyle = '#c8a86a'; rr(ctx, cx - R * .6, cy + R * .1, R * .22, R * .3, R * .06); ctx.fill(); ctx.fillStyle = '#8a6a3a'; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.ellipse(cx - R * .52 + i * R * .05, cy + R * .25, R * .025, R * .04, 0, 0, 7); ctx.fill(); }
    plate(ctx, cx, cy + R * .45, R, '10000', '#2a5a1a'); bow(ctx, cx + R * .5, cy, R, t); },
  boro(ctx, cx, cy, R, t) {
    const cols = ['#8a7a5a', '#6a6a4a', '#9a8a6a', '#5a5a3a', '#7a6a4a'];
    for (let i = 0; i < 6; i++) { ctx.fillStyle = cols[i % 5]; ctx.save(); ctx.translate(cx + Math.sin(i * 1.7) * R * .12, cy + R * .65 - i * R * .2); ctx.rotate(Math.sin(i * 2.3) * .2); rr(ctx, -R * (.55 - i * .05), -R * .1, R * (1.1 - i * .1), R * .2, R * .05); ctx.fill(); ctx.fillStyle = 'rgba(80,120,30,.45)'; ctx.beginPath(); ctx.ellipse(R * .1, 0, R * .12, R * .06, 0, 0, 7); ctx.fill(); ctx.restore(); }
    ctx.fillStyle = '#ffe04a'; [-1, 1].forEach(k => { ctx.beginPath(); ctx.arc(cx + k * R * .12, cy - R * .25, R * .05, 0, 7); ctx.fill(); });
    for (let i = 0; i < 4; i++) { const h = R * (.12 + .06 * Math.sin(t / 4 + i * 2)), x = cx + (i - 1.5) * R * .28, y = cy + R * .1 + (i % 2) * R * .25; ctx.fillStyle = i % 2 ? '#ffb030' : '#ff6a2a'; ctx.beginPath(); ctx.moveTo(x - R * .05, y); ctx.quadraticCurveTo(x, y - h * 2, x + R * .05, y); ctx.fill(); }
    plate(ctx, cx, cy + R * .4, R, '10000', '#2a5a1a'); },
  jinentaiju(ctx, cx, cy, R, t) {
    ctx.fillStyle = '#6a4a2a'; ctx.beginPath(); ctx.moveTo(cx - R * .25, cy + R * .7); ctx.lineTo(cx - R * .18, cy - R * .2); ctx.lineTo(cx + R * .18, cy - R * .2); ctx.lineTo(cx + R * .25, cy + R * .7); ctx.fill();
    ctx.fillStyle = '#3a8a2a'; [[0, -.6, .5], [-.4, -.4, .35], [.4, -.4, .35], [-.2, -.85, .3], [.25, -.82, .3]].forEach(([x, y, r]) => { ctx.beginPath(); ctx.arc(cx + x * R, cy + y * R + Math.sin(t / 15 + x * 5) * R * .02, r * R, 0, 7); ctx.fill(); });
    ctx.fillStyle = '#d8a020'; for (let i = 0; i < 7; i++) { ctx.beginPath(); ctx.arc(cx + Math.sin(i * 2.1) * R * .55, cy - R * .6 + Math.cos(i * 1.7) * R * .3, R * .05, 0, 7); ctx.fill(); }
    ctx.fillStyle = '#2a1a0a'; ctx.beginPath(); ctx.ellipse(cx, cy + R * .15, R * .1, R * .14, 0, 0, 7); ctx.fill(); ctx.fillStyle = `rgba(255,140,40,${.5 + .3 * Math.sin(t / 5)})`; ctx.beginPath(); ctx.ellipse(cx, cy + R * .18, R * .06, R * .08, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffe04a'; [-1, 1].forEach(k => { ctx.beginPath(); ctx.arc(cx + k * R * .1, cy - R * .08, R * .04, 0, 7); ctx.fill(); });
    for (let i = 0; i < 4; i++) { ctx.fillStyle = ['#8a7a5a', '#6a6a4a', '#9a8a6a', '#5a5a3a'][i]; rr(ctx, cx - R * .55 + i * R * .05, cy + R * .62 + i * R * .07, R * (.5 - i * .05), R * .1, R * .03); ctx.fill(); rr(ctx, cx + R * .1 - i * R * .03, cy + R * .65 + i * R * .06, R * (.45 - i * .05), R * .1, R * .03); ctx.fill(); }
    plate(ctx, cx, cy + R * .45, R * 1.2, '10000', '#2a5a1a'); },
  // ── 低地の油田（事故事例）──
  seidenkyu(ctx, cx, cy, R, t) {
    ctx.fillStyle = lin(ctx, cx - R * .35, 0, cx + R * .35, 0, ['#e85a3a', '#a82a1a']); rr(ctx, cx - R * .35, cy - R * .55, R * .7, R * 1.35, R * .1); ctx.fill();
    ctx.fillStyle = '#222'; rr(ctx, cx - R * .25, cy - R * .45, R * .5, R * .3, R * .05); ctx.fill(); ctx.fillStyle = '#7aff8a'; ctx.font = `bold ${R * .14}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('ｾﾙﾌ', cx, cy - R * .3);
    ctx.fillStyle = '#ffe04a'; [-1, 1].forEach(k => { ctx.beginPath(); ctx.arc(cx + k * R * .12, cy + R * .02, R * .06, 0, 7); ctx.fill(); }); ctx.fillStyle = '#3a0a0a'; ctx.beginPath(); ctx.arc(cx, cy + R * .2, R * .07, 0, Math.PI); ctx.fill();
    ctx.strokeStyle = '#222'; ctx.lineWidth = R * .06; ctx.beginPath(); ctx.moveTo(cx + R * .35, cy - R * .1); ctx.quadraticCurveTo(cx + R * .75, cy, cx + R * .6, cy + R * .4); ctx.stroke(); ctx.fillStyle = '#444'; rr(ctx, cx + R * .52, cy + R * .38, R * .16, R * .1, R * .02); ctx.fill();
    for (let i = 0; i < 5; i++) { const a = t / 3 + i * 1.26, x = cx + R * .6 + Math.cos(a) * R * .2, y = cy + R * .45 + Math.sin(a) * R * .15; ctx.strokeStyle = '#ffe860'; ctx.lineWidth = R * .025; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + R * .05, y - R * .04); ctx.lineTo(x + R * .02, y - R * .07); ctx.lineTo(x + R * .08, y - R * .11); ctx.stroke(); } },
  ayamari(ctx, cx, cy, R, t) {
    [-.5, .1, .45].forEach(k => { ctx.fillStyle = '#2a2a2a'; ctx.beginPath(); ctx.arc(cx + k * R, cy + R * .6, R * .14, 0, 7); ctx.fill(); });
    ctx.fillStyle = lin(ctx, 0, cy - R * .3, 0, cy + R * .5, ['#d8d8e0', '#8a8a98']); rr(ctx, cx - R * .75, cy - R * .25, R * 1.0, R * .75, R * .3); ctx.fill();
    ctx.fillStyle = '#e83a2a'; rr(ctx, cx + R * .25, cy - R * .35, R * .45, R * .85, R * .08); ctx.fill(); ctx.fillStyle = '#bfe4ff'; rr(ctx, cx + R * .32, cy - R * .25, R * .3, R * .22, R * .04); ctx.fill();
    ctx.fillStyle = '#222'; [0, 1].forEach(i => { ctx.beginPath(); ctx.arc(cx + R * (.4 + i * .14), cy - R * .14, R * .03, 0, 7); ctx.fill(); });
    ctx.fillStyle = '#ffd820'; rr(ctx, cx - R * .55, cy - R * .05, R * .6, R * .2, R * .04); ctx.fill(); ctx.fillStyle = '#222'; ctx.font = `bold ${R * .13}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('危', cx - R * .25, cy + R * .05);
    ctx.strokeStyle = '#333'; ctx.lineWidth = R * .05; const sw = Math.sin(t / 8) * R * .08; ctx.beginPath(); ctx.moveTo(cx - R * .7, cy + R * .2); ctx.quadraticCurveTo(cx - R * .95, cy + R * .5, cx - R * .8 + sw, cy + R * .85); ctx.stroke();
    ctx.fillStyle = '#ff5a5a'; ctx.font = `bold ${R * .3}px sans-serif`; ctx.fillText('?', cx - R * .85, cy - R * .45 + Math.sin(t / 6) * R * .04); },
  moreana(ctx, cx, cy, R, t) {
    ctx.fillStyle = '#6a4a2a'; ctx.beginPath(); ctx.ellipse(cx, cy + R * .7, R * .8, R * .2, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#7a7a8a'; ctx.fillRect(cx - R * .9, cy + R * .45, R * 1.8, R * .14); ctx.fillStyle = '#9a4a2a'; ctx.beginPath(); ctx.arc(cx + R * .5, cy + R * .52, R * .06, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(160,120,40,.8)'; for (let i = 0; i < 3; i++) { const p = ((t / 2 + i * 8) % 24) / 24; ctx.beginPath(); ctx.ellipse(cx + R * .5, cy + R * .58 + p * R * .25, R * .03, R * .05, 0, 0, 7); ctx.fill(); }
    const b = Math.abs(Math.sin(t / 15)) * R * .1; ctx.fillStyle = lin(ctx, 0, cy - R * .5, 0, cy + R * .5, ['#6a5a4a', '#3a2a1a']); ctx.beginPath(); ctx.ellipse(cx - R * .1, cy + R * .15 - b, R * .38, R * .45, 0, Math.PI, 0); ctx.lineTo(cx + R * .28, cy + R * .5); ctx.lineTo(cx - R * .48, cy + R * .5); ctx.fill();
    ctx.fillStyle = '#f0a0a0'; ctx.beginPath(); ctx.ellipse(cx - R * .1, cy - R * .05 - b, R * .1, R * .07, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#111'; [-1, 1].forEach(k => { ctx.beginPath(); ctx.arc(cx - R * .1 + k * R * .14, cy - R * .2 - b, R * .03, 0, 7); ctx.fill(); });
    ctx.fillStyle = '#e8d8c8'; [-1, 1].forEach(k => { ctx.beginPath(); ctx.ellipse(cx - R * .1 + k * R * .35, cy + R * .3 - b, R * .1, R * .06, k * .5, 0, 7); ctx.fill(); }); },
  tamarigas(ctx, cx, cy, R, t) {
    ctx.fillStyle = 'rgba(80,60,40,.35)'; ctx.beginPath(); ctx.ellipse(cx, cy + R * .75, R * .95, R * .2, 0, 0, 7); ctx.fill();
    const w = Math.sin(t / 10) * R * .04;
    ctx.fillStyle = 'rgba(190,160,110,.85)'; ctx.beginPath(); ctx.moveTo(cx - R * .9, cy + R * .7); for (let i = 0; i <= 10; i++) { const x = cx - R * .9 + i * R * .18, y = cy + R * (.15 + .12 * Math.sin(i * 1.3 + t / 8)) - (i > 2 && i < 8 ? R * .25 : 0) + w; ctx.lineTo(x, y); } ctx.lineTo(cx + R * .9, cy + R * .7); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.3)'; ctx.beginPath(); ctx.ellipse(cx - R * .3, cy - R * .02, R * .15, R * .05, -.2, 0, 7); ctx.fill();
    ctx.fillStyle = '#3a2a1a'; [-1, 1].forEach(k => { ctx.beginPath(); ctx.ellipse(cx + k * R * .15, cy + R * .1, R * .05, R * .025, 0, 0, 7); ctx.fill(); }); ctx.strokeStyle = '#3a2a1a'; ctx.lineWidth = R * .03; ctx.beginPath(); ctx.arc(cx, cy + R * .22, R * .08, .3, 2.8); ctx.stroke();
    ctx.fillStyle = 'rgba(180,150,100,.5)'; for (let i = 0; i < 3; i++) { const p = ((t / 3 + i * 12) % 36) / 36; ctx.beginPath(); ctx.ellipse(cx + R * (.6 + p * .4), cy + R * .65, R * (.1 + p * .1), R * .04, 0, 0, 7); ctx.fill(); } },
  // ── 終章 試練の塔 ──
  wasure1(ctx, cx, cy, R, t) { wasureBody(ctx, cx, cy, R, t, '#8a8a9a');
    ctx.fillStyle = '#f0e8d0'; for (let i = 0; i < 5; i++) { const p = ((t / 3 + i * 9) % 45) / 45; ctx.save(); ctx.translate(cx + R * (.3 + p * .6), cy - R * .3 + Math.sin(p * 6 + i) * R * .3); ctx.rotate(p * 4 + i); ctx.globalAlpha = 1 - p; ctx.fillRect(-R * .08, -R * .05, R * .16, R * .1); ctx.restore(); } ctx.globalAlpha = 1;
    ctx.fillStyle = '#f0e8d0'; rr(ctx, cx - R * .25, cy + R * .15, R * .5, R * .3, R * .03); ctx.fill(); ctx.fillStyle = '#5a4a3a'; ctx.font = `bold ${R * .12}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('法令', cx, cy + R * .3); },
  wasure2(ctx, cx, cy, R, t) { wasureBody(ctx, cx, cy, R, t, '#8a9a9a');
    ctx.fillStyle = 'rgba(200,240,255,.85)'; ctx.beginPath(); ctx.moveTo(cx - R * .08, cy + R * .05); ctx.lineTo(cx - R * .08, cy + R * .2); ctx.lineTo(cx - R * .25, cy + R * .5); ctx.lineTo(cx + R * .25, cy + R * .5); ctx.lineTo(cx + R * .08, cy + R * .2); ctx.lineTo(cx + R * .08, cy + R * .05); ctx.fill();
    ctx.fillStyle = '#ff8a3a'; ctx.beginPath(); ctx.moveTo(cx - R * .18, cy + R * .48); ctx.lineTo(cx, cy + R * .28); ctx.lineTo(cx + R * .18, cy + R * .48); ctx.fill(); ctx.fillStyle = '#5a6a6a'; ctx.font = `bold ${R * .1}px sans-serif`; ctx.textAlign = 'center'; ctx.fillText('物化', cx, cy - R * .02); },
  wasure3(ctx, cx, cy, R, t) { wasureBody(ctx, cx, cy, R, t, '#9a8a8a');
    ['#4a2a6a', '#e83a2a', '#a8d8ff', '#f0d030', '#8a5a2a', '#8a8a98', '#4aa83a'].forEach((c, i) => { const a = t / 15 + i * .9; ctx.fillStyle = c; ctx.beginPath(); ctx.arc(cx + Math.cos(a) * R * .5, cy + R * .1 + Math.sin(a) * R * .2, R * .06, 0, 7); ctx.fill(); }); },
  yudan(ctx, cx, cy, R, t) { const b = Math.sin(t / 14) * R * .08;
    ctx.fillStyle = 'rgba(220,220,235,.85)'; ctx.beginPath(); ctx.moveTo(cx - R * .4, cy + R * .7 + b); ctx.quadraticCurveTo(cx - R * .5, cy - R * .5 + b, cx, cy - R * .55 + b); ctx.quadraticCurveTo(cx + R * .5, cy - R * .5 + b, cx + R * .4, cy + R * .7 + b); for (let i = 0; i < 4; i++) ctx.lineTo(cx + R * (.3 - i * .2), cy + R * (i % 2 ? .82 : .65) + b); ctx.fill();
    ctx.strokeStyle = '#3a3a4a'; ctx.lineWidth = R * .035; [-1, 1].forEach(k => { ctx.beginPath(); ctx.moveTo(cx + k * R * .2, cy - R * .15 + b); ctx.lineTo(cx + k * R * .06, cy - R * .15 + b); ctx.stroke(); });
    ctx.fillStyle = '#3a3a4a'; ctx.beginPath(); ctx.ellipse(cx, cy + R * .08 + b, R * .1, R * (.05 + .05 * Math.abs(Math.sin(t / 20))), 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#f0f0f0'; ctx.save(); ctx.translate(cx + R * .4, cy + R * .1 + b); ctx.rotate(-.3); ctx.fillRect(0, -R * .02, R * .25, R * .04); ctx.fillStyle = '#ff6a2a'; ctx.fillRect(R * .23, -R * .02, R * .04, R * .04); ctx.restore();
    ctx.fillStyle = 'rgba(200,200,200,.5)'; for (let i = 0; i < 3; i++) { const p = ((t / 2 + i * 10) % 30) / 30; ctx.beginPath(); ctx.arc(cx + R * .68 + p * R * .1, cy - R * .05 - p * R * .4 + b, R * (.03 + p * .06), 0, 7); ctx.fill(); }
    ctx.fillStyle = '#8a8a98'; rr(ctx, cx - R * .7, cy + R * .25 + b, R * .22, R * .3, R * .03); ctx.fill(); ctx.fillStyle = '#5a5a68'; ctx.fillRect(cx - R * .65, cy + R * .22 + b, R * .06, R * .05);
    ctx.fillStyle = '#e8e8f8'; ctx.font = `bold ${R * .14}px sans-serif`; ctx.textAlign = 'center'; const z = (t / 3) % 30; ctx.globalAlpha = 1 - z / 30; ctx.fillText('ふあ〜', cx - R * .3, cy - R * .65 - z * R * .01); ctx.globalAlpha = 1; },
  enjou1(ctx, cx, cy, R, t) { enjouBody(ctx, cx, cy, R, t, ['#ff8a2a', '#c82a10']); ctx.strokeStyle = '#c8c8d8'; ctx.lineWidth = R * .05; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.ellipse(cx, cy + R * (.05 + i * .2), R * .45, R * .08, .1, 0, 7); ctx.stroke(); }
    ctx.fillStyle = '#ffd820'; ctx.font = `bold ${R * .1}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('許可', cx - R * .14, cy - R * .78); ctx.fillText('届出', cx + R * .14, cy - R * .78); },
  enjou2(ctx, cx, cy, R, t) { enjouBody(ctx, cx, cy, R, t, ['#5ad8ff', '#2a5ac8']); for (let i = 0; i < 8; i++) { const p = ((t / 2 + i * 7) % 40) / 40; ctx.fillStyle = `rgba(255,255,255,${.7 - p * .6})`; ctx.beginPath(); ctx.arc(cx + Math.sin(i * 2.3) * R * .3, cy + R * .5 - p * R * .9, R * (.03 + (i % 3) * .015), 0, 7); ctx.fill(); }
    ctx.strokeStyle = '#fff'; ctx.lineWidth = R * .02; for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.moveTo(cx + R * .5, cy - R * .3 + i * R * .12); ctx.lineTo(cx + R * .58, cy - R * .3 + i * R * .12); ctx.stroke(); } },
  enjou3(ctx, cx, cy, R, t) { enjouBody(ctx, cx, cy, R, t, ['#ffe04a', '#a82a6a']);
    ['#4a2a6a', '#e83a2a', '#a8d8ff', '#f0d030', '#8a5a2a', '#8a8a98', '#4aa83a'].forEach((c, i) => { const a = t / 10 + i * .9; ctx.fillStyle = c; ctx.beginPath(); ctx.arc(cx + Math.cos(a) * R * .6, cy - R * .1 + Math.sin(a) * R * .55, R * .08, 0, 7); ctx.fill(); });
    ctx.fillStyle = 'rgba(190,160,110,.55)'; for (let i = 0; i < 4; i++) { const p = ((t / 3 + i * 10) % 40) / 40; ctx.beginPath(); ctx.ellipse(cx + (p - .5) * R * 1.8, cy + R * .85, R * (.15 + p * .1), R * .05, 0, 0, 7); ctx.fill(); } },
  sansodashi(ctx, cx, cy, R, t) { crystals(ctx, cx, cy + R * .1, R, ['#f4f8ff', '#b8c8e0'], 5); eyes2(ctx, cx, cy, R); bubbles(ctx, cx, cy - R * .2, R, t, 'rgba(160,220,255,.8)'); plate(ctx, cx, cy + R * .55, R, '第1類', '#5a6a8a'); },
  ensosan(ctx, cx, cy, R, t) {
    ctx.fillStyle = lin(ctx, cx - R * .45, 0, cx + R * .45, 0, ['#ffffff', '#c8d0e0']); ctx.beginPath(); ctx.arc(cx, cy + R * .1, R * .48, 0, 7); ctx.fill();
    ctx.strokeStyle = '#6a5a3a'; ctx.lineWidth = R * .04; ctx.beginPath(); ctx.moveTo(cx + R * .2, cy - R * .32); ctx.quadraticCurveTo(cx + R * .45, cy - R * .7, cx + R * .3, cy - R * .85); ctx.stroke();
    const f = .5 + .5 * Math.sin(t / 3); ctx.fillStyle = `rgba(255,${150 + 80 * f},40,.95)`; ctx.beginPath(); ctx.arc(cx + R * .3, cy - R * .88, R * (.06 + .03 * f), 0, 7); ctx.fill();
    ctx.fillStyle = '#c0392b'; rr(ctx, cx - R * .75, cy + R * .1, R * .22, R * .26, R * .05); ctx.fill(); ctx.fillStyle = '#e8c830'; rr(ctx, cx + R * .52, cy + R * .15, R * .22, R * .26, R * .05); ctx.fill();
    eyes2(ctx, cx, cy, R); plate(ctx, cx, cy + R * .42, R, '第1類', '#5a6a8a'); },
  mizugirai(ctx, cx, cy, R, t) {
    for (let i = 0; i < 9; i++) { const a = i * .7 + t / 30, r = R * (.25 + (i % 3) * .12); ctx.fillStyle = i % 2 ? '#f6eec0' : '#e8dc98'; ctx.beginPath(); ctx.arc(cx + Math.cos(a) * r, cy + R * .15 + Math.sin(a) * r * .6, R * .2, 0, 7); ctx.fill(); }
    for (let i = 0; i < 4; i++) { const p = ((t / 2 + i * 12) % 48) / 48; ctx.fillStyle = `rgba(255,255,255,${.5 * (1 - p)})`; ctx.beginPath(); ctx.arc(cx + (i - 1.5) * R * .25, cy - R * .3 - p * R * .5, R * (.08 + p * .12), 0, 7); ctx.fill(); }
    eyes2(ctx, cx, cy + R * .05, R); plate(ctx, cx, cy + R * .6, R, '禁水', '#2a5aa8'); },
  shosankayaku(ctx, cx, cy, R, t) {
    ctx.fillStyle = lin(ctx, cx - R * .4, 0, cx + R * .4, 0, ['#7a5a3a', '#4a3420']); rr(ctx, cx - R * .4, cy - R * .4, R * .8, R * 1.1, R * .2); ctx.fill();
    ctx.strokeStyle = '#2a2a2a'; ctx.lineWidth = R * .05; [-.15, .45].forEach(k => { ctx.beginPath(); ctx.moveTo(cx - R * .4, cy + R * k); ctx.lineTo(cx + R * .4, cy + R * k); ctx.stroke(); });
    ctx.fillStyle = '#f4f4f4'; ctx.beginPath(); ctx.ellipse(cx, cy - R * .42, R * .32, R * .1, 0, 0, 7); ctx.fill();
    for (let i = 0; i < 8; i++) { ctx.fillStyle = 'rgba(30,30,30,.6)'; ctx.beginPath(); ctx.arc(cx + Math.sin(i * 2.1 + t / 10) * R * .6, cy + R * .7 - ((t + i * 9) % 40) / 40 * R * .4, R * .03, 0, 7); ctx.fill(); }
    ctx.fillStyle = '#6a2a8a'; ctx.beginPath(); ctx.arc(cx - R * .18, cy + R * .05, R * .07, 0, 7); ctx.fill(); ctx.fillStyle = '#e87a2a'; ctx.beginPath(); ctx.arc(cx + R * .18, cy + R * .05, R * .07, 0, 7); ctx.fill();
    eyes2(ctx, cx, cy - R * .15, R); plate(ctx, cx, cy + R * .3, R, '第1類', '#5a6a8a'); },
  sankanoou(ctx, cx, cy, R, t) {
    ctx.fillStyle = lin(ctx, 0, cy - R * .4, 0, cy + R * .9, ['#ffffff', '#a8b8d0']); rr(ctx, cx - R * .45, cy - R * .35, R * .9, R * 1.2, R * .15); ctx.fill();
    crystals(ctx, cx, cy - R * .45, R * .7, ['#ffffff', '#c0d8f0'], 5);
    ctx.fillStyle = '#e8c840'; ctx.beginPath(); ctx.moveTo(cx - R * .3, cy - R * .62); for (let i = 0; i < 5; i++) { ctx.lineTo(cx - R * .3 + i * R * .15, cy - R * (i % 2 ? .62 : .82)); } ctx.lineTo(cx + R * .3, cy - R * .62); ctx.fill();
    eyes2(ctx, cx, cy - R * .2, R); bubbles(ctx, cx, cy, R * 1.3, t, 'rgba(160,220,255,.85)'); plate(ctx, cx, cy + R * .45, R, '第1類', '#5a6a8a'); },
  kanen(ctx, cx, cy, R, t) { const cs = ['#d8b830', '#a83a2a', '#a8a8b8', '#c8a030']; for (let i = 0; i < 7; i++) { ctx.fillStyle = cs[i % 4]; ctx.beginPath(); ctx.arc(cx + Math.sin(i * 2.1) * R * .3, cy + R * .45 - i * R * .14, R * (.24 - i * .015), 0, 7); ctx.fill(); }
    flicker(ctx, cx - R * .3, cy - R * .1, R, t); flicker(ctx, cx + R * .32, cy + R * .2, R, t + 7); eyes2(ctx, cx, cy - R * .25, R); plate(ctx, cx, cy + R * .6, R, '第2類', '#8a6a1a'); },
  iouyama(ctx, cx, cy, R, t) { ctx.fillStyle = lin(ctx, 0, cy - R * .5, 0, cy + R * .7, ['#f8e050', '#c8a020']); ctx.beginPath(); ctx.moveTo(cx - R * .6, cy + R * .7); ctx.lineTo(cx - R * .1, cy - R * .5); ctx.lineTo(cx + R * .15, cy - R * .4); ctx.lineTo(cx + R * .6, cy + R * .7); ctx.fill();
    ctx.fillStyle = '#b83a2a'; for (let i = 0; i < 9; i++) { ctx.beginPath(); ctx.arc(cx + Math.sin(i * 1.9) * R * .35, cy + R * .2 + Math.cos(i * 2.7) * R * .3, R * .03, 0, 7); ctx.fill(); }
    for (let i = 0; i < 5; i++) { const p = ((t / 2 + i * 10) % 50) / 50; ctx.fillStyle = `rgba(220,200,80,${.5 * (1 - p)})`; ctx.beginPath(); ctx.arc(cx + Math.sin(i * 2) * R * .15, cy - R * .5 - p * R * .5, R * (.08 + p * .14), 0, 7); ctx.fill(); }
    eyes2(ctx, cx, cy, R); plate(ctx, cx, cy + R * .5, R, '100', '#8a6a1a'); },
  ginpun(ctx, cx, cy, R, t) { const f = Math.max(0, Math.sin(t / 7)); if (f > .7) { glow(ctx, cx, cy, R * .9, `rgba(255,255,255,${(f - .7) * 2})`, 'rgba(255,255,255,0)'); }
    for (let i = 0; i < 40; i++) { const a = i * 2.39996, r = R * .5 * Math.sqrt(i / 40); ctx.fillStyle = i % 3 ? '#c8ccd8' : '#f0f2f8'; ctx.beginPath(); ctx.arc(cx + Math.cos(a + t / 40) * r, cy + R * .1 + Math.sin(a + t / 40) * r * .8, R * .06, 0, 7); ctx.fill(); }
    eyes2(ctx, cx, cy, R); plate(ctx, cx, cy + R * .58, R, '禁水', '#2a5aa8'); },
  kokei(ctx, cx, cy, R, t) { ctx.fillStyle = lin(ctx, cx - R * .35, 0, cx + R * .35, 0, ['#c8c8d0', '#80808c']); rr(ctx, cx - R * .35, cy - R * .1, R * .7, R * .75, R * .08); ctx.fill(); ctx.fillStyle = '#f4f4f0'; ctx.beginPath(); ctx.ellipse(cx, cy - R * .1, R * .35, R * .1, 0, 0, 7); ctx.fill();
    for (let i = 0; i < 3; i++) { const h = R * (.35 + .12 * Math.sin(t / 3 + i * 2)); ctx.fillStyle = i === 1 ? 'rgba(120,170,255,.9)' : 'rgba(170,210,255,.7)'; ctx.beginPath(); ctx.moveTo(cx + (i - 1) * R * .15 - R * .1, cy - R * .12); ctx.quadraticCurveTo(cx + (i - 1) * R * .15, cy - R * .12 - h * 1.6, cx + (i - 1) * R * .15 + R * .1, cy - R * .12); ctx.fill(); }
    eyes2(ctx, cx, cy + R * .15, R); plate(ctx, cx, cy + R * .45, R, '1000', '#8a6a1a'); },
  kozanou(ctx, cx, cy, R, t) { ctx.fillStyle = lin(ctx, 0, cy - R * .5, 0, cy + R * .9, ['#f0d040', '#a88010']); rr(ctx, cx - R * .45, cy - R * .4, R * .9, R * 1.3, R * .2); ctx.fill();
    ctx.fillStyle = '#e8c838'; ctx.beginPath(); ctx.arc(cx, cy - R * .55, R * .28, 0, 7); ctx.fill(); eyes2(ctx, cx, cy - R * .55, R);
    ctx.save(); ctx.translate(cx + R * .55, cy); ctx.rotate(-.5 + Math.sin(t / 9) * .15); ctx.fillStyle = '#6a4a2a'; ctx.fillRect(-R * .03, -R * .7, R * .06, R * 1); ctx.fillStyle = '#d8dce8'; ctx.beginPath(); ctx.moveTo(-R * .3, -R * .7); ctx.quadraticCurveTo(0, -R * .85, R * .3, -R * .7); ctx.lineTo(0, -R * .62); ctx.fill(); ctx.restore();
    flicker(ctx, cx - R * .2, cy + R * .85, R, t); flicker(ctx, cx + R * .2, cy + R * .85, R, t + 5); plate(ctx, cx, cy + R * .25, R, '第2類', '#8a6a1a'); },
  mizubi(ctx, cx, cy, R, t) { goo(ctx, cx, cy + R * .2, R * .62, '#7a9ab8'); eyes2(ctx, cx, cy + R * .1, R); for (let i = 0; i < 8; i++) { ctx.fillStyle = '#e0e4ec'; ctx.beginPath(); ctx.arc(cx + Math.sin(i * 2.3) * R * .35, cy + R * .3 + Math.cos(i * 1.7) * R * .2, R * .04, 0, 7); ctx.fill(); }
    if (Math.sin(t / 4) > .3) { ctx.fillStyle = '#ffd040'; for (let i = 0; i < 5; i++) { const a = i * 1.26 + t / 5; ctx.fillRect(cx + Math.cos(a) * R * .55, cy + Math.sin(a) * R * .3, R * .04, R * .04); } } plate(ctx, cx, cy + R * .62, R, '第3類', '#2a5aa8'); },
  toyutsuke(ctx, cx, cy, R, t) { ctx.fillStyle = 'rgba(220,200,140,.5)'; rr(ctx, cx - R * .45, cy - R * .2, R * .9, R * .95, R * .12); ctx.fill();
    ctx.fillStyle = lin(ctx, cx - R * .3, 0, cx + R * .3, 0, ['#f0f2f6', '#a8acb8']); ctx.beginPath(); ctx.moveTo(cx - R * .3, cy + R * .6); ctx.quadraticCurveTo(cx - R * .35, cy - R * .45, cx, cy - R * .5); ctx.quadraticCurveTo(cx + R * .35, cy - R * .45, cx + R * .3, cy + R * .6); ctx.fill();
    eyes2(ctx, cx, cy - R * .1, R); plate(ctx, cx, cy + R * .4, R, '10', '#2a5aa8'); },
  kirin(ctx, cx, cy, R, t) { wasureBody(ctx, cx, cy, R, t, '#f4eec8'); for (let i = 0; i < 4; i++) { const p = ((t / 2 + i * 12) % 48) / 48; ctx.fillStyle = `rgba(240,240,240,${.6 * (1 - p)})`; ctx.beginPath(); ctx.arc(cx + (i - 1.5) * R * .2, cy - R * .6 - p * R * .5, R * (.07 + p * .12), 0, 7); ctx.fill(); }
    plate(ctx, cx, cy + R * .4, R, '20', '#2a5aa8'); },
  carbide(ctx, cx, cy, R, t) { ctx.fillStyle = lin(ctx, cx - R * .45, 0, cx + R * .45, 0, ['#a8a8a8', '#6a6a70']); ctx.beginPath(); ctx.arc(cx, cy + R * .1, R * .48, 0, 7); ctx.fill();
    ctx.strokeStyle = '#4a4a4a'; ctx.lineWidth = R * .04; ctx.beginPath(); ctx.moveTo(cx - R * .2, cy - R * .32); ctx.quadraticCurveTo(cx - R * .4, cy - R * .7, cx - R * .25, cy - R * .85); ctx.stroke();
    for (let i = 0; i < 4; i++) { const p = ((t / 2 + i * 12) % 48) / 48; ctx.fillStyle = `rgba(200,230,255,${.7 * (1 - p)})`; ctx.beginPath(); ctx.arc(cx + R * .3 + i * R * .05, cy - R * .3 - p * R * .5, R * (.05 + p * .1), 0, 7); ctx.fill(); }
    eyes2(ctx, cx, cy, R); plate(ctx, cx, cy + R * .42, R, '禁水', '#2a5aa8'); },
  numaou(ctx, cx, cy, R, t) { ctx.fillStyle = lin(ctx, 0, cy - R * .5, 0, cy + R * .9, ['#c8d0dc', '#5a6a80']); ctx.beginPath(); ctx.ellipse(cx, cy + R * .3, R * .6, R * .55, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(cx, cy - R * .35, R * .32, R * .28, 0, 0, 7); ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.lineWidth = R * .02; for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.arc(cx + (i - 2.5) * R * .18, cy + R * .3, R * .1, 3.4, 6); ctx.stroke(); }
    eyes2(ctx, cx, cy - R * .38, R); flicker(ctx, cx - R * .5, cy + R * .1, R, t); flicker(ctx, cx + R * .5, cy + R * .2, R, t + 6); plate(ctx, cx, cy + R * .55, R, '第3類', '#2a5aa8'); },
  jibunmoe(ctx, cx, cy, R, t) { ctx.fillStyle = lin(ctx, cx - R * .35, 0, cx + R * .35, 0, ['#c8a070', '#8a6a40']); rr(ctx, cx - R * .35, cy - R * .25, R * .7, R * .9, R * .08); ctx.fill(); ctx.beginPath(); ctx.arc(cx, cy - R * .45, R * .22, 0, 7); ctx.fill();
    ctx.fillStyle = '#2a1a10'; rr(ctx, cx - R * .15, cy, R * .3, R * .3, R * .04); ctx.fill(); flicker(ctx, cx, cy + R * .27, R * 1.2, t);
    ctx.strokeStyle = '#6a4a2a'; ctx.lineWidth = R * .05; [-1, 1].forEach(k => { ctx.beginPath(); ctx.moveTo(cx + k * R * .35, cy - R * .1); ctx.lineTo(cx + k * R * .6, cy + R * .2 + Math.sin(t / 6 + k) * R * .1); ctx.stroke(); });
    eyes2(ctx, cx, cy - R * .47, R); plate(ctx, cx, cy + R * .52, R, '第5類', '#a83a2a'); },
  peroxa(ctx, cx, cy, R, t) { ctx.fillStyle = 'rgba(210,230,240,.55)'; rr(ctx, cx - R * .35, cy - R * .3, R * .7, R * 1, R * .15); ctx.fill(); ctx.fillStyle = '#8a6a3a'; rr(ctx, cx - R * .15, cy - R * .5, R * .3, R * .2, R * .03); ctx.fill();
    ctx.fillStyle = '#ffffff'; for (let i = 0; i < 18; i++) { ctx.beginPath(); ctx.arc(cx + Math.sin(i * 2.4) * R * .25, cy + R * .3 + Math.cos(i * 1.9) * R * .3, R * .045, 0, 7); ctx.fill(); }
    for (let i = 0; i < 3; i++) { const p = ((t / 2 + i * 16) % 48) / 48; ctx.fillStyle = `rgba(230,230,230,${.6 * (1 - p)})`; ctx.beginPath(); ctx.arc(cx + R * .1, cy - R * .55 - p * R * .5, R * (.05 + p * .1), 0, 7); ctx.fill(); }
    eyes2(ctx, cx, cy - R * .05, R); plate(ctx, cx, cy + R * .58, R, '第5類', '#a83a2a'); },
  nitrowata(ctx, cx, cy, R, t) { for (let i = 0; i < 12; i++) { const a = i * .52 + t / 40; ctx.fillStyle = i % 2 ? '#ffffff' : '#eeeeea'; ctx.beginPath(); ctx.arc(cx + Math.cos(a) * R * .32, cy + Math.sin(a) * R * .36, R * .22, 0, 7); ctx.fill(); }
    ctx.fillStyle = 'rgba(140,90,40,.6)'; ctx.beginPath(); ctx.arc(cx + R * .3, cy - R * .25, R * .1, 0, 7); ctx.fill(); eyes2(ctx, cx, cy - R * .05, R); plate(ctx, cx, cy + R * .5, R, '第5類', '#a83a2a'); },
  picrin(ctx, cx, cy, R, t) { ctx.fillStyle = lin(ctx, cx - R * .3, 0, cx + R * .3, 0, ['#e8d040', '#b89a10']); rr(ctx, cx - R * .3, cy - R * .25, R * .6, R * .9, R * .08); ctx.fill(); ctx.beginPath(); ctx.arc(cx, cy - R * .45, R * .2, 0, 7); ctx.fill();
    ctx.save(); ctx.translate(cx - R * .5, cy + R * .1); ctx.fillStyle = '#f0dc50'; ctx.beginPath(); ctx.moveTo(0, -R * .35); ctx.lineTo(R * .22, -R * .2); ctx.lineTo(R * .22, R * .2); ctx.lineTo(0, R * .38); ctx.lineTo(-R * .22, R * .2); ctx.lineTo(-R * .22, -R * .2); ctx.fill(); ctx.restore();
    spear(ctx, cx + R * .5, cy, R, t); eyes2(ctx, cx, cy - R * .47, R); plate(ctx, cx, cy + R * .45, R, '第5類', '#a83a2a'); },
  kobocho(ctx, cx, cy, R, t) { ctx.fillStyle = lin(ctx, 0, cy - R * .5, 0, cy + R * .9, ['#d8a870', '#7a5a30']); rr(ctx, cx - R * .45, cy - R * .4, R * .9, R * 1.25, R * .12); ctx.fill(); ctx.beginPath(); ctx.arc(cx, cy - R * .58, R * .25, 0, 7); ctx.fill();
    ctx.strokeStyle = '#5a3a1a'; ctx.lineWidth = R * .06; for (let k = 0; k < 4; k++) { const a = -2.6 + k * .6 + Math.sin(t / 8 + k) * .15; ctx.beginPath(); ctx.moveTo(cx + (k < 2 ? -1 : 1) * R * .4, cy - R * .1); ctx.lineTo(cx + Math.cos(a) * R * .85 * (k < 2 ? 1 : -1), cy + Math.sin(a) * R * .6); ctx.stroke(); }
    ctx.fillStyle = '#4a2a10'; rr(ctx, cx - R * .2, cy, R * .4, R * .35, R * .05); ctx.fill(); flicker(ctx, cx, cy + R * .32, R * 1.4, t);
    eyes2(ctx, cx, cy - R * .6, R); plate(ctx, cx, cy + R * .55, R, '第5類', '#a83a2a'); },
  moyasase(ctx, cx, cy, R, t) { ctx.fillStyle = 'rgba(190,230,220,.75)'; ctx.beginPath(); ctx.moveTo(cx - R * .5, cy + R * .7); ctx.quadraticCurveTo(cx - R * .55, cy - R * .1, cx - R * .1 + Math.sin(t / 10) * R * .05, cy - R * .5); ctx.quadraticCurveTo(cx + R * .25, cy - R * .75, cx + R * .35, cy - R * .4); ctx.quadraticCurveTo(cx + R * .2, cy, cx + R * .5, cy + R * .7); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.beginPath(); ctx.ellipse(cx - R * .2, cy - R * .1, R * .06, R * .2, .3, 0, 7); ctx.fill(); eyes2(ctx, cx + R * .1, cy - R * .45, R * .8);
    for (let i = 0; i < 3; i++) { const p = ((t / 2 + i * 16) % 48) / 48; ctx.fillStyle = `rgba(240,240,240,${.6 * (1 - p)})`; ctx.beginPath(); ctx.arc(cx + (i - 1) * R * .3, cy + R * .7 - p * R * .3, R * (.04 + p * .08), 0, 7); ctx.fill(); }
    plate(ctx, cx, cy + R * .45, R, '第6類', '#2a8a7a'); },
  oxybottle(ctx, cx, cy, R, t) { ctx.fillStyle = 'rgba(210,235,245,.6)'; rr(ctx, cx - R * .32, cy - R * .25, R * .64, R * .95, R * .14); ctx.fill(); ctx.fillStyle = '#c0c4cc'; rr(ctx, cx - R * .13, cy - R * .45, R * .26, R * .22, R * .03); ctx.fill(); ctx.fillStyle = '#333'; ctx.beginPath(); ctx.arc(cx, cy - R * .35, R * .03, 0, 7); ctx.fill();
    bubbles(ctx, cx, cy + R * .4, R * 1.1, t, 'rgba(255,255,255,.9)'); eyes2(ctx, cx, cy + R * .05, R); plate(ctx, cx, cy + R * .5, R, '300', '#2a8a7a'); },
  kasshoku(ctx, cx, cy, R, t) { ctx.fillStyle = lin(ctx, cx - R * .3, 0, cx + R * .3, 0, ['#c8ccd4', '#7a808c']); rr(ctx, cx - R * .3, cy - R * .25, R * .6, R * .9, R * .08); ctx.fill(); ctx.beginPath(); ctx.arc(cx, cy - R * .45, R * .2, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(140,80,30,.85)'; rr(ctx, cx - R * .72, cy - R * .2, R * .3, R * .6, R * .1); ctx.fill(); ctx.fillStyle = 'rgba(180,90,40,.5)'; for (let i = 0; i < 3; i++) { const p = ((t / 2 + i * 16) % 48) / 48; ctx.globalAlpha = 1 - p; ctx.beginPath(); ctx.arc(cx - R * .57, cy - R * .3 - p * R * .4, R * (.05 + p * .08), 0, 7); ctx.fill(); } ctx.globalAlpha = 1;
    ctx.save(); ctx.translate(cx + R * .5, cy); ctx.rotate(.2); ctx.fillStyle = 'rgba(200,240,240,.8)'; ctx.fillRect(-R * .04, -R * .8, R * .08, R * .9); ctx.restore(); eyes2(ctx, cx, cy - R * .47, R); plate(ctx, cx, cy + R * .4, R, '第6類', '#2a8a7a'); },
  harokan(ctx, cx, cy, R, t) { for (let i = 0; i < 10; i++) { const a = i * .63 + t / 30; ctx.fillStyle = `rgba(230,220,130,${.35 + .15 * (i % 2)})`; ctx.beginPath(); ctx.arc(cx + Math.cos(a) * R * .3, cy + R * .1 + Math.sin(a) * R * .25, R * .28, 0, 7); ctx.fill(); }
    eyes2(ctx, cx, cy, R); plate(ctx, cx, cy + R * .55, R, '第6類', '#2a8a7a'); },
  sannojo(ctx, cx, cy, R, t) { ctx.fillStyle = 'rgba(180,230,225,.8)'; ctx.beginPath(); ctx.moveTo(cx - R * .55, cy + R * .85); ctx.quadraticCurveTo(cx - R * .4, cy - R * .1, cx - R * .2, cy - R * .35); ctx.lineTo(cx + R * .2, cy - R * .35); ctx.quadraticCurveTo(cx + R * .4, cy - R * .1, cx + R * .55, cy + R * .85); ctx.fill();
    ctx.beginPath(); ctx.arc(cx, cy - R * .55, R * .22, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(220,250,250,.9)'; ctx.beginPath(); ctx.moveTo(cx - R * .22, cy - R * .72); for (let i = 0; i < 5; i++) ctx.lineTo(cx - R * .22 + i * R * .11, cy - R * (i % 2 ? .72 : .92)); ctx.lineTo(cx + R * .22, cy - R * .72); ctx.fill();
    for (let i = 0; i < 4; i++) { const p = ((t / 2 + i * 12) % 48) / 48; ctx.fillStyle = `rgba(170,230,220,${1 - p})`; ctx.beginPath(); ctx.arc(cx + (i - 1.5) * R * .25, cy + R * .85 + p * R * .1, R * .03, 0, 7); ctx.fill(); }
    eyes2(ctx, cx, cy - R * .55, R * .9); plate(ctx, cx, cy + R * .3, R, '第6類', '#2a8a7a'); },
  // __ENEMY_END__
};
function mist(ctx, cx, cy, R, t) { for (let i = 0; i < 6; i++) { const p = ((t / 3 + i * 8) % 48) / 48; ctx.fillStyle = `rgba(250,230,120,${.35 * (1 - p)})`; ctx.beginPath(); ctx.arc(cx + Math.sin(i * 2.4) * R * .7, cy - R * .2 - p * R * .6, R * (.12 + p * .2), 0, 7); ctx.fill(); } }
function spearShape(ctx, R, head = '#e8e8f0') { ctx.fillStyle = '#8a6a3a'; ctx.fillRect(-R * .025, -R * .9, R * .05, R * 1.3); ctx.fillStyle = head; ctx.beginPath(); ctx.moveTo(0, -R * 1.15); ctx.lineTo(R * .07, -R * .88); ctx.lineTo(-R * .07, -R * .88); ctx.fill(); ctx.fillStyle = 'rgba(250,230,120,.7)'; ctx.beginPath(); ctx.arc(0, -R * 1.18, R * .05, 0, 7); ctx.fill(); }
function spear(ctx, x, y, R, t) { ctx.save(); ctx.translate(x, y + R * .2); ctx.rotate(.15 + Math.sin(t / 8) * .1); spearShape(ctx, R); ctx.restore(); }
function plate(ctx, x, y, R, n, col) { ctx.fillStyle = col; rr(ctx, x - R * .2, y - R * .08, R * .4, R * .16, R * .04); ctx.fill(); ctx.fillStyle = '#fff'; ctx.font = `bold ${R * .12}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(n, x, y + R * .005); }
function axe(ctx, x, y, R, t, hot) { ctx.save(); ctx.translate(x, y + R * .2); ctx.rotate(.2 + Math.sin(t / 9) * .12); ctx.fillStyle = '#6a4a2a'; ctx.fillRect(-R * .03, -R * .85, R * .06, R * 1.15); ctx.fillStyle = hot ? `rgb(${200 + 40 * Math.sin(t / 6)},90,50)` : '#b8b8c8'; ctx.beginPath(); ctx.moveTo(R * .03, -R * .85); ctx.quadraticCurveTo(R * .32, -R * .78, R * .28, -R * .5); ctx.lineTo(R * .03, -R * .58); ctx.fill(); ctx.restore(); }
function bow(ctx, x, y, R, t) { ctx.save(); ctx.translate(x, y + R * .05); const d = Math.sin(t / 8) * R * .05; ctx.strokeStyle = '#7a5a2a'; ctx.lineWidth = R * .05; ctx.beginPath(); ctx.arc(R * .2, 0, R * .45, 2.3, 3.98); ctx.stroke(); ctx.strokeStyle = '#3a8a2a'; ctx.lineWidth = R * .02; ctx.beginPath(); ctx.moveTo(R * .2 + Math.cos(2.3) * R * .45, Math.sin(2.3) * R * .45); ctx.lineTo(-R * .02 - d, 0); ctx.lineTo(R * .2 + Math.cos(3.98) * R * .45, Math.sin(3.98) * R * .45); ctx.stroke(); ctx.fillStyle = '#4aa83a'; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.ellipse(-R * .2, -R * .3 + i * R * .3, R * .05, R * .03, .5, 0, 7); ctx.fill(); } ctx.restore(); }
function wasureBody(ctx, cx, cy, R, t, col) { const b = Math.sin(t / 12) * R * .05; ctx.fillStyle = col; ctx.globalAlpha = .9; ctx.beginPath(); ctx.moveTo(cx - R * .45, cy + R * .75); ctx.quadraticCurveTo(cx - R * .55, cy - R * .45 + b, cx, cy - R * .6 + b); ctx.quadraticCurveTo(cx + R * .55, cy - R * .45 + b, cx + R * .45, cy + R * .75); for (let i = 0; i < 5; i++) ctx.lineTo(cx + R * (.36 - i * .18), cy + R * (i % 2 ? .88 : .72)); ctx.fill(); ctx.globalAlpha = 1; ctx.fillStyle = '#2a2a3a'; [-1, 1].forEach(k => { ctx.beginPath(); ctx.ellipse(cx + k * R * .15, cy - R * .25 + b, R * .07, R * .05, 0, 0, 7); ctx.fill(); }); }
function enjouBody(ctx, cx, cy, R, t, [c1, c2]) {
  for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI + Math.PI, h = R * (.35 + .12 * Math.sin(t / 5 + i * 1.3)); ctx.fillStyle = i % 2 ? c1 : c2; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * R * .55, cy - R * .1); ctx.quadraticCurveTo(cx + Math.cos(a) * R * .6, cy - R * .1 - h * 1.6, cx + Math.cos(a) * R * .5 + R * .1, cy - R * .1); ctx.fill(); }
  ctx.fillStyle = lin(ctx, 0, cy - R * .5, 0, cy + R * .9, [c1, c2]); ctx.beginPath(); ctx.moveTo(cx - R * .55, cy + R * .9); ctx.quadraticCurveTo(cx - R * .6, cy - R * .3, cx, cy - R * .5); ctx.quadraticCurveTo(cx + R * .6, cy - R * .3, cx + R * .55, cy + R * .9); ctx.fill();
  ctx.fillStyle = '#ffd820'; ctx.beginPath(); ctx.moveTo(cx - R * .3, cy - R * .6); for (let i = 0; i < 5; i++) ctx.lineTo(cx - R * .3 + i * R * .15, cy - R * (.95 - (i % 2) * .2)); ctx.lineTo(cx + R * .3, cy - R * .6); ctx.fill();
  ctx.fillStyle = '#fff8c0'; [-1, 1].forEach(k => { ctx.beginPath(); ctx.ellipse(cx + k * R * .15, cy - R * .3, R * .07, R * .04, k * -.3, 0, 7); ctx.fill(); });
  ctx.fillStyle = '#3a0a0a'; ctx.beginPath(); ctx.ellipse(cx, cy - R * .08, R * .2, R * .08, 0, 0, Math.PI); ctx.fill(); }
function crystals(ctx, cx, cy, R, [c1, c2], n) { for (let i = 0; i < n; i++) { const x = cx + (i - (n - 1) / 2) * R * .22, h = R * (.5 + .35 * Math.sin(i * 2.3 + 1)), w = R * .16; ctx.fillStyle = lin(ctx, x - w, 0, x + w, 0, [c1, c2]); ctx.beginPath(); ctx.moveTo(x - w, cy + R * .45); ctx.lineTo(x - w, cy + R * .45 - h); ctx.lineTo(x, cy + R * .45 - h - R * .18); ctx.lineTo(x + w, cy + R * .45 - h); ctx.lineTo(x + w, cy + R * .45); ctx.fill(); ctx.strokeStyle = 'rgba(90,110,150,.5)'; ctx.lineWidth = R * .015; ctx.stroke(); } }
function bubbles(ctx, cx, cy, R, t, col) { ctx.fillStyle = col; for (let i = 0; i < 6; i++) { const p = ((t / 2 + i * 8) % 48) / 48; ctx.globalAlpha = 1 - p; ctx.beginPath(); ctx.arc(cx + Math.sin(i * 2.7) * R * .45, cy - p * R * .6, R * .04, 0, 7); ctx.fill(); } ctx.globalAlpha = 1; }
function eyes2(ctx, cx, cy, R) { ctx.fillStyle = '#fff'; [-1, 1].forEach(k => { ctx.beginPath(); ctx.arc(cx + k * R * .13, cy, R * .07, 0, 7); ctx.fill(); }); ctx.fillStyle = '#222'; [-1, 1].forEach(k => { ctx.beginPath(); ctx.arc(cx + k * R * .13, cy + R * .015, R * .035, 0, 7); ctx.fill(); }); }
function flicker(ctx, x, y, R, t) { const h = R * (.12 + .06 * Math.sin(t / 3)); ctx.fillStyle = 'rgba(255,140,40,.85)'; ctx.beginPath(); ctx.moveTo(x - R * .06, y); ctx.quadraticCurveTo(x, y - h * 2, x + R * .06, y); ctx.fill(); }
function alcBody(ctx, cx, cy, R, t, nC) {
  const b = Math.sin(t / 12) * R * .04;
  ctx.fillStyle = 'rgba(205,235,255,.82)'; ctx.beginPath(); ctx.moveTo(cx - R * .4, cy + R * .8); ctx.quadraticCurveTo(cx - R * .5, cy - R * .45 + b, cx, cy - R * .5 + b); ctx.quadraticCurveTo(cx + R * .5, cy - R * .45 + b, cx + R * .4, cy + R * .8); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.beginPath(); ctx.ellipse(cx - R * .2, cy - R * .2 + b, R * .07, R * .16, -.3, 0, 7); ctx.fill();
  ctx.fillStyle = '#2a4a8a'; [-1, 1].forEach(k => { ctx.beginPath(); ctx.arc(cx + k * R * .13, cy - R * .12 + b, R * .045, 0, 7); ctx.fill(); });
  for (let i = 0; i < nC; i++) { const x = cx + (i - (nC - 1) / 2) * R * .22, y = cy - R * .68 + b; ctx.fillStyle = '#333'; ctx.beginPath(); ctx.arc(x, y, R * .08, 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.font = `bold ${R * .09}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('C', x, y); }
}
function alcStaff(ctx, x, y, R, t, gem) { ctx.save(); ctx.translate(x, y + R * .2); ctx.rotate(.15); ctx.fillStyle = '#8a6a3a'; ctx.fillRect(-R * .025, -R * .9, R * .05, R * 1.2); ctx.fillStyle = gem; ctx.globalAlpha = .7 + .3 * Math.sin(t / 6); ctx.beginPath(); ctx.arc(0, -R * .95, R * .09, 0, 7); ctx.fill(); ctx.restore(); }
function alcPlate(ctx, x, y, R, n) { ctx.fillStyle = 'rgba(90,130,190,.9)'; rr(ctx, x - R * .17, y - R * .08, R * .34, R * .16, R * .04); ctx.fill(); ctx.fillStyle = '#fff'; ctx.font = `bold ${R * .12}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(n, x, y + R * .005); }
function hslToHex(h, s, l) { const a = s * Math.min(l, 1 - l); const f = n => { const k = (n + h / 30) % 12; const c = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); return Math.round(255 * c).toString(16).padStart(2, '0'); }; return `#${f(0)}${f(8)}${f(4)}`; }

export function drawEnemyHQ(ctx, id, cx, cy, R, t, fallback) { _tagPlaced = []; try { return drawEnemyHQ0(ctx, id, cx, cy, R, t, fallback); } finally { _tagPlaced = null; } }
function drawEnemyHQ0(ctx, id, cx, cy, R, t, fallback) {
  const im = Assets.enemies[id];
  if (im) { const s = (R * 2.2) / Math.max(im.width, im.height); const bob = Math.sin(t / 20) * R * .03; ctx.drawImage(im, cx - im.width * s / 2, cy + R * .95 - im.height * s + bob, im.width * s, im.height * s); return; }
  if (ENEMY_HQ[id]) return ENEMY_HQ[id](ctx, cx, cy, R, t);
  if (fallback) fallback(ctx, id, cx, cy, R, t);
}

// 戦闘背景（画像がなければ奥行きのある絵をコードで描く）
export function drawBattleBg(ctx, W, H, kind = 'grass', t = 0) {
  const im = Assets.bg['bg_battle_' + kind];
  if (im) { const s = Math.max(W / im.width, H / im.height); ctx.drawImage(im, (W - im.width * s) / 2, (H - im.height * s) / 2, im.width * s, im.height * s); return; }
  const sky = lin(ctx, 0, 0, 0, H * .55, kind === 'town' ? ['#6a8fc8', '#c8d8ee'] : ['#4f86d8', '#bfe0ff']); ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(255,255,255,.8)'; [[.2, .15], [.7, .1], [.5, .22]].forEach(([x, y], i) => { const xx = ((x * W + t * .2 * (i + 1)) % (W * 1.3)) - W * .15; ctx.beginPath(); ctx.ellipse(xx, y * H, W * .1, H * .04, 0, 0, 7); ctx.ellipse(xx + W * .06, y * H - H * .02, W * .07, H * .035, 0, 0, 7); ctx.fill(); });
  if (kind === 'pass') { kind = 'grass'; }
  if (kind === 'fort') { // 砦の中：石の壁とたいまつ
    ctx.fillStyle = lin(ctx, 0, 0, 0, H * .6, ['#1a1820', '#3a3640']); ctx.fillRect(0, 0, W, H * .6);
    for (let r = 0; r < 7; r++) for (let k = 0; k < 7; k++) { const bw = W / 6, bh = H * .08, x = k * bw - (r % 2) * bw / 2, y = r * bh; ctx.fillStyle = `hsl(260,6%,${22 + ((r * 3 + k * 5) % 4) * 3}%)`; ctx.fillRect(x + 2, y + 2, bw - 4, bh - 4); }
    [.18, .82].forEach(px => { const fx = W * px, fy = H * .28, fl = Math.sin(t / 5 + px * 9) * H * .006; const gl = ctx.createRadialGradient(fx, fy, 2, fx, fy, W * .2); gl.addColorStop(0, 'rgba(255,170,60,.55)'); gl.addColorStop(1, 'rgba(255,170,60,0)'); ctx.fillStyle = gl; ctx.fillRect(fx - W * .2, fy - W * .2, W * .4, W * .4);
      ctx.fillStyle = '#4a3a2a'; ctx.fillRect(fx - W * .01, fy, W * .02, H * .06); ctx.fillStyle = '#ffb040'; ctx.beginPath(); ctx.ellipse(fx, fy - H * .015 + fl, W * .018, H * .03, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#fff2b0'; ctx.beginPath(); ctx.ellipse(fx, fy - H * .008 + fl, W * .008, H * .015, 0, 0, 7); ctx.fill(); });
    ctx.fillStyle = lin(ctx, 0, H * .55, 0, H, ['#4a4650', '#24222a']); ctx.fillRect(0, H * .55, W, H * .45);
    ctx.strokeStyle = 'rgba(0,0,0,.25)'; for (let i = 0; i < 9; i++) { ctx.beginPath(); ctx.moveTo(W / 2, H * .55); ctx.lineTo(W * (i / 8) * 2 - W * .5, H); ctx.stroke(); }
    const sh2 = ctx.createRadialGradient(W / 2, H * .82, 2, W / 2, H * .82, W * .32); sh2.addColorStop(0, 'rgba(0,0,0,.4)'); sh2.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = sh2; ctx.fillRect(0, H * .6, W, H * .4); return;
  }
  if (kind === 'town') {
    for (let i = 0; i < 5; i++) { const x = i * W * .22 - W * .05, h = H * (.18 + (i % 2) * .06); ctx.fillStyle = lin(ctx, 0, H * .55 - h, 0, H * .55, ['#d8c8a8', '#a89070']); ctx.fillRect(x, H * .55 - h, W * .2, h); ctx.fillStyle = '#a5402a'; ctx.beginPath(); ctx.moveTo(x - W * .01, H * .55 - h); ctx.lineTo(x + W * .1, H * .55 - h - H * .07); ctx.lineTo(x + W * .21, H * .55 - h); ctx.fill(); }
    ctx.fillStyle = lin(ctx, 0, H * .55, 0, H, ['#9a9080', '#5a5248']); ctx.fillRect(0, H * .55, W, H * .45);
    ctx.strokeStyle = 'rgba(0,0,0,.15)'; for (let i = 0; i < 9; i++) { ctx.beginPath(); ctx.moveTo(W / 2, H * .55); ctx.lineTo(W * (i / 8) * 2 - W * .5, H); ctx.stroke(); }
  } else {
    ctx.fillStyle = lin(ctx, 0, H * .38, 0, H * .58, ['#6a9a6a', '#4a7a4a']); ctx.beginPath(); ctx.moveTo(0, H * .52); ctx.quadraticCurveTo(W * .25, H * .36, W * .5, H * .48); ctx.quadraticCurveTo(W * .75, H * .38, W, H * .5); ctx.lineTo(W, H * .6); ctx.lineTo(0, H * .6); ctx.fill();
    ctx.fillStyle = lin(ctx, 0, H * .52, 0, H, ['#6fbf5a', '#2f7a2a']); ctx.fillRect(0, H * .55, W, H * .45);
  }
  const sh = ctx.createRadialGradient(W / 2, H * .82, 2, W / 2, H * .82, W * .32); sh.addColorStop(0, 'rgba(0,0,0,.35)'); sh.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = sh; ctx.fillRect(0, H * .6, W, H * .4);
}

// ---- ドット絵化：描いた絵（画像を含む）を細かい点に置き換え、全員の絵柄をそろえる ----
export const STYLE = { dot: false, soft: true };
const _work = document.createElement('canvas');
export function pixelate(src, pw, ph, { levels = 10, outline = true, cut = 110 } = {}) {
  _work.width = pw; _work.height = ph; const w = _work.getContext('2d', { willReadFrequently: true });
  w.clearRect(0, 0, pw, ph); w.imageSmoothingEnabled = true; w.imageSmoothingQuality = 'high'; w.drawImage(src, 0, 0, pw, ph);
  const img = w.getImageData(0, 0, pw, ph), d = img.data, step = 255 / (levels - 1);
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < cut) { d[i + 3] = 0; continue; }
    const a = d[i + 3] / 255; d[i + 3] = 255;
    for (let c = 0; c < 3; c++) d[i + c] = Math.round(Math.round(d[i + c] / a / step) * step);
  }
  if (outline) { // 透明の点のうち、絵に接する点を濃い縁取りにする
    const o = new Uint8ClampedArray(d);
    for (let y = 0; y < ph; y++) for (let x = 0; x < pw; x++) {
      const i = (y * pw + x) * 4; if (d[i + 3]) continue;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= pw || ny >= ph) continue; const j = (ny * pw + nx) * 4;
        if (d[j + 3]) { o[i] = d[j] * .3; o[i + 1] = d[j + 1] * .3; o[i + 2] = d[j + 2] * .35; o[i + 3] = 255; break; }
      }
    }
    img.data.set(o);
  }
  const out = document.createElement('canvas'); out.width = pw; out.height = ph; out.getContext('2d').putImageData(img, 0, 0); return out;
}
// 人物のドット絵（幅40×高さ60点）
export function characterDot(look, dir = 'down', pw = 40, ph = 60, fr = 0) {
  const big = document.createElement('canvas'); big.width = 256; big.height = 384;
  // リアルな頭身の画像はドットにすると潰れるため、ドット絵ではドット用に描いた絵（assets/dots/）がなければ仮の絵を使う
  drawCharacter(big.getContext('2d'), 256, 384, look, dir, false, fr);
  return pixelate(big, pw, ph, { levels: 9 });
}
// 魔物のドット絵（毎フレーム、小さく描いてから拡大）
const _big = document.createElement('canvas');
export function drawEnemyDot(ctx, id, cx, cy, R, t, fallback, res = 110) {
  const S = Math.ceil(R * 2.6); _big.width = _big.height = 360; const b = _big.getContext('2d'); b.clearRect(0, 0, 360, 360);
  drawEnemyHQ(b, id, 180, 190, 125, t, fallback);
  // 仕上げ：上からやわらかい光、下にかげ（体の形にだけ重ねる）
  b.save(); b.globalCompositeOperation = 'source-atop'; const sh = b.createLinearGradient(0, 40, 0, S - 30); sh.addColorStop(0, 'rgba(255,255,240,.22)'); sh.addColorStop(.45, 'rgba(255,255,255,0)'); sh.addColorStop(.78, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(20,10,40,.22)'); b.fillStyle = sh; b.fillRect(0, 0, S, S); b.restore();
  const cut = { hibana: 30, kemurin: 175, wisp: 190, steamdragon: 150 }[id] || 120;
  const px = pixelate(_big, res, res, { levels: 8, cut, outline: id !== 'hibana' && id !== 'wisp' });
  ctx.save(); ctx.imageSmoothingEnabled = false; ctx.drawImage(px, cx - S / 2, cy - S / 2 - R * .05, S, S); ctx.restore();
}
export function drawBattleBgDot(ctx, W, H, kind, t) {
  const pw = 160, ph = Math.round(160 * H / W);
  const bgc = document.createElement('canvas'); bgc.width = pw; bgc.height = ph; drawBattleBg(bgc.getContext('2d'), pw, ph, kind, t);
  const px = pixelate(bgc, pw, ph, { levels: 12, outline: false });
  ctx.save(); ctx.imageSmoothingEnabled = false; ctx.drawImage(px, 0, 0, W, H); ctx.restore();
}

// ---- なめらか版：点つぶしをせず、こげ茶の縁取りと足もとの影をつける ----
const _sw = document.createElement('canvas'), _sil = document.createElement('canvas');
export function outlined(src, w = 6, color = [90, 58, 42], cut = 150) {
  const W = src.width, H = src.height; _sil.width = W; _sil.height = H;
  const s = _sil.getContext('2d', { willReadFrequently: true }); s.clearRect(0, 0, W, H); s.drawImage(src, 0, 0);
  const img = s.getImageData(0, 0, W, H), d = img.data;
  for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < cut) d[i + 3] = 0; else { d[i] = color[0]; d[i + 1] = color[1]; d[i + 2] = color[2]; d[i + 3] = 255; } }
  s.putImageData(img, 0, 0);
  const out = document.createElement('canvas'); out.width = W; out.height = H; const o = out.getContext('2d');
  for (let a = 0; a < 16; a++) o.drawImage(_sil, Math.cos(a / 16 * 6.283) * w, Math.sin(a / 16 * 6.283) * w);
  o.drawImage(src, 0, 0); return out;
}
const _soft = document.createElement('canvas');
const _softCache = {}; // 敵ごとに、縁取りした絵を3フレームのあいだ使い回す（iPhoneでの負担を減らす）
// まものあて（シルエット当て）のヒント：その魔物の札の言葉
export function enemyKeywords(id, name = '') { const c = document.createElement('canvas'); c.width = c.height = 360; _tagLog = []; try { drawEnemySoft(c.getContext('2d'), id, 180, 180, 120, 10, null, false, true); } catch (e) { } const nm = name.replace(/[・（）()\s]/g, ''); const r = [...new Set(_tagLog)].filter(s => !/^[A-Za-z?？Zz!！。…]+$/.test(s) && !/^[^\u3040-\u30ff\u4e00-\u9fff0-9]$/.test(s) && !(s.length >= 2 && nm.includes(s.replace(/[・\s]/g, '')))); _tagLog = null; return id.startsWith('enjou') ? [] : r; }
// シルエット（黒くぬった姿）
export function drawEnemySilhouette(ctx, id, cx, cy, R) { const c = document.createElement('canvas'); c.width = ctx.canvas.width; c.height = ctx.canvas.height; const b = c.getContext('2d'); drawEnemySoft(b, id, cx, cy, R, 10, null, true); b.globalCompositeOperation = 'source-in'; b.fillStyle = '#1c1830'; b.fillRect(0, 0, c.width, c.height); ctx.drawImage(c, 0, 0); }
export function drawEnemySoft(ctx, id, cx, cy, R, t, fallback, small = false, fresh = false) {
  const S = 360, k0 = R * 2.6 / S, key = small ? id + '#s' : id, c = _softCache[key];
  if (!fresh && c && t >= c.t && t - c.t < 3) { ctx.save(); ctx.fillStyle = 'rgba(30,40,70,.22)'; ctx.beginPath(); ctx.ellipse(cx, cy + R * 1.08, R * .62, R * .11, 0, 0, 7); ctx.fill(); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(c.img, cx - S * k0 / 2, cy - S * k0 / 2 - R * .05, S * k0, S * k0); ctx.restore(); return; }
  _soft.width = _soft.height = S; const b = _soft.getContext('2d'); b.clearRect(0, 0, S, S);
  if (!b.__num) { // 鎧の数字（指定数量など）は大きく、縁取りして読みやすく
    const ft = b.fillText.bind(b); b.__num = true;
    b.fillText = function (txt, x, y, mw) {
      if (_noTag && !/^[0-9][0-9,]*$/.test(String(txt))) return; // 小さい仲間は数字だけ
      if (_tagLog && String(txt).trim()) _tagLog.push(String(txt).trim());
      if (/^[0-9][0-9,]*$/.test(String(txt))) { const f = this.font, m = f.match(/([0-9.]+)px/); if (m) { this.save(); this.font = f.replace(m[0], (parseFloat(m[0]) * 1.4).toFixed(1) + 'px'); this.lineJoin = 'round'; this.lineWidth = parseFloat(m[1]) * .32; this.strokeStyle = 'rgba(40,20,10,.95)'; this.strokeText(txt, x, y); this.fillStyle = '#fff'; ft(txt, x, y); this.restore(); return; } }
      return ft(txt, x, y, mw);
    };
  }
  _noTag = small; drawEnemyHQ(b, id, 180, 190, 125, t, fallback); _noTag = false;
  const k = R * 2.6 / S, cut = { hibana: 255, wisp: 255, kemurin: 200, steamdragon: 170 }[id] || 150;
  ctx.save(); ctx.fillStyle = 'rgba(30,40,70,.22)'; ctx.beginPath(); ctx.ellipse(cx, cy + R * 1.08, R * .62, R * .11, 0, 0, 7); ctx.fill(); ctx.restore();
  let img = cut >= 255 ? _soft : outlined(_soft, 8, [70, 44, 30], cut);
  if (img === _soft) { const cp = document.createElement('canvas'); cp.width = cp.height = S; cp.getContext('2d').drawImage(_soft, 0, 0); img = cp; }
  _softCache[key] = { t, img };
  ctx.save(); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(img, cx - S * k / 2, cy - S * k / 2 - R * .05, S * k, S * k); ctx.restore();
}
export function characterSoft(look, dir = 'down', fr = 0) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 384;
  const x = c.getContext('2d'); x.save(); x.translate(128, 384); x.scale(.83, .83); x.translate(-128, -384 + 6); drawCharacter(x, 256, 384, look, dir, false, fr); x.restore();
  return outlined(c, 7, [80, 52, 38], 140);
}

// ---- 魔物の描き直し案（見本）。ぷにっとした形・つや・縁取り・表情 ----
function cuteBody(ctx, cx, cy, R, base, w = 1, h = 1) {
  const rx = R * .95 * w, ry = R * .82 * h, by = cy + R * .18;
  ctx.save();
  ctx.beginPath(); ctx.moveTo(cx - rx, by + ry * .35);
  ctx.bezierCurveTo(cx - rx * 1.08, by - ry * .5, cx - rx * .55, by - ry * 1.18, cx, by - ry * 1.15);
  ctx.bezierCurveTo(cx + rx * .55, by - ry * 1.18, cx + rx * 1.08, by - ry * .5, cx + rx, by + ry * .35);
  ctx.bezierCurveTo(cx + rx * .9, by + ry * .78, cx - rx * .9, by + ry * .78, cx - rx, by + ry * .35); ctx.closePath();
  const g = ctx.createRadialGradient(cx - rx * .35, by - ry * .55, R * .05, cx, by, R * 1.25); g.addColorStop(0, shade(base, .5)); g.addColorStop(.5, base); g.addColorStop(1, shade(base, -.42));
  ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = R * .05; ctx.strokeStyle = shade(base, -.6); ctx.stroke();
  ctx.clip();
  ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.beginPath(); ctx.ellipse(cx + rx * .2, by + ry * .9, rx * 1.1, ry * .5, 0, 0, 7); ctx.fill(); // 照り返し
  ctx.restore();
  ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.beginPath(); ctx.ellipse(cx - rx * .48, by - ry * .62, rx * .16, ry * .1, -.6, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.beginPath(); ctx.arc(cx - rx * .25, by - ry * .78, R * .035, 0, 7); ctx.fill();
}
function cuteFace(ctx, cx, cy, R, mood = 'smile', look = 0) {
  eyes(ctx, cx, cy, R * .27, R * .13, look);
  ctx.fillStyle = 'rgba(255,110,130,.45)'; [-1, 1].forEach(s => { ctx.beginPath(); ctx.ellipse(cx + s * R * .48, cy + R * .2, R * .11, R * .06, 0, 0, 7); ctx.fill(); });
  ctx.strokeStyle = '#3a2228'; ctx.lineWidth = R * .04; ctx.lineCap = 'round'; ctx.beginPath();
  const my = cy + R * .24;
  if (mood === 'o') { ctx.fillStyle = '#5a2430'; ctx.ellipse(cx, my, R * .06, R * .08, 0, 0, 7); ctx.fill(); return; }
  if (mood === 'smug') { ctx.moveTo(cx - R * .1, my); ctx.quadraticCurveTo(cx + R * .02, my + R * .06, cx + R * .14, my - R * .05); ctx.stroke(); return; }
  ctx.moveTo(cx - R * .1, my - R * .02); ctx.quadraticCurveTo(cx - R * .05, my + R * .07, cx, my); ctx.quadraticCurveTo(cx + R * .05, my + R * .07, cx + R * .1, my - R * .02); ctx.stroke();
}

// 札（覚える数字や言葉を書く）と、大きな×
let _noTag = false, _tagLog = null, _tagPlaced = null; // 仲間として小さく出すときは札を描かない／まものあて用に札の言葉を集める
function tag(ctx, x, y, text, R, opt = {}) {
  if (_tagLog) _tagLog.push(text);
  if (_noTag) return;
  const fs = R * Math.max(opt.fs || .15, .2), w = Math.max(R * .3, ctx.measureText ? (ctx.font = `bold ${fs}px sans-serif`, ctx.measureText(text).width + R * .14) : R * .6), h = fs * 1.6;
  if (_tagPlaced) { // 札どうしが重ならないよう、空いている所へずらす（絵の外にははみ出さない）
    const CW = (ctx.canvas && ctx.canvas.width) || 360, CH = (ctx.canvas && ctx.canvas.height) || 360, cl = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
    const fit = (bx, by) => ({ x: cl(bx, w / 2 + 2, CW - w / 2 - 2), y: cl(by, h / 2 + 2, CH - h / 2 - 2) });
    const hit = b => _tagPlaced.some(o => Math.abs(b.x - o.x) < (w + o.w) / 2 + R * .02 && Math.abs(b.y - o.y) < (h + o.h) / 2 + R * .02);
    let b = fit(x, y);
    for (let k = 1; k <= 8 && hit(b); k++) { const c = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]].map(([dx, dy]) => fit(x + dx * w * .55 * k, y + dy * h * .6 * k)).find(c => !hit(c)); if (c) { b = c; break; } }
    x = b.x; y = b.y; _tagPlaced.push({ x, y, w, h });
  }
  ctx.save(); ctx.translate(x, y); ctx.rotate(opt.rot || 0); ctx.fillStyle = opt.bg || '#fffbea'; rr(ctx, -w / 2, -h / 2, w, h, R * .05); ctx.fill(); ctx.strokeStyle = opt.line || '#8a6a3a'; ctx.lineWidth = R * .022; ctx.stroke();
  ctx.fillStyle = opt.color || '#c33'; ctx.font = `bold ${fs}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, 0, fs * .06); ctx.restore();
}
function bigX(ctx, x, y, r, w) { ctx.save(); ctx.strokeStyle = '#d22'; ctx.lineWidth = w || r * .28; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x - r, y - r); ctx.lineTo(x + r, y + r); ctx.moveTo(x + r, y - r); ctx.lineTo(x - r, y + r); ctx.stroke(); ctx.restore(); }
function crate(ctx, x, y, w, h, R) { ctx.fillStyle = lin(ctx, x, y, x, y + h, ['#d8a868', '#9a6a34']); rr(ctx, x, y, w, h, R * .04); ctx.fill(); ctx.strokeStyle = '#6a4420'; ctx.lineWidth = R * .03; ctx.stroke(); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w, y + h); ctx.stroke(); }
function can(ctx, x, y, w, h, color, R) { ctx.fillStyle = lin(ctx, x, 0, x + w, 0, [shade(color, .3), color, shade(color, -.35)]); rr(ctx, x, y, w, h, R * .05); ctx.fill(); ctx.strokeStyle = shade(color, -.6); ctx.lineWidth = R * .025; ctx.stroke(); ctx.fillStyle = shade(color, -.5); ctx.fillRect(x + w * .6, y - h * .12, w * .25, h * .12); }

function flame(ctx, x, y, r, t, c0 = '#fff3a0', c1 = '#ff8a2a') { const f = Math.sin(t / 5 + x) * r * .08; const g = ctx.createRadialGradient(x, y + r * .2, r * .05, x, y, r); g.addColorStop(0, c0); g.addColorStop(1, c1); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x, y - r - f); ctx.quadraticCurveTo(x + r * .75, y - r * .1, x + r * .5, y + r * .45); ctx.quadraticCurveTo(x, y + r * .75, x - r * .5, y + r * .45); ctx.quadraticCurveTo(x - r * .75, y - r * .1, x, y - r - f); ctx.fill(); }
function txt(ctx, x, y, text, size, color = '#333') { ctx.fillStyle = color; ctx.font = `bold ${size}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, x, y); }

// 品名ごとの決まり：色・武器・鎧の数字・水に溶けるなら青いしずく
function weapon(ctx, x, y, R, kind, t) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(-.35 + Math.sin(t / 12) * .05); ctx.lineCap = 'round';
  const rod = (len, c = '#8a5a2a') => { ctx.strokeStyle = shade(c, -.5); ctx.lineWidth = R * .09; ctx.beginPath(); ctx.moveTo(0, R * .45); ctx.lineTo(0, -len); ctx.stroke(); ctx.strokeStyle = c; ctx.lineWidth = R * .055; ctx.stroke(); };
  const blade = (pts, c) => { ctx.fillStyle = c; ctx.beginPath(); pts.forEach(([a, b], i) => i ? ctx.lineTo(a * R, b * R) : ctx.moveTo(a * R, b * R)); ctx.closePath(); ctx.fill(); ctx.strokeStyle = shade(c, -.55); ctx.lineWidth = R * .025; ctx.stroke(); };
  if (kind === 'dagger') { rod(.05, '#4a2a5a'); ctx.fillStyle = '#d0a040'; ctx.fillRect(-R * .14, R * .02, R * .28, R * .06); blade([[-.06, 0], [.06, 0], [0, -.42]], '#b080e0'); }
  else if (kind === 'rapier') { rod(.05, '#6a2a1a'); ctx.strokeStyle = '#d0a040'; ctx.lineWidth = R * .03; ctx.beginPath(); ctx.arc(0, R * .05, R * .1, Math.PI, 0); ctx.stroke(); blade([[-.025, 0], [.025, 0], [0, -.85]], '#f0f0f8'); }
  else if (kind === 'staff') { rod(.6, '#c8b8e8'); ctx.fillStyle = 'rgba(180,230,255,.95)'; ctx.beginPath(); ctx.arc(0, -R * .68, R * .12, 0, 7); ctx.fill(); ctx.strokeStyle = '#5a8ab8'; ctx.lineWidth = R * .025; ctx.stroke(); }
  else if (kind === 'spear') { rod(.6); blade([[-.08, -.55], [.08, -.55], [0, -.82]], '#f0f0f8'); ctx.fillStyle = '#f2c43a'; ctx.fillRect(-R * .06, -R * .57, R * .12, R * .05); }
  else if (kind === 'axe') { rod(.6); blade([[0, -.6], [.32, -.72], [.36, -.45], [.32, -.2], [0, -.32]], '#d8dde2'); }
  else if (kind === 'hammer') { rod(.5); ctx.fillStyle = lin(ctx, 0, -R * .75, 0, -R * .45, ['#b8c0c8', '#6a727a']); rr(ctx, -R * .25, -R * .75, R * .5, R * .3, R * .05); ctx.fill(); ctx.strokeStyle = '#3a424a'; ctx.lineWidth = R * .03; ctx.stroke(); }
  else if (kind === 'bow') { ctx.strokeStyle = '#6a4a1a'; ctx.lineWidth = R * .06; ctx.beginPath(); ctx.arc(-R * .3, -R * .15, R * .55, -1.1, 1.1); ctx.stroke(); ctx.strokeStyle = '#eee'; ctx.lineWidth = R * .015; ctx.beginPath(); ctx.moveTo(-R * .3 + Math.cos(-1.1) * R * .55, -R * .15 + Math.sin(-1.1) * R * .55); ctx.lineTo(-R * .3 + Math.cos(1.1) * R * .55, -R * .15 + Math.sin(1.1) * R * .55); ctx.stroke(); }
  ctx.restore();
}
function drop(ctx, x, y, r) { ctx.fillStyle = lin(ctx, 0, y - r, 0, y + r, ['#9ad8ff', '#2a7ad8']); ctx.beginPath(); ctx.moveTo(x, y - r * 1.3); ctx.quadraticCurveTo(x + r, y, x, y + r * .8); ctx.quadraticCurveTo(x - r, y, x, y - r * 1.3); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = r * .2; ctx.stroke(); }
const HCOL = { toku: ['#7a4aa0', 'dagger'], s1: ['#e85040', 'rapier'], alc: ['#b8e0f8', 'staff'], s2: ['#f2c43a', 'spear'], s3: ['#a8703a', 'axe'], s4: ['#9098a2', 'hammer'], oil: ['#5ab04a', 'bow'] };
function hfolk(ctx, cx, cy, R, t, cls, num, o = {}) {
  const [c, w] = HCOL[cls], k = o.s || 1, bx = cx - R * .12, by = cy + R * .02;
  weapon(ctx, cx + R * .62, cy + R * .1, R * k, w, t);
  if (o.under) o.under();
  cuteBody(ctx, bx, by, R * .62 * k, c);
  cuteFace(ctx, bx, by - R * .06 * k, R * .62 * k, o.mood || 'smile');
  if (num && _tagLog) _tagLog.push(num);
  if (num) { const y = by + R * .36 * k; const pw = R * (.3 + num.length * .07); ctx.fillStyle = lin(ctx, 0, y, 0, y + R * .2, ['#f4f4f8', '#b8bcc8']); rr(ctx, bx - pw / 2, y, pw, R * .2, R * .06); ctx.fill(); ctx.strokeStyle = '#4a4e5a'; ctx.lineWidth = R * .025; ctx.stroke(); txt(ctx, bx, y + R * .105, num, R * .12, '#2a2e3a'); }
  if (o.sol) drop(ctx, bx - R * .5 * k, by + R * .25 * k, R * .1);
  return [bx, by];
}
function crown(ctx, x, y, w, R) { ctx.fillStyle = lin(ctx, 0, y - w * .5, 0, y, ['#ffe680', '#d8a020']); ctx.beginPath(); ctx.moveTo(x - w / 2, y); for (let i = 0; i <= 4; i++) ctx.lineTo(x - w / 2 + i * w / 4, y - w * (i % 2 ? .28 : .55)); ctx.lineTo(x + w / 2, y); ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#8a6418'; ctx.lineWidth = R * .03; ctx.stroke(); }
function sleepy(ctx, x, y, gap, r) { ctx.strokeStyle = '#2a2a3a'; ctx.lineWidth = r * .35; ctx.lineCap = 'round'; [-1, 1].forEach(s => { ctx.beginPath(); ctx.arc(x + s * gap, y - r * .2, r * .8, .3, Math.PI - .3); ctx.stroke(); }); }

function gem(ctx, x, y, r, c) { ctx.fillStyle = lin(ctx, x - r, y - r, x + r, y + r, [shade(c, .5), c, shade(c, -.3)]); ctx.beginPath(); ctx.moveTo(x, y - r * 1.3); ctx.lineTo(x + r, y - r * .3); ctx.lineTo(x + r * .7, y + r); ctx.lineTo(x - r * .7, y + r); ctx.lineTo(x - r, y - r * .3); ctx.closePath(); ctx.fill(); ctx.strokeStyle = shade(c, -.55); ctx.lineWidth = r * .08; ctx.stroke(); ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.beginPath(); ctx.moveTo(x - r * .5, y - r * .4); ctx.lineTo(x - r * .1, y - r * 1.0); ctx.lineTo(x, y - r * .3); ctx.fill(); }
function bubbleO2(ctx, x, y, r, t, i = 0) { const k = (t / 25 + i * .3) % 1; ctx.fillStyle = `rgba(200,235,255,${.95 - k * .6})`; ctx.beginPath(); ctx.arc(x, y - k * r * 4, r, 0, 7); ctx.fill(); ctx.strokeStyle = 'rgba(60,140,210,.8)'; ctx.lineWidth = r * .12; ctx.stroke(); txt(ctx, x, y - k * r * 4, 'O₂', r * .8, '#2a6ab8'); }
function ghost(ctx, cx, cy, R, c, t) { const w = Math.sin(t / 10) * R * .03; ctx.fillStyle = lin(ctx, 0, cy - R, 0, cy + R, [shade(c, .4), c]); ctx.beginPath(); ctx.moveTo(cx - R * .6, cy + R * .5); ctx.lineTo(cx - R * .6, cy - R * .1); ctx.arc(cx, cy - R * .1, R * .6, Math.PI, 0); ctx.lineTo(cx + R * .6, cy + R * .5); for (let i = 0; i < 4; i++) ctx.quadraticCurveTo(cx + R * (.45 - i * .3), cy + R * .7 + (i % 2 ? w : -w), cx + R * (.3 - i * .3), cy + R * .5); ctx.closePath(); ctx.fill(); ctx.strokeStyle = shade(c, -.55); ctx.lineWidth = R * .035; ctx.stroke(); }
function wings(ctx, cx, cy, R, c, t) { const f = Math.sin(t / 8) * .12; [-1, 1].forEach(s => { ctx.save(); ctx.translate(cx + s * R * .42, cy - R * .1); ctx.scale(s * .88, .95); ctx.rotate(-f); for (let i = 0; i < 4; i++) { ctx.fillStyle = shade(c, -i * .08); ctx.beginPath(); ctx.ellipse(R * (.25 + i * .12), -R * (.1 - i * .12), R * .4, R * .12, -.6 + i * .3, 0, 7); ctx.fill(); ctx.strokeStyle = shade(c, -.5); ctx.lineWidth = R * .02; ctx.stroke(); } ctx.restore(); }); }
export const ENEMY_V2 = {
  // ケムリン：もこもこの雲。けむりのしっぽ
  kemurin(ctx, cx, cy, R, t) {
    const puffs = [[-.5, .1, .42], [.5, .1, .42], [-.25, -.25, .45], [.25, -.28, .45], [0, .15, .55], [-.6, .32, .3], [.6, .32, .3]];
    const base = '#e7e8ef', b = Math.sin(t / 12) * R * .02;
    ctx.save(); ctx.lineWidth = R * .05; ctx.strokeStyle = '#8a8c9c';
    puffs.forEach(([x, y, r]) => { ctx.beginPath(); ctx.arc(cx + x * R, cy + y * R + b, r * R, 0, 7); ctx.stroke(); });
    puffs.forEach(([x, y, r]) => { const g = ctx.createRadialGradient(cx + x * R - r * R * .4, cy + y * R - r * R * .4 + b, r * R * .1, cx + x * R, cy + y * R + b, r * R); g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#b9bccb'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx + x * R, cy + y * R + b, r * R, 0, 7); ctx.fill(); });
    ctx.restore();
    for (let i = 0; i < 3; i++) { const k = ((t / 40 + i / 3) % 1); ctx.fillStyle = `rgba(190,192,205,${.7 * (1 - k)})`; ctx.beginPath(); ctx.arc(cx + R * (.75 + k * .4), cy + R * (.5 - k * .5), R * (.08 + k * .1), 0, 7); ctx.fill(); }
    cuteFace(ctx, cx, cy + R * .02 + b, R, 'smile');
  },
  // ナゾノエキタイ：色が変わり続けるぷにぷに。おでこに「？」のバッジ
  nazono(ctx, cx, cy, R, t) {
    const hue = (t * 2) % 360; cuteBody(ctx, cx, cy, R, hslToHex(hue, .55, .6));
    ctx.fillStyle = '#fff'; ctx.strokeStyle = '#5a4a8a'; ctx.lineWidth = R * .03; ctx.beginPath(); ctx.arc(cx, cy - R * .48, R * .17, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#5a4a8a'; ctx.font = `bold ${R * .24}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('?', cx, cy - R * .46);
    cuteFace(ctx, cx, cy + R * .02, R, 'o', Math.sin(t / 14));
    ctx.fillStyle = 'rgba(140,200,255,.9)'; ctx.beginPath(); ctx.moveTo(cx + R * .62, cy - R * .2); ctx.quadraticCurveTo(cx + R * .7, cy - R * .02, cx + R * .62, cy + R * .02); ctx.quadraticCurveTo(cx + R * .54, cy - R * .02, cx + R * .62, cy - R * .2); ctx.fill();
  },
  // ニセラベル・スライム：つけひげで変装したスライム。ななめの「灯油?」のたすき
  niselabel(ctx, cx, cy, R, t) {
    cuteBody(ctx, cx, cy, R, '#46c26a');
    cuteFace(ctx, cx, cy - R * .05, R, 'smug', Math.sin(t / 15));
    ctx.fillStyle = '#3a2418'; [-1, 1].forEach(s => { ctx.beginPath(); ctx.ellipse(cx + s * R * .12, cy + R * .14, R * .13, R * .05, s * .35, 0, 7); ctx.fill(); }); // つけひげ
    ctx.save(); ctx.translate(cx, cy + R * .48); ctx.rotate(-.28 + Math.sin(t / 20) * .04);
    ctx.fillStyle = lin(ctx, 0, -R * .12, 0, R * .12, ['#fffbea', '#e8dcb0']); rr(ctx, -R * .78, -R * .13, R * 1.56, R * .26, R * .06); ctx.fill(); ctx.strokeStyle = '#b33'; ctx.lineWidth = R * .03; ctx.stroke();
    ctx.fillStyle = '#b33'; ctx.font = `bold ${R * .17}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('灯油?', 0, R * .01); ctx.restore();
  },
  // ハカリン：真ちゅうのまるい体の天びん。両手で皿を持って、かたむく
  hakarin(ctx, cx, cy, R, t) {
    const tilt = Math.sin(t / 18) * .18;
    ctx.save(); ctx.translate(cx, cy - R * .5); ctx.rotate(tilt);
    ctx.strokeStyle = '#7a5418'; ctx.lineWidth = R * .07; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-R * .95, 0); ctx.lineTo(R * .95, 0); ctx.stroke();
    [-1, 1].forEach(sd => { ctx.lineWidth = R * .02; ctx.beginPath(); ctx.moveTo(sd * R * .9, 0); ctx.lineTo(sd * R * .9 - R * .18, R * .45); ctx.moveTo(sd * R * .9, 0); ctx.lineTo(sd * R * .9 + R * .18, R * .45); ctx.stroke();
      ctx.fillStyle = lin(ctx, 0, R * .4, 0, R * .56, ['#ffeaa8', '#c8922a']); ctx.beginPath(); ctx.ellipse(sd * R * .9, R * .5, R * .28, R * .08, 0, 0, 7); ctx.fill(); ctx.strokeStyle = '#7a5418'; ctx.lineWidth = R * .025; ctx.stroke();
      ctx.fillStyle = sd < 0 ? '#e55' : '#58c'; rr(ctx, sd * R * .9 - R * .08, R * .3, R * .16, R * .16, R * .03); ctx.fill(); });
    ctx.restore();
    cuteBody(ctx, cx, cy + R * .1, R * .78, '#e0b040');
    ctx.fillStyle = '#7a5418'; ctx.beginPath(); ctx.arc(cx, cy - R * .5, R * .08, 0, 7); ctx.fill();
    cuteFace(ctx, cx, cy + R * .12, R * .8, 'smile');
  },

  // バイスウ・ミミック：宝箱。前の板に「量÷指定数量」、足して1以上かを言いたげ
  mimic(ctx, cx, cy, R, t) {
    const open = (Math.sin(t / 10) + 1) * .06 + .08, wood = (y0, y1) => lin(ctx, 0, y0, 0, y1, ['#d29a58', '#8a5a2a']);
    ctx.fillStyle = wood(cy, cy + R * .8); rr(ctx, cx - R * .85, cy - R * .05, R * 1.7, R * .85, R * .18); ctx.fill(); ctx.strokeStyle = '#5a3418'; ctx.lineWidth = R * .05; ctx.stroke();
    ctx.fillStyle = '#7a1a2a'; rr(ctx, cx - R * .75, cy - R * .05 - R * open * 2, R * 1.5, R * open * 2 + R * .06, R * .06); ctx.fill();
    ctx.fillStyle = '#ff8aa0'; ctx.beginPath(); ctx.ellipse(cx + R * .1, cy + R * .02, R * .22, R * .08, .2, 0, 7); ctx.fill(); // 舌
    ctx.save(); ctx.translate(0, -R * open * 2); ctx.fillStyle = wood(cy - R * .6, cy); rr(ctx, cx - R * .9, cy - R * .62, R * 1.8, R * .6, R * .26); ctx.fill(); ctx.strokeStyle = '#5a3418'; ctx.lineWidth = R * .05; ctx.stroke();
    ctx.fillStyle = '#f2c94a'; rr(ctx, cx - R * .1, cy - R * .2, R * .2, R * .24, R * .04); ctx.fill(); cuteFace(ctx, cx, cy - R * .38, R * .75, 'smug', Math.sin(t / 14)); ctx.restore();
    ctx.fillStyle = '#fff8e0'; rr(ctx, cx - R * .5, cy + R * .3, R * 1.0, R * .34, R * .06); ctx.fill(); ctx.strokeStyle = '#8a5a2a'; ctx.lineWidth = R * .025; ctx.stroke();
    ctx.fillStyle = '#5a3418'; ctx.font = `bold ${R * .15}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('量÷指定数量', cx, cy + R * .47);
  },
  // トオカ・オーガ：「仮」の札のたるをかつぐ鬼。カレンダーに「10日」
  ogre(ctx, cx, cy, R, t) {
    [-1, 1].forEach(s => { ctx.fillStyle = '#fff2d0'; ctx.beginPath(); ctx.moveTo(cx + s * R * .32, cy - R * .62); ctx.lineTo(cx + s * R * .44, cy - R * .95); ctx.lineTo(cx + s * R * .5, cy - R * .58); ctx.fill(); ctx.strokeStyle = '#8a6a3a'; ctx.lineWidth = R * .03; ctx.stroke(); });
    cuteBody(ctx, cx, cy, R * 1.05, '#e86a4a', 1, 1.05);
    cuteFace(ctx, cx, cy - R * .12, R, 'smile');
    ctx.save(); ctx.translate(cx - R * .62, cy + R * .3); ctx.rotate(-.15);
    ctx.fillStyle = lin(ctx, -R * .3, 0, R * .3, 0, ['#c88a48', '#7a4a20']); rr(ctx, -R * .3, -R * .36, R * .6, R * .72, R * .14); ctx.fill(); ctx.strokeStyle = '#4a2a10'; ctx.lineWidth = R * .03; ctx.stroke();
    ctx.fillStyle = '#fff'; rr(ctx, -R * .16, -R * .16, R * .32, R * .32, R * .05); ctx.fill(); ctx.fillStyle = '#c33'; ctx.font = `bold ${R * .24}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('仮', 0, R * .01); ctx.restore();
    ctx.save(); ctx.translate(cx + R * .62, cy + R * .22); ctx.rotate(.12); ctx.fillStyle = '#fff'; rr(ctx, -R * .26, -R * .26, R * .52, R * .5, R * .05); ctx.fill(); ctx.strokeStyle = '#555'; ctx.lineWidth = R * .02; ctx.stroke();
    ctx.fillStyle = '#d33'; ctx.fillRect(-R * .26, -R * .26, R * .52, R * .12); ctx.fillStyle = '#333'; ctx.font = `bold ${R * .2}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('10日', 0, R * .06); ctx.restore();
  },
  // カクレタンク：葉っぱでかくれたタンク。すき間から目だけ
  kakuretank(ctx, cx, cy, R, t) {
    ctx.fillStyle = lin(ctx, cx - R * .7, 0, cx + R * .7, 0, ['#9aa4ae', '#e4e8ec', '#7a8490']); rr(ctx, cx - R * .7, cy - R * .55, R * 1.4, R * 1.2, R * .3); ctx.fill(); ctx.strokeStyle = '#4a5260'; ctx.lineWidth = R * .05; ctx.stroke();
    ctx.fillStyle = '#4a5260'; ctx.fillRect(cx - R * .12, cy - R * .75, R * .24, R * .22);
    cuteFace(ctx, cx, cy - R * .25, R * .9, 'o', Math.sin(t / 12));
    for (let i = 0; i < 16; i++) { const a = i / 16 * 6.28, x = cx + Math.cos(a) * R * .72, y = cy + R * .38 + Math.sin(a) * R * .22 + (i % 3) * R * .05; ctx.fillStyle = i % 2 ? '#3f9a40' : '#58b84a'; ctx.beginPath(); ctx.ellipse(x, y, R * .22, R * .12, a + .6, 0, 7); ctx.fill(); ctx.strokeStyle = '#2a6a2a'; ctx.lineWidth = R * .02; ctx.stroke(); }
    for (let i = 0; i < 7; i++) { ctx.fillStyle = i % 2 ? '#3f9a40' : '#6ac85a'; ctx.beginPath(); ctx.ellipse(cx - R * .6 + i * R * .2, cy + R * .45, R * .2, R * .11, (i - 3) * .3, 0, 7); ctx.fill(); }
  },
  // ムキョカ・ゴーレム：石の体に「許可」のはんこ。でも大きな×
  mukyoka(ctx, cx, cy, R, t) {
    const st = (x, y, w, h) => { ctx.fillStyle = lin(ctx, x, y, x + w, y + h, ['#c8c2b6', '#8a8478']); rr(ctx, x, y, w, h, R * .1); ctx.fill(); ctx.strokeStyle = '#5a554c'; ctx.lineWidth = R * .04; ctx.stroke(); };
    st(cx - R * .95, cy - R * .2, R * .35, R * .6); st(cx + R * .6, cy - R * .2, R * .35, R * .6); st(cx - R * .5, cy + R * .55, R * .38, R * .32); st(cx + R * .12, cy + R * .55, R * .38, R * .32);
    st(cx - R * .62, cy - R * .5, R * 1.24, R * 1.1); st(cx - R * .38, cy - R * .95, R * .76, R * .5);
    cuteFace(ctx, cx, cy - R * .72, R * .6, 'smug');
    ctx.strokeStyle = '#d33'; ctx.lineWidth = R * .05; ctx.beginPath(); ctx.arc(cx, cy + R * .05, R * .3, 0, 7); ctx.stroke(); ctx.fillStyle = '#d33'; ctx.font = `bold ${R * .22}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('許可', cx, cy + R * .06);
    ctx.strokeStyle = '#222'; ctx.lineWidth = R * .07; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(cx - R * .34, cy - R * .28); ctx.lineTo(cx + R * .34, cy + R * .38); ctx.moveTo(cx + R * .34, cy - R * .28); ctx.lineTo(cx - R * .34, cy + R * .38); ctx.stroke();
  },
  // ミケンサ・ゴースト：空っぽのチェック表をかかえたおばけ（完成検査の前に使っちゃう）
  mikensa(ctx, cx, cy, R, t) {
    const b = Math.sin(t / 10) * R * .05; ctx.save(); ctx.translate(0, b); ctx.globalAlpha = .92;
    ctx.beginPath(); ctx.moveTo(cx - R * .7, cy + R * .7); ctx.quadraticCurveTo(cx - R * .8, cy - R * .9, cx, cy - R * .9); ctx.quadraticCurveTo(cx + R * .8, cy - R * .9, cx + R * .7, cy + R * .7);
    for (let i = 0; i < 4; i++) ctx.quadraticCurveTo(cx + R * (.52 - i * .35), cy + R * .95, cx + R * (.35 - i * .35), cy + R * .7);
    const g = ctx.createRadialGradient(cx - R * .3, cy - R * .5, R * .1, cx, cy, R); g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#bcd0ec'); ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = '#6a80a8'; ctx.lineWidth = R * .04; ctx.stroke(); ctx.restore();
    cuteFace(ctx, cx, cy - R * .42 + b, R * .85, 'o');
    ctx.save(); ctx.translate(cx + R * .1, cy + R * .45 + b); ctx.rotate(.1); ctx.fillStyle = '#a07040'; rr(ctx, -R * .3, -R * .34, R * .6, R * .7, R * .05); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillRect(-R * .24, -R * .26, R * .48, R * .56);
    ctx.strokeStyle = '#557'; ctx.lineWidth = R * .02; for (let i = 0; i < 3; i++) { ctx.strokeRect(-R * .19, -R * .18 + i * R * .16, R * .09, R * .09); ctx.beginPath(); ctx.moveTo(-R * .04, -R * .13 + i * R * .16); ctx.lineTo(R * .18, -R * .13 + i * R * .16); ctx.stroke(); }
    ctx.fillStyle = '#d33'; ctx.font = `bold ${R * .13}px sans-serif`; ctx.textAlign = 'center'; ctx.fillText('検査?', 0, -R * .28); ctx.restore();
  },
  // トドケワスレ・バット：「届」の封筒をくわえたまま、なにか忘れた顔のこうもり
  todokewasure(ctx, cx, cy, R, t) {
    const f = Math.sin(t / 4) * .25;
    [-1, 1].forEach(s => { ctx.save(); ctx.translate(cx + s * R * .35, cy - R * .1); ctx.rotate(s * f); ctx.fillStyle = '#5a4a7a'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(s * R * .5, -R * .55, s * R * .95, -R * .2); ctx.quadraticCurveTo(s * R * .75, -R * .05, s * R * .78, R * .15); ctx.quadraticCurveTo(s * R * .55, R * .02, s * R * .5, R * .22); ctx.quadraticCurveTo(s * R * .3, R * .08, 0, R * .2); ctx.fill(); ctx.strokeStyle = '#2e2440'; ctx.lineWidth = R * .03; ctx.stroke(); ctx.restore(); });
    cuteBody(ctx, cx, cy - R * .1, R * .62, '#7a68a8');
    [-1, 1].forEach(s => { ctx.fillStyle = '#7a68a8'; ctx.beginPath(); ctx.moveTo(cx + s * R * .2, cy - R * .52); ctx.lineTo(cx + s * R * .34, cy - R * .8); ctx.lineTo(cx + s * R * .42, cy - R * .44); ctx.fill(); });
    cuteFace(ctx, cx, cy - R * .12, R * .62, 'o');
    ctx.save(); ctx.translate(cx, cy + R * .42); ctx.rotate(-.12); ctx.fillStyle = '#fffbea'; rr(ctx, -R * .3, -R * .18, R * .6, R * .36, R * .04); ctx.fill(); ctx.strokeStyle = '#a07040'; ctx.lineWidth = R * .02; ctx.stroke(); ctx.beginPath(); ctx.moveTo(-R * .3, -R * .18); ctx.lineTo(0, R * .02); ctx.lineTo(R * .3, -R * .18); ctx.stroke();
    ctx.fillStyle = '#d33'; ctx.font = `bold ${R * .17}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('届', 0, R * .07); ctx.restore();
    ctx.fillStyle = '#333'; ctx.font = `bold ${R * .3}px sans-serif`; ctx.textAlign = 'center'; ctx.fillText('?', cx + R * .55, cy - R * .6 + Math.sin(t / 8) * R * .04);
  },
  // カッテカイゾウ・トロール：スパナを持ち、ガムテープで継ぎはぎしたタンクを背負う
  troll(ctx, cx, cy, R, t) {
    ctx.fillStyle = lin(ctx, cx + R * .3, 0, cx + R * .95, 0, ['#c0c8d0', '#7a8490']); rr(ctx, cx + R * .3, cy - R * .7, R * .62, R * 1.0, R * .2); ctx.fill(); ctx.strokeStyle = '#4a5260'; ctx.lineWidth = R * .04; ctx.stroke();
    ctx.fillStyle = 'rgba(220,200,120,.95)'; [[.4, -.4, .3], [.5, -.05, -.4]].forEach(([x, y, a]) => { ctx.save(); ctx.translate(cx + R * x + R * .2, cy + R * y); ctx.rotate(a); ctx.fillRect(-R * .25, -R * .05, R * .5, R * .1); ctx.restore(); });
    cuteBody(ctx, cx - R * .1, cy + R * .05, R * .95, '#6aa86a');
    cuteFace(ctx, cx - R * .1, cy - R * .02, R * .95, 'smug');
    ctx.save(); ctx.translate(cx - R * .75, cy + R * .25); ctx.rotate(-.6 + Math.sin(t / 12) * .15); ctx.fillStyle = lin(ctx, -R * .05, 0, R * .05, 0, ['#e0e4e8', '#8a929a']); ctx.fillRect(-R * .05, -R * .55, R * .1, R * .6);
    ctx.beginPath(); ctx.arc(0, -R * .6, R * .13, 0, 7); ctx.fill(); ctx.fillStyle = '#6aa86a'; ctx.fillRect(-R * .05, -R * .78, R * .1, R * .14); ctx.restore();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(cx + R * .62, cy - R * .62, R * .14, 0, 7); ctx.fill(); ctx.fillStyle = '#c33'; ctx.font = `bold ${R * .16}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('改', cx + R * .62, cy - R * .61);
  },
  // ムシカク・ゴブリン：「免状」のカードがまっ白。それでもひしゃくで油をくむ
  mushikaku(ctx, cx, cy, R, t) {
    [-1, 1].forEach(s => { ctx.fillStyle = '#8ac860'; ctx.beginPath(); ctx.moveTo(cx + s * R * .5, cy - R * .4); ctx.lineTo(cx + s * R * .95, cy - R * .6); ctx.lineTo(cx + s * R * .6, cy - R * .15); ctx.fill(); ctx.strokeStyle = '#3a6a2a'; ctx.lineWidth = R * .03; ctx.stroke(); });
    cuteBody(ctx, cx, cy, R * .85, '#8ac860');
    cuteFace(ctx, cx, cy - R * .05, R * .85, 'smile', Math.sin(t / 13));
    ctx.save(); ctx.translate(cx - R * .55, cy + R * .45); ctx.rotate(-.2); ctx.fillStyle = '#fff'; rr(ctx, -R * .28, -R * .18, R * .56, R * .36, R * .04); ctx.fill(); ctx.strokeStyle = '#557'; ctx.lineWidth = R * .02; ctx.stroke();
    ctx.fillStyle = '#557'; ctx.font = `bold ${R * .1}px sans-serif`; ctx.textAlign = 'center'; ctx.fillText('免状', 0, -R * .06); ctx.fillStyle = '#d33'; ctx.font = `bold ${R * .14}px sans-serif`; ctx.fillText('なし', 0, R * .1); ctx.restore();
    ctx.save(); ctx.translate(cx + R * .6, cy + R * .2); ctx.rotate(.5); ctx.fillStyle = '#9a6a3a'; ctx.fillRect(-R * .03, -R * .55, R * .06, R * .55); ctx.fillStyle = '#7a8a9a'; ctx.beginPath(); ctx.ellipse(0, R * .02, R * .14, R * .1, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#e8c04a'; ctx.beginPath(); ctx.ellipse(0, -R * .01, R * .1, R * .04, 0, 0, 7); ctx.fill(); ctx.restore();
  },
  // ジュウネン・ミイラ：包帯の体。写真の古い免状に「10年」
  furumenjo(ctx, cx, cy, R, t) {
    cuteBody(ctx, cx, cy, R * .9, '#ece2c8');
    ctx.save(); ctx.beginPath(); ctx.ellipse(cx, cy + R * .1, R * .8, R * .68, 0, 0, 7); ctx.clip(); ctx.strokeStyle = 'rgba(160,140,100,.6)'; ctx.lineWidth = R * .035; for (let i = 0; i < 7; i++) { ctx.beginPath(); ctx.moveTo(cx - R * .85, cy - R * .5 + i * R * .2); ctx.quadraticCurveTo(cx, cy - R * .42 + i * R * .2 + (i % 2 ? R * .08 : -R * .08), cx + R * .85, cy - R * .5 + i * R * .2); ctx.stroke(); } ctx.restore();
    cuteFace(ctx, cx, cy - R * .12, R * .85, 'o');
    ctx.save(); ctx.translate(cx + R * .45, cy + R * .4); ctx.rotate(.15); ctx.fillStyle = '#e8d9a8'; rr(ctx, -R * .32, -R * .22, R * .64, R * .44, R * .04); ctx.fill(); ctx.strokeStyle = '#8a7040'; ctx.lineWidth = R * .02; ctx.stroke();
    ctx.fillStyle = '#b8a88a'; ctx.fillRect(-R * .26, -R * .15, R * .2, R * .26); ctx.fillStyle = '#8a7040'; ctx.font = `bold ${R * .1}px sans-serif`; ctx.textAlign = 'left'; ctx.fillText('免状', -R * .02, -R * .05); ctx.fillStyle = '#c33'; ctx.font = `bold ${R * .13}px sans-serif`; ctx.fillText('10年', -R * .02, R * .12); ctx.restore();
  },
  // サンネン・サボリン：「保安講習」の本をまくらに、ねむる。「3年」のふせん
  saborin(ctx, cx, cy, R, t) {
    ctx.fillStyle = lin(ctx, 0, cy + R * .45, 0, cy + R * .8, ['#4a7ac8', '#2a4a8a']); rr(ctx, cx - R * .8, cy + R * .45, R * 1.6, R * .3, R * .05); ctx.fill(); ctx.fillStyle = '#fff'; ctx.font = `bold ${R * .14}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('保安講習', cx - R * .15, cy + R * .6);
    ctx.fillStyle = '#ffe066'; ctx.fillRect(cx + R * .45, cy + R * .3, R * .26, R * .2); ctx.fillStyle = '#a33'; ctx.font = `bold ${R * .12}px sans-serif`; ctx.fillText('3年', cx + R * .58, cy + R * .41);
    cuteBody(ctx, cx - R * .05, cy - R * .2, R * .78, '#f0a0c0', 1.15, .8);
    ctx.strokeStyle = '#3a2228'; ctx.lineWidth = R * .04; ctx.lineCap = 'round'; [-1, 1].forEach(s => { ctx.beginPath(); ctx.arc(cx - R * .05 + s * R * .2, cy - R * .2, R * .08, .2, 2.9); ctx.stroke(); });
    ctx.fillStyle = 'rgba(255,110,130,.45)'; [-1, 1].forEach(s => { ctx.beginPath(); ctx.ellipse(cx - R * .05 + s * R * .38, cy - R * .08, R * .09, R * .05, 0, 0, 7); ctx.fill(); });
    ctx.fillStyle = '#334'; ctx.font = `bold ${R * .22}px sans-serif`; [0, 1, 2].forEach(i => { const k = ((t / 30 + i / 3) % 1); ctx.globalAlpha = 1 - k; ctx.fillText('z', cx + R * (.5 + k * .3), cy - R * (.5 + k * .5)); }); ctx.globalAlpha = 1;
  },
  // イチネン・ロボ：くもの巣とさび。点検表は「1年に1回」なのに、まっさら
  hottarakashi(ctx, cx, cy, R, t) {
    ctx.fillStyle = lin(ctx, cx - R * .6, 0, cx + R * .6, 0, ['#a8b0b8', '#d8dde2', '#88909a']); rr(ctx, cx - R * .6, cy - R * .3, R * 1.2, R * .95, R * .14); ctx.fill(); ctx.strokeStyle = '#4a5260'; ctx.lineWidth = R * .04; ctx.stroke();
    rr(ctx, cx - R * .45, cy - R * .85, R * .9, R * .58, R * .16); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#4a5260'; ctx.beginPath(); ctx.moveTo(cx, cy - R * .85); ctx.lineTo(cx, cy - R * 1.02); ctx.stroke(); ctx.fillStyle = '#d33'; ctx.beginPath(); ctx.arc(cx, cy - R * 1.05, R * .05, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(160,90,40,.55)'; [[-.4, .1], [.3, .35], [-.2, -.6], [.35, -.55]].forEach(([x, y]) => { ctx.beginPath(); ctx.ellipse(cx + R * x, cy + R * y, R * .08, R * .05, x, 0, 7); ctx.fill(); });
    cuteFace(ctx, cx, cy - R * .58, R * .6, 'o');
    ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = R * .012; const wx = cx + R * .45, wy = cy - R * .85; for (let a = 0; a < 5; a++) { ctx.beginPath(); ctx.moveTo(wx, wy); ctx.lineTo(wx - Math.cos(a * .4) * R * .35, wy + Math.sin(a * .4) * R * .35); ctx.stroke(); } for (let r = 1; r < 4; r++) { ctx.beginPath(); ctx.arc(wx, wy, r * R * .09, Math.PI / 2, Math.PI); ctx.stroke(); }
    ctx.fillStyle = '#fff'; rr(ctx, cx - R * .36, cy - R * .18, R * .72, R * .68, R * .04); ctx.fill(); ctx.fillStyle = '#335'; ctx.font = `bold ${R * .11}px sans-serif`; ctx.textAlign = 'center'; ctx.fillText('定期点検', cx, cy - R * .05); ctx.fillStyle = '#c33'; ctx.fillText('1年に1回', cx, cy + R * .1);
    ctx.strokeStyle = '#557'; ctx.lineWidth = R * .02; for (let i = 0; i < 2; i++) ctx.strokeRect(cx - R * .25 + i * R * .3, cy + R * .2, R * .18, R * .18);
  },
  // ロッカゲツ・ハリボテ：段ボールの板に「保安監督者」の腕章。後ろにつっかえ棒。「6か月?」の札
  haribote(ctx, cx, cy, R, t) {
    const sw = Math.sin(t / 16) * .05; ctx.save(); ctx.translate(cx, cy + R * .9); ctx.rotate(sw);
    ctx.strokeStyle = '#8a6a3a'; ctx.lineWidth = R * .06; ctx.beginPath(); ctx.moveTo(R * .1, -R * .6); ctx.lineTo(R * .6, 0); ctx.stroke();
    ctx.fillStyle = '#d8b07a'; ctx.beginPath(); ctx.moveTo(-R * .62, 0); ctx.lineTo(-R * .66, -R * 1.2); ctx.quadraticCurveTo(-R * .66, -R * 1.9, 0, -R * 1.92); ctx.quadraticCurveTo(R * .66, -R * 1.9, R * .66, -R * 1.2); ctx.lineTo(R * .62, 0); ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#8a6a3a'; ctx.lineWidth = R * .04; ctx.stroke();
    ctx.strokeStyle = 'rgba(140,100,50,.4)'; ctx.lineWidth = R * .015; for (let i = 0; i < 8; i++) { ctx.beginPath(); ctx.moveTo(-R * .6 + i * R * .17, -R * 1.85); ctx.lineTo(-R * .6 + i * R * .17, -R * .05); ctx.stroke(); }
    ctx.fillStyle = '#2a3a6a'; rr(ctx, -R * .48, -R * 2.02, R * .96, R * .22, R * .06); ctx.fill(); ctx.fillStyle = '#f2c94a'; ctx.beginPath(); ctx.arc(0, -R * 1.92, R * .06, 0, 7); ctx.fill();
    ctx.restore(); cuteFace(ctx, cx, cy - R * .62, R * .75, 'smug');
    ctx.fillStyle = '#d33'; rr(ctx, cx - R * .55, cy - R * .1, R * 1.1, R * .2, R * .04); ctx.fill(); ctx.fillStyle = '#fff'; ctx.font = `bold ${R * .14}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('保安監督者', cx, cy);
    ctx.fillStyle = '#fffbea'; rr(ctx, cx - R * .3, cy + R * .3, R * .6, R * .26, R * .04); ctx.fill(); ctx.fillStyle = '#333'; ctx.font = `bold ${R * .14}px sans-serif`; ctx.fillText('6か月?', cx, cy + R * .43);
  },
  // ヒバナ：星の形の火花の子。しっぽに小さな火花
  hibana(ctx, cx, cy, R, t) {
    for (let i = 0; i < 8; i++) { const k = ((t / 25 + i / 8) % 1), a = 2.4 + (i % 3) * .3; ctx.fillStyle = `rgba(255,${200 - k * 120},60,${1 - k})`; ctx.beginPath(); ctx.arc(cx + Math.cos(a) * R * (.5 + k * .6), cy + Math.sin(a) * R * (.2 + k * .5) + R * .2, R * (.07 * (1 - k) + .02), 0, 7); ctx.fill(); }
    glow(ctx, cx, cy, R * .95, 'rgba(255,230,120,.55)', 'rgba(255,140,40,0)');
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(Math.sin(t / 14) * .12); ctx.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? R * .34 : R * .7; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath();
    const g = ctx.createRadialGradient(-R * .15, -R * .2, R * .05, 0, 0, R * .75); g.addColorStop(0, '#fffbe0'); g.addColorStop(.5, '#ffd84a'); g.addColorStop(1, '#ff9a2a'); ctx.fillStyle = g; ctx.lineJoin = 'round'; ctx.fill(); ctx.strokeStyle = '#c8601a'; ctx.lineWidth = R * .05; ctx.stroke(); ctx.restore();
    cuteFace(ctx, cx, cy + R * .02, R * .7, 'smile');
  },

  // ---- 危険物施設の国（D）----
  // ジュウメートル・ゾンビ：家にぴったりくっつく。巻き尺の札「住居10m・学校30m・文化財50m」
  chikazuki(ctx, cx, cy, R, t) {
    ctx.fillStyle = '#f0e2c4'; ctx.fillRect(cx + R * .25, cy - R * .2, R * .7, R * .7); ctx.strokeStyle = '#8a6a3a'; ctx.lineWidth = R * .03; ctx.strokeRect(cx + R * .25, cy - R * .2, R * .7, R * .7);
    ctx.fillStyle = '#b4472f'; ctx.beginPath(); ctx.moveTo(cx + R * .18, cy - R * .2); ctx.lineTo(cx + R * .6, cy - R * .58); ctx.lineTo(cx + R * 1.02, cy - R * .2); ctx.fill(); ctx.fillStyle = '#6a4428'; ctx.fillRect(cx + R * .52, cy + R * .2, R * .16, R * .3);
    cuteBody(ctx, cx - R * .3, cy + R * .05, R * .75, '#9ac88a');
    ctx.fillStyle = '#9ac88a'; [-.05, .15].forEach(y => { rr(ctx, cx - R * .05, cy + R * y, R * .38, R * .12, R * .06); ctx.fill(); });
    cuteFace(ctx, cx - R * .3, cy - R * .02, R * .75, 'o');
    tag(ctx, cx, cy + R * .68, '10m・30m', R, { fs: .13 }); tag(ctx, cx, cy + R * .92, '50m', R, { fs: .12 });   },
  // アキチツブシ・ゴーレム：空地を木箱でうめる。「空地 3m／5m」
  tsumekomi(ctx, cx, cy, R, t) {
    crate(ctx, cx - R * .95, cy + R * .15, R * .5, R * .5, R); crate(ctx, cx + R * .45, cy + R * .15, R * .5, R * .5, R); crate(ctx, cx - R * .7, cy - R * .35, R * .45, R * .45, R);
    cuteBody(ctx, cx, cy, R * .8, '#a89a88');
    ctx.strokeStyle = 'rgba(80,70,60,.4)'; ctx.lineWidth = R * .03; ctx.beginPath(); ctx.moveTo(cx - R * .3, cy - R * .4); ctx.lineTo(cx - R * .1, cy - R * .2); ctx.lineTo(cx - R * .25, cy); ctx.stroke();
    cuteFace(ctx, cx, cy - R * .02, R * .8, 'smug');
    tag(ctx, cx, cy + R * .78, '3m・5m', R, { fs: .14 });   },
  // レイテンサン・プレート：何も書いていない板。物差しに「0.3m×0.6m」
  muhyouji(ctx, cx, cy, R, t) {
    ctx.fillStyle = '#6a4428'; ctx.fillRect(cx - R * .06, cy + R * .3, R * .12, R * .6);
    ctx.fillStyle = '#ffffff'; rr(ctx, cx - R * .75, cy - R * .55, R * 1.5, R * .9, R * .08); ctx.fill(); ctx.strokeStyle = '#333'; ctx.lineWidth = R * .05; ctx.stroke();
    cuteFace(ctx, cx, cy - R * .15, R * .8, 'o', Math.sin(t / 12));
    ctx.fillStyle = '#f2c94a'; ctx.fillRect(cx - R * .75, cy + R * .4, R * 1.5, R * .12); ctx.fillStyle = '#333'; for (let i = 0; i <= 10; i++) ctx.fillRect(cx - R * .75 + i * R * .15, cy + R * .4, R * .015, R * (i % 5 ? .05 : .09));
    tag(ctx, cx, cy + R * .7, '0.3×0.6', R, { fs: .14, color: '#333' });   },
  // ショウカマゼ・ガーゴイル：第1種〜第5種の消火設備を、ごちゃまぜにかかえる
  mazekoze(ctx, cx, cy, R, t) {
    [-1, 1].forEach(s => { ctx.fillStyle = '#7a7a8a'; ctx.beginPath(); ctx.moveTo(cx + s * R * .4, cy - R * .2); ctx.quadraticCurveTo(cx + s * R * 1.05, cy - R * .75, cx + s * R * .95, cy + R * .05); ctx.quadraticCurveTo(cx + s * R * .7, cy - R * .05, cx + s * R * .4, cy + R * .1); ctx.fill(); ctx.strokeStyle = '#4a4a58'; ctx.lineWidth = R * .03; ctx.stroke(); });
    cuteBody(ctx, cx, cy, R * .75, '#9a9aaa');
    [-1, 1].forEach(s => { ctx.fillStyle = '#9a9aaa'; ctx.beginPath(); ctx.moveTo(cx + s * R * .18, cy - R * .45); ctx.lineTo(cx + s * R * .3, cy - R * .75); ctx.lineTo(cx + s * R * .38, cy - R * .38); ctx.fill(); });
    cuteFace(ctx, cx, cy - R * .05, R * .75, 'smug');
    ['5', '1', '3', '2', '4'].forEach((n, i) => { const x = cx - R * .6 + i * R * .3, y = cy + R * .55 + (i % 2) * R * .08; can(ctx, x - R * .1, y - R * .2, R * .2, R * .3, '#d33', R); ctx.fillStyle = '#fff'; ctx.font = `bold ${R * .12}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(n, x, y - R * .04); });
    tag(ctx, cx, cy - R * .78, '1〜5種', R, { fs: .13 });   },
  // キジュンクズシ将軍：ぐにゃりと曲げた物差しをふりかざす
  kijunkuzushi(ctx, cx, cy, R, t) {
    ctx.fillStyle = '#5a2a8a'; ctx.beginPath(); ctx.moveTo(cx - R * .7, cy - R * .2); ctx.quadraticCurveTo(cx - R * 1.05, cy + R * .6, cx - R * .6, cy + R * .85); ctx.lineTo(cx + R * .6, cy + R * .85); ctx.quadraticCurveTo(cx + R * 1.05, cy + R * .6, cx + R * .7, cy - R * .2); ctx.fill();
    cuteBody(ctx, cx, cy, R * .85, '#c8a26a');
    ctx.fillStyle = lin(ctx, 0, cy - R * 1.0, 0, cy - R * .55, ['#e8e8f0', '#8a8a9a']); ctx.beginPath(); ctx.ellipse(cx, cy - R * .55, R * .6, R * .38, 0, Math.PI, 0); ctx.fill(); ctx.strokeStyle = '#4a4a58'; ctx.lineWidth = R * .03; ctx.stroke();
    ctx.fillStyle = '#d33'; ctx.beginPath(); ctx.moveTo(cx, cy - R * .95); ctx.quadraticCurveTo(cx + R * .25, cy - R * 1.2, cx + R * .1, cy - R * .88); ctx.fill();
    cuteFace(ctx, cx, cy - R * .05, R * .85, 'smug');
    ctx.save(); ctx.translate(cx + R * .7, cy - R * .1); ctx.rotate(-.4 + Math.sin(t / 12) * .1); ctx.strokeStyle = '#f2c94a'; ctx.lineWidth = R * .12; ctx.lineCap = 'butt'; ctx.beginPath(); ctx.moveTo(0, R * .5); ctx.bezierCurveTo(R * .3, R * .1, -R * .3, -R * .2, R * .1, -R * .6); ctx.stroke();
    ctx.strokeStyle = '#333'; ctx.lineWidth = R * .015; for (let i = 0; i < 8; i++) { ctx.beginPath(); const k = i / 7, x = (1 - k) * 0 + k * R * .1 + Math.sin(k * 3) * R * .1, y = R * .5 - k * R * 1.1; ctx.moveTo(x - R * .05, y); ctx.lineTo(x + R * .02, y); ctx.stroke(); } ctx.restore();
  },
  // キュウジュウハチ・ボトル：中身があふれる容器。目盛り「液体98%・固体95%」
  tsumesugi(ctx, cx, cy, R, t) {
    ctx.fillStyle = 'rgba(210,235,255,.9)'; rr(ctx, cx - R * .5, cy - R * .5, R * 1.0, R * 1.3, R * .2); ctx.fill(); ctx.strokeStyle = '#4a6a8a'; ctx.lineWidth = R * .05; ctx.stroke();
    ctx.fillStyle = '#e8a83a'; rr(ctx, cx - R * .46, cy - R * .46, R * .92, R * 1.22, R * .17); ctx.fill();
    ctx.fillStyle = '#4a6a8a'; ctx.fillRect(cx - R * .2, cy - R * .72, R * .4, R * .24);
    for (let i = 0; i < 3; i++) { ctx.fillStyle = '#e8a83a'; ctx.beginPath(); ctx.ellipse(cx + (i - 1) * R * .28, cy - R * .52 - Math.abs(Math.sin(t / 8 + i)) * R * .08, R * .12, R * .09, 0, 0, 7); ctx.fill(); }
    ctx.fillStyle = '#e8a83a'; ctx.beginPath(); ctx.moveTo(cx + R * .5, cy - R * .4); ctx.quadraticCurveTo(cx + R * .75, cy, cx + R * .65, cy + R * .6); ctx.quadraticCurveTo(cx + R * .58, cy, cx + R * .45, cy - R * .3); ctx.fill();
    cuteFace(ctx, cx, cy, R * .8, 'o');
    tag(ctx, cx, cy + R * .95, '98%・95%', R, { fs: .13 });   },
  // マゼヅミ・スライム：「4」のスライムが「1」「6」とくっつこうとして×
  mazezumi(ctx, cx, cy, R, t) {
    cuteBody(ctx, cx, cy, R * .8, '#e84a4a');
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(cx, cy - R * .5, R * .14, 0, 7); ctx.fill(); ctx.fillStyle = '#c33'; ctx.font = `bold ${R * .2}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('4', cx, cy - R * .49);
    cuteFace(ctx, cx, cy, R * .8, 'smile');
    [[-1, '1', '#f0c040'], [1, '6', '#7ac0e8']].forEach(([s, n, c]) => { const x = cx + s * R * .82, y = cy + R * .35; cuteBody(ctx, x, y - R * .15, R * .28, c); ctx.fillStyle = '#333'; ctx.font = `bold ${R * .18}px sans-serif`; ctx.fillText(n, x, y - R * .12); bigX(ctx, x, y - R * .1, R * .16, R * .05); });
    tag(ctx, cx, cy + R * .85, '2・3・5類OK', R, { fs: .13 });   },
  // ヒョウシキナシ・カート：前に掲げるはずの「危」の標識が空っぽ
  hyoshikinashi(ctx, cx, cy, R, t) {
    ctx.fillStyle = lin(ctx, 0, cy - R * .2, 0, cy + R * .5, ['#6ac0e8', '#2a7aa8']); rr(ctx, cx - R * .85, cy - R * .25, R * 1.7, R * .75, R * .15); ctx.fill(); ctx.strokeStyle = '#1a4a6a'; ctx.lineWidth = R * .04; ctx.stroke();
    can(ctx, cx - R * .7, cy - R * .62, R * .32, R * .4, '#d84a3a', R); can(ctx, cx - R * .3, cy - R * .58, R * .32, R * .36, '#4a8ad8', R);
    [-1, 1].forEach(s => { ctx.fillStyle = '#333'; ctx.beginPath(); ctx.arc(cx + s * R * .5, cy + R * .55, R * .18, 0, 7); ctx.fill(); ctx.fillStyle = '#aaa'; ctx.beginPath(); ctx.arc(cx + s * R * .5, cy + R * .55, R * .07, 0, 7); ctx.fill(); });
    cuteFace(ctx, cx - R * .15, cy + R * .08, R * .65, 'o');
    ctx.setLineDash([R * .06, R * .05]); ctx.strokeStyle = '#333'; ctx.lineWidth = R * .03; ctx.strokeRect(cx + R * .35, cy - R * .7, R * .42, R * .42); ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(240,200,40,.5)'; ctx.font = `bold ${R * .26}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('危?', cx + R * .56, cy - R * .48);
    tag(ctx, cx, cy + R * .92, '0.3m 黒黄', R, { fs: .13 });   },
  // フタリノリ・ローリー：ひとりで運転してうとうと。「4時間・9時間なら2人」
  wanman(ctx, cx, cy, R, t) {
    ctx.fillStyle = lin(ctx, 0, cy - R * .45, 0, cy + R * .3, ['#f0f2f4', '#a8b0b8']); rr(ctx, cx - R * .95, cy - R * .45, R * 1.25, R * .75, R * .35); ctx.fill(); ctx.strokeStyle = '#5a6270'; ctx.lineWidth = R * .04; ctx.stroke();
    ctx.fillStyle = '#e8a83a'; rr(ctx, cx + R * .3, cy - R * .3, R * .6, R * .6, R * .1); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#bfe4ff'; rr(ctx, cx + R * .45, cy - R * .22, R * .35, R * .22, R * .04); ctx.fill();
    [-.6, .05, .65].forEach(x => { ctx.fillStyle = '#333'; ctx.beginPath(); ctx.arc(cx + R * x, cy + R * .38, R * .16, 0, 7); ctx.fill(); });
    ctx.strokeStyle = '#3a2228'; ctx.lineWidth = R * .035; [-1, 1].forEach(s => { ctx.beginPath(); ctx.arc(cx - R * .35 + s * R * .18, cy - R * .1, R * .07, .2, 2.9); ctx.stroke(); });
    ctx.fillStyle = '#334'; ctx.font = `bold ${R * .2}px sans-serif`; ctx.textAlign = 'center'; ctx.fillText('z', cx + R * .1, cy - R * .55 - Math.abs(Math.sin(t / 15)) * R * .1);
    tag(ctx, cx, cy - R * .78, '2人', R, { fs: .12 });     tag(ctx, cx - R * .35, cy + R * .7, '免状', R, { fs: .13, color: '#336' });
  },
  // サンメートル団長：3mより高く積み上げた荷物をかつぐ
  muchahakobi(ctx, cx, cy, R, t) {
    const sw = Math.sin(t / 10) * .06; ctx.save(); ctx.translate(cx + R * .35, cy - R * .15); ctx.rotate(sw);
    for (let i = 0; i < 5; i++) crate(ctx, -R * .22 + (i % 2) * R * .04, -R * .25 - i * R * .26, R * .44, R * .26, R);
    ctx.restore();
    ctx.strokeStyle = '#c33'; ctx.lineWidth = R * .03; ctx.setLineDash([R * .05, R * .04]); ctx.beginPath(); ctx.moveTo(cx - R * .1, cy - R * .62); ctx.lineTo(cx + R * .95, cy - R * .62); ctx.stroke(); ctx.setLineDash([]);
    tag(ctx, cx + R * .9, cy - R * .75, '3m', R, { fs: .14 });
    cuteBody(ctx, cx - R * .3, cy + R * .15, R * .75, '#e8884a');
    ctx.fillStyle = '#2a3a6a'; rr(ctx, cx - R * .72, cy - R * .42, R * .84, R * .18, R * .06); ctx.fill(); ctx.fillStyle = '#f2c94a'; ctx.beginPath(); ctx.arc(cx - R * .3, cy - R * .33, R * .05, 0, 7); ctx.fill();
    cuteFace(ctx, cx - R * .3, cy + R * .12, R * .75, 'smug');
  },
  // ナイショハイシ・ネズミ：「廃止」の紙を背中にかくして「しーっ」
  naishohaishi(ctx, cx, cy, R, t) {
    ctx.strokeStyle = '#c89aa0'; ctx.lineWidth = R * .04; ctx.beginPath(); ctx.moveTo(cx - R * .55, cy + R * .5); ctx.quadraticCurveTo(cx - R * 1.0, cy + R * .6, cx - R * .9, cy + R * .1); ctx.stroke();
    [-1, 1].forEach(s => { ctx.fillStyle = '#b8b4c4'; ctx.beginPath(); ctx.arc(cx + s * R * .38, cy - R * .5, R * .22, 0, 7); ctx.fill(); ctx.fillStyle = '#f4b8c4'; ctx.beginPath(); ctx.arc(cx + s * R * .38, cy - R * .5, R * .12, 0, 7); ctx.fill(); });
    cuteBody(ctx, cx, cy, R * .7, '#b8b4c4');
    cuteFace(ctx, cx, cy - R * .02, R * .7, 'o');
    ctx.save(); ctx.translate(cx + R * .62, cy + R * .25); ctx.rotate(.25); ctx.fillStyle = '#fffbea'; rr(ctx, -R * .25, -R * .32, R * .5, R * .64, R * .04); ctx.fill(); ctx.strokeStyle = '#8a6a3a'; ctx.lineWidth = R * .02; ctx.stroke();
    ctx.fillStyle = '#c33'; ctx.font = `bold ${R * .16}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('用途', 0, -R * .1); ctx.fillText('廃止', 0, R * .1); ctx.restore();
    ctx.fillStyle = '#f4d0c0'; rr(ctx, cx - R * .04, cy + R * .02, R * .08, R * .22, R * .04); ctx.fill();
    tag(ctx, cx - R * .2, cy + R * .8, '遅滞なく', R, { fs: .13 });   },
  // キテイナシ・ゴースト：中が白紙の「予防規程」の本。「認可」のはんこがない
  kiteinashi(ctx, cx, cy, R, t) {
    const b = Math.sin(t / 10) * R * .05; ctx.save(); ctx.translate(0, b);
    ctx.beginPath(); ctx.moveTo(cx - R * .65, cy + R * .65); ctx.quadraticCurveTo(cx - R * .75, cy - R * .85, cx, cy - R * .85); ctx.quadraticCurveTo(cx + R * .75, cy - R * .85, cx + R * .65, cy + R * .65);
    for (let i = 0; i < 4; i++) ctx.quadraticCurveTo(cx + R * (.48 - i * .33), cy + R * .9, cx + R * (.32 - i * .33), cy + R * .65);
    const g = ctx.createRadialGradient(cx - R * .3, cy - R * .5, R * .1, cx, cy, R); g.addColorStop(0, '#fff'); g.addColorStop(1, '#d8c8f0'); ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = '#7a6aa8'; ctx.lineWidth = R * .04; ctx.stroke();
    cuteFace(ctx, cx, cy - R * .4, R * .8, 'o');
    ctx.fillStyle = '#3a5a9a'; rr(ctx, cx - R * .42, cy - R * .02, R * .84, R * .56, R * .05); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillRect(cx - R * .36, cy + R * .04, R * .34, R * .44); ctx.fillRect(cx + R * .02, cy + R * .04, R * .34, R * .44);
    ctx.fillStyle = '#3a5a9a'; ctx.font = `bold ${R * .1}px sans-serif`; ctx.textAlign = 'center'; ctx.fillText('予防', cx - R * .19, cy + R * .2); ctx.fillText('規程', cx - R * .19, cy + R * .34);
    ctx.setLineDash([R * .04, R * .03]); ctx.strokeStyle = '#c33'; ctx.lineWidth = R * .025; ctx.beginPath(); ctx.arc(cx + R * .19, cy + R * .26, R * .12, 0, 7); ctx.stroke(); ctx.setLineDash([]); ctx.fillStyle = 'rgba(200,50,50,.6)'; ctx.fillText('認可?', cx + R * .19, cy + R * .3);
    ctx.restore();
  },
  // チラカシ・ゴブリン：届けていない缶をあちこちにちらかす
  chirakashi(ctx, cx, cy, R, t) {
    [['#d84a3a', -.85, .35], ['#4a8ad8', .6, .4], ['#e8b83a', -.55, .62], ['#6ab84a', .85, .1]].forEach(([c, x, y], i) => { ctx.save(); ctx.translate(cx + R * x, cy + R * y); ctx.rotate((i - 1.5) * .4); can(ctx, -R * .12, -R * .18, R * .24, R * .32, c, R); ctx.restore(); });
    [-1, 1].forEach(s => { ctx.fillStyle = '#c8a060'; ctx.beginPath(); ctx.moveTo(cx + s * R * .45, cy - R * .35); ctx.lineTo(cx + s * R * .85, cy - R * .55); ctx.lineTo(cx + s * R * .55, cy - R * .1); ctx.fill(); });
    cuteBody(ctx, cx, cy, R * .7, '#c8a060');
    cuteFace(ctx, cx, cy - R * .02, R * .7, 'smug', Math.sin(t / 10));
    tag(ctx, cx, cy - R * .8, '届けた量', R, { fs: .13 });   },
  // ナガレッパナシ・スライム：たおれた缶から流れ出たまま。砂のバケツは置きっぱなし
  nagareppanashi(ctx, cx, cy, R, t) {
    ctx.fillStyle = 'rgba(232,168,58,.85)'; ctx.beginPath(); ctx.ellipse(cx, cy + R * .6, R * 1.0, R * .25, 0, 0, 7); ctx.fill();
    ctx.save(); ctx.translate(cx - R * .75, cy + R * .3); ctx.rotate(-1.4); can(ctx, -R * .15, -R * .2, R * .3, R * .4, '#d84a3a', R); ctx.restore();
    cuteBody(ctx, cx + R * .05, cy + R * .1, R * .65, '#e8a83a', 1.2, .75);
    cuteFace(ctx, cx + R * .05, cy + R * .15, R * .65, 'smile');
    ctx.fillStyle = '#c84a3a'; rr(ctx, cx + R * .65, cy + R * .1, R * .3, R * .32, R * .04); ctx.fill(); ctx.fillStyle = '#e8d8a0'; ctx.fillRect(cx + R * .67, cy + R * .1, R * .26, R * .08);
    tag(ctx, cx, cy - R * .65, '直ちに', R, { fs: .14 });   },
  // ムトドケ：「届」の封筒をびりびりにした王さま
  mutodoke(ctx, cx, cy, R, t) {
    ctx.fillStyle = '#7a1a3a'; ctx.beginPath(); ctx.moveTo(cx - R * .75, cy - R * .2); ctx.quadraticCurveTo(cx - R * 1.1, cy + R * .6, cx - R * .7, cy + R * .9); ctx.lineTo(cx + R * .7, cy + R * .9); ctx.quadraticCurveTo(cx + R * 1.1, cy + R * .6, cx + R * .75, cy - R * .2); ctx.fill();
    cuteBody(ctx, cx, cy, R * .9, '#8a6ab8');
    ctx.fillStyle = lin(ctx, 0, cy - R * 1.05, 0, cy - R * .6, ['#ffe680', '#d8a020']); ctx.beginPath(); ctx.moveTo(cx - R * .4, cy - R * .62); for (let i = 0; i <= 4; i++) ctx.lineTo(cx - R * .4 + i * R * .2, cy - R * (i % 2 ? .78 : 1.02)); ctx.lineTo(cx + R * .4, cy - R * .62); ctx.fill(); ctx.strokeStyle = '#8a6418'; ctx.lineWidth = R * .03; ctx.stroke();
    cuteFace(ctx, cx, cy - R * .05, R * .9, 'smug');
    for (let i = 0; i < 4; i++) { const k = ((t / 40 + i / 4) % 1); ctx.save(); ctx.translate(cx + R * (-.8 + i * .5), cy + R * (.4 + k * .5)); ctx.rotate(k * 3 + i); ctx.globalAlpha = 1 - k * .6; ctx.fillStyle = '#fffbea'; ctx.fillRect(-R * .12, -R * .08, R * .24, R * .16); ctx.fillStyle = '#c33'; ctx.font = `bold ${R * .1}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('届', 0, 0); ctx.restore(); }
  },
  // ---- 工事の現場（Q）----
  // レイテンロク・モグラ：浅く掘ってタンクを埋めようとする。「頂部は地面から0.6m以上下」
  asabori(ctx, cx, cy, R, t) {
    ctx.fillStyle = '#8a6a48'; ctx.fillRect(cx - R, cy + R * .35, R * 2, R * .6); ctx.fillStyle = '#6a4a2a'; ctx.fillRect(cx - R, cy + R * .35, R * 2, R * .06);
    ctx.fillStyle = lin(ctx, 0, cy + R * .2, 0, cy + R * .6, ['#e0e4e8', '#8a929a']); rr(ctx, cx + R * .1, cy + R * .2, R * .8, R * .4, R * .18); ctx.fill(); ctx.strokeStyle = '#5a6270'; ctx.lineWidth = R * .03; ctx.stroke();
    ctx.strokeStyle = '#c33'; ctx.lineWidth = R * .03; ctx.beginPath(); ctx.moveTo(cx + R * .95, cy + R * .37); ctx.lineTo(cx + R * .95, cy + R * .9); ctx.stroke(); tag(ctx, cx + R * .6, cy + R * .78, '0.6m', R, { fs: .13 });     cuteBody(ctx, cx - R * .35, cy - R * .05, R * .6, '#7a5a48');
    ctx.fillStyle = '#f4a8b0'; ctx.beginPath(); ctx.ellipse(cx - R * .35, cy + R * .1, R * .1, R * .07, 0, 0, 7); ctx.fill();
    cuteFace(ctx, cx - R * .35, cy - R * .15, R * .6, 'smile');
    ctx.fillStyle = '#f4d0b0'; [-1, 1].forEach(s => { ctx.beginPath(); ctx.ellipse(cx - R * .35 + s * R * .45, cy + R * .3, R * .14, R * .08, s * .5, 0, 7); ctx.fill(); });
  },
  // ヒャクジュウ・ガエル：防油堤を足でけやぶる。「110%」
  tsutsumiyaburi(ctx, cx, cy, R, t) {
    ctx.fillStyle = '#b8b0a0'; ctx.fillRect(cx - R, cy + R * .35, R * .7, R * .3); ctx.fillRect(cx + R * .3, cy + R * .35, R * .7, R * .3); ctx.strokeStyle = '#6a645a'; ctx.lineWidth = R * .03; ctx.strokeRect(cx - R, cy + R * .35, R * .7, R * .3); ctx.strokeRect(cx + R * .3, cy + R * .35, R * .7, R * .3);
    ctx.fillStyle = 'rgba(232,168,58,.8)'; ctx.beginPath(); ctx.ellipse(cx, cy + R * .8, R * .4, R * .12, 0, 0, 7); ctx.fill();
    [-1, 1].forEach(s => { ctx.fillStyle = '#6ac04a'; ctx.beginPath(); ctx.arc(cx + s * R * .3, cy - R * .5, R * .2, 0, 7); ctx.fill(); ctx.strokeStyle = '#2a6a2a'; ctx.lineWidth = R * .03; ctx.stroke(); });
    cuteBody(ctx, cx, cy - R * .05, R * .7, '#6ac04a', 1.15, .85);
    [-1, 1].forEach(s => { const x = cx + s * R * .3, y = cy - R * .5; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, R * .13, 0, 7); ctx.fill(); ctx.fillStyle = '#14141f'; ctx.beginPath(); ctx.arc(x, y + R * .02, R * .08, 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x - R * .03, y - R * .03, R * .03, 0, 7); ctx.fill(); });
    ctx.strokeStyle = '#2a4a2a'; ctx.lineWidth = R * .035; ctx.beginPath(); ctx.arc(cx, cy - R * .1, R * .3, .3, 2.84); ctx.stroke();
    ctx.fillStyle = 'rgba(255,110,130,.45)'; [-1, 1].forEach(s => { ctx.beginPath(); ctx.ellipse(cx + s * R * .5, cy - R * .12, R * .09, R * .05, 0, 0, 7); ctx.fill(); });
    tag(ctx, cx, cy - R * .85, '110%', R, { fs: .14 });   },
  // ヨンセンリットル・タンク：中の仕切りがない。点線の仕切りに「4,000Lごと」、全部で「30,000L以下」
  shikirinashi(ctx, cx, cy, R, t) {
    ctx.fillStyle = lin(ctx, 0, cy - R * .5, 0, cy + R * .3, ['#f0f2f4', '#a8b0b8']); rr(ctx, cx - R * .95, cy - R * .5, R * 1.9, R * .8, R * .38); ctx.fill(); ctx.strokeStyle = '#5a6270'; ctx.lineWidth = R * .04; ctx.stroke();
    ctx.setLineDash([R * .05, R * .05]); ctx.strokeStyle = '#c33'; ctx.lineWidth = R * .025; [-.45, 0, .45].forEach(x => { ctx.beginPath(); ctx.moveTo(cx + R * x, cy - R * .45); ctx.lineTo(cx + R * x, cy + R * .25); ctx.stroke(); }); ctx.setLineDash([]);
    [-.7, 0, .7].forEach(x => { ctx.fillStyle = '#333'; ctx.beginPath(); ctx.arc(cx + R * x, cy + R * .42, R * .14, 0, 7); ctx.fill(); });
    cuteFace(ctx, cx, cy - R * .12, R * .7, 'o');
    tag(ctx, cx, cy - R * .72, '4,000L', R, { fs: .13 }); tag(ctx, cx, cy + R * .78, '30,000L', R, { fs: .13, color: '#336' });   },
  // セマスギ・スタンド：給油空地がせまくて、ぎゅうぎゅう。「間口10m・奥行6m」
  semasugi(ctx, cx, cy, R, t) {
    ctx.fillStyle = '#c8ccd0'; ctx.fillRect(cx - R * .9, cy + R * .5, R * 1.8, R * .3);
    ctx.fillStyle = lin(ctx, cx - R * .4, 0, cx + R * .4, 0, ['#f04a3a', '#b02a1a']); rr(ctx, cx - R * .4, cy - R * .55, R * .8, R * 1.1, R * .14); ctx.fill(); ctx.strokeStyle = '#6a1a10'; ctx.lineWidth = R * .04; ctx.stroke();
    ctx.fillStyle = '#fff'; rr(ctx, cx - R * .3, cy - R * .45, R * .6, R * .3, R * .05); ctx.fill(); ctx.fillStyle = '#333'; ctx.font = `bold ${R * .14}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('給油', cx, cy - R * .3);
    ctx.strokeStyle = '#333'; ctx.lineWidth = R * .05; ctx.beginPath(); ctx.moveTo(cx + R * .4, cy - R * .1); ctx.quadraticCurveTo(cx + R * .7, cy, cx + R * .62, cy + R * .3); ctx.stroke();
    cuteFace(ctx, cx, cy + R * .1, R * .65, 'o');
    [-1, 1].forEach(s => { ctx.fillStyle = '#8a929a'; rr(ctx, cx + s * R * .5 - (s > 0 ? 0 : R * .4), cy + R * .05, R * .4, R * .45, R * .06); ctx.fill(); });
    tag(ctx, cx, cy + R * .9, '10m×6m', R, { fs: .13 });   },
  // ニカイダテ・ゴースト：2階を建てたがる倉庫のおばけ。屋内貯蔵所は「平屋」
  nikaidate(ctx, cx, cy, R, t) {
    const b = Math.sin(t / 10) * R * .04;
    ctx.fillStyle = 'rgba(220,225,245,.92)'; rr(ctx, cx - R * .6, cy - R * .1 + b, R * 1.2, R * .8, R * .1); ctx.fill(); ctx.strokeStyle = '#6a7aa8'; ctx.lineWidth = R * .04; ctx.stroke();
    ctx.globalAlpha = .55; rr(ctx, cx - R * .5, cy - R * .75 + b, R * 1.0, R * .62, R * .1); ctx.fill(); ctx.stroke(); ctx.globalAlpha = 1;
    bigX(ctx, cx, cy - R * .45 + b, R * .2, R * .06);
    cuteFace(ctx, cx, cy + R * .25 + b, R * .7, 'o');
    tag(ctx, cx, cy + R * .88, '平屋', R, { fs: .14 });   },
  // ロッピャク・ポット：小さなタンクを4つ目まで置こうとする。「1基600L・3基まで」
  yottsume(ctx, cx, cy, R, t) {
    [-.75, -.25, .25].forEach((x, i) => { cuteBody(ctx, cx + R * x, cy + R * .15, R * .3, ['#5aa8e8', '#e8a83a', '#8ac860'][i]); });
    ctx.save(); ctx.globalAlpha = .75; cuteBody(ctx, cx + R * .75, cy + R * .15, R * .3, '#c8a0e8'); ctx.restore(); bigX(ctx, cx + R * .75, cy + R * .12, R * .16, R * .05);
    [-.75, -.25, .25].forEach(x => { eyes(ctx, cx + R * x, cy + R * .15, R * .08, R * .045); });
    tag(ctx, cx, cy - R * .5, '600L×3', R, { fs: .13 });     tag(ctx, cx + R * .75, cy + R * .65, '4つ目', R, { fs: .12 });
  },
  // ノザラシ・ドラム：屋根のない外に置かれたドラム缶。ガソリンは置けない
  nozarashi(ctx, cx, cy, R, t) {
    ctx.fillStyle = 'rgba(160,170,190,.9)'; [[-.3, -.85, .25], [0, -.92, .3], [.3, -.85, .25]].forEach(([x, y, r]) => { ctx.beginPath(); ctx.arc(cx + R * x, cy + R * y, R * r, 0, 7); ctx.fill(); });
    ctx.strokeStyle = 'rgba(90,140,220,.8)'; ctx.lineWidth = R * .02; for (let i = 0; i < 6; i++) { const k = ((t / 20 + i / 6) % 1); ctx.beginPath(); ctx.moveTo(cx + R * (-.4 + i * .16), cy - R * (.6 - k * .5)); ctx.lineTo(cx + R * (-.43 + i * .16), cy - R * (.5 - k * .5)); ctx.stroke(); }
    ctx.fillStyle = lin(ctx, cx - R * .45, 0, cx + R * .45, 0, ['#4a8ad8', '#2a5aa8', '#1a3a78']); rr(ctx, cx - R * .45, cy - R * .3, R * .9, R * 1.05, R * .1); ctx.fill(); ctx.strokeStyle = '#0a1a48'; ctx.lineWidth = R * .04; ctx.stroke();
    ctx.strokeStyle = '#1a3a78'; ctx.lineWidth = R * .03; [0, .35, .7].forEach(y => { ctx.beginPath(); ctx.moveTo(cx - R * .45, cy - R * .1 + R * y); ctx.lineTo(cx + R * .45, cy - R * .1 + R * y); ctx.stroke(); });
    cuteFace(ctx, cx, cy + R * .1, R * .7, 'smile');
    tag(ctx, cx, cy + R * .92, 'ガソリン×', R, { fs: .12 });   },
  // ジュウゴバイ・ショウニン：店でじょうごを使って詰め替える商人。「第1種15倍以下・第2種40倍以下」
  tsumekae(ctx, cx, cy, R, t) {
    cuteBody(ctx, cx - R * .1, cy + R * .1, R * .75, '#e8c87a');
    ctx.fillStyle = '#3a7a4a'; ctx.beginPath(); ctx.ellipse(cx - R * .1, cy - R * .42, R * .5, R * .15, 0, 0, 7); ctx.fill(); ctx.beginPath(); ctx.ellipse(cx - R * .1, cy - R * .55, R * .28, R * .2, 0, Math.PI, 0); ctx.fill();
    cuteFace(ctx, cx - R * .1, cy + R * .05, R * .75, 'smile');
    ctx.save(); ctx.translate(cx + R * .65, cy - R * .05); ctx.fillStyle = '#c8ccd0'; ctx.beginPath(); ctx.moveTo(-R * .2, -R * .2); ctx.lineTo(R * .2, -R * .2); ctx.lineTo(R * .03, R * .1); ctx.lineTo(R * .03, R * .3); ctx.lineTo(-R * .03, R * .3); ctx.lineTo(-R * .03, R * .1); ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#5a6270'; ctx.lineWidth = R * .02; ctx.stroke(); ctx.restore();
    can(ctx, cx + R * .5, cy + R * .3, R * .3, R * .38, '#d84a3a', R);
    bigX(ctx, cx + R * .65, cy + R * .05, R * .22, R * .05);
    tag(ctx, cx, cy + R * .9, '15倍・40倍', R, { fs: .11 });   },

  // ---- 物理・化学の国（P）----
  // サンヨウソ・ドラゴン：3つの玉「可燃物・酸素・点火源」を持つ子竜
  sanyouso(ctx, cx, cy, R, t) {
    [-1, 1].forEach(s => { ctx.fillStyle = '#f08a5a'; ctx.beginPath(); ctx.moveTo(cx + s * R * .35, cy - R * .1); ctx.quadraticCurveTo(cx + s * R * .95, cy - R * .6, cx + s * R * .85, cy + R * .05); ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#8a3a1a'; ctx.lineWidth = R * .03; ctx.stroke(); });
    cuteBody(ctx, cx, cy + R * .05, R * .72, '#f07a4a');
    [-1, 1].forEach(s => { ctx.fillStyle = '#ffe0a0'; ctx.beginPath(); ctx.moveTo(cx + s * R * .15, cy - R * .5); ctx.lineTo(cx + s * R * .25, cy - R * .78); ctx.lineTo(cx + s * R * .35, cy - R * .45); ctx.fill(); });
    cuteFace(ctx, cx, cy + R * .02, R * .72, 'smile');
    [['可燃物', '#a07040'], ['酸素', '#5ab0e8'], ['点火源', '#ff7a2a']].forEach(([n, c], i) => { const x = cx + (i - 1) * R * .62, y = cy + R * .78; ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, R * .2, 0, 7); ctx.fill(); ctx.strokeStyle = shade(c, -.5); ctx.lineWidth = R * .02; ctx.stroke(); txt(ctx, x, y, n, R * .1, '#fff'); });
    tag(ctx, cx, cy - R * .9, '3要素', R, { fs: .14 });   },
  // ヨツモエ・ランタン：4つの窓に「燃焼の四要素」（可燃物・火源・酸素・高温の維持）
  yotsumoe(ctx, cx, cy, R, t) {
    ctx.fillStyle = '#5a4a3a'; ctx.fillRect(cx - R * .05, cy - R * .95, R * .1, R * .2); ctx.strokeStyle = '#5a4a3a'; ctx.lineWidth = R * .05; ctx.beginPath(); ctx.arc(cx, cy - R * .95, R * .12, Math.PI, 0); ctx.stroke();
    ctx.fillStyle = '#6a5a48'; rr(ctx, cx - R * .7, cy - R * .78, R * 1.4, R * .16, R * .05); ctx.fill(); rr(ctx, cx - R * .7, cy + R * .58, R * 1.4, R * .16, R * .05); ctx.fill();
    ['可燃物', '火源', '酸素', '高温'].forEach((n, i) => { const x = cx - R * .62 + (i % 2) * R * .64, y = cy - R * .6 + Math.floor(i / 2) * R * .6; ctx.fillStyle = 'rgba(255,230,150,.95)'; rr(ctx, x, y, R * .6, R * .56, R * .05); ctx.fill(); ctx.strokeStyle = '#6a5a48'; ctx.lineWidth = R * .03; ctx.stroke(); flame(ctx, x + R * .3, y + R * .3, R * .15, t + i * 9); txt(ctx, x + R * .3, y + R * .47, n, R * .11, '#7a3a10'); });
    cuteFace(ctx, cx, cy - R * .02, R * .55, 'smile');
  },
  // インカテン・ウィスプ：温度計に「引火点」と、もっと上に「発火点」
  inkaten(ctx, cx, cy, R, t) {
    glow(ctx, cx - R * .2, cy, R * .8, 'rgba(160,220,255,.6)', 'rgba(160,220,255,0)');
    cuteBody(ctx, cx - R * .2, cy + R * .05, R * .58, '#8ad0f8');
    flame(ctx, cx - R * .2, cy - R * .55, R * .22, t, '#e0f6ff', '#5ab0f0');
    cuteFace(ctx, cx - R * .2, cy + R * .05, R * .58, 'o');
    ctx.fillStyle = '#fff'; rr(ctx, cx + R * .55, cy - R * .8, R * .18, R * 1.35, R * .09); ctx.fill(); ctx.strokeStyle = '#557'; ctx.lineWidth = R * .025; ctx.stroke(); ctx.fillStyle = '#e33'; ctx.beginPath(); ctx.arc(cx + R * .64, cy + R * .62, R * .14, 0, 7); ctx.fill(); ctx.fillRect(cx + R * .6, cy - R * .2, R * .08, R * .8);
    tag(ctx, cx + R * .3, cy + R * .25, '引火点', R, { fs: .12 }); tag(ctx, cx + R * .3, cy - R * .55, '発火点', R, { fs: .12 });
    tag(ctx, cx - R * .2, cy + R * .82, '燃焼範囲', R, { fs: .12, color: '#336' });   },
  // ジネンモエ・ボロ：油のしみた布が積み重なって、熱がこもる
  jinenmoe(ctx, cx, cy, R, t) {
    ['#c8a070', '#b89060', '#d8b080', '#a88050'].forEach((c, i) => { ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(cx + (i % 2 ? .15 : -.15) * R, cy + R * (.55 - i * .22), R * (.85 - i * .12), R * .16, (i - 1.5) * .06, 0, 7); ctx.fill(); ctx.strokeStyle = '#6a4a2a'; ctx.lineWidth = R * .025; ctx.stroke(); ctx.fillStyle = 'rgba(160,110,30,.45)'; ctx.beginPath(); ctx.ellipse(cx + R * (.2 - i * .1), cy + R * (.55 - i * .22), R * .2, R * .06, 0, 0, 7); ctx.fill(); });
    ctx.strokeStyle = 'rgba(255,120,40,.7)'; ctx.lineWidth = R * .03; for (let i = 0; i < 3; i++) { const k = ((t / 30 + i / 3) % 1); ctx.beginPath(); ctx.moveTo(cx + R * (-.3 + i * .3), cy - R * (.25 + k * .4)); ctx.quadraticCurveTo(cx + R * (-.25 + i * .3), cy - R * (.35 + k * .4), cx + R * (-.3 + i * .3), cy - R * (.45 + k * .4)); ctx.stroke(); }
    cuteFace(ctx, cx, cy + R * .05, R * .6, 'o');
    tag(ctx, cx, cy - R * .88, '乾性油', R, { fs: .12 });   },
  // モエサカル王：炎の冠と炎のマント
  moesakaru(ctx, cx, cy, R, t) {
    for (let i = 0; i < 7; i++) flame(ctx, cx + (i - 3) * R * .3, cy + R * .45 - Math.abs(i - 3) * R * .08, R * .32, t + i * 7);
    cuteBody(ctx, cx, cy, R * .78, '#ff7a3a');
    ctx.fillStyle = lin(ctx, 0, cy - R * 1.0, 0, cy - R * .55, ['#ffe680', '#d8a020']); ctx.beginPath(); ctx.moveTo(cx - R * .4, cy - R * .56); for (let i = 0; i <= 4; i++) ctx.lineTo(cx - R * .4 + i * R * .2, cy - R * (i % 2 ? .72 : .98)); ctx.lineTo(cx + R * .4, cy - R * .56); ctx.fill(); ctx.strokeStyle = '#8a6418'; ctx.lineWidth = R * .03; ctx.stroke();
    cuteFace(ctx, cx, cy - R * .02, R * .78, 'smug');
  },
  // キエヌ・トーチ：消えないたいまつ。まわりに消し方「冷却・窒息・除去・抑制」
  kienu(ctx, cx, cy, R, t) {
    ctx.fillStyle = lin(ctx, cx - R * .1, 0, cx + R * .1, 0, ['#a07040', '#6a4420']); rr(ctx, cx - R * .13, cy - R * .1, R * .26, R * .95, R * .06); ctx.fill();
    flame(ctx, cx, cy - R * .35, R * .48, t);
    cuteFace(ctx, cx, cy - R * .3, R * .5, 'smug');
    [['冷却', -.85, -.5], ['窒息', .85, -.5], ['除去', -.85, .3], ['抑制', .85, .3]].forEach(([n, x, y]) => tag(ctx, cx + R * x * .8, cy + R * y, n, R, { fs: .13, color: '#2a6ab8' }));
  },
  // マチガイ・ショウカキ：油の火に棒状の水をかけて×。アルコールには「耐アルコール泡」
  machigai(ctx, cx, cy, R, t) {
    ctx.fillStyle = lin(ctx, cx - R * .35, 0, cx + R * .35, 0, ['#ff6a5a', '#c82a1a', '#8a1a10']); rr(ctx, cx - R * .35, cy - R * .5, R * .7, R * 1.25, R * .3); ctx.fill(); ctx.strokeStyle = '#5a1008'; ctx.lineWidth = R * .04; ctx.stroke();
    ctx.fillStyle = '#333'; rr(ctx, cx - R * .15, cy - R * .72, R * .3, R * .24, R * .05); ctx.fill(); ctx.strokeStyle = '#333'; ctx.lineWidth = R * .06; ctx.beginPath(); ctx.moveTo(cx + R * .1, cy - R * .62); ctx.quadraticCurveTo(cx + R * .55, cy - R * .7, cx + R * .65, cy - R * .4); ctx.stroke();
    ctx.strokeStyle = 'rgba(90,170,240,.9)'; ctx.lineWidth = R * .07; ctx.beginPath(); ctx.moveTo(cx + R * .65, cy - R * .4); ctx.lineTo(cx + R * .9, cy + R * .1); ctx.stroke(); flame(ctx, cx + R * .9, cy + R * .3, R * .22, t); bigX(ctx, cx + R * .82, cy - R * .1, R * .16, R * .05);
    cuteFace(ctx, cx, cy + R * .1, R * .6, 'o');
    tag(ctx, cx - R * .2, cy + R * .92, '耐アルコール泡', R, { fs: .12 });   },
  // エービーシー・スライム：A（白・普通）B（黄・油）C（青・電気）の3つ
  abckonran(ctx, cx, cy, R, t) {
    [['A', '#f4f4f4', '普通'], ['B', '#f2c94a', '油'], ['C', '#4a8ad8', '電気']].forEach(([k, c, n], i) => { const x = cx + (i - 1) * R * .62, y = cy + R * (i === 1 ? -.15 : .15); cuteBody(ctx, x, y, R * .38, c); txt(ctx, x, y - R * .12, k, R * .2, i === 0 ? '#333' : '#fff'); eyes(ctx, x, y + R * .08, R * .1, R * .05); tag(ctx, x, y + R * .48, n, R, { fs: .12, color: '#333' }); });
    tag(ctx, cx, cy - R * .8, 'B火災', R, { fs: .13 });   },
  // セイデンキ・ネコ：毛が逆立ってパチパチ。しっぽの先に「アース」
  seidenki(ctx, cx, cy, R, t) {
    for (let i = 0; i < 18; i++) { const a = i / 18 * 6.28; ctx.strokeStyle = '#e8d8f8'; ctx.lineWidth = R * .05; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * R * .55, cy + Math.sin(a) * R * .5); ctx.lineTo(cx + Math.cos(a) * R * .72, cy + Math.sin(a) * R * .66); ctx.stroke(); }
    [-1, 1].forEach(s => { ctx.fillStyle = '#d8c8f0'; ctx.beginPath(); ctx.moveTo(cx + s * R * .2, cy - R * .5); ctx.lineTo(cx + s * R * .45, cy - R * .85); ctx.lineTo(cx + s * R * .55, cy - R * .35); ctx.fill(); ctx.strokeStyle = '#6a5a8a'; ctx.lineWidth = R * .03; ctx.stroke(); });
    cuteBody(ctx, cx, cy, R * .62, '#d8c8f0');
    cuteFace(ctx, cx, cy - R * .02, R * .62, 'o');
    ctx.strokeStyle = '#ffd23a'; ctx.lineWidth = R * .035; for (let i = 0; i < 3; i++) { if (Math.sin(t / 4 + i * 2) < 0) continue; const x = cx + R * (-.7 + i * .7), y = cy - R * .75; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + R * .08, y + R * .1); ctx.lineTo(x - R * .02, y + R * .14); ctx.lineTo(x + R * .06, y + R * .26); ctx.stroke(); }
    ctx.strokeStyle = '#6a5a8a'; ctx.lineWidth = R * .05; ctx.beginPath(); ctx.moveTo(cx + R * .55, cy + R * .4); ctx.quadraticCurveTo(cx + R * .9, cy + R * .5, cx + R * .85, cy + R * .85); ctx.stroke();
    tag(ctx, cx + R * .5, cy + R * .9, 'アース', R, { fs: .12, color: '#336' });   },
  // ミズブッカケ大将：何にでも水をぶっかける。油の火事は広がる
  mizubukkake(ctx, cx, cy, R, t) {
    cuteBody(ctx, cx - R * .1, cy + R * .05, R * .78, '#5a8ad0');
    ctx.fillStyle = '#2a3a6a'; rr(ctx, cx - R * .55, cy - R * .62, R * .9, R * .18, R * .06); ctx.fill(); ctx.fillStyle = '#d33'; ctx.beginPath(); ctx.moveTo(cx - R * .1, cy - R * .62); ctx.quadraticCurveTo(cx + R * .15, cy - R * .9, cx, cy - R * .58); ctx.fill();
    cuteFace(ctx, cx - R * .1, cy, R * .78, 'smug');
    ctx.save(); ctx.translate(cx + R * .65, cy - R * .25); ctx.rotate(.6); ctx.fillStyle = lin(ctx, -R * .2, 0, R * .2, 0, ['#c8ccd0', '#7a8490']); ctx.beginPath(); ctx.moveTo(-R * .2, -R * .2); ctx.lineTo(R * .2, -R * .2); ctx.lineTo(R * .15, R * .2); ctx.lineTo(-R * .15, R * .2); ctx.fill(); ctx.restore();
    ctx.fillStyle = 'rgba(90,170,240,.8)'; for (let i = 0; i < 6; i++) { const k = ((t / 15 + i / 6) % 1); ctx.beginPath(); ctx.arc(cx + R * (.85 + k * .1), cy - R * .1 + k * R * .6, R * .05, 0, 7); ctx.fill(); }
    flame(ctx, cx + R * .7, cy + R * .65, R * .2, t); flame(ctx, cx + R * .95, cy + R * .7, R * .16, t + 5);
    tag(ctx, cx - R * .2, cy + R * .92, '水×', R, { fs: .12 });   },
  // ミツガワリ・スライム：氷・水・湯気の3つの姿
  mitsugawari(ctx, cx, cy, R, t) {
    ctx.fillStyle = lin(ctx, cx - R * .95, cy - R * .1, cx - R * .45, cy + R * .4, ['#ffffff', '#a8d8f8']); rr(ctx, cx - R * .95, cy - R * .05, R * .5, R * .5, R * .08); ctx.fill(); ctx.strokeStyle = '#5a8ab8'; ctx.lineWidth = R * .03; ctx.stroke(); eyes(ctx, cx - R * .7, cy + R * .2, R * .1, R * .05);
    cuteBody(ctx, cx, cy + R * .05, R * .42, '#4aa0e8'); eyes(ctx, cx, cy + R * .1, R * .11, R * .055);
    [[.7, -.1, .22], [.88, .05, .16], [.6, .08, .17]].forEach(([x, y, r]) => { ctx.fillStyle = 'rgba(235,240,250,.95)'; ctx.beginPath(); ctx.arc(cx + R * x, cy + R * y, R * r, 0, 7); ctx.fill(); }); eyes(ctx, cx + R * .7, cy, R * .08, R * .045);
    txt(ctx, cx - R * .35, cy - R * .32, '融解→', R * .1, '#2a6ab8'); txt(ctx, cx + R * .35, cy - R * .32, '蒸発→', R * .1, '#2a6ab8');
    tag(ctx, cx, cy + R * .7, '昇華', R, { fs: .13 });   },
  // ウキシズミ・ガメ：ガソリン（0.7）は浮き、二硫化炭素（1.3）は沈む
  ukishizumi(ctx, cx, cy, R, t) {
    ctx.fillStyle = 'rgba(90,170,230,.55)'; ctx.fillRect(cx - R, cy, R * 2, R * .9); ctx.strokeStyle = 'rgba(40,110,180,.8)'; ctx.lineWidth = R * .03; ctx.beginPath(); for (let x = -1; x <= 1; x += .1) ctx.lineTo(cx + R * x, cy + Math.sin(x * 9 + t / 8) * R * .03); ctx.stroke();
    ctx.fillStyle = '#6aa04a'; [-1, 1].forEach(s => { ctx.beginPath(); ctx.ellipse(cx + s * R * .55, cy + R * .05, R * .14, R * .08, s * .4, 0, 7); ctx.fill(); });
    ctx.fillStyle = lin(ctx, 0, cy - R * .5, 0, cy + R * .1, ['#9acb5a', '#4a7a2a']); ctx.beginPath(); ctx.ellipse(cx, cy - R * .05, R * .55, R * .4, 0, Math.PI, 0); ctx.fill(); ctx.strokeStyle = '#2a4a1a'; ctx.lineWidth = R * .03; ctx.stroke();
    ctx.strokeStyle = 'rgba(40,70,20,.5)'; [[-.2, -.3], [.2, -.3], [0, -.18]].forEach(([x, y]) => { ctx.beginPath(); ctx.arc(cx + R * x, cy + R * y, R * .12, 0, 7); ctx.stroke(); });
    ctx.fillStyle = '#9acb5a'; ctx.beginPath(); ctx.arc(cx - R * .6, cy - R * .2, R * .22, 0, 7); ctx.fill(); ctx.stroke(); eyes(ctx, cx - R * .62, cy - R * .22, R * .08, R * .045);
    tag(ctx, cx + R * .55, cy - R * .62, '0.7 浮く', R, { fs: .11 }); tag(ctx, cx + R * .3, cy + R * .65, '1.3 沈む', R, { fs: .11, color: '#336' });   },
  // ヨンテンニ・ナベ：熱をどんどん食べる鍋。「熱量＝比熱×質量×温度差」
  netsukui(ctx, cx, cy, R, t) {
    for (let i = 0; i < 3; i++) flame(ctx, cx + (i - 1) * R * .35, cy + R * .7, R * .2, t + i * 5);
    ctx.fillStyle = lin(ctx, cx - R * .8, 0, cx + R * .8, 0, ['#9aa4ae', '#d8dde2', '#6a747e']); ctx.beginPath(); ctx.moveTo(cx - R * .75, cy - R * .2); ctx.lineTo(cx + R * .75, cy - R * .2); ctx.quadraticCurveTo(cx + R * .7, cy + R * .55, cx, cy + R * .55); ctx.quadraticCurveTo(cx - R * .7, cy + R * .55, cx - R * .75, cy - R * .2); ctx.fill(); ctx.strokeStyle = '#3a424a'; ctx.lineWidth = R * .04; ctx.stroke();
    [-1, 1].forEach(s => { ctx.strokeStyle = '#3a424a'; ctx.lineWidth = R * .06; ctx.beginPath(); ctx.moveTo(cx + s * R * .75, cy - R * .1); ctx.lineTo(cx + s * R * .95, cy - R * .15); ctx.stroke(); });
    cuteFace(ctx, cx, cy + R * .12, R * .6, 'smile');
    tag(ctx, cx, cy - R * .82, '比熱4.2', R, { fs: .12, color: '#336' });   },
  // フクラミ・ドラム：温まってふくらむ。伝導・対流・放射の矢印、「すき間を残す」
  fukurami(ctx, cx, cy, R, t) {
    const k = 1 + Math.sin(t / 10) * .04;
    ctx.save(); ctx.translate(cx, cy); ctx.scale(k * 1.08, 1); ctx.fillStyle = lin(ctx, -R * .5, 0, R * .5, 0, ['#f08a4a', '#c84a1a', '#8a2a0a']); rr(ctx, -R * .5, -R * .5, R * 1.0, R * 1.05, R * .25); ctx.fill(); ctx.strokeStyle = '#4a1a08'; ctx.lineWidth = R * .04; ctx.stroke(); ctx.restore();
    ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(cx - R * .45, cy - R * .45, R * .9, R * .12);
    cuteFace(ctx, cx, cy + R * .1, R * .62, 'o');
    tag(ctx, cx, cy - R * .62, 'すき間', R, { fs: .13 });     tag(ctx, cx, cy + R * .82, '伝導対流放射', R, { fs: .13, color: '#336' });   },
  // フットウ大魔人：泡がぼこぼこ。「沸点：蒸気圧＝外の圧力」
  futtou(ctx, cx, cy, R, t) {
    cuteBody(ctx, cx, cy, R * .9, '#e8603a');
    for (let i = 0; i < 6; i++) { const k = ((t / 20 + i / 6) % 1); ctx.fillStyle = `rgba(255,220,200,${1 - k})`; ctx.beginPath(); ctx.arc(cx + R * (-.6 + i * .24), cy - R * (.6 + k * .5), R * (.06 + k * .06), 0, 7); ctx.fill(); }
    [-1, 1].forEach(s => { ctx.fillStyle = '#ffd0a0'; ctx.beginPath(); ctx.moveTo(cx + s * R * .25, cy - R * .62); ctx.lineTo(cx + s * R * .4, cy - R * .92); ctx.lineTo(cx + s * R * .5, cy - R * .55); ctx.fill(); });
    cuteFace(ctx, cx, cy - R * .02, R * .9, 'smug');
    tag(ctx, cx, cy + R * .85, '沸点', R, { fs: .12 });   },
  // ゴチャマゼ・ツボ：中に「単体・化合物・混合物」がごちゃまぜ
  gochamaze(ctx, cx, cy, R, t) {
    ctx.fillStyle = lin(ctx, cx - R * .7, 0, cx + R * .7, 0, ['#d8a878', '#a87040', '#7a4a20']); ctx.beginPath(); ctx.moveTo(cx - R * .35, cy - R * .6); ctx.quadraticCurveTo(cx - R * .9, cy - R * .2, cx - R * .6, cy + R * .6); ctx.lineTo(cx + R * .6, cy + R * .6); ctx.quadraticCurveTo(cx + R * .9, cy - R * .2, cx + R * .35, cy - R * .6); ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#4a2a10'; ctx.lineWidth = R * .04; ctx.stroke();
    [['O₂', '#5ab0e8'], ['H₂O', '#4a8ad8'], ['空気', '#c8c8d0']].forEach(([n, c], i) => { const x = cx + (i - 1) * R * .32, y = cy - R * (.72 + (i % 2) * .12) + Math.sin(t / 8 + i) * R * .03; ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, R * .15, 0, 7); ctx.fill(); txt(ctx, x, y, n, R * .09, '#fff'); });
    cuteFace(ctx, cx, cy + R * .05, R * .62, 'smug');
    tag(ctx, cx, cy + R * .82, '混合物', R, { fs: .12 });   },
  // カズアワズ・ハカセ：黒板に反応式。「1molは22.4L」
  kazuawazu(ctx, cx, cy, R, t) {
    ctx.fillStyle = '#2a4a3a'; rr(ctx, cx - R * .95, cy - R * .9, R * 1.9, R * .6, R * .05); ctx.fill(); ctx.strokeStyle = '#8a6a3a'; ctx.lineWidth = R * .05; ctx.stroke();
    txt(ctx, cx, cy - R * .72, '2H₂＋O₂→2H₂O', R * .15, '#fff'); txt(ctx, cx, cy - R * .48, '1mol＝22.4L', R * .13, '#ffe680');
    cuteBody(ctx, cx, cy + R * .3, R * .58, '#e8e0d0');
    ctx.fillStyle = '#ddd'; ctx.beginPath(); ctx.ellipse(cx - R * .45, cy - R * .05, R * .15, R * .12, 0, 0, 7); ctx.ellipse(cx + R * .45, cy - R * .05, R * .15, R * .12, 0, 0, 7); ctx.fill();
    cuteFace(ctx, cx, cy + R * .3, R * .58, 'o');
    ctx.strokeStyle = '#333'; ctx.lineWidth = R * .025; [-1, 1].forEach(s => { ctx.beginPath(); ctx.arc(cx + s * R * .16, cy + R * .3, R * .1, 0, 7); ctx.stroke(); });
  },
  // サビツキ・ナイト：さびた鎧。「酸化と還元は同時」
  sabitsuki(ctx, cx, cy, R, t) {
    ctx.fillStyle = lin(ctx, cx - R * .6, 0, cx + R * .6, 0, ['#b8c0c8', '#e8ecf0', '#8a929a']); ctx.beginPath(); ctx.ellipse(cx, cy - R * .25, R * .5, R * .45, 0, Math.PI, 0); ctx.lineTo(cx + R * .5, cy + R * .1); ctx.lineTo(cx - R * .5, cy + R * .1); ctx.fill(); ctx.strokeStyle = '#4a5260'; ctx.lineWidth = R * .04; ctx.stroke();
    rr(ctx, cx - R * .58, cy + R * .1, R * 1.16, R * .62, R * .14); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(180,90,30,.7)'; [[-.3, -.4], [.25, .3], [-.35, .45], [.3, -.15]].forEach(([x, y]) => { ctx.beginPath(); ctx.ellipse(cx + R * x, cy + R * y, R * .1, R * .07, x, 0, 7); ctx.fill(); });
    ctx.fillStyle = '#1a1a2a'; rr(ctx, cx - R * .35, cy - R * .32, R * .7, R * .26, R * .08); ctx.fill(); eyes(ctx, cx, cy - R * .19, R * .14, R * .07);
    ctx.fillStyle = '#d33'; ctx.beginPath(); ctx.moveTo(cx, cy - R * .7); ctx.quadraticCurveTo(cx + R * .3, cy - R * 1.0, cx + R * .15, cy - R * .65); ctx.fill();
    tag(ctx, cx, cy + R * .88, '酸化・還元', R, { fs: .12 });   },
  // ペーハーナナ・ゼリー：左が酸（赤）、右が塩基（青）。まん中に「pH7」
  suppaniga(ctx, cx, cy, R, t) {
    ctx.save(); ctx.beginPath(); ctx.rect(cx - R * 1.2, cy - R * 1.2, R * 1.2, R * 2.4); ctx.clip(); cuteBody(ctx, cx, cy, R * .8, '#ff6a7a'); ctx.restore();
    ctx.save(); ctx.beginPath(); ctx.rect(cx, cy - R * 1.2, R * 1.2, R * 2.4); ctx.clip(); cuteBody(ctx, cx, cy, R * .8, '#5a8ae8'); ctx.restore();
    cuteFace(ctx, cx, cy - R * .02, R * .8, 'o');
    tag(ctx, cx - R * .5, cy + R * .55, '酸', R, { fs: .12 }); tag(ctx, cx + R * .5, cy + R * .55, '塩基', R, { fs: .12, color: '#336' }); tag(ctx, cx, cy - R * .8, 'pH7', R, { fs: .13, color: '#333' });   },
  // タンソクサリ大王：炭素（C）の鎖をじゃらじゃら
  tansokusari(ctx, cx, cy, R, t) {
    cuteBody(ctx, cx, cy, R * .85, '#4a4a5a');
    ctx.fillStyle = lin(ctx, 0, cy - R * 1.0, 0, cy - R * .6, ['#ffe680', '#d8a020']); ctx.beginPath(); ctx.moveTo(cx - R * .4, cy - R * .6); for (let i = 0; i <= 4; i++) ctx.lineTo(cx - R * .4 + i * R * .2, cy - R * (i % 2 ? .76 : 1.0)); ctx.lineTo(cx + R * .4, cy - R * .6); ctx.fill();
    cuteFace(ctx, cx, cy - R * .02, R * .85, 'smug');
    for (let i = 0; i < 6; i++) { const a = -2.6 + i * .52 + Math.sin(t / 15) * .05, x = cx + Math.cos(a) * R * .95, y = cy + R * .35 + Math.sin(a) * -R * .45 + R * .3; ctx.fillStyle = '#2a2a38'; ctx.beginPath(); ctx.arc(x, y, R * .13, 0, 7); ctx.fill(); ctx.strokeStyle = '#8a8a9a'; ctx.lineWidth = R * .025; ctx.stroke(); txt(ctx, x, y, 'C', R * .13, '#fff'); }
    tag(ctx, cx, cy + R * .92, '炭素C', R, { fs: .12 });   },

  // ---- 危険物の性質の国（H）----
  // ルイチガイ・キメラ：6つの首に第1類〜第6類。まん中が第4類
  ruichigai(ctx, cx, cy, R, t) {
    const n = [['1', '酸化性固体', '#e8e8f0'], ['2', '可燃性固体', '#d8b048'], ['3', '自然発火・禁水', '#e87a3a'], ['5', '自己反応性', '#c84a8a'], ['6', '酸化性液体', '#8ac8e8']];
    n.forEach(([k, l, c], i) => { const a = Math.PI * (1.1 + i * .2), x = cx + Math.cos(a) * R * .72, y = cy - R * .05 + Math.sin(a) * R * .62; cuteBody(ctx, x, y, R * .2, c); txt(ctx, x, y - R * .04, k, R * .13, '#333'); eyes(ctx, x, y + R * .07, R * .06, R * .03); });
    cuteBody(ctx, cx, cy + R * .3, R * .45, '#f07a4a'); cuteFace(ctx, cx, cy + R * .3, R * .45, 'smug'); txt(ctx, cx, cy + R * .05, '4', R * .16, '#fff');
    tag(ctx, cx, cy + R * .88, '第4類', R, { fs: .13 });   },
  // アブラウキ・スライム：油は水に浮く。蒸気は下へ流れる
  aburauki(ctx, cx, cy, R, t) {
    ctx.fillStyle = 'rgba(90,170,230,.6)'; rr(ctx, cx - R * .95, cy + R * .3, R * 1.9, R * .5, R * .1); ctx.fill();
    cuteBody(ctx, cx - R * .15, cy + R * .02, R * .52, '#e8b840', 1.15, .9); cuteFace(ctx, cx - R * .15, cy, R * .52, 'smile');
    ctx.fillStyle = 'rgba(200,190,150,.55)'; for (let i = 0; i < 4; i++) { const k = (t / 25 + i / 4) % 1; ctx.beginPath(); ctx.ellipse(cx + R * (.4 + k * .5), cy + R * (.05 + k * .2), R * .16, R * .06, 0, 0, 7); ctx.fill(); }
    tag(ctx, cx + R * .55, cy - R * .2, '蒸気重い', R, { fs: .1, color: '#555' });     tag(ctx, cx - R * .1, cy + R * .62, '水に浮く', R, { fs: .11, color: '#246' });       },
  // ヒバナマキ・コゾウ：火花をまき散らす子ども
  hibanamaki(ctx, cx, cy, R, t) {
    cuteBody(ctx, cx, cy + R * .1, R * .58, '#f0a050'); ctx.fillStyle = '#5a3a2a'; ctx.beginPath(); ctx.ellipse(cx, cy - R * .38, R * .4, R * .15, 0, Math.PI, 0); ctx.fill();
    cuteFace(ctx, cx, cy + R * .08, R * .58, 'smug');
    for (let i = 0; i < 10; i++) { const a = i * .63 + t / 9, d = R * (.7 + (i % 3) * .08); ctx.fillStyle = i % 2 ? '#ffe040' : '#ff8a2a'; ctx.beginPath(); ctx.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d * .8, R * .035, 0, 7); ctx.fill(); }
    tag(ctx, cx - R * .45, cy - R * .78, '密栓', R, { fs: .11 }); tag(ctx, cx + R * .45, cy - R * .78, '換気', R, { fs: .11 });       },
  // アワツブシ・ガニ：泡をつぶすカニ。水は×、窒息消火
  awatsubushi(ctx, cx, cy, R, t) {
    [-1, 1].forEach(s => { ctx.strokeStyle = '#a83a2a'; ctx.lineWidth = R * .07; ctx.beginPath(); ctx.moveTo(cx + s * R * .4, cy); ctx.lineTo(cx + s * R * .7, cy - R * .3); ctx.stroke(); ctx.fillStyle = '#e8503a'; ctx.beginPath(); ctx.arc(cx + s * R * .75, cy - R * .4, R * .17, 0, 7); ctx.fill(); ctx.strokeStyle = '#6a1a10'; ctx.lineWidth = R * .025; ctx.stroke(); ctx.fillStyle = '#ffe8e0'; ctx.beginPath(); ctx.moveTo(cx + s * R * .75, cy - R * .4); ctx.lineTo(cx + s * R * .92, cy - R * .5); ctx.lineTo(cx + s * R * .9, cy - R * .32); ctx.fill(); });
    for (let i = 0; i < 4; i++) { ctx.strokeStyle = '#a83a2a'; ctx.lineWidth = R * .04; [-1, 1].forEach(s => { ctx.beginPath(); ctx.moveTo(cx + s * R * .35, cy + R * (.1 + i * .08)); ctx.lineTo(cx + s * R * .6, cy + R * (.25 + i * .1)); ctx.stroke(); }); }
    cuteBody(ctx, cx, cy + R * .05, R * .5, '#e8503a', 1.2, .85); cuteFace(ctx, cx, cy + R * .02, R * .5, 'o');
    ctx.fillStyle = 'rgba(255,255,255,.9)'; for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(cx + R * (-.6 + i * .3), cy - R * (.55 + (i % 2) * .1), R * .08, 0, 7); ctx.fill(); }
    tag(ctx, cx, cy + R * .7, '窒息', R, { fs: .11 }); tag(ctx, cx, cy - R * .85, '水×', R, { fs: .11 });   },
  // ダイヨンルイ将軍：かぶとに「4」
  yonrui(ctx, cx, cy, R, t) {
    cuteBody(ctx, cx, cy + R * .08, R * .78, '#e86a3a');
    ctx.fillStyle = lin(ctx, 0, cy - R * .8, 0, cy - R * .35, ['#5a5a6a', '#2a2a3a']); ctx.beginPath(); ctx.ellipse(cx, cy - R * .35, R * .62, R * .32, 0, Math.PI, 0); ctx.fill(); ctx.fillRect(cx - R * .72, cy - R * .38, R * 1.44, R * .08);
    ctx.fillStyle = '#e8c040'; ctx.beginPath(); ctx.moveTo(cx, cy - R * .62); ctx.quadraticCurveTo(cx - R * .5, cy - R * .8, cx - R * .55, cy - R * 1.0); ctx.quadraticCurveTo(cx - R * .2, cy - R * .8, cx, cy - R * .7); ctx.quadraticCurveTo(cx + R * .2, cy - R * .8, cx + R * .55, cy - R * 1.0); ctx.quadraticCurveTo(cx + R * .5, cy - R * .8, cx, cy - R * .62); ctx.fill(); txt(ctx, cx, cy - R * .5, '4', R * .2, '#ffe680');
    cuteFace(ctx, cx, cy + R * .08, R * .78, 'smug');
      },
  // ゴジュウ・アサシン：黒紫・短剣・50
  tokushu(ctx, cx, cy, R, t) {
    const [bx, by] = hfolk(ctx, cx, cy, R, t, 'toku', '50', { mood: 'smug' });
    ctx.fillStyle = '#3a1a4a'; ctx.beginPath(); ctx.moveTo(bx - R * .55, by - R * .1); ctx.quadraticCurveTo(bx, by - R * .95, bx + R * .55, by - R * .1); ctx.quadraticCurveTo(bx, by - R * .5, bx - R * .55, by - R * .1); ctx.fill();
    tag(ctx, cx, cy - R * .85, '100℃', R, { fs: .11 }); tag(ctx, cx, cy + R * .82, '−20℃・40℃', R, { fs: .1, color: '#424' });   },
  // マイナス45・エーテル：ねむり薬。引火点−45℃がいちばん低い
  ether(ctx, cx, cy, R, t) {
    const [bx, by] = hfolk(ctx, cx, cy, R, t, 'toku', '50', {});
    ctx.fillStyle = '#7a4aa0'; ctx.beginPath(); ctx.ellipse(bx, by - R * .1, R * .3, R * .14, 0, 0, 7); ctx.fill(); sleepy(ctx, bx, by - R * .1, R * .15, R * .07);
    txt(ctx, bx + R * .45, by - R * .6, 'Zz', R * .16, '#8a6ab8');
    tag(ctx, cx - R * .3, cy - R * .82, '−45℃', R, { fs: .11 }); tag(ctx, cx, cy + R * .82, '麻酔', R, { fs: .11, color: '#424' });   },
  // キュウジュウ・ニリュウ：水の中にしずむ。発火点90℃
  nisuika(ctx, cx, cy, R, t) {
    ctx.fillStyle = 'rgba(90,170,230,.35)'; rr(ctx, cx - R * .85, cy - R * .5, R * 1.7, R * 1.2, R * .1); ctx.fill(); ctx.strokeStyle = 'rgba(40,110,180,.7)'; ctx.lineWidth = R * .03; ctx.stroke();
    [-1, 1].forEach(s => { ctx.fillStyle = '#3a1a4a'; ctx.beginPath(); ctx.moveTo(cx + s * R * .2, cy - R * .2); ctx.lineTo(cx + s * R * .4, cy - R * .5); ctx.lineTo(cx + s * R * .45, cy - R * .1); ctx.fill(); });
    const [bx, by] = hfolk(ctx, cx, cy + R * .1, R, t, 'toku', '50', { mood: 'o', s: .9 });
    ctx.fillStyle = 'rgba(255,255,255,.7)'; for (let i = 0; i < 3; i++) { const k = (t / 20 + i / 3) % 1; ctx.beginPath(); ctx.arc(cx - R * .6 + i * R * .1, cy + R * .4 - k * R * .8, R * .04, 0, 7); ctx.fill(); }
    tag(ctx, cx, cy - R * .78, '90℃', R, { fs: .11 }); tag(ctx, cx, cy + R * .86, '水中保存', R, { fs: .11, color: '#246' });   },
  // アルデとプロピの双子：窒素ボンベ、水に溶ける
  futago(ctx, cx, cy, R, t) {
    [[-.42, '#8a5ab0', 'アルデ'], [.42, '#6a3a90', 'プロピ']].forEach(([x, c, n]) => { cuteBody(ctx, cx + R * x, cy + R * .1, R * .36, c); cuteFace(ctx, cx + R * x, cy + R * .08, R * .36, 'smile'); drop(ctx, cx + R * x - R * .28, cy + R * .3, R * .07); tag(ctx, cx + R * x, cy + R * .52, n, R, { fs: .1 }); });
    can(ctx, cx - R * .1, cy - R * .5, R * .2, R * .38, '#5a9a6a', R); txt(ctx, cx, cy - R * .3, 'N₂', R * .1, '#fff');
    tag(ctx, cx, cy - R * .8, 'N₂封入', R, { fs: .11 }); tag(ctx, cx, cy + R * .82, '21℃', R, { fs: .1, color: '#424' });   },
  // ミツヒクイ魔王：3つの首に「引火点・発火点・沸点」
  mitsuhikui(ctx, cx, cy, R, t) {
    cuteBody(ctx, cx, cy + R * .35, R * .55, '#5a2a7a');
    [[-.6, '引火点', '−45℃'], [0, '発火点', '90℃'], [.6, '沸点', '20℃']].forEach(([x, a, b], i) => { const y = cy - R * (.25 + (i === 1 ? .15 : 0)); ctx.strokeStyle = '#5a2a7a'; ctx.lineWidth = R * .12; ctx.beginPath(); ctx.moveTo(cx + R * x * .4, cy + R * .15); ctx.lineTo(cx + R * x, y); ctx.stroke(); cuteBody(ctx, cx + R * x, y, R * .24, '#7a4aa0'); eyes(ctx, cx + R * x, y + R * .02, R * .08, R * .04); tag(ctx, cx + R * x, y - R * .32, a, R, { fs: .09 }); tag(ctx, cx + R * x, cy + R * .75, b, R, { fs: .08, color: '#424' }); });
    crown(ctx, cx, cy - R * .5, R * .2, R);
  },
  // ニジュウイチ・フェンサー：赤・細剣・200
  fencer21(ctx, cx, cy, R, t) {
    const [bx, by] = hfolk(ctx, cx, cy, R, t, 's1', '200', { mood: 'smug' });
    ctx.fillStyle = '#2a2a3a'; ctx.beginPath(); ctx.ellipse(bx, by - R * .42, R * .3, R * .08, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(bx + R * .1, by - R * .45); ctx.quadraticCurveTo(bx + R * .4, by - R * .8, bx + R * .3, by - R * .4); ctx.fill();
    tag(ctx, cx, cy - R * .85, '21℃未満', R, { fs: .12 });   },
  // ニヒャク・ガソリン：オレンジ色に着色。走って静電気
  gasoline(ctx, cx, cy, R, t) {
    ctx.strokeStyle = 'rgba(255,150,40,.5)'; ctx.lineWidth = R * .04; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(cx - R * .95, cy + R * (-.1 + i * .15)); ctx.lineTo(cx - R * .7, cy + R * (-.1 + i * .15)); ctx.stroke(); }
    const [bx, by] = hfolk(ctx, cx, cy, R, t, 's1', '200', { mood: 'smile' });
    ctx.fillStyle = '#ff8a1a'; ctx.beginPath(); ctx.arc(bx, by - R * .3, R * .34, Math.PI * 1.05, Math.PI * 1.95); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillRect(bx - R * .3, by - R * .48, R * .6, R * .05);
    tag(ctx, cx, cy - R * .85, '−40℃', R, { fs: .1 }); tag(ctx, cx, cy + R * .82, '1.3〜6.0%', R, { fs: .11, color: '#246' });   },
  // ベンゼン・カオリドク：甘い香りと毒。冬に固まる
  benzen(ctx, cx, cy, R, t) {
    ctx.strokeStyle = '#3a3a4a'; ctx.lineWidth = R * .035; ctx.beginPath(); for (let i = 0; i <= 6; i++) { const a = i / 6 * 6.28 + .52; ctx.lineTo(cx - R * .12 + Math.cos(a) * R * .5, cy + R * .02 + Math.sin(a) * R * .5); } ctx.stroke();
    const [bx, by] = hfolk(ctx, cx, cy, R, t, 's1', '200', { mood: 'o' });
    ctx.strokeStyle = 'rgba(200,120,200,.7)'; ctx.lineWidth = R * .03; for (let i = 0; i < 3; i++) { ctx.beginPath(); for (let k = 0; k < 10; k++) ctx.lineTo(bx - R * .5 + i * R * .4 + Math.sin(k + t / 8) * R * .04, by - R * .5 - k * R * .03); ctx.stroke(); }
    tag(ctx, cx - R * .3, cy - R * .88, '−11℃', R, { fs: .1 }); tag(ctx, cx + R * .35, cy - R * .68, '4℃', R, { fs: .1 });   },
  // ヨンヒャク・アセトン：汗。水に溶ける→400
  aseton(ctx, cx, cy, R, t) {
    const [bx, by] = hfolk(ctx, cx, cy, R, t, 's1', '400', { mood: 'o', sol: 1 });
    ctx.fillStyle = 'rgba(150,210,255,.9)'; [[.35, -.35], [-.35, -.4], [.42, -.1]].forEach(([x, y]) => { ctx.beginPath(); ctx.ellipse(bx + R * x, by + R * y, R * .04, R * .07, 0, 0, 7); ctx.fill(); });
    tag(ctx, cx, cy - R * .85, '−20℃', R, { fs: .1 }); tag(ctx, cx, cy + R * .82, '耐アルコール泡', R, { fs: .12, color: '#246' });
  },
  // イチセキ大剣豪：冠。ガソリン・ベンゼン・トルエン・アセトン
  ichiseki(ctx, cx, cy, R, t) {
    const [bx, by] = hfolk(ctx, cx, cy, R, t, 's1', '200', { mood: 'smug', s: 1.15 });
    crown(ctx, bx, by - R * .55, R * .4, R);
    tag(ctx, cx, cy + R * .9, '〜ン', R, { fs: .09 });   },
  // スケスケ・マドウシ：青白く透ける・杖・400
  sukesuke(ctx, cx, cy, R, t) {
    ctx.globalAlpha = .8; const [bx, by] = hfolk(ctx, cx, cy, R, t, 'alc', '400', { sol: 1 }); ctx.globalAlpha = 1;
    ctx.fillStyle = '#6a7ab8'; ctx.beginPath(); ctx.moveTo(bx - R * .4, by - R * .38); ctx.lineTo(bx, by - R * 1.0); ctx.lineTo(bx + R * .4, by - R * .38); ctx.fill();
    tag(ctx, cx, cy + R * .82, 'C1〜3', R, { fs: .1, color: '#246' });   },
  // シツメイ・メタノ：毒。炭素1個
  metano(ctx, cx, cy, R, t) {
    const [bx, by] = hfolk(ctx, cx, cy, R, t, 'alc', '400', { sol: 1, mood: 'smug' });
    ctx.fillStyle = '#7a3aa8'; ctx.beginPath(); ctx.arc(bx + R * .38, by - R * .42, R * .1, 0, 7); ctx.fill(); txt(ctx, bx + R * .38, by - R * .42, '☠', R * .12, '#fff');
    tag(ctx, cx - R * .3, cy - R * .85, 'C1', R, { fs: .11 }); tag(ctx, cx, cy + R * .82, '12℃ 毒', R, { fs: .11, color: '#424' });   },
  // エタノ・ヨイドレ：お酒のさかずき。炭素2個
  etano(ctx, cx, cy, R, t) {
    const [bx, by] = hfolk(ctx, cx, cy, R, t, 'alc', '400', { sol: 1, mood: 'smile' });
    ctx.fillStyle = 'rgba(255,120,140,.5)'; ctx.beginPath(); ctx.ellipse(bx, by - R * .02, R * .38, R * .08, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#d83a2a'; ctx.beginPath(); ctx.ellipse(bx - R * .5, by + R * .05, R * .14, R * .05, 0, 0, Math.PI); ctx.fill();
    tag(ctx, cx - R * .3, cy - R * .85, 'C2', R, { fs: .11 }); tag(ctx, cx, cy + R * .82, '13℃', R, { fs: .11, color: '#246' });   },
  // カゲビ・ゴースト：炎が見えにくい
  kagebi(ctx, cx, cy, R, t) {
    ctx.globalAlpha = .55 + Math.sin(t / 10) * .2; flame(ctx, cx, cy - R * .2, R * .7, t, 'rgba(220,240,255,.6)', 'rgba(120,170,255,.3)'); ctx.globalAlpha = 1;
    ctx.globalAlpha = .75; cuteBody(ctx, cx, cy + R * .15, R * .52, '#c8e4ff'); ctx.globalAlpha = 1; cuteFace(ctx, cx, cy + R * .12, R * .52, 'o');
    drop(ctx, cx - R * .4, cy + R * .35, R * .08);
    tag(ctx, cx, cy - R * .85, '見えない炎', R, { fs: .11 }); tag(ctx, cx, cy + R * .82, '耐アルコール泡', R, { fs: .11, color: '#246' });   },
  // アルコール大司教：杖の宝玉が3つ＝炭素3個まで
  arukoru(ctx, cx, cy, R, t) {
    const [bx, by] = hfolk(ctx, cx, cy, R, t, 'alc', '400', { sol: 1, s: 1.15, mood: 'smug' });
    ctx.fillStyle = '#f4f4ff'; ctx.beginPath(); ctx.moveTo(bx - R * .3, by - R * .5); ctx.lineTo(bx - R * .2, by - R * 1.0); ctx.lineTo(bx, by - R * .85); ctx.lineTo(bx + R * .2, by - R * 1.0); ctx.lineTo(bx + R * .3, by - R * .5); ctx.fill(); ctx.strokeStyle = '#d0a040'; ctx.lineWidth = R * .03; ctx.stroke();
    ['C', 'C', 'C'].forEach((c, i) => { const x = cx + R * (.45 + i * .17), y = cy - R * (.7 - i * .05); ctx.fillStyle = '#9ad8ff'; ctx.beginPath(); ctx.arc(x, y, R * .08, 0, 7); ctx.fill(); txt(ctx, x, y, c, R * .08, '#246'); });
    tag(ctx, cx, cy + R * .9, 'C3まで', R, { fs: .1 });   },
  // セン・ランサー：黄・槍・1,000
  niseki(ctx, cx, cy, R, t) {
    const [bx, by] = hfolk(ctx, cx, cy, R, t, 's2', '1,000', { mood: 'smug' });
    ctx.fillStyle = 'rgba(255,240,180,.45)'; for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(cx - R * .7 + i * R * .2, cy - R * .55 + Math.sin(i + t / 9) * R * .04, R * .1, 0, 7); ctx.fill(); }
    tag(ctx, cx, cy - R * .85, '21〜70℃', R, { fs: .11 }); tag(ctx, cx, cy + R * .82, '霧・布', R, { fs: .1, color: '#246' });   },
  // ヨンジュウ・トウユ：灯油。ガソリンを混ぜるな
  touyu(ctx, cx, cy, R, t) {
    const [bx, by] = hfolk(ctx, cx, cy, R, t, 's2', '1,000', { mood: 'smile' });
    can(ctx, cx - R * .95, cy + R * .2, R * .28, R * .38, '#d83a2a', R); can(ctx, cx - R * .62, cy + R * .2, R * .28, R * .38, '#2a6ad8', R); bigX(ctx, cx - R * .63, cy + R * .15, R * .1, R * .04);
    tag(ctx, cx, cy - R * .85, '40℃', R, { fs: .11 }); tag(ctx, cx, cy + R * .82, '混ぜるな', R, { fs: .11, color: '#a22' });   },
  // ディーゼル・ケイユ：軽油。クロロベンゼンは水より重い
  keiyu(ctx, cx, cy, R, t) {
    const [bx, by] = hfolk(ctx, cx, cy, R, t, 's2', '1,000', { mood: 'smile' });
    ctx.fillStyle = '#2a5aa8'; ctx.beginPath(); ctx.arc(bx, by - R * .32, R * .34, Math.PI, 0); ctx.fill(); ctx.fillRect(bx, by - R * .36, R * .5, R * .07);
    tag(ctx, cx, cy - R * .85, '21〜70℃', R, { fs: .11 }); tag(ctx, cx, cy + R * .82, '1.1 沈む', R, { fs: .11, color: '#246' });   },
  // ニセン・サクサン：すっぱい顔・凍ると氷酢酸・2,000
  sakusan(ctx, cx, cy, R, t) {
    const [bx, by] = hfolk(ctx, cx, cy, R, t, 's2', '2,000', { sol: 1, mood: 'o' });
    ctx.fillStyle = 'rgba(220,240,255,.85)'; ctx.strokeStyle = '#8ab8e0'; ctx.lineWidth = R * .02; [[-.45, -.45], [.25, -.55]].forEach(([x, y]) => { ctx.beginPath(); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28; ctx.lineTo(bx + R * x + Math.cos(a) * R * .08, by + R * y + Math.sin(a) * R * .08); } ctx.closePath(); ctx.fill(); ctx.stroke(); });
    tag(ctx, cx, cy - R * .85, '17℃', R, { fs: .11 }); tag(ctx, cx, cy + R * .82, '腐食', R, { fs: .11, color: '#246' });   },
  // ニセキ大槍王
  nisekio(ctx, cx, cy, R, t) {
    ctx.fillStyle = 'rgba(255,240,180,.4)'; for (let i = 0; i < 7; i++) { ctx.beginPath(); ctx.arc(cx - R * .9 + i * R * .3, cy + R * .55, R * .16, 0, 7); ctx.fill(); }
    const [bx, by] = hfolk(ctx, cx, cy, R, t, 's2', '1,000', { mood: 'smug', s: 1.15 });
    crown(ctx, bx, by - R * .55, R * .4, R);
      },
  // ニセン・アックス：茶・斧・2,000
  sanseki(ctx, cx, cy, R, t) {
    const [bx, by] = hfolk(ctx, cx, cy, R, t, 's3', '2,000', { mood: 'smug' });
    tag(ctx, cx, cy - R * .85, '70〜200℃', R, { fs: .11 });   },
  // ジュウユ・ドロオノ：どろっと垂れる
  juuyu(ctx, cx, cy, R, t) {
    const [bx, by] = hfolk(ctx, cx, cy, R, t, 's3', '2,000', { mood: 'o' });
    ctx.fillStyle = '#6a4020'; [[-.48, .15], [.45, .2], [-.38, .26]].forEach(([x, h]) => { ctx.beginPath(); ctx.ellipse(bx + R * x, by + R * .1 + R * h / 2, R * .05, R * h / 2, 0, 0, 7); ctx.fill(); });
    tag(ctx, cx, cy - R * .85, '0.9〜1.0', R, { fs: .1 }); tag(ctx, cx, cy + R * .82, 'SO₂', R, { fs: .11, color: '#642' });   },
  // ヨンセン・グリコ：あまい。水に溶ける→4,000
  glycol(ctx, cx, cy, R, t) {
    const [bx, by] = hfolk(ctx, cx, cy, R, t, 's3', '4,000', { sol: 1, mood: 'smile' });
    ctx.fillStyle = '#ff8ab8'; ctx.beginPath(); ctx.arc(bx - R * .55, by - R * .45, R * .1, 0, 7); ctx.fill(); ctx.fillStyle = '#ffd0e0'; [-1, 1].forEach(s => { ctx.beginPath(); ctx.moveTo(bx - R * .55 + s * R * .1, by - R * .45); ctx.lineTo(bx - R * .55 + s * R * .2, by - R * .52); ctx.lineTo(bx - R * .55 + s * R * .2, by - R * .38); ctx.fill(); });
    tag(ctx, cx + R * .2, cy - R * .85, '不凍液', R, { fs: .1 });   },
  // ロクセン・ハンマー：灰・ハンマー・6,000
  yonseki(ctx, cx, cy, R, t) {
    const [bx, by] = hfolk(ctx, cx, cy, R, t, 's4', '6,000', { mood: 'smile' });
    ctx.strokeStyle = '#5a626a'; ctx.lineWidth = R * .03; [[-.3, -.2], [.3, -.2]].forEach(([x, y]) => { ctx.beginPath(); ctx.arc(bx + R * x, by + R * y, R * .03, 0, 7); ctx.stroke(); });
    tag(ctx, cx, cy - R * .85, '200〜250℃', R, { fs: .1 }); tag(ctx, cx, cy + R * .82, 'ギヤー油', R, { fs: .11, color: '#444' });   },
  // オモアブラ大魔像：茶と灰の巨像
  omoabura(ctx, cx, cy, R, t) {
    ctx.save(); ctx.beginPath(); ctx.rect(cx - R * 1.2, cy - R * 1.2, R * 1.2, R * 2.4); ctx.clip(); cuteBody(ctx, cx, cy, R * .85, '#a8703a'); ctx.restore();
    ctx.save(); ctx.beginPath(); ctx.rect(cx, cy - R * 1.2, R * 1.2, R * 2.4); ctx.clip(); cuteBody(ctx, cx, cy, R * .85, '#9098a2'); ctx.restore();
    cuteFace(ctx, cx, cy - R * .05, R * .85, 'smug'); crown(ctx, cx, cy - R * .62, R * .4, R);
    tag(ctx, cx - R * .45, cy + R * .55, '2,000', R, { fs: .1 }); tag(ctx, cx + R * .45, cy + R * .55, '6,000', R, { fs: .1, color: '#444' });   },
  // イチマン・アーチャー：緑・弓・10,000
  archer(ctx, cx, cy, R, t) {
    const [bx, by] = hfolk(ctx, cx, cy, R, t, 'oil', '10,000', { mood: 'smile' });
    ctx.fillStyle = '#3a8a3a'; ctx.beginPath(); ctx.moveTo(bx - R * .4, by - R * .35); ctx.quadraticCurveTo(bx, by - R * .9, bx + R * .4, by - R * .35); ctx.lineTo(bx + R * .5, by - R * .55); ctx.lineTo(bx + R * .3, by - R * .3); ctx.fill();
    tag(ctx, cx, cy - R * .88, '最大', R, { fs: .11 }); tag(ctx, cx, cy + R * .82, '水×', R, { fs: .11, color: '#a22' });   },
  // ヨウソカ・ツル：葉っぱに「I」（ヨウ素）
  yousoka(ctx, cx, cy, R, t) {
    ctx.strokeStyle = '#3a7a2a'; ctx.lineWidth = R * .05; ctx.beginPath(); for (let i = 0; i <= 20; i++) { const a = i / 20 * 9; ctx.lineTo(cx + Math.cos(a) * R * (.45 + i * .015), cy + Math.sin(a) * R * (.4 + i * .012)); } ctx.stroke();
    for (let i = 0; i < 6; i++) { const a = i * 1.5, x = cx + Math.cos(a) * R * .7, y = cy + Math.sin(a) * R * .6; ctx.fillStyle = '#8ac04a'; ctx.beginPath(); ctx.ellipse(x, y, R * .1, R * .06, a, 0, 7); ctx.fill(); txt(ctx, x, y, 'I', R * .08, '#fff'); }
    cuteBody(ctx, cx, cy, R * .42, '#6ab04a'); cuteFace(ctx, cx, cy - R * .02, R * .42, 'smile');
    tag(ctx, cx, cy - R * .85, 'ヨウ素価', R, { fs: .11 }); tag(ctx, cx, cy + R * .85, '自然発火', R, { fs: .1, color: '#a22' });   },
  // アマニ・カワキ：3本のびん「乾性・半乾性・不乾性」
  amani(ctx, cx, cy, R, t) {
    [['乾性', '130', '#d8a030'], ['半乾性', '100', '#c8b850'], ['不乾性', '↓', '#a8c060']].forEach(([n, v, c], i) => { const x = cx + (i - 1) * R * .62; ctx.fillStyle = 'rgba(255,255,255,.6)'; rr(ctx, x - R * .07, cy - R * .5, R * .14, R * .16, R * .03); ctx.fill(); cuteBody(ctx, x, cy + R * .05, R * .27, c, .9, 1.2); eyes(ctx, x, cy, R * .08, R * .04); tag(ctx, x, cy + R * .45, n, R, { fs: .1 }); tag(ctx, x, cy - R * .62, v, R, { fs: .09, color: '#333' }); });
    tag(ctx, cx, cy + R * .82, 'アマニ油', R, { fs: .11, color: '#a22' });   },
  // ボロキレ・ヒトリビ：積み重ねたぼろ布に、ひとりでに火
  boro(ctx, cx, cy, R, t) {
    ctx.fillStyle = '#a89070'; ctx.beginPath(); ctx.moveTo(cx - R * .7, cy + R * .6); ctx.quadraticCurveTo(cx - R * .8, cy - R * .2, cx - R * .1, cy - R * .4); ctx.quadraticCurveTo(cx + R * .7, cy - R * .3, cx + R * .7, cy + R * .6); ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#5a4a30'; ctx.lineWidth = R * .03; ctx.stroke();
    ctx.strokeStyle = '#7a6a50'; [[-.5, .1, .4, .2], [-.4, .35, .5, .3]].forEach(([a, b, c, d]) => { ctx.beginPath(); ctx.moveTo(cx + R * a, cy + R * b); ctx.lineTo(cx + R * c, cy + R * d); ctx.stroke(); });
    ctx.fillStyle = 'rgba(180,130,30,.4)'; ctx.beginPath(); ctx.ellipse(cx + R * .2, cy + R * .3, R * .2, R * .1, 0, 0, 7); ctx.fill();
    flame(ctx, cx - R * .1, cy - R * .55, R * .22, t);
    cuteFace(ctx, cx, cy + R * .08, R * .55, 'o');
    tag(ctx, cx, cy - R * .88, '自然発火', R, { fs: .11 }); tag(ctx, cx, cy + R * .82, '重ねない', R, { fs: .1, color: '#246' });   },
  // ジネンハッカ大樹：根元にぼろ布の山
  jinentaiju(ctx, cx, cy, R, t) {
    ctx.fillStyle = lin(ctx, cx - R * .3, 0, cx + R * .3, 0, ['#8a5a2a', '#5a3a1a']); rr(ctx, cx - R * .28, cy - R * .2, R * .56, R * .85, R * .1); ctx.fill();
    [[-.45, -.55, .4], [.45, -.55, .4], [0, -.75, .45]].forEach(([x, y, r]) => { cuteBody(ctx, cx + R * x, cy + R * y, R * r, '#4a9a3a'); });
    cuteFace(ctx, cx, cy + R * .1, R * .45, 'smug');
    ctx.fillStyle = '#b8a080'; ctx.beginPath(); ctx.ellipse(cx + R * .55, cy + R * .6, R * .3, R * .15, 0, 0, 7); ctx.fill(); flame(ctx, cx + R * .55, cy + R * .38, R * .13, t);
    tag(ctx, cx - R * .45, cy + R * .6, '乾性油', R, { fs: .11 }); tag(ctx, cx, cy + R * .9, '130以上', R, { fs: .1, color: '#a22' });   },
  // セイデン・キュウユキ：給油機。静電気除去シートに触れる
  seidenkyu(ctx, cx, cy, R, t) {
    ctx.fillStyle = lin(ctx, cx - R * .4, 0, cx + R * .4, 0, ['#f0f0f4', '#c8ccd4']); rr(ctx, cx - R * .42, cy - R * .6, R * .84, R * 1.25, R * .12); ctx.fill(); ctx.strokeStyle = '#4a4e5a'; ctx.lineWidth = R * .04; ctx.stroke();
    ctx.fillStyle = '#ff8a1a'; rr(ctx, cx - R * .42, cy - R * .6, R * .84, R * .2, R * .1); ctx.fill();
    cuteFace(ctx, cx, cy - R * .05, R * .55, 'o');
    ctx.strokeStyle = '#2a2a3a'; ctx.lineWidth = R * .05; ctx.beginPath(); ctx.moveTo(cx + R * .42, cy + R * .1); ctx.quadraticCurveTo(cx + R * .8, cy + R * .2, cx + R * .75, cy - R * .3); ctx.stroke();
    ctx.strokeStyle = '#ffd23a'; ctx.lineWidth = R * .04; if (Math.sin(t / 4) > -.3) { ctx.beginPath(); ctx.moveTo(cx + R * .75, cy - R * .4); ctx.lineTo(cx + R * .85, cy - R * .5); ctx.lineTo(cx + R * .78, cy - R * .55); ctx.lineTo(cx + R * .9, cy - R * .68); ctx.stroke(); }
    tag(ctx, cx, cy - R * .85, '静電気', R, { fs: .1 }); tag(ctx, cx, cy + R * .82, '金属容器', R, { fs: .11, color: '#246' });   },
  // アヤマリ・ローリー：まちがった注入口
  ayamari(ctx, cx, cy, R, t) {
    ctx.fillStyle = lin(ctx, 0, cy - R * .4, 0, cy + R * .3, ['#f4f4f8', '#b8bcc8']); rr(ctx, cx - R * .8, cy - R * .4, R * 1.1, R * .65, R * .3); ctx.fill(); ctx.strokeStyle = '#4a4e5a'; ctx.lineWidth = R * .035; ctx.stroke();
    ctx.fillStyle = '#d83a2a'; rr(ctx, cx + R * .32, cy - R * .25, R * .5, R * .5, R * .1); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#bde'; rr(ctx, cx + R * .5, cy - R * .18, R * .25, R * .18, R * .04); ctx.fill();
    ctx.fillStyle = '#2a2a2a'; [-.55, -.05, .55].forEach(x => { ctx.beginPath(); ctx.arc(cx + R * x, cy + R * .3, R * .12, 0, 7); ctx.fill(); });
    cuteFace(ctx, cx - R * .25, cy - R * .1, R * .45, 'o');
    ctx.fillStyle = '#111'; rr(ctx, cx + R * .38, cy - R * .48, R * .2, R * .18, R * .02); ctx.fill(); txt(ctx, cx + R * .48, cy - R * .39, '危', R * .13, '#ffd23a'); 
    tag(ctx, cx - R * .3, cy - R * .88, '誤注入', R, { fs: .11 }); tag(ctx, cx, cy + R * .7, '空き容量', R, { fs: .1, color: '#246' });   },
  // モレアナ・モグラ：さびた配管に穴
  moreana(ctx, cx, cy, R, t) {
    ctx.fillStyle = '#8a6a4a'; ctx.fillRect(cx - R, cy + R * .2, R * 2, R * .7);
    ctx.fillStyle = lin(ctx, 0, cy + R * .35, 0, cy + R * .55, ['#b0b8c0', '#6a727a']); ctx.fillRect(cx - R, cy + R * .35, R * 2, R * .2); ctx.fillStyle = 'rgba(180,90,30,.8)'; ctx.beginPath(); ctx.arc(cx + R * .5, cy + R * .45, R * .08, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(230,190,80,.8)'; ctx.beginPath(); ctx.ellipse(cx + R * .6, cy + R * .7, R * .15, R * .05, 0, 0, 7); ctx.fill();
    cuteBody(ctx, cx - R * .2, cy - R * .05, R * .45, '#7a6a7a'); ctx.fillStyle = '#ffb0c0'; ctx.beginPath(); ctx.ellipse(cx - R * .2, cy + R * .05, R * .08, R * .06, 0, 0, 7); ctx.fill(); eyes(ctx, cx - R * .2, cy - R * .12, R * .12, R * .05);
    tag(ctx, cx, cy - R * .78, '腐食', R, { fs: .11 }); tag(ctx, cx, cy + R * .92, '在庫記録', R, { fs: .09, color: '#246' });   },
  // タマリガス・スライム：くぼみにたまる
  tamarigas(ctx, cx, cy, R, t) {
    ctx.fillStyle = '#7a6a5a'; ctx.fillRect(cx - R, cy + R * .05, R * .35, R * .8); ctx.fillRect(cx + R * .65, cy + R * .05, R * .35, R * .8); ctx.fillStyle = '#5a4a3a'; ctx.fillRect(cx - R * .65, cy + R * .65, R * 1.3, R * .2);
    cuteBody(ctx, cx, cy + R * .4, R * .42, '#c0b090', 1.4, .7); cuteFace(ctx, cx, cy + R * .38, R * .42, 'smug');
    ctx.fillStyle = 'rgba(200,190,150,.5)'; for (let i = 0; i < 3; i++) { const k = (t / 30 + i / 3) % 1; ctx.beginPath(); ctx.ellipse(cx - R * .9 + k * R * .5, cy - R * .05 + k * R * .25, R * .15, R * .05, 0, 0, 7); ctx.fill(); }
    tag(ctx, cx, cy - R * .55, '低い所', R, { fs: .11 }); tag(ctx, cx, cy - R * .85, '検知器', R, { fs: .11, color: '#246' });   },
  // 低きを這う蒸気竜：地面すれすれの長い竜
  steamdragon(ctx, cx, cy, R, t) {
    for (let i = 7; i >= 0; i--) { const x = cx + R * (.75 - i * .24), y = cy + R * .45 + Math.sin(i * .9 + t / 10) * R * .05; ctx.fillStyle = `rgba(200,195,170,${.95 - i * .08})`; ctx.beginPath(); ctx.ellipse(x, y, R * (.22 - i * .012), R * .14, 0, 0, 7); ctx.fill(); }
    cuteBody(ctx, cx + R * .55, cy + R * .2, R * .35, '#c8c0a0', 1.2, .8); cuteFace(ctx, cx + R * .55, cy + R * .18, R * .35, 'smug');
    [-1, 1].forEach(s => { ctx.fillStyle = '#e8e0c0'; ctx.beginPath(); ctx.moveTo(cx + R * (.55 + s * .15), cy - R * .02); ctx.lineTo(cx + R * (.55 + s * .25), cy - R * .3); ctx.lineTo(cx + R * (.55 + s * .3), cy); ctx.fill(); });
    crown(ctx, cx + R * .55, cy - R * .1, R * .25, R);
    tag(ctx, cx - R * .1, cy - R * .55, '重い', R, { fs: .12 });   },

  // ---- 忘却の塔（F）----
  // ワスレナ・ホウレイ：白紙になった法令の本
  wasure1(ctx, cx, cy, R, t) {
    ghost(ctx, cx, cy, R * .85, '#a8a8c0', t); cuteFace(ctx, cx, cy - R * .1, R * .55, 'o');
    ctx.fillStyle = '#f4f0e0'; rr(ctx, cx - R * .3, cy + R * .2, R * .6, R * .3, R * .03); ctx.fill(); ctx.strokeStyle = '#6a5a3a'; ctx.lineWidth = R * .02; ctx.stroke(); txt(ctx, cx, cy + R * .35, '法令？', R * .1, '#aaa');
    tag(ctx, cx, cy - R * .85, '法令', R, { fs: .1 });   },
  // ワスレナ・ブツカガ：中身が消えたフラスコ
  wasure2(ctx, cx, cy, R, t) {
    ghost(ctx, cx, cy, R * .85, '#a8b8d0', t); cuteFace(ctx, cx, cy - R * .1, R * .55, 'o');
    ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.beginPath(); ctx.moveTo(cx - R * .06, cy + R * .1); ctx.lineTo(cx + R * .06, cy + R * .1); ctx.lineTo(cx + R * .2, cy + R * .45); ctx.lineTo(cx - R * .2, cy + R * .45); ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#5a6a8a'; ctx.lineWidth = R * .02; ctx.stroke(); txt(ctx, cx, cy + R * .35, '？', R * .12, '#88a');
    tag(ctx, cx, cy - R * .85, '物化', R, { fs: .1 });   },
  // ワスレナ・キケンブツ：色の抜けた品名の旗
  wasure3(ctx, cx, cy, R, t) {
    ghost(ctx, cx, cy, R * .85, '#b8a8a8', t); cuteFace(ctx, cx, cy - R * .1, R * .55, 'o');
    ['#7a4aa0', '#e85040', '#b8e0f8', '#f2c43a', '#a8703a', '#9098a2', '#5ab04a'].forEach((c, i) => { ctx.globalAlpha = .45; ctx.fillStyle = c; ctx.fillRect(cx - R * .42 + i * R * .12, cy + R * .25, R * .1, R * .18); }); ctx.globalAlpha = 1;
    tag(ctx, cx, cy - R * .85, '性質', R, { fs: .1 });   },
  // ユダン・ボウレイ：「どうせ大丈夫」とあくびする亡霊
  yudan(ctx, cx, cy, R, t) {
    ghost(ctx, cx, cy + R * .05, R * .9, '#9a9aa8', t);
    sleepy(ctx, cx, cy - R * .15, R * .16, R * .08); ctx.fillStyle = '#5a2a2a'; ctx.beginPath(); ctx.ellipse(cx, cy + R * .08, R * .1, R * .13, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff'; rr(ctx, cx + R * .2, cy - R * .78, R * .72, R * .26, R * .1); ctx.fill(); ctx.strokeStyle = '#555'; ctx.lineWidth = R * .02; ctx.stroke(); txt(ctx, cx + R * .56, cy - R * .65, 'どうせ大丈夫…', R * .09, '#555');
    tag(ctx, cx, cy + R * .85, '油断', R, { fs: .11, color: '#a22' });   },
  // エンジョウ（法令の王）：灰色の羽根と、条文のくさり
  enjou1(ctx, cx, cy, R, t) {
    wings(ctx, cx, cy, R, '#9a9aa8', t);
    for (let i = 0; i < 5; i++) flame(ctx, cx + (i - 2) * R * .22, cy - R * .45 - (2 - Math.abs(i - 2)) * R * .1, R * .25, t + i * 6);
    cuteBody(ctx, cx, cy + R * .05, R * .62, '#ff7a2a'); cuteFace(ctx, cx, cy + R * .02, R * .62, 'smug');
    ctx.strokeStyle = '#c8c8d8'; ctx.lineWidth = R * .04; for (let i = 0; i < 7; i++) { ctx.beginPath(); ctx.ellipse(cx - R * .55 + i * R * .18, cy + R * .45, R * .08, R * .05, 0, 0, 7); ctx.stroke(); }
    tag(ctx, cx, cy + R * .82, '法令', R, { fs: .13 });   },
  // エンジョウ第2形態：化学反応の泡
  enjou2(ctx, cx, cy, R, t) {
    wings(ctx, cx, cy, R, '#8ab0d8', t);
    for (let i = 0; i < 5; i++) flame(ctx, cx + (i - 2) * R * .22, cy - R * .45 - (2 - Math.abs(i - 2)) * R * .1, R * .25, t + i * 6, '#e0f6ff', '#3a8ae8');
    cuteBody(ctx, cx, cy + R * .05, R * .62, '#3a9ae8'); cuteFace(ctx, cx, cy + R * .02, R * .62, 'smug');
    for (let i = 0; i < 4; i++) bubbleO2(ctx, cx - R * .6 + i * R * .4, cy + R * .55, R * .08, t, i);
    tag(ctx, cx, cy + R * .82, '物化', R, { fs: .13 });   },
  // エンジョウ最終形態：7色の炎と、地をはう蒸気
  enjou3(ctx, cx, cy, R, t) {
    wings(ctx, cx, cy, R, '#c8a0d8', t);
    ['#7a4aa0', '#e85040', '#8ac8f0', '#f2c43a', '#a8703a', '#9098a2', '#5ab04a'].forEach((c, i) => flame(ctx, cx + (i - 3) * R * .17, cy - R * .45 - (3 - Math.abs(i - 3)) * R * .07, R * .22, t + i * 5, '#fff8d0', c));
    ctx.fillStyle = 'rgba(200,195,170,.6)'; for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.ellipse(cx - R * .9 + i * R * .36, cy + R * .65 + Math.sin(i + t / 9) * R * .03, R * .22, R * .07, 0, 0, 7); ctx.fill(); }
    cuteBody(ctx, cx, cy + R * .05, R * .62, '#e85a8a'); cuteFace(ctx, cx, cy + R * .02, R * .62, 'smug');
    tag(ctx, cx, cy + R * .86, '7品名', R, { fs: .12 });   },
  // ---- 火の国 第1類（酸化性固体）----
  sansodashi(ctx, cx, cy, R, t) {
    gem(ctx, cx, cy + R * .1, R * .5, '#e8f0ff'); eyes(ctx, cx, cy + R * .1, R * .14, R * .07);
    for (let i = 0; i < 3; i++) bubbleO2(ctx, cx + R * (.55 + (i % 2) * .15), cy - R * .05, R * .1, t, i);
    tag(ctx, cx, cy - R * .85, 'O₂', R, { fs: .11 }); tag(ctx, cx, cy + R * .82, '衝撃×', R, { fs: .11, color: '#246' });   },
  ensosan(ctx, cx, cy, R, t) {
    cuteBody(ctx, cx, cy + R * .1, R * .55, '#e8e8f0'); cuteFace(ctx, cx, cy + R * .08, R * .55, 'smug');
    ctx.strokeStyle = '#6a4a2a'; ctx.lineWidth = R * .05; ctx.beginPath(); ctx.moveTo(cx, cy - R * .45); ctx.quadraticCurveTo(cx + R * .2, cy - R * .65, cx + R * .35, cy - R * .6); ctx.stroke(); flame(ctx, cx + R * .38, cy - R * .68, R * .1, t);
    tag(ctx, cx - R * .1, cy - R * .85, 'KClO₃', R, { fs: .11 }); tag(ctx, cx, cy + R * .78, '潮解性', R, { fs: .1, color: '#246' });   },
  mizugirai(ctx, cx, cy, R, t) {
    cuteBody(ctx, cx, cy + R * .1, R * .55, '#f0e8d0'); cuteFace(ctx, cx, cy + R * .08, R * .55, 'o');
    ctx.fillStyle = '#5ab0f0'; ctx.beginPath(); ctx.ellipse(cx + R * .7, cy - R * .25, R * .08, R * .12, 0, 0, 7); ctx.fill(); bigX(ctx, cx + R * .7, cy - R * .25, R * .14, R * .04);
    ctx.fillStyle = '#d8c090'; ctx.beginPath(); ctx.ellipse(cx - R * .65, cy + R * .45, R * .25, R * .1, 0, Math.PI, 0); ctx.fill(); txt(ctx, cx - R * .65, cy + R * .38, '砂', R * .09, '#5a4a2a');
    tag(ctx, cx, cy - R * .85, '禁水', R, { fs: .1 }); tag(ctx, cx, cy + R * .78, '乾燥砂', R, { fs: .11, color: '#246' });   },
  shosankayaku(ctx, cx, cy, R, t) {
    cuteBody(ctx, cx, cy + R * .1, R * .55, '#f4f4f8'); cuteFace(ctx, cx, cy + R * .08, R * .55, 'smile');
    [['硫黄', '#f2d03a'], ['木炭', '#3a3a3a']].forEach(([n, c], i) => { const x = cx + (i ? .7 : -.7) * R; cuteBody(ctx, x, cy + R * .2, R * .2, c); tag(ctx, x, cy + R * .48, n, R, { fs: .09 }); });
    tag(ctx, cx, cy - R * .85, '黒色火薬', R, { fs: .09 }); tag(ctx, cx, cy + R * .8, '暗紫', R, { fs: .1, color: '#536' });   },
  sankanoou(ctx, cx, cy, R, t) {
    gem(ctx, cx, cy + R * .15, R * .62, '#f0f4ff'); eyes(ctx, cx, cy + R * .15, R * .17, R * .08); crown(ctx, cx, cy - R * .55, R * .4, R);
    for (let i = 0; i < 2; i++) bubbleO2(ctx, cx + R * (i ? .75 : -.75), cy, R * .1, t, i);
    tag(ctx, cx, cy + R * .86, '水で冷却', R, { fs: .09 });   },
  // ---- 第2類（可燃性固体）----
  kanen(ctx, cx, cy, R, t) {
    [[-.35, '#f2d03a'], [0, '#b84a3a'], [.35, '#8a8a8a']].forEach(([x, c], i) => { ctx.fillStyle = c; rr(ctx, cx + R * x - R * .17, cy - R * .5 + i % 2 * R * .05, R * .34, R * .3, R * .06); ctx.fill(); ctx.strokeStyle = shade(c, -.5); ctx.lineWidth = R * .025; ctx.stroke(); });
    cuteBody(ctx, cx, cy + R * .2, R * .55, '#a89070'); cuteFace(ctx, cx, cy + R * .18, R * .55, 'smile');
    tag(ctx, cx, cy - R * .85, '100kg', R, { fs: .1 }); tag(ctx, cx, cy + R * .82, '500・1,000', R, { fs: .1, color: '#246' });   },
  iouyama(ctx, cx, cy, R, t) {
    ctx.fillStyle = lin(ctx, 0, cy - R * .6, 0, cy + R * .6, ['#ffe860', '#d8b020']); ctx.beginPath(); ctx.moveTo(cx - R * .85, cy + R * .55); ctx.quadraticCurveTo(cx - R * .4, cy - R * .2, cx, cy - R * .6); ctx.quadraticCurveTo(cx + R * .4, cy - R * .2, cx + R * .85, cy + R * .55); ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#8a6a10'; ctx.lineWidth = R * .035; ctx.stroke();
    cuteFace(ctx, cx, cy + R * .1, R * .55, 'smile');
    ctx.fillStyle = 'rgba(180,180,180,.55)'; for (let i = 0; i < 3; i++) { const k = (t / 25 + i / 3) % 1; ctx.beginPath(); ctx.arc(cx + Math.sin(i) * R * .1, cy - R * (.6 + k * .3), R * (.08 + k * .08), 0, 7); ctx.fill(); }
    tag(ctx, cx + R * .45, cy - R * .78, 'SO₂', R, { fs: .1 }); tag(ctx, cx, cy + R * .78, '赤りん', R, { fs: .1, color: '#842' });   },
  ginpun(ctx, cx, cy, R, t) {
    glow(ctx, cx, cy, R, 'rgba(255,255,255,.9)', 'rgba(255,255,255,0)');
    for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28 + t / 20; ctx.strokeStyle = 'rgba(255,255,230,.9)'; ctx.lineWidth = R * .03; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * R * .55, cy + Math.sin(a) * R * .5); ctx.lineTo(cx + Math.cos(a) * R * .8, cy + Math.sin(a) * R * .72); ctx.stroke(); }
    cuteBody(ctx, cx, cy, R * .5, '#d8dde4'); cuteFace(ctx, cx, cy - R * .02, R * .5, 'smug');
    tag(ctx, cx, cy - R * .88, 'H₂', R, { fs: .11 }); tag(ctx, cx, cy + R * .82, '乾燥砂', R, { fs: .11, color: '#246' });   },
  kokei(ctx, cx, cy, R, t) {
    can(ctx, cx - R * .45, cy - R * .1, R * .9, R * .6, '#c8ccd4', R);
    ctx.fillStyle = '#eef0ff'; ctx.beginPath(); ctx.ellipse(cx, cy - R * .1, R * .45, R * .1, 0, 0, 7); ctx.fill();
    flame(ctx, cx, cy - R * .32, R * .25, t, '#e8f4ff', '#5aa0f0');
    cuteFace(ctx, cx, cy + R * .2, R * .45, 'smile');
    tag(ctx, cx, cy - R * .82, '40℃未満', R, { fs: .1 }); tag(ctx, cx, cy + R * .78, '窒息', R, { fs: .11, color: '#246' });   },
  kozanou(ctx, cx, cy, R, t) {
    cuteBody(ctx, cx, cy + R * .05, R * .7, '#e8c030'); cuteFace(ctx, cx, cy + R * .02, R * .7, 'smug'); crown(ctx, cx, cy - R * .55, R * .4, R);
    ctx.fillStyle = '#c84a2a'; ctx.fillRect(cx - R * .1, cy - R * .72, R * .2, R * .06);
    tag(ctx, cx - R * .45, cy + R * .65, '硫黄→水', R, { fs: .09 }); tag(ctx, cx + R * .45, cy + R * .65, '金属→砂', R, { fs: .09, color: '#246' });   },
  // ---- 第3類（自然発火性・禁水性）----
  mizubi(ctx, cx, cy, R, t) {
    cuteBody(ctx, cx, cy + R * .1, R * .55, '#6aa0c8'); cuteFace(ctx, cx, cy + R * .08, R * .55, 'o');
    flame(ctx, cx - R * .3, cy - R * .45, R * .15, t); flame(ctx, cx + R * .3, cy - R * .45, R * .15, t + 5);
    tag(ctx, cx, cy - R * .85, '空気・水', R, { fs: .11 }); tag(ctx, cx, cy + R * .8, '乾燥砂', R, { fs: .09, color: '#246' });   },
  toyutsuke(ctx, cx, cy, R, t) {
    ctx.fillStyle = 'rgba(240,230,190,.55)'; rr(ctx, cx - R * .65, cy - R * .35, R * 1.3, R * .95, R * .12); ctx.fill(); ctx.strokeStyle = '#8a7a4a'; ctx.lineWidth = R * .03; ctx.stroke(); txt(ctx, cx + R * .45, cy - R * .25, '灯油', R * .09, '#6a5a2a');
    cuteBody(ctx, cx, cy + R * .15, R * .42, '#d8dde4'); cuteFace(ctx, cx, cy + R * .13, R * .42, 'smile');
    [['Na', '#f2d03a'], ['K', '#a05ad8'], ['Li', '#e8403a']].forEach(([n, c], i) => { const x = cx + (i - 1) * R * .4, y = cy - R * .62; flame(ctx, x, y, R * .12, t + i * 4, '#fff', c); tag(ctx, x, y + R * .2, n, R, { fs: .08 }); });
    tag(ctx, cx, cy + R * .82, '灯油中', R, { fs: .1, color: '#246' });   },
  kirin(ctx, cx, cy, R, t) {
    ctx.fillStyle = 'rgba(90,170,230,.35)'; rr(ctx, cx - R * .7, cy - R * .4, R * 1.4, R * 1.05, R * .1); ctx.fill(); ctx.strokeStyle = 'rgba(40,110,180,.7)'; ctx.lineWidth = R * .03; ctx.stroke();
    ghost(ctx, cx, cy + R * .05, R * .55, '#f4f0c8', t); cuteFace(ctx, cx, cy - R * .02, R * .4, 'smile');
    tag(ctx, cx, cy - R * .78, '30℃', R, { fs: .1 }); tag(ctx, cx, cy + R * .82, '水中', R, { fs: .1, color: '#246' });   },
  carbide(ctx, cx, cy, R, t) {
    ctx.fillStyle = lin(ctx, 0, cy - R * .4, 0, cy + R * .5, ['#8a8a92', '#4a4a52']); rr(ctx, cx - R * .45, cy - R * .35, R * .9, R * .85, R * .2); ctx.fill(); ctx.strokeStyle = '#2a2a32'; ctx.lineWidth = R * .035; ctx.stroke();
    cuteFace(ctx, cx, cy + R * .08, R * .5, 'smug');
    ctx.fillStyle = '#5ab0f0'; ctx.beginPath(); ctx.ellipse(cx - R * .65, cy - R * .2, R * .06, R * .1, 0, 0, 7); ctx.fill(); txt(ctx, cx - R * .65, cy - R * .02, '＋水', R * .08, '#246');
    tag(ctx, cx + R * .2, cy - R * .78, 'アセチレン', R, { fs: .1 }); tag(ctx, cx, cy + R * .78, 'メタン', R, { fs: .1, color: '#246' });   },
  numaou(ctx, cx, cy, R, t) {
    ctx.fillStyle = 'rgba(90,120,80,.5)'; ctx.beginPath(); ctx.ellipse(cx, cy + R * .55, R * .9, R * .15, 0, 0, 7); ctx.fill();
    cuteBody(ctx, cx, cy + R * .05, R * .65, '#4a8aa8'); cuteFace(ctx, cx, cy + R * .02, R * .65, 'smug'); crown(ctx, cx, cy - R * .5, R * .38, R);
    tag(ctx, cx, cy + R * .86, '黄りん→水', R, { fs: .11, color: '#a22' });   },
  // ---- 第5類（自己反応性）----
  jibunmoe(ctx, cx, cy, R, t) {
    cuteBody(ctx, cx, cy + R * .1, R * .55, '#e8a0b8'); cuteFace(ctx, cx, cy - R * .02, R * .55, 'smile');
    ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.beginPath(); ctx.arc(cx, cy + R * .3, R * .12, 0, 7); ctx.fill(); txt(ctx, cx, cy + R * .3, 'O', R * .12, '#c33');
    flame(ctx, cx, cy - R * .55, R * .15, t);
    tag(ctx, cx, cy - R * .85, '自己反応性', R, { fs: .11 }); tag(ctx, cx, cy + R * .78, '大量の水', R, { fs: .11, color: '#246' });   },
  peroxa(ctx, cx, cy, R, t) {
    ctx.fillStyle = lin(ctx, cx - R * .4, 0, cx + R * .4, 0, ['#f0f0f8', '#c8ccd8']); rr(ctx, cx - R * .38, cy - R * .3, R * .76, R * .85, R * .2); ctx.fill(); ctx.strokeStyle = '#4a4e5a'; ctx.lineWidth = R * .035; ctx.stroke();
    ctx.fillStyle = '#6a6e7a'; rr(ctx, cx - R * .15, cy - R * .48, R * .3, R * .18, R * .04); ctx.fill(); ctx.fillStyle = '#fff'; [-.06, 0, .06].forEach(x => { ctx.beginPath(); ctx.arc(cx + R * x, cy - R * .39, R * .02, 0, 7); ctx.fill(); });
    ctx.strokeStyle = 'rgba(160,160,180,.7)'; ctx.lineWidth = R * .02; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(cx + R * (-.06 + i * .06), cy - R * .5); ctx.lineTo(cx + R * (-.08 + i * .08), cy - R * .65); ctx.stroke(); }
    cuteFace(ctx, cx, cy + R * .12, R * .5, 'o');
    tag(ctx, cx, cy - R * .85, '冷所', R, { fs: .1 }); tag(ctx, cx, cy + R * .8, '乾燥×', R, { fs: .1, color: '#246' });   },
  nitrowata(ctx, cx, cy, R, t) {
    for (let i = 0; i < 7; i++) { const a = i / 7 * 6.28; ctx.fillStyle = '#f8f8fc'; ctx.beginPath(); ctx.arc(cx + Math.cos(a) * R * .35, cy + Math.sin(a) * R * .3, R * .28, 0, 7); ctx.fill(); }
    cuteBody(ctx, cx, cy, R * .45, '#f4f4fa'); cuteFace(ctx, cx, cy - R * .02, R * .45, 'smile');
    ctx.fillStyle = '#5ab0f0'; ctx.beginPath(); ctx.ellipse(cx + R * .55, cy - R * .2, R * .05, R * .08, 0, 0, 7); ctx.fill();
    tag(ctx, cx, cy - R * .82, '湿らせる', R, { fs: .08 });   },
  picrin(ctx, cx, cy, R, t) {
    cuteBody(ctx, cx, cy + R * .1, R * .55, '#f2d83a'); cuteFace(ctx, cx, cy + R * .08, R * .55, 'o');
    ctx.fillStyle = '#5a6a3a'; ctx.beginPath(); ctx.ellipse(cx, cy - R * .35, R * .42, R * .2, 0, Math.PI, 0); ctx.fill(); ctx.fillRect(cx - R * .5, cy - R * .38, R * 1.0, R * .06);
    ctx.fillStyle = '#c89a5a'; ctx.beginPath(); ctx.arc(cx + R * .7, cy + R * .1, R * .17, 0, 7); ctx.fill(); txt(ctx, cx + R * .7, cy + R * .1, 'TNT', R * .07, '#fff');
    tag(ctx, cx - R * .1, cy - R * .85, '黄色', R, { fs: .1 });   },
  kobocho(ctx, cx, cy, R, t) {
    cuteBody(ctx, cx, cy + R * .05, R * .68, '#d86a8a'); cuteFace(ctx, cx, cy + R * .02, R * .68, 'smug'); crown(ctx, cx, cy - R * .52, R * .38, R);
    ctx.fillStyle = '#6a4a2a'; ctx.fillRect(cx - R * .45, cy + R * .35, R * .9, R * .12);
    tag(ctx, cx - R * .4, cy + R * .7, '10kg', R, { fs: .1 }); tag(ctx, cx + R * .4, cy + R * .7, '100kg', R, { fs: .1 }); tag(ctx, cx, cy + R * .92, '大量の水', R, { fs: .1, color: '#246' });   },
  // ---- 第6類（酸化性液体）----
  moyasase(ctx, cx, cy, R, t) {
    ctx.strokeStyle = '#5aa0c8'; ctx.lineWidth = R * .22; ctx.lineCap = 'round'; ctx.beginPath(); for (let i = 0; i <= 12; i++) ctx.lineTo(cx - R * .8 + i * R * .1, cy + R * .45 + Math.sin(i * .8 + t / 8) * R * .1); ctx.stroke();
    cuteBody(ctx, cx + R * .3, cy, R * .45, '#6ab8e0'); cuteFace(ctx, cx + R * .3, cy - R * .02, R * .45, 'smug');
    flame(ctx, cx - R * .55, cy - R * .2, R * .18, t);
    tag(ctx, cx, cy - R * .82, '不燃', R, { fs: .1 });   },
  oxybottle(ctx, cx, cy, R, t) {
    ctx.fillStyle = lin(ctx, cx - R * .4, 0, cx + R * .4, 0, ['#f4f8ff', '#c8d8f0']); rr(ctx, cx - R * .36, cy - R * .25, R * .72, R * .8, R * .18); ctx.fill(); ctx.strokeStyle = '#4a5a7a'; ctx.lineWidth = R * .035; ctx.stroke();
    ctx.fillStyle = '#e85a5a'; rr(ctx, cx - R * .14, cy - R * .45, R * .28, R * .2, R * .04); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(cx, cy - R * .35, R * .035, 0, 7); ctx.fill();
    cuteFace(ctx, cx, cy + R * .15, R * .48, 'smile'); bubbleO2(ctx, cx + R * .6, cy - R * .1, R * .09, t);
    tag(ctx, cx - R * .1, cy - R * .78, '栓に穴', R, { fs: .1 });   },
  kasshoku(ctx, cx, cy, R, t) {
    ctx.fillStyle = lin(ctx, cx - R * .4, 0, cx + R * .4, 0, ['#c8783a', '#8a4a1a', '#5a2a0a']); rr(ctx, cx - R * .42, cy - R * .3, R * .84, R * .9, R * .2); ctx.fill(); ctx.strokeStyle = '#3a1a08'; ctx.lineWidth = R * .04; ctx.stroke();
    ctx.fillStyle = '#5a2a0a'; rr(ctx, cx - R * .15, cy - R * .52, R * .3, R * .24, R * .05); ctx.fill(); ctx.fillStyle = '#d33'; ctx.beginPath(); ctx.moveTo(cx, cy - R * .52); ctx.quadraticCurveTo(cx + R * .3, cy - R * .8, cx + R * .15, cy - R * .48); ctx.fill();
    cuteFace(ctx, cx, cy + R * .12, R * .5, 'smug');
    tag(ctx, cx, cy - R * .88, '熱をさける', R, { fs: .1 }); tag(ctx, cx, cy + R * .82, 'NOx', R, { fs: .1, color: '#642' });   },
  harokan(ctx, cx, cy, R, t) {
    ctx.fillStyle = 'rgba(200,230,180,.55)'; for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28 + t / 30; ctx.beginPath(); ctx.arc(cx + Math.cos(a) * R * .55, cy + Math.sin(a) * R * .4, R * .2, 0, 7); ctx.fill(); }
    cuteBody(ctx, cx, cy, R * .45, '#b8e0a0'); cuteFace(ctx, cx, cy - R * .02, R * .45, 'smug');
    ctx.fillStyle = '#5ab0f0'; ctx.beginPath(); ctx.ellipse(cx + R * .75, cy - R * .45, R * .06, R * .09, 0, 0, 7); ctx.fill(); bigX(ctx, cx + R * .75, cy - R * .45, R * .12, R * .035);
    tag(ctx, cx - R * .1, cy - R * .82, '水×', R, { fs: .1 }); tag(ctx, cx, cy + R * .8, '乾燥砂', R, { fs: .1, color: '#246' });   },
  sannojo(ctx, cx, cy, R, t) {
    cuteBody(ctx, cx, cy + R * .05, R * .66, '#7ac8e8'); cuteFace(ctx, cx, cy + R * .02, R * .66, 'smile'); crown(ctx, cx, cy - R * .52, R * .38, R);
    ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.beginPath(); ctx.moveTo(cx - R * .6, cy - R * .15); ctx.quadraticCurveTo(cx - R * .9, cy + R * .3, cx - R * .55, cy + R * .55); ctx.lineTo(cx - R * .5, cy); ctx.fill();
    tag(ctx, cx, cy + R * .72, '300kg', R, { fs: .11 });   },
};

// 描き直した魔物を使う
Object.assign(ENEMY_HQ, ENEMY_V2);
