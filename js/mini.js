// あそびば：覚えにくい数字や組み合わせを遊びで覚えるミニゲームの共通エンジン
// どのゲームでも同じ形で使えるように、ゲーム固有のものは読み込まない。
// runMini(def, { se, onMiss }) → 結果 { score, rank, misses, sec } か、途中でやめたら null
//   def.type: 'memory'（神経衰弱） 'sort'（仕分け） 'order'（ならべ替え） 'soko'（倉庫番） 'place'（配置） 'mines'（マインスイーパー） 'fire'（消火の実験室・js/fire.js）

const CSS = `
.mini,.mini *{box-sizing:border-box}
.mini{position:fixed;inset:0;z-index:60;background:#0f1320;color:#eef;display:flex;flex-direction:column;font-family:inherit;touch-action:manipulation;-webkit-user-select:none;user-select:none}
.mini .mh{display:flex;align-items:center;gap:8px;padding:calc(env(safe-area-inset-top,0px) + 8px) 10px 6px;background:#1b2238;border-bottom:2px solid #ffd76a55}
.mini .mh b{flex:1;font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.mini .mh span{font-size:11px;color:#cde;white-space:nowrap}
.mini .mx{background:#333a55;border:1px solid #889;color:#fff;border-radius:8px;padding:4px 10px;font-size:13px}
.mini .mb{flex:1;overflow:auto;padding:10px;display:flex;flex-direction:column;align-items:center;gap:8px}
.mini .mf{padding:8px 10px calc(env(safe-area-inset-bottom,0px) + 10px);background:#161c2e;border-top:1px solid #334;min-height:64px}
.mini .msg{font-size:13px;line-height:1.55;min-height:40px;white-space:pre-wrap}
.mini em{font-style:normal;color:#ffd76a;font-weight:700}
.mini details.rule summary{color:#ffd76a;font-weight:700;cursor:pointer}.mini details.rule[open] summary{margin-bottom:4px}
.mini .rule{font-size:12px;color:#bcd;background:#1b2238;border:1px solid #334;border-radius:8px;padding:6px 8px;width:100%;max-width:460px;line-height:1.5}
.mini .grid{display:grid;gap:6px;width:100%;max-width:460px}
.mini .card{background:#2a3352;border:2px solid #556;border-radius:10px;min-height:64px;display:flex;align-items:center;justify-content:center;text-align:center;font-size:13px;font-weight:700;padding:4px;line-height:1.3;cursor:pointer}
.mini .card.back{background:repeating-linear-gradient(45deg,#3a2a52,#3a2a52 6px,#33254a 6px,#33254a 12px);color:transparent}
.mini .card.got{background:#1f4a32;border-color:#6c6;color:#dfd}
.mini .card.sel{border-color:#ffd76a;background:#4a4220}
.mini .card.bad{border-color:#e66;background:#4a2020;animation:mshake .3s}
.mini .card.dim{opacity:.35}
@keyframes mshake{0%,100%{transform:none}25%{transform:translateX(-5px)}75%{transform:translateX(5px)}}
.mini .btn{background:#3a4670;border:1px solid #8ad;color:#fff;border-radius:10px;padding:10px 12px;font-size:14px;font-weight:700;cursor:pointer}
.mini .btn.ok{background:#2c6a3c;border-color:#7d7}.mini .btn[disabled]{opacity:.4}
.mini .row{display:flex;gap:6px;flex-wrap:wrap;justify-content:center;width:100%;max-width:460px}
.mini .row .btn{flex:1;min-width:30%}
.mini .big{font-size:18px;font-weight:700;background:#26304e;border:2px solid #ffd76a;border-radius:12px;padding:16px 10px;width:100%;max-width:460px;text-align:center}
.mini canvas{background:#203020;border-radius:8px;touch-action:none;max-width:100%}
.mini .pad{display:grid;grid-template-columns:repeat(3,52px);grid-template-rows:repeat(2,44px);gap:6px;justify-content:center}
.mini .pad .btn{padding:0;font-size:20px}
.mini .res{text-align:center;font-size:15px;line-height:1.8}.mini .res .rk{font-size:46px;font-weight:900;color:#ffd76a}
`;
let cssDone = false;
const mk = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
const shuf = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const wait = ms => new Promise(r => setTimeout(r, ms));
// 《》で囲んだ所を目立たせる
function ruleBox(parent, text, before) { const d = mk('details', 'rule'), sm = mk('summary', '', '早見表（こまったら開く）'), c = mk('div'); rich(c, text); d.append(sm, c); if (before) parent.insertBefore(d, before); else parent.appendChild(d); return d; }
function rich(box, text) { box.textContent = ''; String(text || '').split(/(《[^》]*》)/).forEach(p => { if (p.startsWith('《')) box.appendChild(mk('em', '', p.slice(1, -1))); else if (p) box.appendChild(document.createTextNode(p)); }); }
export function rankOf(misses, table = [0, 2, 4, 7]) { return misses <= table[0] ? 'S' : misses <= table[1] ? 'A' : misses <= table[2] ? 'B' : misses <= table[3] ? 'C' : 'D'; }
const RK_PT = { S: 100, A: 80, B: 60, C: 40, D: 20 };

