// 画面部品：メッセージ窓、選択肢、問題（五肢択一・たいさく）の出題と解説
import { el, shuffle } from './util.js';
import { Learn } from './learn.js';
import { Sound } from './sound.js';

let layer;
import { oboeFor, tableById, TABLES } from './oboe.js';
export function initUI(root) { layer = root; }

function panel(cls) { const p = el('div', 'win ' + (cls || '')); layer.appendChild(p); return p; }
const close = p => p.remove();

// 会話・ナレーション。lines: [[話者, 文], ...] または文字列
// 《》でかこんだ所を、目立つ色で表示する（重要な所のハイライト）
function markText(box, text) {
  String(text).split(/(《[^》]*》)/).forEach(part => {
    if (part.startsWith('《') && part.endsWith('》')) box.appendChild(el('span', 'hl', part.slice(1, -1)));
    else if (part) box.appendChild(document.createTextNode(part));
  });
  return box;
}
// 町の人の話や合言葉で、数字・決まり言葉を自動で《》にする（「」は魔物のうそにも使うので光らせない）
const HL_RE = /([－−-]?\d[\d,.]*(?:〜[－−-]?\d[\d,.]*)?(?:m|L|kg|℃|％|%|倍|年|か月|日|時間|基|人|kV|V|個)(?:以上|以下|未満|以内|ごと)?|市町村長等の「?許可」?|承認|認可|遅滞なく|10日前まで|火気厳禁|耐アルコール泡|窒息消火|空気より重い|水より軽い|水より重い|低い所|引火点|発火点|沸点)/g;
export function hl(text) { // 《》で囲んだ所はそのまま、それ以外は自動で光らせる。令和8年などの年号は光らせない
  return String(text).split(/(《[^》]*》)/).map(t => t.startsWith('《') ? t : t.replace(HL_RE, (m, a, i) => /(令和|平成|昭和)$/.test(t.slice(Math.max(0, i - 2), i)) ? m : `《${m}》`)).join('');
}
export function say(lines) {
  if (!Array.isArray(lines)) lines = [lines];
  return new Promise(res => {
    const p = panel('msg'); let i = 0;
    const show = () => {
      const ln = lines[i]; p.innerHTML = '';
      const [who, text] = Array.isArray(ln) ? ln : [null, ln];
      if (who) p.appendChild(el('div', 'who', who));
      p.appendChild(markText(el('div', 'txt', ''), text));
      p.appendChild(el('div', 'next', '▼'));
    };
    // 画面のどこをタップしても次へ進む（会話の枠の外も）
    const all = el('div', 'tapall', ''); layer.appendChild(all);
    let t0 = Date.now();
    const next = () => { if (Date.now() - t0 < 120) return; t0 = Date.now(); i++; if (i >= lines.length) { close(p); all.remove(); res(); } else show(); };
    p.addEventListener('click', next); all.addEventListener('click', next);
    show();
  });
}

