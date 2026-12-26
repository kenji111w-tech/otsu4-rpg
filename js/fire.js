// あそびば「消火の実験室」：粒を指で注いで、燃える油を消す。
// 粒の動き（落ちる・浮く・燃え広がる・蒸発する）は、ユーザー作のパズル「残響シャフト」
// （https://github.com/kenji111w-tech/zankyo-shaft）の粒の仕組みをもとに、乙4の内容に合わせて作り直した。
// 文の出典は docs/FACTS.md（152行 窒息消火／336行・371行 天ぷら油に水／43行 第4類は水より軽い／658行 政令別表第五）。
// mini.js の runMini から fire(f, def, kit) として呼ばれる。結果は他のミニゲームと同じ { rank, misses, sec, score }。

const GW = 96, GH = 128, N = GW * GH;
const E = 0, WALL = 1, OIL = 2, BURN = 3, FIRE = 4, WATER = 5, STEAM = 6, FOAM = 7;
// 重さ：水 > 油 > 泡（重いものは軽いものの下へ入れかわる）
const DENS = [0, 9, 2, 2, 0, 3, 0, 1];
const LIQ = [0, 0, 1, 1, 0, 1, 0, 0];
// 燃える油が「空気にふれている」とみなすもの（水は表面で蒸発するので、ふたにならない）
const AIR = [1, 0, 0, 0, 1, 1, 1, 0];
const NB = [-GW, GW, -1, 1];
const COL = [[0x14, 0x18, 0x26], [0x5a, 0x5e, 0x6e], [0xc9, 0x9a, 0x2e], [0xe8, 0x70, 0x20], [0xff, 0xb0, 0x30], [0x3a, 0x7c, 0xe8], [0xb8, 0xc4, 0xd8], [0xf2, 0xf4, 0xf0]];