function frame(def, opts) {
  if (!cssDone) { const s = document.createElement('style'); s.textContent = CSS; document.head.appendChild(s); cssDone = true; }
  const root = mk('div', 'mini'), head = mk('div', 'mh'), title = mk('b', '', def.title), stat = mk('span'), x = mk('button', 'mx', 'やめる');
  head.append(title, stat, x); const body = mk('div', 'mb'), foot = mk('div', 'mf'), msg = mk('div', 'msg'); foot.appendChild(msg); root.append(head, body, foot); document.body.appendChild(root);
  const t0 = Date.now();
  const f = { root, body, foot, msg: t => rich(msg, t), stat: t => { stat.textContent = t; }, sec: () => Math.round((Date.now() - t0) / 1000), quit: null, se: n => { try { opts.se && opts.se(n); } catch (e) { /* 音が出なくても続ける */ } }, miss: kid => { try { kid && opts.onMiss && opts.onMiss(kid); } catch (e) { /* 記録できなくても続ける */ } }, close: () => root.remove() };
  f.quitP = new Promise(r => { x.onclick = () => r(null); });
  return f;
}
// 結果画面。押すと閉じて結果を返す
async function finish(f, res, note) {
  f.body.textContent = ''; f.msg(''); f.root.querySelector('.mx').style.visibility = 'hidden';
  const box = mk('div', 'res'); box.appendChild(mk('div', 'rk', res.rank));
  box.appendChild(mk('div', '', `まちがい ${res.misses}回　${res.sec}秒`));
  if (res.extra) box.appendChild(mk('div', '', res.extra));
  f.body.appendChild(box); if (note) { const n = mk('div', 'rule'); rich(n, note); f.body.appendChild(n); }
  const b = mk('button', 'btn ok', 'とじる'); f.body.appendChild(b);
  f.se(res.rank === 'S' || res.rank === 'A' ? 'heal' : 'ok');
  await new Promise(r => { b.onclick = r; }); f.close(); return res;
}
function result(f, misses, table, bonus = 0) { const rank = rankOf(misses, table), sec = f.sec(); return { rank, misses, sec, score: Math.max(0, RK_PT[rank] + bonus - Math.floor(sec / 20)) }; }

export async function runMini(def, opts = {}) {
  const f = frame(def, opts);
  const play = { memory, sort, order, soko, place, mines, fire }[def.type];
  const r = await Promise.race([play(f, def), f.quitP]);
  if (!r) { f.close(); return null; }
  return finish(f, r, def.after);
}

// ── 消火の実験室：粒を注いで燃える油を消す（本体は js/fire.js。開いたときだけ読み込む）
async function fire(f, def) { const m = await import('./fire.js'); return m.fire(f, def, { mk, wait, result, ruleBox }); }