// メニュー選択。items: [{label, value, disabled, note}]
// まものあて：シルエットを見て名前を4つから選ぶ。ヒントを見ると1点、見ないで当てると2点
export function silhouetteRound({ title, area, hints, options, answer, drawSil, drawFull, after }) {
  return new Promise(res => {
    const p = panel('menu top mg');
    const h = el('div', 'mhead'); h.appendChild(el('div', 'title', title)); const x = el('button', 'xclose', '✕ やめる'); x.onclick = () => { close(p); res(null); }; h.appendChild(x); p.appendChild(h);
    const cv = el('canvas', 'mgcv'); const dpr = devicePixelRatio || 1; cv.width = 300 * dpr; cv.height = 210 * dpr; cv.style.width = '100%'; cv.style.maxWidth = '300px'; cv.style.alignSelf = 'center'; cv.style.borderRadius = '12px'; p.appendChild(cv);
    const g = cv.getContext('2d'); const bg = () => { const gr = g.createLinearGradient(0, 0, 0, cv.height); gr.addColorStop(0, '#fdf6e0'); gr.addColorStop(1, '#e8dcc0'); g.fillStyle = gr; g.fillRect(0, 0, cv.width, cv.height); };
    bg(); drawSil(g, cv.width, cv.height);
    const info = el('div', 'title', `場所：${area}`); p.appendChild(info);
    let used = false; const hb = el('button', 'item' + (hints.length ? '' : ' off'), hints.length ? 'ヒントを見る（当てたら1点）' : 'この魔物はヒントなし');
    hb.onclick = () => { if (used || !hints.length) return; used = true; hb.classList.add('off'); info.textContent = `場所：${area}\nヒント：${hints.length ? hints.join('・') : 'なし'}`; };
    p.appendChild(hb);
    const bs = options.map(o => { const b = el('button', 'item', o); p.appendChild(b); return b; });
    bs.forEach((b, i) => b.onclick = () => {
      if (b.dataset.done) return; bs.forEach(z => z.dataset.done = 1); hb.remove();
      const ok = options[i] === answer; bg(); drawFull(g, cv.width, cv.height);
      b.classList.add(ok ? 'ok' : 'ng'); bs.forEach(z => { if (z.textContent === answer) z.classList.add('ok'); });
      info.textContent = (ok ? '○ 正解！ ' : '× ざんねん… ') + `「${answer}」\n` + (after || '');
      const n = el('button', 'item cancel', 'つぎへ'); n.onclick = () => { close(p); res({ ok, used }); }; p.appendChild(n); n.scrollIntoView({ block: 'nearest' });
    });
  });
}
export function choose(title, items, { cancel = true, cls = '' } = {}) {
  return new Promise(res => {
    // 町やフィールドでは、選ぶ枠も会話と同じく上に出す（下のスティックやボタンを隠さない）
    const fw = document.getElementById('field-wrap'), onField = fw && !fw.classList.contains('hide') && !document.querySelector('#ui .battle, #ui .titlescr');
    const p = panel('menu ' + cls + (onField ? ' top' : ''));
    // 見出しの行：右上にいつも「✕ とじる」を出す（項目が多くても上で閉じられる。Android の戻るボタンもこれを押す）
    if (title || cancel) {
      const h = el('div', 'mhead'); h.appendChild(el('div', 'title', title || ''));
      if (cancel) { const x = el('button', 'xclose cancel', '✕ とじる'); x.onclick = () => { close(p); res(null); }; h.appendChild(x); }
      p.appendChild(h);
    }
    items.forEach(it => {
      const b = el('button', 'item' + (it.disabled ? ' off' : '') + (it.cls ? ' ' + it.cls : ''), '');
      b.appendChild(el('span', '', it.label));
      if (it.note) b.appendChild(el('span', 'note', it.note));
      b.onclick = () => { if (it.disabled) return; close(p); res(it.value); };
      p.appendChild(b);
    });
    // とじるは右上の「✕ とじる」1つだけ（下の「もどる」と二重にしない）
    // 項目が多くてスクロールできるときは、下に「まだある」目印を出す
    requestAnimationFrame(() => { if (p.scrollHeight <= p.clientHeight + 4) return; const m = el('div', 'more', '▼ 下にもあります'); p.appendChild(m); const upd = () => m.classList.toggle('hide', p.scrollTop + p.clientHeight >= p.scrollHeight - 30); p.addEventListener('scroll', upd, { passive: true }); upd(); });
  });
}

export function toast(text, ms = 1600) {
  const t = el('div', 'toast', text); layer.appendChild(t); setTimeout(() => t.remove(), ms);
}

// テキスト入力（名前・バックアップ貼り付け）
export function prompt(title, { value = '', multiline = false, ok = '決定', max = 0 } = {}) {
  return new Promise(res => {
    const p = panel('menu');
    p.appendChild(el('div', 'title', title));
    const inp = multiline ? el('textarea', 'inp') : el('input', 'inp');
    inp.value = value; if (max) inp.maxLength = max; p.appendChild(inp);
    const b = el('button', 'item', ok); b.onclick = () => { close(p); res(inp.value); }; p.appendChild(b);
    const c = el('button', 'item cancel', 'もどる'); c.onclick = () => { close(p); res(null); }; p.appendChild(c);
    setTimeout(() => inp.focus(), 50);
  });
}