class Sim {
  constructor(stage) {
    this.g = new Uint8Array(N); this.l = new Uint8Array(N); this.st = new Uint8Array(N); this.n = new Uint8Array(N);
    for (let i = 0; i < N; i++) this.n[i] = Math.random() * 256;
    this.fly = []; this.t = 0; this.splash = null; this.stage = stage; this.build();
  }
  build() {
    const g = this.g, P = this.stage.pan;
    g.fill(E); this.fly.length = 0;
    for (let x = 0; x < GW; x++) for (let y = GH - 6; y < GH; y++) g[y * GW + x] = WALL;           // 床
    for (let y = 0; y < GH; y++) { g[y * GW] = g[y * GW + GW - 1] = WALL; }                            // 左右のかべ
    for (let x = P.x0; x <= P.x1; x++) g[P.y1 * GW + x] = g[(P.y1 - 1) * GW + x] = WALL;              // なべの底
    for (let y = P.y0; y < P.y1; y++) for (const x of [P.x0, P.x0 + 1, P.x1 - 1, P.x1]) g[y * GW + x] = WALL;
    for (let y = P.y1 + 1; y < GH - 6; y++) for (let x = P.x0 + 6; x <= P.x1 - 6; x++) g[y * GW + x] = WALL; // こんろ
    for (let y = P.oil; y < P.y1 - 1; y++) for (let x = P.x0 + 2; x <= P.x1 - 2; x++) g[y * GW + x] = y < P.oil + 2 ? BURN : OIL;
  }
  put(i, m, life) { this.g[i] = m; this.l[i] = life ?? (m === FIRE ? 6 + Math.random() * 9 : m === STEAM ? 14 + Math.random() * 12 : 0); }
  sw(a, b, T) { const g = this.g, l = this.l, n = this.n; let t = g[a]; g[a] = g[b]; g[b] = t; t = l[a]; l[a] = l[b]; l[b] = t; t = n[a]; n[a] = n[b]; n[b] = t; this.st[a] = this.st[b] = T; }
  airAt(i) { const g = this.g; for (const d of NB) if (AIR[g[i + d]]) return true; return false; }
  pour(x, y, m, r = 2) {
    const g = this.g;
    for (let k = 0; k < 4; k++) {
      const X = Math.round(x + (Math.random() * 2 - 1) * r), Y = Math.round(y + (Math.random() * 2 - 1) * r);
      if (X < 1 || X >= GW - 1 || Y < 1 || Y >= GH - 6) continue;
      const i = Y * GW + X; if (g[i] === E || g[i] === STEAM) this.put(i, m);
    }
  }
  // 熱い油に水がふれた：水は一気に蒸発し、燃える油が飛び散って炎が広がる
  boil(wi, bi) {
    this.put(wi, STEAM); const g = this.g, x0 = bi % GW, y0 = bi / GW | 0, R = Math.random;
    for (let dy = -6; dy <= 2; dy++) for (let dx = -5; dx <= 5; dx++) {
      const x = x0 + dx, y = y0 + dy; if (x < 1 || x >= GW - 1 || y < 1) continue; const i = y * GW + x;
      if (g[i] === OIL && this.airAt(i)) this.put(i, BURN);
      else if (g[i] === E && dy < 0 && R() < .45) this.put(i, FIRE, 10 + R() * 16);
    }
    for (let k = 0; k < 5 && this.fly.length < 260; k++)
      this.fly.push({ x: x0 + .5 + (R() * 2 - 1) * 2, y: y0 - 1.5, vx: (R() * 2 - 1) * 2.4, vy: -2 - R() * 2.6 });
    if (!this.splash) this.splash = { x: x0, y: y0, t: this.t };
  }
  runFly() {
    const g = this.g;
    for (let k = this.fly.length - 1; k >= 0; k--) {
      const p = this.fly[k]; p.vy = Math.min(3, p.vy + .18);
      const s = Math.ceil(Math.max(Math.abs(p.vx), Math.abs(p.vy), 1)); let land = false;
      for (let q = 0; q < s; q++) {
        const X = p.x + p.vx / s, Y = p.y + p.vy / s;
        if (X < 1 || X >= GW - 1 || Y < 1) { p.vx = -p.vx * .5; break; }
        const m = g[(Y | 0) * GW + (X | 0)]; if (m !== E && m !== FIRE && m !== STEAM) { land = true; break; }
        p.x = X; p.y = Y;
      }
      if (land) { const i = (p.y | 0) * GW + (p.x | 0); this.put(i, BURN); this.fly.splice(k, 1); }
    }
  }
  step() {
    const g = this.g, l = this.l, st = this.st; this.t++; const T = this.t % 255 + 1, R = Math.random;
    this.runFly();
    for (let y = GH - 7; y > 0; y--) {
      const ltr = ((this.t + y) & 1) === 0, o = y * GW;
      for (let q = 1; q < GW - 1; q++) {
        const i = o + (ltr ? q : GW - 1 - q), m = g[i]; if (m === E || m === WALL || st[i] === T) continue;
        if (m === FIRE || m === STEAM) {                                    // 炎と湯気は上へ。時間で消える
          if (m === FIRE) for (const d of NB) { const j = i + d;
            if (g[j] === OIL && R() < .08 && this.airAt(j)) this.put(j, BURN);
            else if (g[j] === WATER && R() < .2) { this.put(j, STEAM); g[i] = E; break; }
            else if (g[j] === FOAM && R() < .01) g[j] = E; }
          if (g[i] !== m) continue;
          if (--l[i] <= 0) { g[i] = E; continue; }
          const u = i - GW, s = R() < .5 ? 1 : -1;
          if (g[u] === E) this.sw(i, u, T); else if (g[u + s] === E) this.sw(i, u + s, T); else if (g[i + s] === E) this.sw(i, i + s, T);
          continue;
        }
        if (m === BURN) {
          if (!this.airAt(i)) { g[i] = OIL; continue; }                      // 空気が断たれた → 消える（窒息消火）
          const u = i - GW; if (g[u] === E && R() < .35) { this.put(u, FIRE); st[u] = T; }
          for (const d of NB) { const j = i + d;
            if (g[j] === OIL && R() < .03 && this.airAt(j)) this.put(j, BURN);
            else if (g[j] === WATER && R() < .35) { this.boil(j, i); break; } }
          if (g[i] !== BURN) continue;
        }
        if (m === FOAM) {                                                   // 泡はゆっくり落ちて、表面に広がる
          const d = i + GW, s = R() < .5 ? 1 : -1;
          if ((g[d] === E || g[d] === STEAM || g[d] === FIRE) && R() < .6) this.sw(i, d, T);
          else if (g[d + s] === E && R() < .4) this.sw(i, d + s, T);
          else if (g[i + s] === E && R() < .25 && g[d] !== E) this.sw(i, i + s, T);
          continue;
        }
        if (LIQ[m]) {                                                       // 水・油：落ちる、重いほうが下へ、横へ広がる
          const d = i + GW, b = g[d], s = R() < .5 ? 1 : -1;
          if (b === E || b === FIRE || b === STEAM || (DENS[b] < DENS[m] && b !== WALL && R() < .5)) { this.sw(i, d, T); continue; }
          const dd = d + s, bd = g[dd];
          if (bd === E || (DENS[bd] < DENS[m] && bd !== WALL && R() < .3)) { this.sw(i, dd, T); continue; }
          for (const dir of [s, -s]) { const j = i + dir; if (g[j] === E || (g[j] === FOAM && m !== FOAM)) { if (R() < .8) this.sw(i, j, T); break; } }
        }
      }
    }
  }
  count() { const g = this.g; let fire = 0, out = 0; const P = this.stage.pan;
    for (let i = 0; i < N; i++) { const m = g[i]; if (m === BURN || m === FIRE) { fire++; if (m === BURN) { const x = i % GW, y = i / GW | 0; if (x < P.x0 || x > P.x1 || y > P.y1) out++; } } }
    return { fire: fire + this.fly.length, out };
  }
}