// ── 神経衰弱：pairs [[左, 右, 解説, kid]] から n 組を選び、カードをめくって組を当てる
async function memory(f, def) {
  const pairs = shuf(def.pairs).slice(0, def.n || 6); let misses = 0, got = 0;
  const cards = shuf(pairs.flatMap((p, i) => [{ i, t: p[0], side: 0 }, { i, t: p[1], side: 1 }]));
  const g = mk('div', 'grid'); g.style.gridTemplateColumns = 'repeat(3,1fr)'; f.body.appendChild(g);
  if (def.rule) ruleBox(f.body, def.rule, g);
  f.msg('カードを2枚めくって、組になるものを当てよう。');
  const upd = () => f.stat(`そろった ${got}/${pairs.length}　まちがい ${misses}`); upd();
  let open = [], lock = false;
  return new Promise(res => {
    cards.forEach(c => {
      const d = mk('div', 'card back', c.t); c.el = d; g.appendChild(d);
      d.onclick = async () => {
        if (lock || c.done || open.includes(c)) return;
        d.classList.remove('back'); open.push(c); if (open.length < 2) return;
        const [a, b] = open; open = []; lock = true;
        if (a.i === b.i) { a.done = b.done = true; a.el.classList.add('got'); b.el.classList.add('got'); got++; f.se('ok'); f.msg(pairs[a.i][2] || `${pairs[a.i][0]} ＝ ${pairs[a.i][1]}`); }
        else { misses++; f.se('ng'); a.el.classList.add('bad'); b.el.classList.add('bad'); f.msg('組ではない。場所を覚えておこう。'); f.miss(pairs[a.i][3]); await wait(900); [a, b].forEach(c => c.el.classList.remove('bad')); a.el.classList.add('back'); b.el.classList.add('back'); }
        lock = false; upd();
        if (got === pairs.length) { await wait(700); res(result(f, misses, def.ranks || [1, 3, 6, 9])); }
      };
    });
  });
}

// ── 仕分け：cards [{t, bin, why, kid}] を bins の箱に分ける
async function sort(f, def) {
  const deck = shuf(def.cards).slice(0, def.n || 10); let k = 0, misses = 0;
  if (def.rule) ruleBox(f.body, def.rule);
  const big = mk('div', 'big'); f.body.appendChild(big);
  const rows = mk('div', 'row'); f.body.appendChild(rows);
  const btns = def.bins.map(b => { const e = mk('button', 'btn', b); rows.appendChild(e); return e; });
  if (def.bins.length > 4) btns.forEach(e => { e.style.minWidth = '46%'; e.style.fontSize = '13px'; });
  f.msg(def.hint || 'カードが入る箱をえらぼう。');
  return new Promise(res => {
    // 次のカードでは、前のカードの説明を消して案内にもどす（前の説明が残ると、今のカードの説明に見えるため）
    const show = () => { f.stat(`${k + 1}/${deck.length}　まちがい ${misses}`); big.textContent = deck[k].t; btns.forEach(e => { e.disabled = false; e.classList.remove('ok'); }); if (k) f.msg(def.hint || 'カードが入る箱をえらぼう。'); };
    let lock = false;
    btns.forEach((e, bi) => e.onclick = async () => {
      if (lock) return; lock = true; const c = deck[k], ok = def.bins[bi] === c.bin;
      if (ok) { f.se('ok'); e.classList.add('ok'); f.msg(c.why ? `○ ${c.why}` : '○ 正解'); await wait(c.why ? 1400 : 650); } // 説明は次のカードで消えるので、読めるだけ待つ
      else { misses++; f.se('ng'); f.miss(c.kid); btns.forEach(b => { b.disabled = b.textContent !== c.bin; }); btns.find(b => b.textContent === c.bin).classList.add('ok'); f.msg(`× 正しくは《${c.bin}》。${c.why || ''}`); await wait(1800); }
      k++; lock = false; if (k >= deck.length) { f.stat(`${deck.length}/${deck.length}　まちがい ${misses}`); return res(result(f, misses, def.ranks || [0, 1, 3, 5])); } show();
    });
    show();
  });
}