// 表示順を作る（shuffle: all / none / fix_last）
export function makeOrder(q) {
  const idx = q.choices.map((_, i) => i);
  if (q.shuffle === 'none') return idx;
  if (q.shuffle === 'fix_last') return shuffle(idx.slice(0, -1)).concat(idx.slice(-1));
  return shuffle(idx);
}

// 問題を出す。opts: {title, hint: {available, use()}, mode}
// 戻り値: {correct, unsure, hint, order, ms, chosen}
export function ask(q, { title = '', hint = null, showDraft = true, mode = null, hintText = null, hintLabel = 'ヒント', erase = null } = {}) {
  return new Promise(res => {
    const p = panel('quiz ' + (q.kind === 'situation' ? 'sit' : 'mcq'));
    const order = makeOrder(q);
    const labels = q.kind === 'mcq5' ? ['A', 'B', 'C', 'D', 'E'] : ['1', '2', '3', '4'];
    const t0 = Date.now();
    let sel = null, usedHint = false;
    const head = el('div', 'qhead');
    head.appendChild(el('span', 'qtitle', title || (q.kind === 'mcq5' ? '問題' : 'たいさく')));
    if (showDraft && q.review_status !== 'verified') head.appendChild(el('span', 'draft', '確認前の問題'));
    p.appendChild(head);
    p.appendChild(el('div', 'qtext', q.question));
    const list = el('div', 'choices'); p.appendChild(list);
    const btns = [];
    order.forEach((oi, k) => {
      const b = el('button', 'choice'); b.appendChild(el('span', 'lab', labels[k])); b.appendChild(el('span', 'ct', q.choices[oi]));
      b.onclick = () => { sel = oi; btns.forEach(x => x.classList.remove('sel')); b.classList.add('sel'); confirm.classList.remove('hide'); };
      btns.push(b); list.appendChild(b);
    });
    const hintBox = el('div', 'hintbox hide'); p.appendChild(hintBox);
    const confirm = el('div', 'confirm hide');
    const ok = el('button', 'ok', 'これで決定'), uns = el('button', 'uns', '迷ったけど決定');
    confirm.append(ok, uns); p.appendChild(confirm);
    const htxt = hintText || q.hint;
    if (hint && htxt) {
      const hb = el('button', 'hintbtn', `${hintLabel}（MP${hint.cost || 1}）`);
      hb.onclick = () => { if (usedHint) return; if (!hint.use()) { hb.textContent = 'MPが足りない'; return; } usedHint = true; hintBox.textContent = ''; markText(hintBox, '💡 ' + hl(htxt)); hintBox.classList.remove('hide'); hb.remove(); };
      head.appendChild(hb);
    }
    if (erase && erase.left() > 0) { // けしけし草：まちがいの選択肢を消す（ヒント扱い）
      const eb = el('button', 'hintbtn', `けしけし草（残り${erase.left()}）`);
      eb.onclick = () => { if (!erase.use()) return; usedHint = true; const wrong = btns.map((b, k) => [b, order[k]]).filter(([, oi]) => oi !== q.answer && oi !== sel);
        wrong.sort(() => Math.random() - .5).slice(0, q.choices.length >= 5 ? 2 : 1).forEach(([b]) => { b.disabled = true; b.classList.add('erased'); b.onclick = null; }); eb.remove(); };
      head.appendChild(eb);
    }
    const finish = unsure => {
      const correct = sel === q.answer; const dms = Date.now() - t0;
      // 解説を見る前に記録する（解説画面で閉じても失われない）
      if (mode) Learn.record(q, { correct, unsure: !!unsure, hint: mode === 'furikaeri' ? false : usedHint, mode, order, ms: Date.now() - t0 });
      p.innerHTML = '';
      p.classList.add('result');
      Sound.se(correct ? 'ok' : 'ng');
      p.appendChild(el('div', 'verdict ' + (correct ? 'good' : 'bad'), correct ? (unsure ? '正解！（迷った）' : '正解！') : '不正解……'));
      p.appendChild(el('div', 'qtext small', q.question));
      const ex = el('div', 'expl'); ex.textContent = q.explanation; p.appendChild(ex);
      const ob = !correct && oboeFor(q);
      if (ob) {
        const mb = el('div', 'oboe'); mb.appendChild(el('b', '', '📝 区別して覚える')); mb.appendChild(el('span', '', ob.text));
        if (ob.table) { const tb = el('button', 'hintbtn', '表で覚える'); tb.onclick = () => showTable(ob.table); mb.appendChild(tb); } p.appendChild(mb);
      }
      const det = el('div', 'cexps');
      order.forEach((oi, k) => {
        const row = el('div', 'cexp' + (oi === q.answer ? ' ans' : '') + (oi === sel && oi !== q.answer ? ' mine' : ''));
        row.appendChild(el('span', 'lab', labels[k]));
        const box = el('span', 'ct'); box.appendChild(el('b', '', q.choices[oi] + (oi === q.answer ? '　（正解）' : '') + (oi === sel && oi !== q.answer ? '　（あなたの答え）' : ''))); box.appendChild(el('span', 'why', q.choice_explanations[oi] || '')); row.appendChild(box);
        det.appendChild(row);
      });
      p.appendChild(det);
      if (q.source_title) p.appendChild(el('div', 'src', `根拠：${q.source_title}${q.legal_reference ? '（' + q.legal_reference + '）' : ''}`));
      const nx = el('button', 'item', '次へ'); p.appendChild(nx);
      nx.onclick = () => { close(p); res({ correct, unsure: !!unsure, hint: usedHint, order, ms: Date.now() - t0, dms, chosen: sel }); };
      p.scrollTop = 0;
    };
    ok.onclick = () => sel != null && finish(false);
    uns.onclick = () => sel != null && finish(true);
  });
}