// 面の定義。いまは1面だけ（目的は1つ：燃える油を消す）
export const FIRE_STAGES = [
  { id: 'abura1', title: '燃える油を消そう。水か、泡か？',
    pan: { x0: 28, x1: 67, y0: 98, y1: 113, oil: 104 },
    tools: [{ m: WATER, label: '棒状の水', ng: true }, { m: FOAM, label: '泡', ng: false }],
    ngKid: 'H-SHO-MIZU', okKid: 'P-SHO-CHISSOKU',
    ng: '《棒状の水》は油の火災に使わない。第4類の多くは水より軽く、水は油の下にしずむ。水が一気に蒸発して油が飛び散り、炎が広がる。',
    ok: '《泡》が油の表面をおおい、酸素の供給を断った。これが《窒息消火》。' },
];

export async function fire(f, def, kit) {
  const { mk, wait, result, ruleBox } = kit;
  const stage = FIRE_STAGES[0];
  let misses = 0;
  if (def.rule) ruleBox(f.body, def.rule);
  const cv = mk('canvas'); f.body.appendChild(cv);
  const tools = mk('div', 'row'); f.body.appendChild(tools);
  const tb = stage.tools.map(t => { const b = mk('button', 'btn', t.label); tools.appendChild(b); return b; });
  const viewB = mk('button', 'btn', '全体を見る'); viewB.style.flex = '0 0 auto'; tools.appendChild(viewB);
  // 画面の大きさ（3:4）。下のボタンと文の場所を残す
  // 幅は .mb の左右の余白（10px ずつ）を引く。高さは、上の見出し・早見表・ボタン・下の文の分（約240px）を残す。横向きの小さい画面でも収まるよう、最小は110px
  const avail = Math.max(110, Math.min(f.body.clientWidth - 24, 460, (window.innerHeight - 240) * .75));
  const CW = Math.floor(avail), CH = Math.floor(avail * 4 / 3), dpr = Math.min(2, window.devicePixelRatio || 1);
  cv.width = CW * dpr; cv.height = CH * dpr; cv.style.width = CW + 'px'; cv.style.height = CH + 'px'; cv.style.background = '#141826';
  const X = cv.getContext('2d'), off = document.createElement('canvas'); off.width = GW; off.height = GH;
  const OX = off.getContext('2d'), img = OX.createImageData(GW, GH), px = img.data;

  let sim = new Sim(stage), tool = -1, down = null, phase = 'play', zoom = false, autoZoomAt = 0;
  // カメラ：全体（倍率1）と、寄る（倍率2）。なめらかに動く
  const P = stage.pan, home = { x: (P.x0 + P.x1) / 2, y: P.y0 - 6 };
  const cam = { x: GW / 2, y: GH / 2, k: 1 }, aim = { x: GW / 2, y: GH / 2, k: 1 };
  const setZoom = (z, at) => { zoom = z; viewB.textContent = z ? '全体を見る' : '寄って見る';
    if (z) { const p = at || home; aim.x = p.x; aim.y = p.y; aim.k = 2; } else { aim.x = GW / 2; aim.y = GH / 2; aim.k = 1; } };
  setZoom(false); autoZoomAt = performance.now() + 1500;
  viewB.onclick = () => { autoZoomAt = 0; setZoom(!zoom); };
  const view = () => { const w = GW / cam.k, h = GH / cam.k; return { x: Math.max(0, Math.min(GW - w, cam.x - w / 2)), y: Math.max(0, Math.min(GH - h, cam.y - h / 2)), w, h }; };
  const toCell = e => { const r = cv.getBoundingClientRect(), v = view(); return { x: v.x + (e.clientX - r.left) / r.width * v.w, y: v.y + (e.clientY - r.top) / r.height * v.h }; };

  const pick = k => { tool = k; tb.forEach((b, j) => b.classList.toggle('ok', j === k)); f.se('ok');
    f.msg(`「${stage.tools[k].label}」をえらんだ。なべの上を指でおさえて注ごう。`); };
  tb.forEach((b, k) => { b.onclick = () => { if (phase === 'play') pick(k); }; });
  cv.addEventListener('pointerdown', e => { if (phase !== 'play') return; if (tool < 0) { f.msg('先に下のボタンで「棒状の水」か「泡」をえらぼう。'); return; } cv.setPointerCapture?.(e.pointerId); down = toCell(e); e.preventDefault(); });
  cv.addEventListener('pointermove', e => { if (down) down = toCell(e); });
  const up = () => { down = null; }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);

  f.msg(`${stage.title}\n下のボタンで消火剤をえらび、燃えているなべの上を指でおさえて注ぐ。`);
  const upd = () => f.stat(`まちがい ${misses}`); upd();

  // デバッグ・自動テスト用（あそびばのテストページでだけ使う）
  if (window.__miniTest) window.__fireDbg = { get sim() { return sim; }, pick, pour: (x, y) => { down = { x, y }; }, stop: () => { down = null; }, get phase() { return phase; }, get zoom() { return zoom; }, get cam() { return cam; } };

  const draw = () => {
    const g = sim.g, n = sim.n, t = sim.t;
    for (let i = 0, p = 0; i < N; i++, p += 4) {
      const m = g[i], c = COL[m], v = m === E ? 0 : (n[i] & 15) - 8;
      let r = c[0] + v, gg = c[1] + v, b = c[2] + v;
      if (m === FIRE || m === BURN) { const fl = ((n[i] + t * 7) & 31) - 16; r += fl; gg += fl * 2; }
      px[p] = r; px[p + 1] = gg; px[p + 2] = b; px[p + 3] = 255;
    }
    for (const q of sim.fly) { const i = ((q.y | 0) * GW + (q.x | 0)) * 4; if (i >= 0 && i < px.length) { px[i] = 255; px[i + 1] = 140; px[i + 2] = 40; } }
    OX.putImageData(img, 0, 0);
    for (const key of ['x', 'y', 'k']) cam[key] += (aim[key] - cam[key]) * .15;
    const v = view(); X.imageSmoothingEnabled = false; X.drawImage(off, v.x, v.y, v.w, v.h, 0, 0, cv.width, cv.height);
    if (down && phase === 'play') { X.strokeStyle = '#ffd76a'; X.lineWidth = 2 * dpr; X.beginPath(); X.arc((down.x - v.x) / v.w * cv.width, (down.y - v.y) / v.h * cv.height, 10 * dpr, 0, 7); X.stroke(); }
  };

  return new Promise(resolve => {
    let last = performance.now(), acc = 0, calm = 0, ngAt = 0, tail = 0, lastPos = null;
    const reset = () => { sim = new Sim(stage); phase = 'play'; calm = 0; ngAt = 0; tail = 0; lastPos = null; tool = -1; tb.forEach(b => b.classList.remove('ok')); setZoom(true, home);
      f.msg(`もう一度。${stage.title}`); };
    const showNg = async () => {
      phase = 'wait'; misses++; upd(); f.se('ng'); f.miss(stage.ngKid); f.msg(stage.ng);
      const again = mk('button', 'btn ok', 'もう一度'); tools.appendChild(again);
      await new Promise(r => { again.onclick = r; }); again.remove(); if (f.root.isConnected) reset();
    };
    const loop = now => {
      if (!f.root.isConnected) return;                                       // やめた・閉じた → 止める
      if (autoZoomAt && now > autoZoomAt) { autoZoomAt = 0; setZoom(true, home); }
      acc += Math.min(200, now - last); last = now;
      while (acc >= 33) {                                                     // 1秒に約30回計算
        acc -= 33;
        if (phase !== 'done') {
          if (down && phase === 'play') { sim.pour(down.x, down.y, stage.tools[tool].m); lastPos = down; }
          if (phase === 'show' && tail > 0 && lastPos) { tail--; sim.pour(lastPos.x, lastPos.y, stage.tools[tool].m); }  // 結果が見えるよう、少しだけ注ぎ続ける
          sim.step();
          if (sim.splash && phase === 'play') { phase = 'show'; down = null; ngAt = now + 2800; tail = 25; setZoom(true, { x: home.x, y: sim.splash.y - 10 }); f.msg('水を入れたら……？'); }
          if (phase === 'play') {
            const c = sim.count(); calm = c.fire === 0 ? calm + 1 : 0;
            if (calm >= 20) { phase = 'done'; f.se('heal'); f.miss(null); f.msg(stage.ok);
              setTimeout(() => { if (f.root.isConnected) resolve(result(f, misses, def.ranks || [0, 1, 2, 3])); }, 2400); }
          }
        }
      }
      if (phase === 'show' && now > ngAt) showNg();
      draw(); requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  });
}