// ── ならべ替え：items [{t, v}] を v の小さい順（def.reverse なら大きい順）にたたく
async function order(f, def) {
  const items = shuf(def.items).slice(0, def.n || 6), want = items.slice().sort((a, b) => def.reverse ? b.v - a.v : a.v - b.v); let k = 0, misses = 0;
  if (def.rule) ruleBox(f.body, def.rule);
  const g = mk('div', 'grid'); g.style.gridTemplateColumns = 'repeat(2,1fr)'; f.body.appendChild(g);
  f.msg(def.hint || (def.reverse ? '大きい順にたたこう。' : '小さい順にたたこう。'));
  let lockO = false;
  return new Promise(res => {
    const upd = () => f.stat(`${k}/${items.length}　まちがい ${misses}`); upd();
    items.forEach(it => {
      const d = mk('div', 'card', it.t); g.appendChild(d);
      d.onclick = async () => {
        if (it.done || lockO) return;
        if (it === want[k] || it.v === want[k].v) { it.done = true; k++; d.classList.add('got'); d.textContent = `${k}. ${it.t}${it.show ? '\n' + it.show : ''}`; d.style.whiteSpace = 'pre-wrap'; f.se('ok'); f.msg(it.why || ''); }
        else { misses++; f.se('ng'); f.miss(it.kid); d.classList.add('bad'); f.msg(`× まだ早い。次は《${want[k].t}》。`); lockO = true; setTimeout(() => { d.classList.remove('bad'); lockO = false; }, 600); }
        upd(); if (k === items.length) { await wait(900); res(result(f, misses, def.ranks || [0, 1, 2, 4])); }
      };
    });
  });
}