// まとめ表：覚え方の表を1枚ずつ見る。id を渡すとその表から、渡さなければ一覧から
// 絵で見る：施設などの絵（自作の SVG）と、要点を1枚ずつめくって見る。items: data/shisetsu.json の要素
export function showPictures(items, title = '絵で見る') {
  return new Promise(res => {
    const p = panel('quiz tbl pic'); let cur = 0;
    const draw = () => {
      const F = items[cur]; p.innerHTML = '';
      const head = el('div', 'qhead'); head.appendChild(el('span', 'qtitle', `${title} ${cur + 1}/${items.length}`)); p.appendChild(head);
      p.appendChild(el('div', 'tbltitle', `${F.name}（${F.group}）`));
      const fig = el('div', 'picfig'); fig.innerHTML = F.svg; p.appendChild(fig); // 絵はアプリの中で作った SVG（外からの文字は入らない）
      const a = el('div', 'tblnote'); a.appendChild(el('b', '', 'ひとことで：')); markText(a, F.analogy); p.appendChild(a);
      const k = el('div', 'tblnote'); k.appendChild(el('b', '', '覚えるポイント：')); markText(k, hl(F.point)); p.appendChild(k);
      const nav = el('div', 'tblnav');
      const pv = el('button', 'item', '◀ まえ'), nx = el('button', 'item', 'つぎ ▶'), cl = el('button', 'item', 'とじる');
      pv.onclick = () => { cur = (cur + items.length - 1) % items.length; draw(); };
      nx.onclick = () => { cur = (cur + 1) % items.length; draw(); };
      cl.onclick = () => { close(p); res(); };
      if (items.length > 1) { nav.appendChild(pv); nav.appendChild(nx); }
      nav.appendChild(cl); p.appendChild(nav); p.scrollTop = 0;
    };
    draw();
  });
}