// ── 倉庫番：def.levels[{map:[行...], boxes:[{t, key}], goals:[key], q?}]
//    # 壁　. ゴール　$ 荷物　@ 自分　* ゴールの上の荷物（記号の並び順で boxes/goals の札を割り当てる）
async function soko(f, def) {
  let misses = 0, bonus = 0, moves = 0;
  for (let li = 0; li < def.levels.length; li++) {
    const L = def.levels[li]; const r = await sokoLevel(f, def, L, li); if (!r) return null; moves += r.moves; misses += r.resets;
    if (L.q) { const ok = await quiz(f, L.q); if (ok) bonus += 5; else { misses++; f.miss(L.q.kid); } }
  }
  const res = result(f, misses, def.ranks || [0, 1, 2, 4], bonus); res.extra = `動かした回数 ${moves}`; return res;
}
function sokoLevel(f, def, L, li) {
  f.body.textContent = ''; const W = Math.max(...L.map.map(r => r.length)), H = L.map.length;
  const wall = new Set(), goals = [], boxes = []; let px = 0, py = 0, bi = 0, gi = 0;
  L.map.forEach((row, y) => [...row.padEnd(W)].forEach((ch, x) => {
    if (ch === '#') wall.add(x + ',' + y);
    if (ch === '.' || ch === '*') goals.push({ x, y, key: L.goals[gi++] });
    if (ch === '$' || ch === '*') boxes.push({ x, y, ...L.boxes[bi++] });
    if (ch === '@') { px = x; py = y; }
  }));
  if (def.rule) ruleBox(f.body, def.rule);
  const cs = Math.floor(Math.min(56, (Math.min(window.innerWidth, 480) - 24) / W)), cv = mk('canvas'); cv.width = W * cs * 2; cv.height = H * cs * 2; cv.style.width = W * cs + 'px'; cv.style.height = H * cs + 'px'; f.body.appendChild(cv);
  const g = cv.getContext('2d'); g.scale(2, 2);
  const pad = mk('div', 'pad'); const B = (t, fn) => { const b = mk('button', 'btn', t); b.onclick = fn; return b; };
  const hist = []; let resets = 0, moves = 0;
  const goalAt = (x, y) => goals.find(q => q.x === x && q.y === y), boxAt = (x, y) => boxes.find(b => b.x === x && b.y === y);
  const solved = () => goals.every(q => { const b = boxAt(q.x, q.y); return b && b.key === q.key; });
  const draw = () => {
    g.clearRect(0, 0, W * cs, H * cs);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const X = x * cs, Y = y * cs;
      if (wall.has(x + ',' + y)) { g.fillStyle = '#5a4a3a'; g.fillRect(X, Y, cs, cs); g.strokeStyle = '#3a2e22'; g.strokeRect(X + .5, Y + .5, cs - 1, cs - 1); continue; }
      g.fillStyle = (x + y) % 2 ? '#2c3a2c' : '#304030'; g.fillRect(X, Y, cs, cs);
      const q = goalAt(x, y); if (q) { g.fillStyle = '#ffd76a33'; g.fillRect(X + 2, Y + 2, cs - 4, cs - 4); g.strokeStyle = '#ffd76a'; g.setLineDash([3, 3]); g.strokeRect(X + 3, Y + 3, cs - 6, cs - 6); g.setLineDash([]); g.fillStyle = '#ffd76a'; g.font = `bold ${Math.floor(cs * .24)}px sans-serif`; g.textAlign = 'center'; g.fillText(q.key, X + cs / 2, Y + cs * .62); }
    }
    boxes.forEach(b => {
      const X = b.x * cs, Y = b.y * cs, q = goalAt(b.x, b.y), ok = q && q.key === b.key, ng = q && !ok;
      g.fillStyle = ok ? '#3f8a50' : ng ? '#8a3f3f' : '#6a5a8a'; g.beginPath(); g.roundRect(X + 3, Y + 3, cs - 6, cs - 6, 6); g.fill();
      g.strokeStyle = '#0006'; g.beginPath(); g.moveTo(X + 4, Y + cs * .3); g.lineTo(X + cs - 4, Y + cs * .3); g.moveTo(X + 4, Y + cs * .7); g.lineTo(X + cs - 4, Y + cs * .7); g.stroke();
      g.fillStyle = '#fff'; g.textAlign = 'center'; const t = b.t, n = t.length > 5 ? 2 : 1, fs = Math.max(10, Math.floor(cs * (t.length > 8 ? .19 : .23))); g.font = `bold ${fs}px sans-serif`;
      if (n === 1) g.fillText(t, X + cs / 2, Y + cs / 2 + fs / 3); else { const h = Math.ceil(t.length / 2); g.fillText(t.slice(0, h), X + cs / 2, Y + cs / 2 - 1); g.fillText(t.slice(h), X + cs / 2, Y + cs / 2 + fs); }
    });
    const X = px * cs + cs / 2, Y = py * cs + cs / 2; g.fillStyle = '#ffcf9a'; g.beginPath(); g.arc(X, Y - cs * .12, cs * .16, 0, 7); g.fill(); g.fillStyle = '#d33'; g.beginPath(); g.roundRect(X - cs * .2, Y + cs * .02, cs * .4, cs * .3, 4); g.fill();
    f.stat(`${li + 1}/${def.levels.length}面　動かした回数 ${moves}`);
  };
  return new Promise(res => {
    let fin = false;
    const step = (dx, dy) => {
      if (fin) return;
      const nx = px + dx, ny = py + dy; if (wall.has(nx + ',' + ny)) return;
      const b = boxAt(nx, ny);
      if (b) { const bx = nx + dx, by = ny + dy; if (wall.has(bx + ',' + by) || boxAt(bx, by)) return; hist.push({ px, py, b, bx: b.x, by: b.y }); b.x = bx; b.y = by; const q = goalAt(bx, by); if (q) { if (q.key === b.key) { f.se('ok'); f.msg(`○ 《${b.t}》は《${q.key}》。${b.why || ''}`); } else { f.se('ng'); f.msg(`× 《${b.t}》は《${q.key}》ではない。`); } } }
      else hist.push({ px, py });
      px = nx; py = ny; moves++; draw();
      if (solved()) { fin = true; document.removeEventListener('keydown', key); setTimeout(() => res({ moves, resets }), 500); f.msg('全部、正しい場所に入った！'); }
    };
    [['', null], ['↑', () => step(0, -1)], ['', null], ['←', () => step(-1, 0)], ['↓', () => step(0, 1)], ['→', () => step(1, 0)]].forEach(([t, fn]) => pad.appendChild(fn ? B(t, fn) : mk('span')));
    const row = mk('div', 'row'); row.append(B('1手もどす', () => { const h = hist.pop(); if (!h) return; px = h.px; py = h.py; if (h.b) { h.b.x = h.bx; h.b.y = h.by; } moves = Math.max(0, moves - 1); draw(); }), B('やりなおす', () => { if (fin || !hist.length) return; resets++; while (hist.length) { const h = hist.pop(); px = h.px; py = h.py; if (h.b) { h.b.x = h.bx; h.b.y = h.by; } } draw(); }));
    f.body.append(pad, row);
    const key = e => { const d = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key]; if (!d) return; if (!document.body.contains(cv)) { document.removeEventListener('keydown', key); return; } e.preventDefault(); step(...d); };
    document.addEventListener('keydown', key);
    let sx = null, sy = null; cv.addEventListener('pointerdown', e => { sx = e.clientX; sy = e.clientY; });
    cv.addEventListener('pointerup', e => { if (sx == null) return; const dx = e.clientX - sx, dy = e.clientY - sy; sx = null; if (Math.max(Math.abs(dx), Math.abs(dy)) < 18) return; if (Math.abs(dx) > Math.abs(dy)) step(Math.sign(dx), 0); else step(0, Math.sign(dy)); });
    f.msg(L.say || def.hint || '荷物を押して、札と同じ場所に入れよう。（矢印か、画面をなぞって動く）'); draw();
  });
}
// 1問だけの4択（ミニゲームの最後のおまけ問題）
async function quiz(f, q) {
  f.body.textContent = ''; const big = mk('div', 'big'); rich(big, q.q); f.body.appendChild(big);
  const rows = mk('div', 'row'); f.body.appendChild(rows); f.msg('おまけ問題（正解で＋5点）');
  return new Promise(res => q.choices.forEach((c, i) => { const b = mk('button', 'btn', c); rows.appendChild(b); b.onclick = async () => { const ok = i === q.answer; [...rows.children].forEach((e, j) => { e.disabled = true; if (j === q.answer) e.classList.add('ok'); }); f.se(ok ? 'ok' : 'ng'); f.msg((ok ? '○ ' : '× ') + (q.why || '')); await wait(ok ? 1200 : 2400); res(ok); }; }));
}

// ── 配置：rounds を def.gen() で作る。round = { objs:[{x,y,t,need,kind}], spots:[{x,y,n}], size:[w,h] }
//    kind:'line' は y の水平線（電線）。need は離す距離(m)。自分で選んだ場所の距離を見て「ここに建てる」を決める
async function place(f, def) {
  let misses = 0; const N = def.n || 5;
  for (let i = 0; i < N; i++) { const R = def.gen(i); const r = await placeRound(f, def, R, i, N); if (r == null) return null; misses += r; }
  return result(f, misses, def.ranks || [0, 1, 2, 4]);
}
const distTo = (o, s) => o.kind === 'line' ? Math.abs(s.y - o.y) : Math.hypot(s.x - o.x, s.y - o.y);
export function placeOk(R, s) { return R.objs.every(o => distTo(o, s) >= o.need); }
function placeRound(f, def, R, i, N) {
  f.body.textContent = ''; let miss = 0, sel = null;
  if (def.rule) ruleBox(f.body, def.rule);
  const [MW, MH] = R.size, cw = Math.min(window.innerWidth, 480) - 24, sc = cw / MW, ch = MH * sc;
  const cv = mk('canvas'); cv.width = cw * 2; cv.height = ch * 2; cv.style.width = cw + 'px'; cv.style.height = ch + 'px'; f.body.appendChild(cv); const g = cv.getContext('2d'); g.scale(2, 2);
  const go = mk('button', 'btn ok', 'ここに建てる'); go.disabled = true; const row = mk('div', 'row'); row.appendChild(go); f.body.appendChild(row);
  const draw = (reveal) => {
    g.fillStyle = '#26381f'; g.fillRect(0, 0, cw, ch); g.strokeStyle = '#ffffff10'; for (let m = 10; m < MW; m += 10) { g.beginPath(); g.moveTo(m * sc, 0); g.lineTo(m * sc, ch); g.stroke(); } for (let m = 10; m < MH; m += 10) { g.beginPath(); g.moveTo(0, m * sc); g.lineTo(cw, m * sc); g.stroke(); }
    R.objs.forEach(o => {
      g.textAlign = 'center';
      if (o.kind === 'line') { g.strokeStyle = '#ddd'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, o.y * sc); g.lineTo(cw, o.y * sc); g.stroke(); g.lineWidth = 1; g.fillStyle = '#eee'; g.font = 'bold 11px sans-serif'; g.textAlign = 'left'; g.fillText(o.t, 4, o.y * sc - 4); return; }
      g.fillStyle = o.color || '#ddd'; g.beginPath(); g.roundRect(o.x * sc - 13, o.y * sc - 11, 26, 22, 4); g.fill(); g.font = '15px sans-serif'; g.fillText(o.icon || '■', o.x * sc, o.y * sc + 5);
      g.fillStyle = '#fff'; g.font = 'bold 11px sans-serif'; { const tw = g.measureText(o.t).width / 2 + 2; g.fillText(o.t, Math.min(cw - tw, Math.max(tw, o.x * sc)), o.y * sc + 24); }
    });
    if (sel) R.objs.forEach(o => { const d = distTo(o, sel), ok = d >= o.need; g.strokeStyle = ok ? '#7d7' : '#f66'; g.setLineDash([4, 3]); g.beginPath(); g.moveTo(sel.x * sc, sel.y * sc); g.lineTo(o.kind === 'line' ? sel.x * sc : o.x * sc, o.y * sc); g.stroke(); g.setLineDash([]); const mx = (sel.x + (o.kind === 'line' ? sel.x : o.x)) / 2 * sc, my = (sel.y + o.y) / 2 * sc; g.fillStyle = '#000a'; g.fillRect(mx - 18, my - 9, 36, 16); g.fillStyle = reveal ? (ok ? '#9f9' : '#f99') : '#fff'; g.font = 'bold 11px sans-serif'; g.textAlign = 'center'; g.fillText(Math.floor(d) + 'm', mx, my + 3); });
    R.spots.forEach(s => { const on = s === sel; g.fillStyle = s.used ? '#844' : on ? '#ffd76a' : '#4a7ad0'; g.beginPath(); g.arc(s.x * sc, s.y * sc, 12, 0, 7); g.fill(); g.fillStyle = '#000'; g.font = 'bold 13px sans-serif'; g.textAlign = 'center'; g.fillText(s.n, s.x * sc, s.y * sc + 5); });
    f.stat(`${i + 1}/${N}問　まちがい ${miss}`);
  };
  f.msg(def.hint || '候補地（A〜D）をたたくと、まわりまでの距離が出る。全部の保安距離を守れる場所に建てよう。');
  draw(false); if (window.__miniTest) window.__spots = R.spots.map(s => [s.x * sc, s.y * sc]);
  return new Promise(res => {
    let doneP = false;
    cv.addEventListener('pointerdown', e => { if (doneP) return; const b = cv.getBoundingClientRect(), x = (e.clientX - b.left) / sc, y = (e.clientY - b.top) / sc; const s = R.spots.find(s => Math.hypot(s.x - x, s.y - y) < 22 / sc); if (!s || s.used) return; sel = s; go.disabled = false; draw(false); f.msg(`候補地${s.n}：` + R.objs.map(o => `${o.t}まで${Math.floor(distTo(o, s))}m`).join('、')); });
    go.onclick = async () => {
      if (!sel) return; draw(true);
      const bad = R.objs.filter(o => distTo(o, sel) < o.need);
      if (!bad.length) { doneP = true; f.se('ok'); f.msg(`○ 候補地${sel.n}なら、どれも保安距離を守れている。`); go.disabled = true; await wait(1500); return res(miss); }
      miss++; f.se('ng'); bad.forEach(o => f.miss(o.kid)); sel.used = true; f.msg('× ' + bad.map(o => `《${o.t}》とは《${o.need}m以上》必要（いまは${Math.floor(distTo(o, sel))}m）`).join('。') + '。'); sel = null; go.disabled = true; draw(false);
    };
  });
}