export function showTable(id) {
  return new Promise(res => {
    const p = panel('quiz tbl'); let cur = id ? TABLES.findIndex(t => t.id === id) : 0; if (cur < 0) cur = 0;
    const draw = () => {
      const T = TABLES[cur]; p.innerHTML = '';
      const head = el('div', 'qhead'); head.appendChild(el('span', 'qtitle', `まとめ表 ${cur + 1}/${TABLES.length}`)); p.appendChild(head);
      p.appendChild(el('div', 'tbltitle', T.title));
      if (T.cols.length > 3) { // 列が多い表は、行ごとのカードにする（スマホの縦画面で読めるように）
        T.rows.forEach(r => { const c = el('div', 'ocard'); c.appendChild(el('div', 'ochead', r[0]));
          r.slice(1).forEach((v, k) => { const ln = el('div', 'ocln'); ln.appendChild(el('span', 'ocl', T.cols[k + 1])); ln.appendChild(el('span', '', v)); c.appendChild(ln); }); p.appendChild(c); });
      } else {
        const tb = el('table', 'otbl'); const tr0 = el('tr'); T.cols.forEach(c => tr0.appendChild(el('th', '', c))); tb.appendChild(tr0);
        T.rows.forEach(r => { const tr = el('tr'); r.forEach(c => tr.appendChild(el('td', '', c))); tb.appendChild(tr); });
        const wrap = el('div', 'tblwrap'); wrap.appendChild(tb); p.appendChild(wrap);
      }
      (T.notes || []).forEach(n => { const d = el('div', 'tblnote'); markText(d, hl(n)); p.appendChild(d); });
      const nav = el('div', 'tblnav');
      const pv = el('button', 'item', '◀ まえ'), nx = el('button', 'item', 'つぎ ▶'), cl = el('button', 'item', 'とじる');
      pv.onclick = () => { cur = (cur + TABLES.length - 1) % TABLES.length; draw(); };
      nx.onclick = () => { cur = (cur + 1) % TABLES.length; draw(); };
      cl.onclick = () => { close(p); res(); };
      [pv, nx, cl].forEach(b => nav.appendChild(b)); p.appendChild(nav); p.scrollTop = 0;
    };
    draw();
  });
}

// 模試の採点結果を1画面にまとめて出す（科目ごとの行は表に、判定などは下に）
export function showSheet(lines, col = '科目', btns = null) { // btns：[{ label, value }] を渡すと、そのボタンを並べて押したものの value を返す
  return new Promise(res => {
    const p = panel('quiz tbl sheet');
    const head = el('div', 'qhead'); head.appendChild(el('span', 'qtitle', lines[0] || '')); p.appendChild(head);
    const tb = el('table', 'otbl'); const tr0 = el('tr'); [col, '正解', '割合', ''].forEach(c => tr0.appendChild(el('th', '', c))); tb.appendChild(tr0);
    let rows = 0;
    for (const ln of lines.slice(1)) {
      const m = /^([^：\n]+)：(\d+)／(\d+)(問|点)(?:（(\d+)%）)?\s*(.*)$/.exec(ln);
      if (!m) { const d = el('div', 'tblnote'); d.textContent = ln; p.appendChild(d); continue; }
      const [, sj, ok, n, u, pc, rest] = m, pct = pc != null ? +pc : Math.round(+ok / Math.max(1, +n) * 100);
      const tr = el('tr', sj === '合計' ? 'sum' : ''); [sj, `${ok}／${n}${u}`, `${pct}%`, rest.trim()].forEach(c => tr.appendChild(el('td', '', c)));
      tb.appendChild(tr); rows++;
    }
    if (rows && ![...tb.querySelectorAll('td:last-child')].some(td => td.textContent)) tb.querySelectorAll('tr').forEach(tr => tr.lastChild.remove()); // ひとことの列が空なら出さない
    if (rows) { const wrap = el('div', 'tblwrap'); wrap.appendChild(tb); p.insertBefore(wrap, head.nextSibling); }
    const nav = el('div', 'tblnav');
    for (const bt of btns || [{ label: 'つぎへ', value: undefined }]) { const b = el('button', 'item', bt.label); b.onclick = () => { close(p); res(bt.value); }; nav.appendChild(b); }
    p.appendChild(nav);
  });
}