// ── マインスイーパー：def.gen(i) → { w, h, cells:[{t, bad, why, kid}] }。数字の代わりに各マスのヒントを読んで「違反」のマスに旗を立てる
//    たたく＝調べる（中身が出る）。違反マスを全部「旗」にできたらクリア。違反でないマスに旗を立てる／違反マスを「問題なし」にするとまちがい
async function mines(f, def) {
  let misses = 0; const N = def.n || 3;
  for (let i = 0; i < N; i++) { const R = def.gen(i); const r = await minesRound(f, def, R, i, N); if (r == null) return null; misses += r; }
  return result(f, misses, def.ranks || [0, 1, 3, 5]);
}
function minesRound(f, def, R, i, N) {
  f.body.textContent = ''; let miss = 0, mode = 'flag';
  if (def.rule) ruleBox(f.body, def.rule);
  const g = mk('div', 'grid'); g.style.gridTemplateColumns = `repeat(${R.w},1fr)`; f.body.appendChild(g);
  const row = mk('div', 'row'), bf = mk('button', 'btn ok', def.flagLabel || '🚩 違反'), bo = mk('button', 'btn', def.safeLabel || '✓ 問題なし'); row.append(bf, bo); f.body.appendChild(row);
  const setMode = m => { mode = m; bf.classList.toggle('ok', m === 'flag'); bo.classList.toggle('ok', m === 'safe'); }; bf.onclick = () => setMode('flag'); bo.onclick = () => setMode('safe');
  const left = () => R.cells.filter(c => !c.done).length; if (window.__miniTest) window.__cells = R.cells;
  f.msg(def.hint || 'マスの中身を読んで、違反なら「🚩違反」、守れていれば「✓問題なし」でたたこう。');
  return new Promise(res => {
    const upd = () => f.stat(`${i + 1}/${N}面 残り${left()} ミス${miss}`); upd();
    R.cells.forEach(c => {
      const d = mk('div', 'card', c.t); d.style.fontSize = '11px'; d.style.minHeight = '58px'; g.appendChild(d);
      d.onclick = async () => {
        if (c.done) return; const want = c.bad ? 'flag' : 'safe';
        if (mode === want) { c.done = true; d.classList.add('got'); if (c.bad) { d.style.background = '#5a2a2a'; d.style.borderColor = '#f88'; d.textContent = '🚩 ' + c.t; } f.se('ok'); f.msg((c.bad ? '🚩 ' : '✓ ') + (c.why || '')); }
        else { miss++; f.se('ng'); f.miss(c.kid); d.classList.add('bad'); setTimeout(() => d.classList.remove('bad'), 400); f.msg(`× これは${c.bad ? (def.badWord || '違反') : (def.okWord || '問題なし')}。${c.why || ''}`); }
        upd(); if (!left()) { await wait(1200); res(miss); }
      };
    });
  });
}
