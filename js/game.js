// 本体：データ読込、タイトル、物語、施設、メニュー、セーブ（届出）
import { $, el, store, studyDay, isStandalone, isNative, restoreNativeStore, fmtMin, pick, APP_VERSION } from './util.js';
import { setupNative, hideSplash, shareBackupFile } from './native.js';
import { initUI, say, choose, prompt, toast, ask, hl, silhouetteRound, showTable, showPictures, showSheet } from './ui.js';
import { initOboe, tablesFor, tableById } from './oboe.js';
import { Learn } from './learn.js';
import { Sound } from './sound.js';
import { makeTitle, TITLE_STYLES } from './titlescreen.js';
import { Field } from './field.js';
import { Field3D, dir8, Gfx } from './field3d.js';
import { loadAssets, drawEnemySoft, drawEnemySilhouette, enemyKeywords } from './art.js';
import { Battle } from './battle.js';
import { runMini } from './mini.js';
import { MINIS } from './minidata.js';
import { FORMS, examPool, buildExam, runExam, showResult, nextMockSet, buildRetry, applyConfig } from './exam.js';

const BASE = {
  hero: { id: 'hero', name: 'ユウ', lv: 1, hp: 30, mhp: 30, mp: 8, mmp: 8, atk: 9, def: 4 },
  hoan: { id: 'hoan', name: 'ホアン', lv: 1, hp: 26, mhp: 26, mp: 10, mmp: 10, atk: 7, def: 5 },
};
const EXP_NEXT = lv => 20 + lv * 25;

class Game {
  async start() {
    setupNative(); await restoreNativeStore(); // アプリ版：端末の保存領域から記録を戻す
    const [w, qd] = await Promise.all([fetch('data/world.json').then(r => r.json()), fetch('data/questions.json').then(r => r.json())]);
    this.world = w; this.questions = qd.questions; this.dataVersion = qd.data_version; initOboe(this.questions);
    this.qById = {}; this.questions.forEach(q => this.qById[q.id] = q); this.qByKid = new Set(this.questions.map(q => q.knowledge_id));
    this.ui = $('#ui'); initUI(this.ui);
    Learn.init(this.questions, this.dataVersion); Learn.startClock();
    this.buildKidEnemy();
    try { this._syl = (await (await fetch('data/syllabus.json')).json()).items; } catch (e) { this._syl = []; }
    try { this.chars = await (await fetch('data/characters.json')).json(); } catch (e) { this.chars = { members: {}, subjectMember: {}, boss: {} }; }
    try { this.pics = await (await fetch('data/shisetsu.json')).json(); } catch (e) { this.pics = []; } // 絵で見る（施設の絵と要点）
    try { const ak = await (await fetch('data/aikotoba.json')).json(); this.aiko = ak.tips; this.freq = new Set(ak.freq); } catch (e) { this.aiko = []; this.freq = new Set(); }
    await loadAssets();
    let use3d = true; try { const c = document.createElement('canvas'); use3d = !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { use3d = false; }
    const FieldClass = use3d ? Field3D : Field;
    this.field = new FieldClass($('#field'), w, {
      onEvent: ev => this.onEvent(ev), onEncounter: () => this.encounter(), onTalk: n => this.talk(n), onFocus: k => { const b = $('#btnA'); if (!b) return; b.classList.toggle('ready', !!k); b.innerHTML = k === 'talk' ? 'はなす' : k === 'look' ? 'しらべる' : 'しらべる<br>はなす'; }, news: (k, d, m) => this.news(k, d, m),
      stageVisible: id => this.stageVisible(id), stageCleared: id => !!(this.state && this.state.cleared[id]),
      isNight: () => this.state && this.state.flags.night,
      chestOpen: id => !!(this.state && (this.state.chests || {})[id]),
    });
    this.bindControls();
    Sound.init();
    { const load = this.field.load.bind(this.field); this.field.load = (m, ...a) => { const r = load(m, ...a); Sound.bgm(this.mapBgm(m)); try { this.updateMeter(); } catch (e) {} return r; }; }
    if (!isStandalone()) { $('#trial').classList.remove('hide'); if (innerHeight < 700) $('#trial').classList.add('mini'); } // 背の低い画面では1行の小さい表示から
    window.__game = this; // 開発・テスト用
    hideSplash();
    this.title();
  }

  // ---------- 状態 ----------
  newState(name) {
    const m = JSON.parse(JSON.stringify(BASE)); m.hero.name = name;
    return { v: 1, name, map: 'village', x: 7, y: 12, party: ['hero'], members: m, skills: [], items: { yakusou: 3, mizu: 1 }, gold: 20, exp: 0,
      flags: { night: true }, cleared: {}, zukan: {}, lastInn: { map: 'village', x: 3, y: 11 }, combo: { n: 0, topics: [] }, savedAt: null };
  }
  save() { // 消防署の窓口への「届出」
    const s = this.state; s.map = this.field.mapId; s.x = this.field.x; s.y = this.field.y; s.savedAt = new Date().toISOString();
    store.set('game', s); Learn.save(); this.dirty = false;
  }
  gainExp(n) {
    const msgs = []; this.state.exp += n;
    for (const id of this.state.party) {
      const m = this.state.members[id]; m.exp = (m.exp || 0) + n;
      while (m.exp >= EXP_NEXT(m.lv)) { m.exp -= EXP_NEXT(m.lv); m.lv++; m.mhp += 4; m.mmp += 2; m.atk += 1; m.def += 1; msgs.push(`${m.name}はレベル${m.lv}に上がった！`); }
    }
    return msgs;
  }
  combo(ok, topic) { // 合成魔法の連続カウント（Phase 2で使う）
    const c = this.state.combo; if (!ok) { c.n = 0; c.topics = []; return; } c.n++; c.topics.push(topic); if (c.topics.length > 3) c.topics.shift();
  }
  buildKidEnemy() { // 復活させる魔物：知識 → 魔物（ボスは除く）
    this.kidEnemy = {};
    const stageEnemy = {};
    for (const [id, S] of Object.entries(this.world.stages)) { const [t, n] = id.split('-'); if (!S.boss) stageEnemy[t + ':' + n] = S.enemy; }
    for (const q of this.questions) {
      const E = q.enemy && this.world.enemies[q.enemy];
      if (E && !E.boss) this.kidEnemy[q.knowledge_id] = this.kidEnemy[q.knowledge_id] || q.enemy;
      else if (stageEnemy[q.town + ':' + q.stage]) this.kidEnemy[q.knowledge_id] = this.kidEnemy[q.knowledge_id] || stageEnemy[q.town + ':' + q.stage];
      else if (q.town === 'V0') this.kidEnemy[q.knowledge_id] = this.kidEnemy[q.knowledge_id] || 'hibana';
    }
  }

  // ---------- タイトル ----------
  // 場所ごとの曲
  mapBgm(m) {
    m = m || (this.field && this.field.mapId) || '';
    if (m === 'village') return 'village';
    if (/^town[1-3]$/.test(m)) return 'town_law';
    if (/^town[45]$/.test(m)) return 'town_chem';
    if (/^(town|fire)/.test(m)) return 'town_haz';
    if (/^field/.test(m)) return 'field';
    return 'dungeon'; // 砦・峠・城・洞窟・塔
  }
  async title() {
    Sound.bgm('title');
    $('#field-wrap').classList.add('hide'); $('#pad').classList.add('hide');
    let saved = store.get('game');
    if (saved && !this.validGame(saved)) { store.set('game-broken-' + Date.now(), saved); store.del('game'); saved = null; await say('冒険の記録（届出）が壊れていたため、使わないことにしました。学習の記録は残っています。'); }
    if (Learn.brokenFound) { Learn.brokenFound = false; await say('学習の記録が壊れていたため、新しく始めます。壊れた記録は端末内に別に保管しました。バックアップがあれば読み込んでください。'); }
    const t = makeTitle('A', `非公式の学習アプリ　ver.${APP_VERSION}／問題データ ${this.dataVersion}`);
    document.body.classList.add('on-title'); $('#app').removeAttribute('data-kyuppo-play'); // キュッポ工房の帯はタイトルの間だけ
    this.ui.appendChild(t);
    const items = [];
    if (saved) items.push({ label: 'つづきから', value: 'cont', note: `${saved.name}・${this.world.maps[saved.map].name}` });
    items.push(saved ? { label: 'はじめから', value: 'new' } : { label: 'はじめから', value: 'new', cls: 'primary', note: '▶ はじめての方はこちら' }); // 記録がないときは、最初に押すボタンを大きく
    items.push({ label: '試験センター（模試）', value: 'exam', note: '本番と同じ35問・2時間' });
    items.push({ label: '📖 攻略サイト', value: 'guide', note: '地図・ボスの倒し方・表と問題で勉強' });
    items.push({ label: 'バックアップ', value: 'backup' });
    items.push({ label: '音の設定', value: 'sound', note: `音楽${Sound.prefs.bgm ? 'オン' : 'オフ'}・効果音${Sound.prefs.se ? 'オン' : 'オフ'}` });
    const v = await choose(null, items, { cancel: false, cls: 'titlemenu' });
    t.remove(); document.body.classList.remove('on-title'); $('#app').setAttribute('data-kyuppo-play', '');
    if (v === 'backup') { await this.backupMenu(); return this.title(); }
    if (v === 'guide') { location.href = 'guide/index.html'; return; }
    if (v === 'sound') { await this.soundSettings(); return this.title(); }
    if (v === 'exam') { await this.examCenter(saved); return this.title(); }
    if (v === 'new') {
      if (saved) { const ok = await choose('前の冒険の記録（届出）は消えます。学習記録は残ります。', [{ label: 'はじめる', value: 1 }]); if (!ok) return this.title(); }
      const nm = await prompt('主人公の名前は？（8文字まで）', { value: 'ユウ', max: 8 }); if (nm === null) return this.title();
      const name = (nm || 'ユウ').slice(0, 8);
      this.state = this.newState(name);
      this.enterWorld();
      await this.opening();
    } else { this.state = saved; this.migrate(); this.enterWorld(); await this.homeReport(); }
  }
  validGame(s) {
    try {
      const M = this.world.maps[s.map]; if (!s || typeof s.name !== 'string' || !M) return false;
      if (!Number.isInteger(s.x) || !Number.isInteger(s.y) || s.y < 0 || s.y >= M.tiles.length || s.x < 0 || s.x >= M.tiles[0].length) return false;
      if (!Array.isArray(s.party) || !s.party.length || !s.party.every(id => s.members && s.members[id] && typeof s.members[id].hp === 'number' && typeof s.members[id].mhp === 'number')) return false;
      if (!s.items || typeof s.items !== 'object' || !s.flags || typeof s.flags !== 'object' || !s.cleared || typeof s.cleared !== 'object' || typeof s.gold !== 'number') return false;
      if (!Array.isArray(s.skills) || !s.skills.every(k => this.world.skills[k])) return false;
      if (s.lastInn && !this.world.maps[s.lastInn.map]) return false;
      return true;
    } catch (e) { return false; }
  }
  migrate() { const s = this.state; if (s.flags.tutorial) s.flags.menu = true; s.combo = s.combo || { n: 0, topics: [] }; s.zukan = s.zukan || {}; }
  enterWorld() {
    $('#field-wrap').classList.remove('hide'); $('#pad').classList.remove('hide');
    this.field.party = this.state.party.slice(0, 2);
    this.field.load(this.state.map, this.state.x, this.state.y); this.field.resize();
    this.updateMenuBtn(); $('#btnM').classList.remove('glow');
  }
  roadmapLines() {
    const T = Learn.d.time.bySubject || {};
    return [['導入', 2], ['法令', 12], ['物理・化学', 9], ['性質・消火', 9], ['弱点復習', 5], ['模擬試験', 10], ['最終確認', 3]].map(([k, h]) => `${k} ${fmtMin(T[k] || 0)}／${h}時間`);
  }
  async homeReport() {
    const st = Learn.stats(); const lines = [];
    lines.push(`今日の学習時間：${fmtMin(Learn.d.time.byDay[studyDay()] || 0)}／今週：${fmtMin(Learn.weekSeconds())}／累計：${fmtMin(Learn.d.time.total)}`);
    lines.push('ロードマップ（アプリの計画・目安50時間）：' + this.roadmapLines().slice(0, 2).join('、'));
    lines.push(st.due ? `復習の時期が来た知識が${st.due}こあります。草原に「復活した魔物」として現れます。` : '今日の復習はありません。');
    const lb = Learn.d.lastBackup; const days = lb ? Math.floor((Date.now() - new Date(lb)) / 86400e3) : null;
    if (st.answers > 0 && (days == null || days >= 14)) lines.push('しばらくバックアップをしていません。消防署の窓口の「バックアップ」から書き出しておくと安心です。');
    await say(lines);
  }

  // ---------- 物語 ----------
  async opening() {
    const n = this.state.name;
    await say([
      '――ある夜、始まりの村。',
      '油をしまっていた倉庫から、突然火の手が上がった。',
      '火は床をはうように広がり、村人たちは逃げまどう……。',
      ['ショウボウ老師', 'みな下がっておれ！ 風上へ回れ、水はかけるでない！'],
      '老師の指図で、火はなんとか消し止められた。だが、火元はわからないままだった。',
      ['ショウボウ老師', `……${n}よ。村の左上の消防署へ来なさい。`],
    ]);
  }
  async roshi() {
    const s = this.state, n = s.name;
    if (!s.flags.tutorial) {
      s.flags.night = false;
      await say([
        ['ショウボウ老師', `来たか、${n}。昨夜の火事、火の気はかまどくらいじゃった。なのに床から一気に燃え広がった……。`],
        ['ショウボウ老師', '近ごろ各地で、こうした不思議な火事が続いておる。北の塔で、大火災の王エンジョウが目覚めかけておるという話もある。'],
        ['ショウボウ老師', '炎を正しく扱う者――「危険物取扱者」になれ。それが、この世界を守る力になる。'],
        ['ショウボウ老師', '試験は3つの科目じゃ。法令、物理・化学、危険物の性質と消火。それぞれの科目で6割以上とらねばならん。合計点ではないぞ。'],
        ['ショウボウ老師', '危険物とは、消防法の「別表第一」に載っている物品で、決まった性状を持つものじゃ。乙4で扱うのは第4類、引火性液体じゃな。'],
        ['ショウボウ老師', '……ちょうど裏庭に、煙の魔物が迷いこんでおる。腕だめしじゃ！'],
      ]);
      const r = await this.battle('kemurin', { tutorial: true, noFlee: true });
      if (r !== 'win') { this.healAll(); await say([['ショウボウ老師', 'なに、最初はそんなものじゃ。休んで、もう一度来なさい。']]); return; }
      s.flags.tutorial = true; s.items.yakusou += 3;
      await say([
        ['ショウボウ老師', 'うむ、見事じゃ。知恵で大技を止める――それがこの世界の戦い方じゃ。'],
        ['ショウボウ老師', 'やくそうを3つ持っていけ。北の草原を抜けた先に、法令の国の「定義の町」がある。'],
        ['ショウボウ老師', 'それから、旅の記録のつけ方を教えておこう。大事なことじゃ。'],
        ['ショウボウ老師', '旅の記録（セーブ）は、村や町の「消防署」の窓口で「届出」をすると残る。この村なら、右上の建物が消防署の予防課じゃ。（記録をつけたほうがよい時は、窓口の上に💬が出る）'],
        ['ショウボウ老師', '現実でも、危険物の届出は《市町村長等》にあてて出し、ふだんの窓口は《消防本部や消防署の予防課》じゃ。受け付けると、受付印を押した控えを返してくれる。'],
        ['ショウボウ老師', '窓口で「届出（旅の記録をつける）」を選ぶ。それだけじゃ。届出をしないまま旅をやめると、その前の届出から続きになるぞ。'],
        ['ショウボウ老師', 'ダンジョンの中には消防署がない。入る前に必ず届出をしておくのじゃ。'],
        ['ショウボウ老師', 'ただし、問題を解いた「学びの記録」は、解くたびに自動で残る。届出を忘れても、覚えたことは消えん。安心せい。'],
        `${n}はやくそうを3つ受け取った。`,
      ]);
      await this.menuLesson();
      return;
    }
    if (s.flags.cleared) {
      const v = await choose('ショウボウ老師「火の国へ行くか？」', [{ label: '火の国へ行く', value: 'go' }, { label: 'エンディングをもう一度見る', value: 'end' }, { label: '話を聞く', value: 'talk' }]);
      if (v === 'go') return this.fireStart();
      if (v === 'end') return this.endingRoll();
      if (!v) return;
    }
    const st = Learn.stats();
    await say([['ショウボウ老師', st.due ? `復習の時期が来た知識が${st.due}こあるようじゃ。草原の魔物が復活しておるぞ。` : '焦らず、ひとつずつ身につけるのじゃ。'], ['ショウボウ老師', '知識は使わねばさびる。さびた技は、思い出せば元に戻るぞ。']]);
  }
  // メニューの使い方（序盤に教える。それまでメニューは隠しておく。2周目の人は飛ばせる）
  async menuLesson() {
    const s = this.state; s.flags.menu = true; this.updateMenuBtn(); $('#btnM').classList.add('glow');
    await say([['ショウボウ老師', 'それから、旅に役立つ「メニュー」を使えるようにしておこう。右下のボタンじゃ。']]);
    const v = await choose('メニューの使い方', [{ label: '説明を聞く', value: 'y' }, { label: '知っているので飛ばす', value: 'n', note: '2周目の人など' }], { cancel: false });
    if (v === 'y') await say([
      ['ショウボウ老師', hl('「つよさ」「とくぎ」で仲間の力と技、「ふくろ」で道具・《合言葉帳》・《事件の手帳》が見られる。')],
      ['ショウボウ老師', hl('「きろく」は勉強の成績、「にがて」は苦手な所の練習、「ずかん」は出会った魔物じゃ。')],
      ['ショウボウ老師', hl('「せってい」では《音の設定》やバックアップができる。さっそく一度、開いてみなさい。')],
    ]);
  }
  // ===== 出題メーター：町（ボスのいる場所）ごとに、問題のうち何%に出会ったか =====
  townPool(town) { this._tp = this._tp || {}; if (this._tp[town]) return this._tp[town]; const bs = this.world.stages[town + '-boss'], boss = bs && bs.enemy; return (this._tp[town] = this.questions.filter(q => q.pool === 'practice' && q.town === town && q.topic !== 'identify' && !q.call && !(q.kind === 'situation' && boss && q.enemy === boss))); } // ボスのせりふの問題は、ボス戦でしか出ないので数えない
  seenSet() { return new Set(Learn.d.answers.map(a => a.qid)); }
  meter(town) { const P = this.townPool(town), seen = this.seenSet(), n = P.filter(q => seen.has(q.id)).length; return { seen: n, total: P.length, pct: P.length ? Math.floor(n / P.length * 100) : 100 }; }
  mapTown(m) { const M = this.world.maps[m || (this.field && this.field.mapId)]; const ev = M && (M.events || []).find(e => e.type === 'stage' && this.world.stages[e.id] && this.world.stages[`${e.id.split('-')[0]}-boss`]); return ev ? ev.id.split('-')[0] : null; }
  updateMeter() {
    let box = document.getElementById('meter');
    if (!box) { box = el('div'); box.id = 'meter'; document.getElementById('field-wrap').appendChild(box); box.addEventListener('click', e => { e.stopPropagation(); if (!this.field.busy) { this.field.busy = true; this.meterHelp().finally(() => { this.field.busy = false; }); } }); }
    const t = this.mapTown(); if (!t || !this.state || this.state.cleared[`${t}-boss`]) { box.classList.add('hide'); return; }
    const m = this.meter(t); box.classList.remove('hide'); box.classList.toggle('ok', m.pct >= 80);
    box.innerHTML = `<span class="ml">出題メーター</span><span class="mb"><i style="width:${m.pct}%"></i><b></b></span><span class="mp">${m.pct}%</span>`;
  }
  async meterHelp() {
    const t = this.mapTown(), m = t ? this.meter(t) : null;
    await say([[this.guide(), hl(`出題メーターは、この場所の問題のうち、もう出会った問題が何%あるかを示します。いまは${m ? `${m.seen}問／${m.total}問で${m.pct}%` : '―'}です。`)],
      [this.guide(), hl('ボスに挑めるのは80%を超えてから（メーターの白い線）。足りないときは、解決した現場で「特訓」をすると、まだ出会っていない問題が中心に出ます。')]]);
  }
  // 特訓：まだ出会っていない問題を中心に戦う（その場所の現場の魔物と）
  async train(town) {
    const ids = Object.keys(this.world.stages).filter(k => k.startsWith(town + '-') && !k.endsWith('-boss') && this.state.cleared[k]);
    if (!ids.length) return;
    // 相手は、まだ出会っていない「せりふの問題」を持つ魔物（せりふの問題は、その魔物と戦うときだけ出るため）。なければ最後の現場の魔物
    const seen = this.seenSet(), P = this.townPool(town);
    const sid = ids.find(k => P.some(q => q.kind === 'situation' && q.enemy === this.world.stages[k].enemy && !seen.has(q.id))) || ids[ids.length - 1];
    const st = this.world.stages[sid]; if (!st) return;
    this.state.flags['focus_' + town] = true;
    const m0 = this.meter(town);
    const r = await this.battle(st.enemy, { stage: true, town, stageId: sid, focusUnseen: true, training: true });
    if (r === 'lose') return;
    const m = this.meter(town);
    { const k = 'trainNoGain_' + town; this.state.flags[k] = m.seen > m0.seen ? 0 : (this.state.flags[k] || 0) + 1; } // 特訓で増えないことが3回続いたら、ボスに挑めるようにする
    await say([[this.guide(), hl(`出題メーター：${m.pct}%（${m.seen}問／${m.total}問）。` + (m.pct >= 80 || (this.state.flags['trainNoGain_' + town] || 0) >= 3 ? 'ボスに挑めます！' : (m.pct >= 50 ? 'あと少し。特訓を続けましょう。' : '特訓を続けて、いろいろな問題に出会いましょう。')))]]);
    this.updateMeter(); return r;
  }
  // 仲間のプロフィール：担当・口ぐせ・試験で思い出す覚え方
  async mates() {
    const C = this.chars.members || {}, ids = this.state.party.filter(x => C[x]).concat(['roshi']);
    while (true) {
      const v = await choose('なかま', ids.map(x => ({ label: C[x].name, note: C[x].role, value: x })));
      if (!v) return;
      const M = C[v];
      await say([[M.name, `口ぐせ：「${M.kuchiguse}」`]].concat(M.tips.map((t, i) => [M.name, hl(`覚え方${i + 1}：${t}`)])));
    }
  }
  // 戦いで担当の問題をまちがえたとき、その仲間がかける一言（合言葉か口ぐせ）
  mateLine(q) {
    const C = this.chars, who = (C.subjectMember || {})[q.subject];
    if (!who || !this.state.party.includes(who) || !C.members[who]) return null;
    const tip = (this.aiko || []).find(t => t.topic === q.topic && t.town !== 'V0');
    return { name: C.members[who].name, text: tip ? `${tip.word}→ ${tip.ans}` : C.members[who].kuchiguse };
  }
  updateMenuBtn() { $('#btnM').classList.toggle('locked', !(this.state && this.state.flags.menu)); }
  async hoanJoin() {
    const n = this.state.name;
    await say([
      ['ホアン', 'ようこそ、定義の町の消防署へ。……と言いたいところですが、見てのとおりです。'],
      ['ホアン', '町じゅうの樽のラベルが入れ替えられ、量り屋はごまかし、空き地には勝手に油が積まれている。'],
      ['ホアン', '予防課の係員の私が「決まりを守ってください」と言っても、だれも聞きやしない。ルールなんて、もう……。'],
      [n, '（老師に言われて、危険物取扱者を目指していることを話した）'],
      ['ホアン', '……危険物取扱者を？ なら、まずは「危険物とは何か」から。私が教えましょう。いっしょに町を回ってください。'],
      'ホアンが仲間に加わった！',
    ]);
    this.state.party = ['hero', 'hoan']; this.state.flags.hoan = true; this.field.setParty ? this.field.setParty(['hero', 'hoan']) : (this.field.party = ['hero', 'hoan']);
  }
  async ending() {
    const n = this.state.name;
    await say([
      'トオカ・オーガは、積み上げた樽を置いて逃げていった。',
      ['ホアン', '……指定数量、倍数、仮貯蔵は承認を受けて10日以内。こうして一つずつ当てはめれば、ちゃんと止められるんですね。'],
      ['ホアン', '昔、この町の倉庫で大きな火事があったそうです。ルールは、そういう事故のあとに作られてきた。守る意味が、少しわかった気がします。'],
      ['ホアン', `${n}さん。次は「許可の町」です。製造所等をつくる手続きを学びましょう。`],
      ['ホアン', '許可の町へは、この町の東の出口から街道を北へ進みます。'],
    ]);
    this.state.flags.protoClear = true;
  }

  async ending2() {
    const n = this.state.name;
    await say([
      'カッテカイゾウ・トロールは、作り変えた建物を残して逃げ去った。',
      ['ホアン', '許可、完成検査、仮使用は承認、変更は10日前までに届出……。手続きの順番どおりに進めれば、施設は安全に使えるんですね。'],
      ['ホアン', `${n}さん、次は「保安の町」です。危険物取扱者や免状、保安の体制を学びましょう。`],
      ['ホアン', '保安の町へは、この町の東の出口から北の街道を進みます。'],
    ]);
    this.state.flags.l2clear = true;
  }

  async ending3() {
    const n = this.state.name;
    await say([
      'ロッカゲツ・ハリボテの張りぼては崩れ、中から小さな魔物が逃げていった。',
      ['ホアン', '取扱者、免状、講習、点検……。資格と手続きは、人を縛るためじゃなく、人を守るためにあるんですね。'],
      ['ホアン', `${n}さん。法令の国の3つの町を回りました。この先には、基準の砦、運搬の峠、そして法令の城が待っています。`],
      ['ホアン', '北の街道の東に、石造りの砦がありました。あれが「基準の砦」。施設の位置や構造の基準を、魔物たちがねじ曲げているそうです。'],
      ['ホアン', '砦の中には宿屋も消防署もありません。届出（セーブ）をして、やくそうを持ってから向かいましょう。'],
    ]);
    this.state.flags.l3clear = true;
    await this.clearReport();
  }

  async ending4() {
    const n = this.state.name;
    await say([
      'キジュンクズシ将軍のよろいは音を立てて崩れ、砦に静けさが戻った。',
      ['ホアン', '保安距離、保有空地、標識と掲示板、消火設備……。数字には、火事を広げないための理由がありました。'],
      ['ホアン', '10m、30m、50m。3mと5m。白地に黒、赤地に白。……覚え方より先に「なぜそうなのか」を思い出せば、迷いませんね。'],
      ['ホアン', `${n}さん、砦の奥に峠へ続く道が見えます。次は「運搬の峠」。危険物を運ぶときのルールです。`],
      ['ホアン', '峠への道は、将軍の広間の右奥にあります。泉で休んでから行きましょう。'],
    ]);
    this.state.flags.d1clear = true;
    await this.clearReport();
  }

  async ending5() {
    const n = this.state.name;
    await say([
      'サンメートル団長の背中の荷が崩れ落ち、団長は峠のむこうへ逃げていった。',
      ['ホアン', '容器に入れて運ぶのが「運搬」、タンクローリーで運ぶのが「移送」。似ているようで、決まりがちがいました。'],
      ['ホアン', '98%と95%、積み重ねは3m、混載できないのは第1類と第6類、「危」の標識、4時間と9時間……。運ぶ人を守る数字ばかりです。'],
      ['ホアン', `${n}さん、峠の上から城が見えます。あれが「法令の城」。法令の国の最後の場所です。`],
      ['ホアン', '城への道は、峠の頂上の左奥から続いています。'],
    ]);
    this.state.flags.d2clear = true;
    await this.clearReport();
  }

  async finalStart() {
    const s = this.state, n = s.name, hero = s.members.hero, lv = Math.max(1, hero.lv - 1);
    const mk = (id, name) => { const m = s.members[id] || (s.members[id] = { id, name, exp: 0 }); m.lv = Math.max(m.lv || 1, lv); const hp = 30 + 5 * (m.lv - 1), mp = 8 + 2 * (m.lv - 1); m.mhp = Math.max(m.mhp || 0, hp); m.mmp = Math.max(m.mmp || 0, mp); m.hp = m.mhp; m.mp = m.mmp; m.atk = Math.max(m.atk || 0, 8 + m.lv); m.def = Math.max(m.def || 0, 5 + m.lv); };
    mk('hoan', 'ホアン'); mk('kemi', 'ケミ'); mk('sekiyu', 'セキユ');
    await say(['塔の入口に立つと、うしろから聞きなれた声がした。',
      ['ホアン', `${n}さん！ 法令の国から、走ってきましたよ。`],
      ['ケミ', '化学の塔の研究、ひと区切りつけてきたわ。最後くらい、いっしょに行かせて。'],
      ['セキユ', '言っただろう。本当の試練のときは、かならず駆けつけるってな！'],
      'ホアン、ケミ、セキユが仲間に加わった！',
      '――終章「試練の塔」――']);
    s.party = ['hero', 'hoan', 'kemi', 'sekiyu']; s.flags.finale = true; s.lastInn = { map: 'tower6', x: 12, y: 9 };
    if (this.field.setParty) this.field.setParty(s.party); else this.field.party = s.party;
  }
  async finalBoss() {
    const s = this.state;
    for (const [id, words] of [['enjou2', [['エンジョウ', 'ぐぬぬ……法令の知恵か。ならば、この姿はどうだ！'], 'エンジョウの体が、化学反応の泡をまとった姿に変わった！']], ['enjou3', [['エンジョウ', 'まだだ……！ 人が油断するかぎり、わしは消えぬ！'], 'エンジョウの炎が7色にうずまき、地をはう蒸気が広がった！']]]) {
      await say(words);
      const r = await this.battle(id, { noFlee: true, stage: true, town: 'F', stageId: 'F-boss' });
      if (r !== 'win') { s.cleared['F-boss'] = false; return r === 'lose' ? this.retreat() : say([[this.guide(), 'いったん引きましょう。']]); }
    }
    return this.epilogue();
  }
  async epilogue() {
    Sound.bgm('ending');
    const n = this.state.name;
    await say([
      'エンジョウの炎が、ふっと小さくなった。最後に残ったのは、ろうそくほどの、あたたかい小さな火だった。',
      ['ショウボウ老師', '……火は、こわいだけのものではない。正しく知り、正しく扱えば、人の暮らしを照らす火になる。'],
      ['ショウボウ老師', `${n}。おまえは、知らなさと油断に、知恵で勝った。わしの長い後悔も、これで終わりじゃ。ありがとう。`],
      ['ホアン', '法令は、人を縛るためじゃなく、守るためにあるんですね。'],
      ['ケミ', '理由がわかれば、こわさの正体も見えるわ。'],
      ['セキユ', '正しく知って、正しく扱う。それを、ずっと覚えておくよ。'],
      '――エピローグ――',
      `数日後。${n}は村に戻り、本物の試験に向けて最後の仕上げを始めた。`,
      ['ショウボウ老師', '試験センターで、本番と同じ形の「模擬試験」が受けられるようになったぞ。法令15問、物理・化学10問、性質・消火10問。科目ごとに6割で合格じゃ。'],
      ['ショウボウ老師', '苦手な問題は、宿屋の手紙と「にがて」で何度でも復習できる。合格の日まで、気をゆるめるでないぞ。'],
      ['ショウボウ老師', '試験センターは、タイトル画面から行けるぞ。'],
      ['ショウボウ老師', '……それから、もうひとつ話しておくことがある。'],
      ['ショウボウ老師', '海の向こうに「火の国」がある。第4類のほかに、第1類・第2類・第3類・第5類・第6類の危険物が住む国じゃ。エンジョウの火の粉が、あちらにも飛んでおる。'],
      ['ショウボウ老師', '乙4に受かった者は、ほかの類の乙種を「性質・消火」の10問だけで受けられる。火の国を旅すれば、その力がつくじゃろう。'],
      ['ショウボウ老師', '乙4の物語は、ここでひと区切りじゃ。続きに進んでもよいし、ここでエンディングを見てもよい。エンディングを見たあとでも、わしの消防署に来れば、いつでも火の国へ送ってやるぞ。'],
    ]);
    this.state.flags.cleared = true;
    await this.clearReport();
    let v = null; while (!v) v = await choose('この先の物語', [{ label: '火の国へ進む（続きの物語）', value: 'go' }, { label: 'ここでエンディングを見る', value: 'end' }]);
    if (v === 'go') return this.fireStart();
    await this.endingRoll();
    this.state.flags.endingSeen = true;
    this.field.load('village', 3, 6); this.state.map = 'village'; this.state.lastInn = { map: 'village', x: 3, y: 11 };
    this.save();
    await say(['（エンディングのあとも、冒険は続けられます。いまの冒険を消防署への届出と同じように記録しました）', ['ショウボウ老師', `${n}、よく戻った。火の国へ行く気になったら、いつでも消防署に来るのじゃ。`]]);
  }
  // エンディング（スタッフロール風）。見たあとも遊び続けられる
  async endingRoll() {
    Sound.bgm('ending');
    const n = this.state.name, hero = this.state.members.hero, st = Learn.stats();
    await say([
      '――おめでとう！ 乙4の物語は、これで完結です。――',
      `主人公：${n}（Lv${hero.lv}）\n仲間：ホアン（法令の国）・ケミ（物理・化学の国）・セキユ（危険物の国）\n師匠：ショウボウ老師`,
      `学んだ知識 ${st.learned}こ／習得 ${st.mastered}こ\n判断・解答 ${st.answers}回（正しい ${st.rate}%）\n学習時間 ${fmtMin(Learn.d.time.total)}`,
      'この旅で身につけた知恵が、本物の試験と、だれかの暮らしを守る力になりますように。',
      '――おわり――',
      '（物語の続き「火の国」があります。村の消防署の老師に話しかけると、いつでも出発できます）',
    ]);
  }
  // 続きの物語：火の国（第1・2・3・5・6類）
  async fireStart() {
    const s = this.state, n = s.name;
    if (!this.world.maps.fire1) return say([['ショウボウ老師', '火の国への船は、いま準備中じゃ。もう少し待っておれ。']]);
    if (!s.flags.fire) {
      await say([
        ['ショウボウ老師', `よし、${n}。港から火の国へ船を出そう。ホアンもケミもセキユも、いっしょに行くと言っておる。`],
        ['ショウボウ老師', '火の国の危険物は、第4類とは性質がまるで違う。燃えないのにほかの物を燃やす物、水をかけると燃える物、加熱などで分解して発熱や爆発をする物……。'],
        ['ショウボウ老師', 'だから消し方も違う。「とりあえず水」も「とりあえず泡」も通じん。類ごとの性質と消し方を、ひとつずつ身につけるのじゃ。'],
        '――後日談「火の国」――',
      ]);
      s.flags.fire = true;
    }
    s.party = ['hero', 'hoan', 'kemi', 'sekiyu'];
    if (this.field.setParty) this.field.setParty(s.party); else this.field.party = s.party;
    const W = this.world.start_fire || { map: 'fire1', x: 9, y: 13 };
    s.lastInn = { map: W.map, x: W.x, y: W.y }; this.field.load(W.map, W.x, W.y); s.map = W.map;
  }
  // 火の国の町の主を倒したとき
  async fireClear(id) {
    const S = this.world.stages[id], s = this.state;
    await say(S.clear || []);
    s.flags['clear_' + id] = true;
    await this.clearReport();
    if (S.last) return this.fireEnding();
  }
  async fireEnding() {
    Sound.bgm('ending');
    const n = this.state.name;
    await say([
      '火の国じゅうの結晶も、金属も、薬品の湖も、静かになった。',
      ['ショウボウ老師', `${n}。第1類から第6類まで、すべての類の性質と消し方を身につけたな。`],
      ['ホアン', '法令は類ごとに数字がちがいました。でも、指定数量以上を貯蔵・取り扱うときに決まりがかかるのは、どの類も同じ。'],
      ['ケミ', '燃えないのに燃やす物、水で燃える物、自分の中の酸素で燃える物……。性質がわかれば、消し方もわかるのね。'],
      ['セキユ', '第4類だけじゃなく、ほかの類の乙種も「性質・消火」の10問で受けられる。次の試験が楽しみだぜ。'],
      '――後日談「火の国」完――',
      '（このあとも、火の国や今までの町を自由に旅して、復習を続けられます）',
    ]);
    this.state.flags.fireCleared = true;
  }
  async chapter3Start() {
    const s = this.state, n = s.name, hero = s.members.hero;
    await say([['ケミ', `${n}さん、わたしはここまで。塔に残って、物の変化をもっと調べたいの。`], ['ケミ', '燃える仕組みと消す仕組み、物の性質と変化。忘れそうになったら、宿屋に手紙を書くわね。'], 'ケミが手をふって、塔の中へ戻っていった。', '――第3章「危険物の国」――']);
    const lv = Math.max(1, hero.lv - 1);
    s.members.sekiyu = { id: 'sekiyu', name: 'セキユ', lv, hp: 30 + 5 * (lv - 1), mhp: 30 + 5 * (lv - 1), mp: 8 + 2 * (lv - 1), mmp: 8 + 2 * (lv - 1), atk: 8 + lv, def: 5 + lv, exp: 0 };
    await say([['？？？', 'おう、そこの旅の人！ 危険物の国へようこそ、だ。'], ['セキユ', 'おれはセキユ。港町の油問屋のせがれだ。……親父の倉庫は、何年か前に火事で焼けちまった。原因は、いまだにわからねえ。'], ['セキユ', 'だからおれは、油のことを一から調べ直してるんだ。ガソリン、灯油、アルコール……第4類の一つひとつの性質と、火の用心と、消し方をな。'], ['セキユ', `${n}って言うのか。危険物取扱者をめざしてるんなら、ちょうどいい。いっしょに行こうぜ！`], 'セキユが仲間になった！']);
    s.party = ['hero', 'sekiyu']; s.flags.chapter3 = true; s.lastInn = { map: 'town6', x: 3, y: 4 };
    if (this.field.setParty) this.field.setParty(s.party); else this.field.party = s.party;
  }
  async ending18() {
    const n = this.state.name;
    await say([
      '蒸気竜の長い体が、風にほどけるように薄れていった。くぼ地にたまっていた重い蒸気も、もうどこにもない。',
      ['セキユ', 'やったな……。第4類の共通の性質、7つの品名、それに事故を防ぐ知恵。危険物の国は、これで取り戻した。'],
      ['セキユ', `${n}。おれはこの国に残って、親父の店を建て直す。今度は、油のしみたぼろ布なんか、ぜったいにためこまねえ店にな。`],
      ['セキユ', 'だが、おまえが本当の試練に挑むときは、かならず駆けつける。ホアンも、ケミも、きっと同じ気持ちだ。'],
      `セキユが拳を突き出した。${n}も拳を合わせた。`,
      '――第3章「危険物の国」完。',
      ['ショウボウ老師', '（どこからか声が響く）よくぞここまで来た。法令、物理・化学、そして危険物。3つの国の知恵がそろったな。'],
      ['ショウボウ老師', '……だが、この国々に炎をもたらした「エンジョウ」は、まだ試練の塔の上におる。あやつの正体については、わしからも話さねばならんことがある。'],
      ['ショウボウ老師', '試練の塔は、低地の油田のくぼ地の奥にある。準備ができたら向かうがよい。'],
    ]);
    this.state.flags.chapter3clear = true;
    await this.clearReport();
  }
  async ending17() {
    Sound.bgm('sad');
    const n = this.state.name;
    await say([
      'ジネンハッカ大樹の幹のうろの熱が、ふっと消えた。根元のぼろ布の山から、もう煙は出ていない。',
      ['セキユ', '……わかったよ、親父。倉庫の火事は、だれのせいでもなかったんだ。'],
      ['セキユ', 'すみに積んであった、アマニ油のしみたぼろ布。あれが、火の気もないのにゆっくり熱をためて……自然発火したんだ。'],
      ['セキユ', `${n}、ありがとう。おまえと旅して、油のことを一から学んで、やっとわかった。知っていれば、防げたんだ。だから、知ることは大事なんだな。`],
      ['セキユ', '第4類の7つの品名は、これでぜんぶ回った。だが……国のいちばん奥で、低い所をはいまわる「蒸気の竜」が目をさましたらしい。'],
      ['セキユ', '低地の油田へは、この町の東の門から行けるぞ。'],
    ]);
    this.state.flags.h7clear = true;
    await this.clearReport();
  }
  async ending16() {
    const n = this.state.name;
    await say([
      'オモアブラ大魔像がずずんと崩れ、茶色と灰色の油が広場に流れ出して、静かに固まった。',
      ['セキユ', '第3石油類は引火点70℃以上200℃未満で2,000（水溶性4,000）、第4石油類は200℃以上250℃未満で6,000。燃えにくいが、熱すれば燃えて、燃えたら消しにくい。重油は水よりわずかに軽い……。'],
      ['セキユ', `${n}、残るは動植物油類の町だけだ。……あの町には、親父の倉庫の火事の手がかりがある気がするんだ。`],
      ['セキユ', '動植物油類の町へは、この町の東の門から行けるぞ。'],
    ]);
    this.state.flags.h6clear = true;
    await this.clearReport();
  }
  async ending15() {
    const n = this.state.name;
    await say([
      'ニセキ大槍王の黄金の槍がくだけ、黄色い霧がすっと晴れていった。',
      ['セキユ', '引火点21℃以上70℃未満、指定数量1,000（水溶性2,000）。灯油は40℃以上、軽油も常温より高い。霧や布は引火点以下でも燃える。酢酸は水に溶けて、凍って、腐食する……。'],
      ['セキユ', `……${n}。親父の倉庫には、灯油の樽が積んであった。それに、油のしみたぼろ布も、片すみに山になってたんだ。`],
      ['セキユ', 'いや、いい。先へ行こう。次は第3・第4石油類の町だ。重たくて燃えにくい連中だが、油断はできねえ。'],
      ['セキユ', '第3・第4石油類の町へは、この町の東の門から行けるぞ。'],
    ]);
    this.state.flags.h5clear = true;
    await this.clearReport();
  }
  async ending14() {
    const n = this.state.name;
    await say([
      'アルコール大司教の杖の宝玉が、ひとつずつ淡い光になって消えていった。',
      ['セキユ', '炭素は1〜3個まで、指定数量は400。メタノールは毒、エタノールは酒の成分。どれも水に溶けて、炎が見えにくい。消すのは耐アルコール泡だ。'],
      ['セキユ', `${n}、次は第2石油類の町だ。灯油や軽油……おれの親父の倉庫にもあった連中だ。`],
      ['セキユ', '第2石油類の町へは、この町の東の門から行けるぞ。'],
    ]);
    this.state.flags.h4clear = true;
    await this.clearReport();
  }
  async ending13() {
    const n = this.state.name;
    await say([
      'イチセキ大剣豪の赤い剣が、ぽきりと折れた。',
      ['セキユ', '引火点21℃未満、指定数量200（水溶性400）。ガソリンはオレンジ色で引火点−40℃以下、燃焼範囲1.3〜6.0。ベンゼンは毒と、冬に固まる。アセトンは水に溶ける……。'],
      ['セキユ', `${n}、次はアルコール類の町だ。燃えても炎が見えにくい、やっかいな連中だぞ。`],
      ['セキユ', 'アルコール類の町へは、この町の東の門から行けるぞ。'],
    ]);
    this.state.flags.h3clear = true;
    await this.clearReport();
  }
  async ending12() {
    const n = this.state.name;
    await say([
      'ミツヒクイ魔王の3つの首が、しゅるしゅると黒紫の霧になって消えた。',
      ['セキユ', '引火点がいちばん低いのはジエチルエーテル、発火点は二硫化炭素、沸点はアセトアルデヒド。指定数量は50L。二硫化炭素は水の中、アセトアルデヒドと酸化プロピレンは不活性ガス……。'],
      ['セキユ', `${n}、次は第1石油類の町だ。ガソリンやベンゼン……おなじみの連中が待ってるぜ。`],
      ['セキユ', '第1石油類の町へは、この町の東の門から行けるぞ。'],
    ]);
    this.state.flags.h2clear = true;
    await this.clearReport();
  }
  async ending11() {
    const n = this.state.name;
    await say([
      'ダイヨンルイ将軍の鎧がガシャンと崩れ、中から小さな油さしがころがり出た。',
      ['セキユ', '蒸気は空気より重い、液体の多くは水より軽い、静電気の火花に注意。容器は密閉して日陰の風通しの良い所。消すのは泡・粉末・二酸化炭素など……。'],
      ['セキユ', `${n}、共通の性質はこれでばっちりだ。次は品名ごとの町をひとつずつ回るぞ。最初は「特殊引火物の町」だ。`],
      ['セキユ', '特殊引火物の町へは、この町の東の門から行けるぞ。'],
    ]);
    this.state.flags.h1clear = true;
    await this.clearReport();
  }
  async chapter2Start() {
    const s = this.state, n = s.name, hero = s.members.hero;
    await say([['ホアン', `${n}さん、ここでお別れです。法令は、だれかを守るための決まり。忘れないでくださいね。`], 'ホアンが手をふって、城へ戻っていった。', '――第2章「物理・化学の国」――', '扉をくぐると、空気が変わった。遠くに、煙突から炎の上がる町が見える。']);
    const lv = Math.max(1, hero.lv - 1);
    s.members.kemi = { id: 'kemi', name: 'ケミ', lv, hp: 24 + 4 * (lv - 1), mhp: 24 + 4 * (lv - 1), mp: 12 + 2 * (lv - 1), mmp: 12 + 2 * (lv - 1), atk: 6 + lv, def: 4 + lv, exp: 0 };
    await say([['？？？', 'ちょっと、そこの人！ 危ないわよ、その町はいま、燃えてばかりなんだから。'], ['ケミ', 'わたしはケミ。錬金術師……の見習い。「物」がどうして燃えるのか、どうして消えるのかを調べているの。'], [n, '（危険物取扱者を目指して旅をしていることを話した）'], ['ケミ', 'へえ、危険物取扱者！ だったら「燃える」ってことを知らなきゃね。いいわ、わたしが教えてあげる。いっしょに行きましょう！'], 'ケミが仲間に加わった！']);
    s.party = ['hero', 'kemi']; s.flags.chapter2 = true; s.lastInn = { map: 'town4', x: 3, y: 4 };
    if (this.field.setParty) this.field.setParty(s.party); else this.field.party = s.party;
  }
  async ending7() {
    const n = this.state.name;
    await say([
      'モエサカル王の炎が、しゅうっと小さくなって消えた。',
      ['ケミ', '燃えるには三要素。燃え方は4つ。引火点と発火点、燃焼範囲。それに自然発火と粉じん爆発……。'],
      ['ケミ', `${n}さん、燃えるしくみがわかったら、次は「消す」しくみよ。この先に「消火の町」があるわ。`],
      ['ケミ', '消火の町へは、この町の東の門から行けるわ。'],
    ]);
    this.state.flags.p1clear = true;
    await this.clearReport();
  }
  async ending10() {
    const n = this.state.name;
    await say([
      'タンソクサリ大王の鎖がばらばらにほどけ、黒い炭素の玉がころころと床に転がった。',
      ['ケミ', '物理変化と化学変化。単体・化合物・混合物。反応式とmol。酸化と還元、イオン化傾向。酸と塩基。そして有機化合物……。'],
      ['ケミ', `${n}さん、これで物理・化学の国はひと通り取り戻せたわ。物の性質がわかれば、危険物の正体も見えてくるはずよ。`],
      ['ショウボウ老師', '（どこからか声が響く）見事じゃ。次はいよいよ「危険物の国」。第4類の一つひとつと向き合う番じゃぞ。'],
      '――第2章「物理・化学の国」完。',
      ['ケミ', '最上階の奥の階段から、危険物の国への渡り廊下に出られるわ。'],
    ]);
    this.state.flags.p4clear = true;
    await this.clearReport();
  }
  async ending9() {
    const n = this.state.name;
    await say([
      'フットウ大魔人の湯気がすうっと引いていき、大魔人は小さなやかんになって、ころんと転がった。',
      ['ケミ', '三態と状態変化。比重と蒸気比重。沸点と蒸気圧。比熱と熱量の計算。伝導・対流・放射。そして熱膨張……。'],
      ['ケミ', `${n}さん、物理の基本はこれでひと通りよ。数字の計算も、もうこわくないわね。`],
      ['ケミ', '奥の扉の先は「化学の塔」。物が別の物に変わる仕組み……化学の基本を確かめに行きましょう。'],
    ]);
    this.state.flags.p3clear = true;
    await this.clearReport();
  }
  async ending8() {
    const n = this.state.name;
    await say([
      'ミズブッカケ大将のバケツがひっくり返り、大将はずぶぬれのまま逃げていった。',
      ['ケミ', '冷却、窒息、除去、抑制。火事の種類はA・B・C。油の火事に棒状の水はだめ。静電気はアースで逃がす……。'],
      ['ケミ', `${n}さん、「燃える」と「消える」がわかったわね。次は、物そのものの性質を調べに行きましょう。`],
      ['ケミ', '東の門の先に「熱の洞窟」があるわ。物が溶けたり、湯気になったり、ふくらんだり……熱の正体を確かめに行きましょう。'],
    ]);
    this.state.flags.p2clear = true;
    await this.clearReport();
  }
  async ending6() {
    const n = this.state.name;
    await say([
      'ムトドケの王冠が転がり落ち、城じゅうに散らばっていた届出書が、ひらひらと元の棚へ戻っていった。',
      ['ホアン', '廃止も、選任も、解任も、届け出る。予防規程は認可を受ける。くずは毎日片づけて、事故のときはすぐに止めて、すぐに知らせる。'],
      ['ホアン', `……${n}さん。わたし、最初は法令なんて、ただの面倒な決まりだと思っていました。でも、どれも誰かを守るためのものでした。`],
      ['ショウボウ老師', '（どこからか声が響く）よくぞ法令の国を取り戻した。じゃが、敵の正体を知るには「物」そのものを知らねばならん。'],
      ['ホアン', `次は「物理・化学の国」。玉座の奥の扉の先が、国ざかいです。わたしは法令の国に残って、この城を立て直します。`],
      ['ホアン', `${n}さん、扉をくぐったら、いったんお別れです。……また、必ず会いましょう！`],
      '――第1章「法令の国」完。',
      '（法令の国の寄り道をすませてから、玉座の奥の扉へ進もう）',
    ]);
    this.state.flags.d3clear = true; this.state.flags.chapter1 = true;
    await this.clearReport();
  }

  // ---------- イベント ----------
  async onEvent(ev) {
    const s = this.state;
    if (ev.type === 'exit') {
      if (this.field.mapId === 'village' && !s.flags.tutorial) { await say(s.flags.night ? '夜の外は危ない。まず村の左上の消防署へ行こう。' : '老師に会ってから旅立とう。消防署は村の左上だ。'); this.field.y += 1; return; }
      if (ev.need && !s.cleared[ev.need]) { await say(ev.needmsg || 'まだ先へは進めない。'); { const f = this.field, pv = f.prev || { x: f.x, y: f.y + 1 }; f.x = pv.x; f.y = pv.y; f.px = pv.x; f.py = pv.y; f.vec = null; } return; }
      this.field.load(ev.to, ev.tx, ev.ty); s.map = ev.to;
      if (ev.to === 'dungeon1' && !s.flags.dungeon1) { s.flags.dungeon1 = true; await say(['基準の砦に入った。', '冷たい石の通路に、たいまつの火がゆれている。', ['ホアン', 'ここは施設の「位置・構造・設備の基準」を守るための砦でした。魔物たちが数字をねじ曲げています。'], ['ホアン', '砦の中は魔物が多い。青く光る泉で休めます。宝箱も探してみましょう。']]); }
      if (ev.to === 'pass2' && !s.flags.pass2) { s.flags.pass2 = true; await say(['運搬の峠に出た。', '細い山道を、荷車やタンクローリーの魔物が行き来している。', ['ホアン', 'ここは危険物を「運ぶ」ときの決まりを学ぶ場所です。容器に入れて運ぶ「運搬」と、タンクローリーで運ぶ「移送」。'], ['ホアン', 'この峠にも宿屋はありません。泉と宝箱を探しましょう。']]); }
      if (ev.to === 'town4' && !s.flags.chapter2) { await this.chapter2Start(); }
      if (ev.to === 'town6' && !s.flags.chapter3) { await this.chapter3Start(); }
      if (ev.to === 'tower6' && !s.flags.finale) { await this.finalStart(); }
      if (ev.to === 'field4' && !s.flags.field4) { s.flags.field4 = true; await say(['低地の油田に出た。', '地面が低くくぼんだ土地。足もとを、うす茶色の重たい蒸気がゆっくり流れていく。', ['セキユ', 'ここが危険物の国のいちばん奥だ。4つの事故現場を調べて、事故を防ぐ知恵を身につけてから、くぼ地の蒸気竜に挑むぞ。']]); }
      if (ev.to === 'town12' && !s.flags.town12) { s.flags.town12 = true; await say(['動植物油類の町に着いた。', '畑と森にかこまれた町。油しぼりの小屋から、ナタネやゴマのこうばしいにおいがする。', ['セキユ', 'ここが最後の品名、動植物油類の町だ。緑の体に弓とつるが目じるしだぞ。'], ['セキユ', '……この町には、ずっと気になってることの答えがある気がするんだ。']]); }
      if (ev.to === 'town11' && !s.flags.town11) { s.flags.town11 = true; await say(['第3・第4石油類の町に着いた。', '煙突の並ぶ工場の町。ボイラーの低い音が響き、歯車がごうんと回っている。', ['セキユ', 'ここは重たい油の町だ。茶色の斧は第3石油類、灰色の大槌は第4石油類だぞ。']]); }
      if (ev.to === 'town10' && !s.flags.town10) { s.flags.town10 = true; await say(['第2石油類の町に着いた。', '黄色い旗の城下町。家々の前に灯油の缶が並び、トラックが行き来している。', ['セキユ', 'ここは第2石油類の町だ。黄色い体に槍が目じるし。霧の炎に気をつけろよ。']]); }
      if (ev.to === 'town9' && !s.flags.town9) { s.flags.town9 = true; await say(['アルコール類の町に着いた。', '町の真ん中に、青白い教会が建っている。どこからか、お酒のような甘いにおいがする。', ['セキユ', 'ここはアルコール類の町だ。青白く透ける体に杖が目じるしだぞ。']]); }
      if (ev.to === 'town8' && !s.flags.town8) { s.flags.town8 = true; await say(['第1石油類の町に着いた。', '町じゅうにガソリンスタンドがあり、赤い旗がはためいている。', ['セキユ', 'ここは引火点が21℃未満の連中の町だ。赤い服に細い剣が目じるしだぞ。']]); }
      if (ev.to === 'town7' && !s.flags.town7) { s.flags.town7 = true; await say(['特殊引火物の町に着いた。', '町のあちこちに、黒紫の旗がはためいている。空気がひんやりして、つんとしたにおいがする。', ['セキユ', 'ここは特殊引火物の町だ。まずは町の入口の「黒紫の門」で、この国の魔物の見分け方から教えるぞ。']]); }
      if (ev.to === 'tower5' && !s.flags.tower5) { s.flags.tower5 = true; await say(['化学の塔に入った。', 'ガラスの器具がずらりと並び、あちこちで色のちがう液がぶくぶく泡立っている。', ['ケミ', 'ここはわたしの得意分野よ。物が「別の物に変わる」仕組みを学ぶ塔なの。'], ['ケミ', '4つの部屋を回って、最上階をめざしましょう。4つめの部屋では、第4類の正体につながる「有機化合物」も教えるわね。']]); }
      if (ev.to === 'dungeon4' && !s.flags.dungeon4) { s.flags.dungeon4 = true; await say(['熱の洞窟に入った。', 'むっとする熱気。足もとの岩のすき間から、湯気がしゅうしゅうと噴き出している。', ['ケミ', 'ここでは、物が熱でどう変わるかを学ぶわ。溶ける、湯気になる、浮く、沈む、ふくらむ……全部「熱」と「物の性質」のお話よ。'], ['ケミ', '4つの部屋を順に回って、いちばん奥の大広間をめざしましょう。']]); }
      if (ev.to === 'town5' && !s.flags.town5) { s.flags.town5 = true; await say(['消火の町に着いた。', '通りのあちこちに、消火器と水バケツが並んでいる。……でも、どれも使い方がおかしいようだ。', ['ケミ', 'ここは火を「消す」ことを学ぶ町よ。燃焼の町の裏返しね。']]); }
      if (ev.to === 'castle3' && !s.flags.castle3) { s.flags.castle3 = true; await say(['法令の城に入った。', '赤いじゅうたんの上に、破られた届出書が散らばっている。', ['ホアン', 'ここは法令の国の中心。城の主ムトドケが、届出も規程も、ぜんぶ無視させているそうです。'], ['ホアン', '届出、予防規程、貯蔵と取扱いの決まり、事故のときの決まり。法令の国で学ぶ最後の部屋です！']]); }
      if (ev.to === 'town3' && !s.flags.town3) { s.flags.town3 = true; await say(['保安の町に着いた。', '町の中央に、大きな講習所が建っている。', ['ホアン', 'ここは危険物取扱者の町。免状や講習、保安の体制を学びましょう。']]); }
      if (ev.to === 'town2' && !s.flags.town2) { s.flags.town2 = true; await say(['許可の町に着いた。', 'あちこちで工事の音がする。真新しいタンク、建てかけの倉庫……。', ['ホアン', 'ここは「製造所等」をつくる手続きを学ぶ町です。許可、承認、届出。順番に見ていきましょう。']]); }
      if (ev.to === 'town1' && !s.flags.town1) { s.flags.town1 = true; await say(['定義の町に着いた。', '町の人たちが、樽の前で困り果てている……。', '（消防署の予防課で話を聞いてみよう）']); }
      return;
    }
    if (ev.type === 'building') return this.building(ev);
    if (ev.type === 'stage') return this.stage(ev.id);
    if (ev.type === 'sign') return say(ev.text);
    if (ev.type === 'spring') { this.healAll(); return say(['青く光る泉の水を飲んだ。', 'HPとMPが回復した！']); }
    if (ev.type === 'chest') {
      s.chests = s.chests || {}; if (s.chests[ev.id]) return say('宝箱は空っぽだ。');
      s.chests[ev.id] = true; s.items[ev.item] = (s.items[ev.item] || 0) + ev.n; if (this.field.openChests) this.field.openChests();
      return say([`宝箱を開けた！`, `${this.world.items[ev.item].name}を${ev.n}個手に入れた！`].concat(ev.note ? [ev.note] : []));
    }
  }
  stageVisible(id) {
    if (!this.state) return false; const S = this.world.stages[id];
    if (!S || !S.boss) return true; const pre = id.replace('boss', '4');
    return !!this.state.cleared[pre] || !!this.state.cleared[id];
  }
  async building(ev) {
    const s = this.state;
    if (ev.id === 'firehouse') return this.roshi();
    if (ev.id === 'koshujo') return say([['講習所の係員', 'ここでは都道府県知事等が行う保安講習を開いています。'], ['講習所の係員', '製造所等で危険物の仕事をしている危険物取扱者は、決まった時期に受講してくださいね。受講しないと、免状の返納を命じられることがありますよ。']]);
    if (ev.id === 'inn') {
      const v = await choose('宿屋「旅人のやすらぎ」', [{ label: '泊まる（無料）', value: 'stay' }]);
      if (v) { this.healAll(); Sound.jingle('inn', this.mapBgm()); s.lastInn = { map: this.field.mapId, x: ev.x, y: ev.y + 1 }; await say('ぐっすり眠った。HPとMPが回復した！'); await this.letter(); }
      return;
    }
    if (ev.id === 'shop') {
      while (true) {
        const its = Object.entries(this.world.items).filter(([, I]) => I.price > 0).map(([k, I]) => ({ label: I.name, note: `${I.price}G（持っている数 ${s.items[k] || 0}）${I.desc ? '　' + I.desc : ''}`, value: k, disabled: s.gold < I.price || (s.items[k] || 0) >= 9 }));
        its.push({ label: '知恵の釜（調合する）', value: 'kama', note: '問題に正解すると完成' });
        const v = await choose(`道具屋（所持金 ${s.gold}G）`, its); if (!v) return;
        if (v === 'kama') { await this.kama(); continue; }
        s.gold -= this.world.items[v].price; s.items[v] = (s.items[v] || 0) + 1; toast(`${this.world.items[v].name}を買った`);
      }
    }
    if (ev.id === 'office') {
      if (this.field.mapId === 'town1' && !s.flags.hoan) await this.hoanJoin();
      while (true) {
        const v = await choose('消防署 予防課（届出の窓口）', [
          { label: '届出（旅の記録をつける）', value: 'save' },
          { label: 'バックアップ（書き出し・読み込み）', value: 'backup' },
        ]);
        if (!v) return;
        if (v === 'save') { this.save(); await say(['届出を受け付けました。受付印を押した控えを受け取った。（旅の記録をつけました）', '（学習の記録は、解くたびに自動で保存されています）']); }
        if (v === 'backup') { const r = await this.backupMenu(); if (r === 'reset') { this.field.busy = false; return this.title(); } }
      }
    }
  }
  healAll() { for (const id of Object.keys(this.state.members)) { const m = this.state.members[id]; m.hp = m.mhp; m.mp = m.mmp; } }

  async stage(id) {
    const G = this.guide();
    const s = this.state, S = this.world.stages[id];
    if (!s.flags.hoan) { await say('（まずは消防署の予防課で話を聞いてみよう）'); this.field.y -= 0; return; }
    const tw = id.split('-')[0], gated = this.world.stages[tw + '-boss'] && tw !== 'F';
    if (s.cleared[id]) {
      if (!gated || s.cleared[tw + '-boss']) { await say(`${S.name}の事件は解決した。`); return; }
      const m = this.meter(tw);
      const v = await choose(`${S.name}（解決ずみ）　出題メーター ${m.pct}%`, [{ label: '特訓する', note: 'まだ出会っていない問題が中心', value: 't' }, { label: '出題メーターの説明', value: 'h' }]);
      if (v === 't') await this.train(tw); if (v === 'h') await this.meterHelp();
      return;
    }
    if (S.need && !s.cleared[S.need]) {
      // 順番待ちの案内：すぐ前の事件もまだ開いていないときは、さかのぼって「いま行ける事件」を案内する
      let nid = S.need; for (let k = 0; k < 20; k++) { const p = this.world.stages[nid]; if (p && p.need && !s.cleared[p.need]) nid = p.need; else break; }
      const near = this.world.stages[S.need].name, go = this.world.stages[nid].name;
      await say([[G, nid === S.need ? `ここはあとにしましょう。先に「${go}」の事件を。` : `ここはあとにしましょう。この前に「${near}」の事件があって、そのためには、まず「${go}」の事件からです。`]]); return;
    }
    if (S.boss && gated) { // ボスは、この場所の問題の80%以上に出会ってから
      const m = this.meter(tw);
      if (m.pct < 80 && (s.flags['trainNoGain_' + tw] || 0) < 3) {
        await say([[this.world.enemies[S.enemy].name, 'ふん……まだ未熟だな。そんな知識で、わしに勝てると思うのか。出直してこい！'],
          [G, hl(`この場所の問題に、まだ${m.pct}%しか出会っていません（${m.seen}問／${m.total}問）。80%を超えるまで、特訓して勉強し直しましょう。`)]]);
        let v; do { v = await choose(`出題メーター ${m.pct}%（80%でボスに挑める）`, [{ label: '特訓する', note: 'まだ出会っていない問題が中心', value: 't' }, { label: '出題メーターの説明', value: 'h' }]); if (v === 'h') await this.meterHelp(); } while (v === 'h'); // 説明を読んだら、もう一度えらべる
        if (v === 't') await this.train(tw);
        return;
      }
    }
    const go = await choose(`${S.name}`, [{ label: '事件の現場に入る', value: 1 }]); if (!go) return;
    const town0 = id.split('-')[0], M = (this.world.mysteries || {})[town0];
    s.clues = s.clues || {};
    if (M && !s.flags['myst_' + town0]) { s.flags['myst_' + town0] = true; await say([`【事件】${M.title}`].concat(M.intro.map(l => [l[0], hl(l[1])]))); }
    if (S.boss && M && !s.flags['rev_' + town0]) { // 推理：集めた手がかりから犯人を当てる（2回目の挑戦からは省く）
      s.flags['rev_' + town0] = true;
      const got = s.clues[town0] || [];
      await say([[G, got.length ? `集めた手がかり：${got.map(x => `「${x}」`).join('')}` : '手がかりは少ないけれど、考えてみましょう。']].concat(M.reveal.map(l => [l[0], hl(l[1])])));
    }
    if (S.boss) { // ボス戦の前の作戦会議：この町で学んだ要点とボスの弱点の手がかり
      const town = id.split('-')[0];
      const pts = Object.entries(this.world.stages).filter(([k, X]) => k.startsWith(town + '-') && !X.boss).map(([, X]) => X.core ? X.core[0] : X.lesson[X.lesson.length - 1]); // [話す人, 台詞] のまま（ほかの人の台詞を案内役が言わない）
      const E = this.world.enemies[S.enemy];
      const tbs = tablesFor(this.questions, town);
      const c = await choose(`${G}「ボスに挑む前に、作戦会議をしますか？」`, [{ label: '作戦会議をする', value: 1 }].concat(tbs.length ? [{ label: '表でおさらいする', value: 3, note: tbs.map(t => tableById(t).title).join('・') }] : []).concat([{ label: 'すぐに挑む', value: 2 }]), { cancel: false });
      if (c === 3) { await say([[G, 'この町で出てきたことを、表で見直しましょう。']]); for (const t of tbs) await showTable(t); }
      if (c === 1) await say([[G, 'この町で学んだことを振り返りましょう。']].concat(pts.map(p => [p[0] || G, hl(p[1])])).concat([[G, `${E.name}の弱点は「${E.weak}」に関わる知識のはずです。予告が出たら、落ち着いて思い出しましょう。`]]));
    }
    if (id === 'F-4') Sound.bgm('sad'); // 老師の告白
    Learn.subject = id[0] === 'P' ? '物理・化学' : id[0] === 'H' ? '性質・消火' : id[0] === 'F' ? '総合' : id[0] === 'R' ? '火の国（他類）' : '法令';
    const lines = L => L.map(l => Array.isArray(l) ? [l[0], hl(l[1])] : hl(l)); // 授業：数字や大事な言葉を光らせる
    const stb = S.boss ? null : tablesFor(this.questions, id.split('-')[0], id.split('-')[1])[0]; // 授業の終わりに見られる表
    const tbItem = stb ? [{ label: '表で覚える（まとめ表）', value: 'tbl', note: tableById(stb).title }] : [];
    const pics = (S.pics || []).map(k => (this.pics || []).find(f => f.id === k)).filter(Boolean); // 絵で見る
    const picItem = pics.length ? [{ label: '絵で見る（イメージ）', value: 'pic', note: pics.map(f => f.name).slice(0, 3).join('・') + (pics.length > 3 ? ` ほか${pics.length - 3}` : '') }] : [];
    if (S.core) { // 短い授業（3行まで）。くわしい話は「もっと聞く」で
      await say(lines(S.core));
      while (true) {
        const more = await choose(`${G}の話`, [{ label: '現場へ向かう', value: 'go' }, { label: 'もっと聞く（くわしい説明）', value: 'more' }].concat(picItem, tbItem), { cancel: false });
        if (more === 'more') await say(lines(S.lesson));
        else if (more === 'pic') await showPictures(pics);
        else if (more === 'tbl') await showTable(stb);
        else break;
      }
    } else {
      await say(lines(S.lesson));
      while (stb || pics.length) {
        const v = await choose(`${G}の話`, [{ label: '現場へ向かう', value: 'go' }].concat(picItem, tbItem), { cancel: false });
        if (v === 'tbl') await showTable(stb); else if (v === 'pic') await showPictures(pics); else break;
      }
    }
    if (S.skill && !s.skills.includes(S.skill)) {
      s.skills.push(S.skill); const K = this.world.skills[S.skill];
      await say([`${K.user === 'hero' ? s.name : this.world.memberNames[K.user] || K.user}は「${K.name}」を覚えた！`, K.desc].concat((S.skill === 'miyaburu' || (K.effect && K.effect.type === 'identify')) && s.skills.filter(x => x === 'miyaburu' || ((this.world.skills[x] || {}).effect || {}).type === 'identify').length === 1 ? [[G, `大事なことです。「再生」する魔物は、正体を見抜かないと、何回こうげきしても倒せません。戦いが始まったら、まず「とくぎ」→「${K.name}」を使いましょう！`]] : []));
    }
    const BL = S.boss && (this.chars.boss || {})[id];
    if (BL) await say([[this.world.enemies[S.enemy].name, BL.lie]]); // ボスのうその決めゼリフ（試験のひっかけそのもの）
    const r = await this.battle(S.enemy, { noFlee: !!S.boss, stage: true, town: id.split('-')[0], stageId: id });
    if (r === 'lose') return this.retreat();
    if (r !== 'win') { await say([[G, 'いったん引きましょう。準備ができたら、また来てください。']]); return; }
    s.cleared[id] = true;
    if (BL) await say([`${this.world.enemies[S.enemy].name}「${BL.lie}」……そのうそは、もう通じない。`, [BL.who, hl(BL.fix)]]); // 仲間が正しく言い直す
    if (S.doc && !(s.docs || (s.docs = [])).includes(S.doc)) { s.docs.push(S.doc); await say([`大事なもの「${S.doc}」を手に入れた！`, [G, S.doc === '許可書' ? '設置の許可を受けた証です。次は工事、そして完成検査。手続きには順番があります。' : '完成検査で基準に適合していると認められた証です。これでようやく使い始められます。']]); }
    if (S.clue) { const c = (s.clues = s.clues || {})[id.split('-')[0]] = (s.clues[id.split('-')[0]] || []); if (!c.includes(S.clue.name)) { c.push(S.clue.name); await say([`手がかり「${S.clue.name}」を手に入れた！`, [G, hl(S.clue.text)]]); } }
    if (S.boss && M && M.after) { s.flags['solved_' + town0] = true; await say(M.after.map(l => Array.isArray(l) ? [l[0], hl(l[1])] : l)); }
    const miniNote = async () => { const nm = MINIS.find(m => m.unlock === id); if (nm) { Sound.se('heal'); await say([`${this.miniOpen({ unlock: '-' }) ? `メニューの「あそびば」のミニゲーム「${nm.name}」で、ここで学んだことを試せる。` : `メニューの「あそびば」に、ミニゲーム「${nm.name}」が増えた！`}`, `${nm.desc}。いつでも遊べる。`]); } }; // あそびばの知らせ（ボスのときはエンディングの後）
    if (!S.boss || id[0] === 'R') await miniNote();
    if (S.boss && id[0] === 'R') return this.fireClear(id);
    if (S.boss) { await ({ 'L1-boss': () => this.ending(), 'L2-boss': () => this.ending2(), 'L3-boss': () => this.ending3(), 'D1-boss': () => this.ending4(), 'D2-boss': () => this.ending5(), 'D3-boss': () => this.ending6(), 'P1-boss': () => this.ending7(), 'P2-boss': () => this.ending8(), 'P3-boss': () => this.ending9(), 'P4-boss': () => this.ending10(), 'H1-boss': () => this.ending11(), 'H2-boss': () => this.ending12(), 'H3-boss': () => this.ending13(), 'H4-boss': () => this.ending14(), 'H5-boss': () => this.ending15(), 'H6-boss': () => this.ending16(), 'H7-boss': () => this.ending17(), 'H8-boss': () => this.ending18(), 'F-boss': () => this.finalBoss() })[id](); await miniNote(); Sound.bgm(this.mapBgm()); return; } // しんみりした曲などのあとは、その場所の曲にもどす
    // ホアンの確認：そのステージの五肢択一から2問（未出題を優先）
    const done = new Set(Learn.d.answers.map(a => a.qid));
    const [town, sn] = id.split('-');
    const pool = this.questions.filter(q => q.town === town && q.stage === Number(sn) && q.kind === 'mcq5');
    const qs = pool.filter(q => !done.has(q.id)).concat(pool.filter(q => done.has(q.id))).slice(0, 2);
    if (!qs.length) return;
    await say([[G, '事件は解決です。念のため、書類で確かめておきましょう。']]);
    const hero = s.members.hero, again = [];
    for (const q of qs) { const a = await ask(q, { title: `${G}の確認`, mode: 'stage', hint: { cost: 1, use: () => { if (hero.mp < 1) return false; hero.mp -= 1; return true; } } }); if (!a.correct || a.unsure || a.hint) again.push(q); }
    if (again.length) { await say([[G, 'まちがえた・迷ったところを、もう一度確かめましょう。']]); for (const q of again) await ask(q, { title: 'ふりかえり', mode: 'furikaeri' }); }
    try { this.updateMeter(); } catch (e) {} // 確認の問題も出題メーターに入れる
    await say([[G, sn === '4' ? (town === 'Q1' ? 'タンク職人の依頼は、これで全部片づきました！ ゲンさんに知らせましょう。' : town === 'Q2' ? '倉庫番の依頼は、これで全部片づきました！ クラさんに知らせましょう。' : town[0] === 'D' ? '道をふさぐ魔物は片づきました。……奥の広間から、重い足音が聞こえます！' : 'これで町の4つの事件はすべて解決……いや、町はずれに、大きな影が！') : 'つぎの現場へ行きましょう。宿屋で休むのも忘れずに。']]);
    if (id === 'Q2-4' && !s.flags.q2reward) { s.flags.q2reward = true; s.gold += 400; s.items.mizu = Math.min(9, (s.items.mizu || 0) + 3); await say(['（クラさんから、お礼が届いた）', `${this.world.items.mizu.name}3個と400ゴールドを手に入れた！`]); }
    if (id === 'Q1-4' && !s.flags.q1reward) { s.flags.q1reward = true; s.items.yakusou = Math.min(9, (s.items.yakusou || 0) + 5); s.items.mizu = Math.min(9, (s.items.mizu || 0) + 3); s.gold += 300; const I = this.world.items; await say(['（ゲンさんから、お礼が届いた）', `${I.yakusou.name}5個、${I.mizu.name}3個、300ゴールドを手に入れた！`]); }
  }
  async teachSave() { // 記録（セーブ）のしかたは、はじめに師匠が1回だけ話す（ここで2回目の説明はしない）
    const s = this.state; if (s && s.flags) s.flags.tut_save = true;
  }
  async retreat() {
    this.healAll(); const L = this.state.lastInn; this.field.load(L.map, L.x, L.y);
    await say(['目の前が真っ暗になった……。', '気がつくと、宿屋で寝かされていた。（失ったものはない）', [this.guide(), '予告が出たら、次のターンに出る「たいさく」の問題に正しく答えましょう。正体を見抜けば、再生も止まります。']]);
  }
  async battle(enemyId, opt) {
    { const S = opt && opt.stageId && this.world.stages[opt.stageId]; Sound.bgm(/^enjou/.test(enemyId) ? 'final' : S && S.boss ? 'boss' : 'battle'); }
    $('#pad').classList.add('hide'); const ar = this.world.enemies[enemyId].area || ''; Learn.subject = ar === 'tutorial' ? '導入' : ar[0] === 'P' ? '物理・化学' : ar[0] === 'H' ? '性質・消火' : ar[0] === 'F' ? '総合' : ar[0] === 'R' ? '火の国（他類）' : '法令';
    const r = await new Battle(this).run(enemyId, opt); $('#pad').classList.remove('hide'); if (r === 'win') { this.dirty = true; await this.teachSave(); }
    if (r === 'win') Sound.jingle('victory', this.mapBgm()); else Sound.bgm(this.mapBgm()); try { this.updateMeter(); } catch (e) {}
    if (r === 'lose' && !opt.tutorial && (!opt.stage || opt.training)) await this.retreat(); // 特訓で負けたときも宿屋へ（全員HP0のまま残らないように）
    return r;
  }
  async encounter() {
    const s = this.state;
    if (!s.flags.tutorial) return; // まだ師匠に会っていない（チュートリアルの前）ときは、野良の魔物を出さない
    const due = Learn.dueKids().filter(k => this.kidEnemy[k] && (s.zukan[this.kidEnemy[k]] || {}).defeated);
    if (due.length && Math.random() < .6) {
      const kid = pick(due), en = this.kidEnemy[kid];
      const qs = this.questions.filter(q => q.knowledge_id === kid && q.pool !== 'mock');
      const q = pick(qs.filter(x => x.kind === 'mcq5').length ? qs.filter(x => x.kind === 'mcq5') : qs);
      return this.battle(en, { revived: true, reviveQ: q });
    }
    const wild = (this.field.map.wild || []).filter(id => (s.zukan[id] || {}).defeated); // 教える前に戦わせない：倒したことのある魔物だけ
    return this.battle(pick(wild.length ? wild : this.field.map.wildPre || ['kemurin', 'hibana']), {});
  }

  // ---------- メニュー ----------
  async menu() {
    if (this.field.busy || !(this.state && this.state.flags.menu)) return; this.field.busy = true; $('#btnM').classList.remove('glow');
    try {
      while (true) {
        const v = await choose('メニュー', [
          { label: 'つよさ', value: 'st' }, { label: 'なかま', value: 'nk', note: '口ぐせと覚え方' }, { label: 'とくぎ', value: 'sk' }, { label: 'ふくろ', value: 'bag' },
          { label: 'きろく（学習）', value: 'rec' }, { label: 'にがて', value: 'weak' }, { label: 'ずかん', value: 'zk' }, { label: 'まとめ表', value: 'tbl', note: '類・品名・数字を表で覚える' }, { label: '絵で覚える', value: 'pic', note: `施設・きまり・燃焼などを絵と要点で（${(this.pics || []).length}枚）` }, { label: 'あそびば', value: 'mg', note: 'ミニゲームで数字や組み合わせを覚える' }, { label: 'せってい', value: 'set' }, { label: '📖 攻略サイト', value: 'guide', note: '別の画面で開く（ゲームはこのまま）' }]);
        if (!v) break;
        if (v === 'guide') { const w = window.open('guide/index.html', '_blank'); if (!w) await say(['攻略サイトを開けませんでした。タイトル画面の「📖 攻略サイト」からも開けます。']); continue; }
        if (v === 'st') await say(this.state.party.map(id => { const m = this.state.members[id]; return `${m.name}　Lv${m.lv}　HP ${m.hp}/${m.mhp}　MP ${m.mp}/${m.mmp}　こうげき ${m.atk}　まもり ${m.def}`; }).concat([`所持金 ${this.state.gold}G`]));
        if (v === 'nk') await this.mates();
        if (v === 'sk') await say(this.state.skills.length ? this.state.skills.map(id => { const K = this.world.skills[id]; const rust = K.kids.some(k => Learn.isDue(k)); return `${K.name}（${K.user === 'hero' ? this.state.name : this.world.memberNames[K.user] || K.user}・MP${K.mp}）${rust ? '【さび】' : ''}：${K.desc}`; }) : 'まだ技を覚えていない。');
        if (v === 'bag') await this.bag();
        if (v === 'rec') await this.recordScreen(); // メニューからは成長指標だけ
        if (v === 'weak') await this.weakReport(false);
        if (v === 'zk') { const z = this.state.zukan; const ks = Object.keys(z).filter(k => z[k].defeated); await say(ks.length ? ks.map(k => `${this.world.enemies[k].name}（倒した数 ${z[k].defeated}）弱点：${z[k].weak || '？（物質識別で見抜くと記録される）'}`) : 'まだ魔物を倒していない。'); }
        if (v === 'tbl') await showTable();
        if (v === 'pic') await this.picMenu();
        if (v === 'mg') await this.playground();
        if (v === 'set') { const r = await this.settings(); if (r) { this.field.busy = false; return this.title(); } }
      }
    } finally { this.field.busy = false; }
  }
  // 絵で覚える：グループを選んで、絵と要点を1枚ずつ見る（授業の「絵で見る」と同じ絵）
  async picMenu() {
    const P = this.pics || []; if (!P.length) { await say(['絵を読みこめませんでした。']); return; }
    const G = f => ['製造所', '貯蔵所', '取扱所'].includes(f.group) ? '製造所等（12種類）' : f.group; // 施設はひとまとめ
    const order = ['製造所等（12種類）', 'きほん', 'きまり', '運ぶきまり', '燃焼と消火'];
    const groups = [...new Set(P.map(G))].sort((a, b) => (order.indexOf(a) + 99) % 99 - (order.indexOf(b) + 99) % 99);
    while (true) {
      const v = await choose('絵で覚える', groups.map(g => { const fs = P.filter(f => G(f) === g); return { label: g.includes('枚') || g.includes('種類') ? g : `${g}（${fs.length}枚）`, value: g, note: fs.map(f => f.name).slice(0, 3).join('・') + (fs.length > 3 ? ' ほか' : '') }; }));
      if (!v) return;
      await showPictures(P.filter(f => G(f) === v), '絵で覚える');
    }
  }
  // あそびば：ボスを倒すと開くミニゲーム。開いたものはいつでも遊べる
  // 試作のあいだは、あそびばのミニゲームを最初から全部遊べるようにする（ユーザーの依頼 2026-12-26）。ボスで開く形にもどすときは ALL を false にする
  miniOpen(M) { const ALL = true; return ALL || !M.unlock || !!(this.state && this.state.cleared[M.unlock]); }
  async playground() {
    const s = this.state; s.miniBest = s.miniBest || {};
    while (true) {
      const items = [{ label: 'まものあて', value: 'mg', note: `シルエットで名前当て${s.mgBest ? `（最高 ${s.mgBest}点）` : ''}` }].concat(MINIS.map(M => {
        const open = this.miniOpen(M), b = s.miniBest[M.id], st = this.world.stages[M.unlock];
        return { label: open ? M.name : '？？？', value: M.id, disabled: !open, note: open ? `${M.desc}${b ? `（最高 ${b.rank}・${b.score}点）` : ''}` : `「${st ? st.name : M.unlock}」のボスを倒すと遊べる` };
      }));
      const v = await choose('あそびば', items); if (!v) return;
      if (v === 'mg') { await this.monsterQuiz(); continue; }
      const M = MINIS.find(m => m.id === v);
      const r = await runMini(M, { se: n => Sound.se(n), onMiss: kid => { if (this.qByKid && this.qByKid.has(kid)) { Learn.updateReview(kid, { correct: false }); Learn.save(); } } });
      if (!r) { toast('途中でやめた（記録はしない）'); continue; }
      const b = s.miniBest[v];
      if (!b || 'DCBAS'.indexOf(r.rank) > 'DCBAS'.indexOf(b.rank) || (r.rank === b.rank && r.score > b.score)) { s.miniBest[v] = { rank: r.rank, score: r.score }; this.dirty = true; toast(`★新記録 ${r.rank}・${r.score}点（届出で保存）`, 2200); }
    }
  }
  // まものあて：倒した魔物のシルエットとヒント（札の言葉）から名前を当てる。10問
  async monsterQuiz() {
    const E = this.world.enemies, z = this.state.zukan || {}, met0 = Object.keys(z).filter(k => z[k].defeated && E[k]);
    // 試作のあいだは、倒した魔物が4種類より少なくても、全部の魔物から出して遊べるようにする（ユーザーの依頼 2026-12-26）
    const met = met0.length < 4 ? Object.keys(E) : met0;
    if (met.length < 4) { await say(`まものあては、魔物を4種類以上倒すと遊べる。（いま${met.length}種類）`); return; }
    const AREA = { L: '法令の国', D: '危険物施設の国', Q: '工事の現場', P: '物理・化学の国', H: '危険物の性質の国', F: '忘却の塔', R: '火の国', t: 'はじまりの野原' };
    const order = met.slice().sort(() => Math.random() - .5).slice(0, 10); let score = 0, right = 0;
    for (let i = 0; i < order.length; i++) {
      const id = order[i], ans = E[id].name;
      const others = met.filter(k => k !== id).sort(() => Math.random() - .5).slice(0, 3).map(k => E[k].name);
      const options = [ans, ...others].sort(() => Math.random() - .5);
      const r = await silhouetteRound({ title: `まものあて　${i + 1}／${order.length}問　（${score}点）`, area: AREA[(E[id].area || 't')[0]] || 'フィールド', hints: enemyKeywords(id, ans), options, answer: ans,
        drawSil: (g, w, h) => drawEnemySilhouette(g, id, w / 2, h * .5, h * .32),
        drawFull: (g, w, h) => drawEnemySoft(g, id, w / 2, h * .5, h * .32, 10, null),
        after: E[id].weak ? `弱点：${E[id].weak}` : '' });
      if (!r) { await say(`まものあてを途中でやめた。（${i}問で ${score}点。途中でやめたときは最高点に記録しない）`); return; }
      if (r.ok) { right++; score += r.used ? 1 : 2; }
    }
    const full = order.length * 2, best = this.state.mgBest || 0, rec = order.length === 10 && score > best; if (rec) { this.state.mgBest = score; this.dirty = true; }
    await say([`まものあて　${right}／${order.length}問正解　${score}点（満点${full}点）` + (rec ? '　★新記録！' : order.length === 10 ? `　（最高 ${best}点）` : ''), 'ヒントを見ずに当てると2点、ヒントを見て当てると1点。' + (order.length < 10 ? `\n倒した魔物が10種類になると10問になり、最高点が記録される（いま${met.length}種類）。` : '') + (rec ? '\n最高点は、消防署で届出をすると保存される。' : '')]);
  }
  // 知恵の釜（仕様書 第6章）：材料を入れ、問題に正解すると道具ができる。失敗しても材料は減らない
  async kama() {
    const s = this.state, I = this.world.items, R = this.world.recipes;
    if (!s.flags.kama) { s.flags.kama = true; await say([['道具屋', 'それは「知恵の釜」。材料を入れて、釜の問いに正しく答えると、新しい道具ができるんだ。'], ['道具屋', 'まちがえても材料はなくならないよ。何度でもためしてごらん。']]); }
    while (true) {
      const v = await choose('知恵の釜', Object.entries(R).map(([k, r]) => ({ label: I[k].name, note: r.need.map(([m, n]) => `${I[m].name}×${n}`).join('＋') + `（持っている数 ${s.items[k] || 0}）`, value: k,
        disabled: r.need.some(([m, n]) => (s.items[m] || 0) < n) || (s.items[k] || 0) >= 9 })));
      if (!v) return;
      const learned = this.questions.filter(q => q.kind === 'mcq5' && Learn.learned(q.knowledge_id) && !q.call && q.pool !== 'mock');
      const q = pick(learned.length ? learned : this.questions.filter(x => x.town === 'V0'));
      await say('材料を釜に入れた。釜がぐつぐつと問いかけてくる……！');
      const r = await ask(q, { title: '知恵の釜の問い', mode: 'battle' });
      if (!r.correct) { await say('釜はしゅうっと静かになった。調合は失敗……（材料はなくなっていない）'); continue; }
      R[v].need.forEach(([m, n]) => { s.items[m] -= n; }); s.items[v] = (s.items[v] || 0) + 1;
      await say([`ぽんっ！ ${I[v].name}ができた！`, `${I[v].name}：${I[v].desc}`]);
    }
  }
  // 町の人の話。合言葉を教える人は、話のあとに「この言葉が出たら、この答え」を教えてくれる
  // 💬を出すか：まだ話していない人・話が変わった人・用事のある建物
  npcSig(n) { const s = this.state; const fresh = n.aiko ? this.aiko.filter(t => t.town === n.aiko && !(s.aiko || []).includes(t.id)).length : 0; return n.talk.join('|').length + ':' + n.talk[0] + ':' + fresh; }
  news(kind, d, mapId) {
    const s = this.state; if (!s) return false;
    if (kind === 'npc') { const k = `${mapId}:${d.x}:${d.y}`; return ((s.talked || {})[k]) !== this.npcSig(d); }
    if (d.id === 'firehouse') return !s.flags.tutorial;
    if (d.id === 'office') return (mapId === 'town1' && !s.flags.hoan) || !!this.dirty;
    return false;
  }
  async talk(n) {
    { const s = this.state; s.talked = s.talked || {}; const k = `${this.field.mapId}:${n.x}:${n.y}`; this._talkKey = k; }
    await this.talkBody(n);
    this.state.talked[this._talkKey] = this.npcSig(n);
  }
  async talkBody(n) {
    await say(n.talk.map(t => ['村人', /とか言|って言う/.test(t) ? t : hl(t)])); // 魔物のうそを伝えるうわさ話は光らせない
    if (!n.aiko) return;
    const s = this.state; s.aiko = s.aiko || [];
    const tips = this.aiko.filter(t => t.town === n.aiko), fresh = tips.filter(t => !s.aiko.includes(t.id));
    if (!fresh.length) { await say([['村人', 'わしの合言葉は、もうぜんぶ教えたぞ。ふくろの「合言葉帳」で読み返しておきなされ。']]); return; }
    await say([['村人', n.aiko === 'V0' ? 'そうそう、試験の問題の読み方の合言葉を教えておこう。' : 'それから、この町の合言葉を教えておこう。試験で「この言葉」が出たら、「この答え」じゃ。']]
      .concat(fresh.map(t => ['合言葉', `《${t.word}》\n→ ${hl(t.ans)}`]))
      .concat([['村人', '合言葉は、ふくろの「合言葉帳」にしまっておいた。戦いでヒントを使ったときにも、思い出させてくれるぞ。']]));
    fresh.forEach(t => s.aiko.push(t.id));
  }
  aikoFor(q) { // その問題に関係する、もう聞いた合言葉
    const got = this.state.aiko || [];
    return this.aiko.filter(t => got.includes(t.id) && t.topic === q.topic && t.town === q.town).slice(0, 1).map(t => `合言葉：${t.word}→ ${t.ans}`);
  }
  isTrick(q) { return q.kind === 'mcq5' && /誤っている|誤りは|以外|正しくない|適切でない|該当しない/.test(q.question); }
  guide() { const p = this.state.party; return p.includes('kemi') ? 'ケミ' : p.includes('sekiyu') ? 'セキユ' : p.includes('hoan') ? 'ホアン' : 'ショウボウ老師'; }
  // 仲間の手紙：宿屋で泊まると、1日1回、復習の時期が来た知識を仲間が手紙で思い出させてくれる（答えは書かず、分野名だけ）
  async letter() {
    const s = this.state, today = studyDay();
    if (s.flags.letterDay === today) return;
    const due = Learn.dueKids(today); if (!due.length) return;
    s.flags.letterDay = today;
    const qs = due.map(k => this.questions.find(q => q.knowledge_id === k && q.kind === 'mcq5') || this.questions.find(q => q.knowledge_id === k)).filter(Boolean);
    const topics = [...new Set(qs.map(q => q.topic))].slice(0, 4);
    const from = this.guide(); // いまの案内役の仲間から（章によってホアン・ケミ・セキユ）
    await say([`宿屋の主人「${from}さんから、お手紙が届いていますよ」`, [`${from}の手紙`, `${s.name}さんへ。そろそろ忘れかけているころかもしれない知識を書いておきます。`]]
      .concat([[`${from}の手紙`, topics.map(t => `・「${t}」`).join('\n')]])
      .concat([[`${from}の手紙`, `答えは書きません。目を閉じて、どんな決まりだったか思い出してみてください。今日あたり、戦いの中で問われるかもしれませんよ。`]]));
  }
  async bag() {
    const v = await choose('ふくろ', [{ label: 'どうぐ', value: 'i' }, { label: '装備（見た目だけ）', value: 'e' }, { label: '知識', value: 'k' }, { label: '合言葉帳', value: 'a' }, { label: '事件の手帳', value: 'm' }, { label: '大事なもの', value: 'd' }]);
    if (v === 'i') await say(Object.entries(this.state.items).filter(([, n]) => n > 0).map(([k, n]) => `${this.world.items[k].name} ×${n}：${this.world.items[k].desc}`).concat(['（どうぐは戦闘中に使える）']));
    if (v === 'e') await say('たびびとの服（見た目だけ。強さには影響しない）');
    if (v === 'k') {
      const got = Object.keys(Learn.d.review); if (!got.length) return say('まだ知識カードがない。');
      const groups = { '法令': [], '試験制度': [] };

      for (const kid of got) { const q = this.questions.find(x => x.knowledge_id === kid && x.kind === 'mcq5') || this.questions.find(x => x.knowledge_id === kid); if (!q) continue; (groups[q.subject] = groups[q.subject] || []).push(q); }
      const g = await choose('知識（第1段階）', Object.entries(groups).filter(([, a]) => a.length).map(([k, a]) => ({ label: k, note: `${a.length}枚`, value: k })));
      if (!g) return;
      const tps = {}; groups[g].forEach(q => (tps[q.topic] = tps[q.topic] || []).push(q));
      const t = await choose(`${g}（第2段階）`, Object.entries(tps).map(([k, a]) => ({ label: k, note: `${a.length}枚`, value: k })));
      if (!t) return;
      await say(tps[t].map(q => { const r = Learn.d.review[q.knowledge_id]; return `【${r.mastered ? '習得' : '段階' + r.stage}】${q.explanation}`; }));
    }
    if (v === 'm') {
      const M = this.world.mysteries || {}, st = this.state, ts = Object.keys(M).filter(t => st.flags['myst_' + t]);
      if (!ts.length) return say('事件の手帳：まだ何も書かれていない。');
      await say(ts.map(t => { const B = this.world.stages[t + '-boss']; const who = B ? this.world.enemies[B.enemy].name : ''; return `事件「${M[t].title}」${st.flags['solved_' + t] ? `（解決：${who}）` : '（調査中）'}\n手がかり：` + (((st.clues || {})[t] || []).map(x => `「${x}」`).join('') || 'まだない'); }));
    }
    if (v === 'a') {
      const got = this.state.aiko || [], tips = this.aiko.filter(t => got.includes(t.id));
      if (!tips.length) return say('合言葉帳：まだ何も書かれていない。（町の人に話しかけると、合言葉を教えてくれることがある）');
      const names = {}, towns = [...new Set(tips.map(t => t.town))];
      const mapOf = t => Object.values(this.world.maps).find(m => (m.npcs || []).some(n => n.aiko === t));
      const t = await choose('合言葉帳', towns.map(x => ({ label: names[x] || (mapOf(x) || {}).name || x, note: `${tips.filter(y => y.town === x).length}こ`, value: x })));
      if (!t) return;
      await say(tips.filter(y => y.town === t).map(y => ['合言葉', `《${y.word}》\n→ ${hl(y.ans)}`]));
    }
    if (v === 'd') { const d = this.state.docs || []; await say(d.length ? ['大事なもの（手続きの順に並んでいる）：' + d.join(' → '), '書類は手続きの順番どおりにしか手に入らない。'] : '大事なもの：まだない。（許可の町で、手続きの書類が手に入る）'); }
  }
  async examCenter(saved) {
    if (!this._syl) { try { this._syl = (await (await fetch('data/syllabus.json')).json()).items; } catch (e) { this._syl = []; } }
    if (!this._examConf) { try { this._examConf = await (await fetch('data/config/exam.json')).json(); applyConfig(this._examConf); } catch (e) { this._examConf = {}; } }
    const cleared = (saved && saved.cleared) || {}, all = !!(saved && saved.flags && saved.flags.cleared);
    const pool = examPool(this.questions, cleared, all);
    const cnt = sj => pool.filter(q => q.subject === sj).length;
    await say(['試験センターへようこそ。ここでは本番と同じ形の模擬試験が受けられます。「練習模試」は冒険で出てくる問題から組みます。物語をクリアすると、初めて見る問題だけの「本番模試」（模試専用問題・6回分）も受けられます。',
      '本番は、法令15問・物理・化学10問・性質・消火10問の35問を2時間で解きます。科目ごとに6割以上正解すれば合格です。1科目でも6割に届かないと不合格です。',
      all ? '物語をクリアしたので、すべての範囲から出題します。' : `出題は、冒険でもう習った範囲だけです（今は 法令${cnt('法令')}問・物理・化学${cnt('物理・化学')}問・性質・消火${cnt('性質・消火')}問 の中から）。冒険を進めると範囲が広がります。`]);
    const run = Learn.d.mockRun;
    if (run) { // 本番模試の途中で閉じた：続きから（時計は進んでいる）
      const qs = run.ids.map(id => this.qById[id]).filter(Boolean), form = { ...FORMS.honban, set: run.set };
      await say(`本番模試（第${run.set}回）の途中です。続きから再開します。アプリを閉じていた間も時間は進んでいます。`);
      Learn.examMode = true; const r = await runExam(this.ui, qs, form, run); Learn.examMode = false;
      if (r.aborted) { await say('中断しました。この回は判定に数えません。'); return; }
      await showResult(r, this.qById, kid => this.whereTaught(kid), kid => this.areaOf(kid)); return;
    }
    const hist = Learn.d.mocks || [], nset = nextMockSet(this.questions);
    const items = Object.entries(FORMS).filter(([k]) => k !== 'retry' || (all && !nset)).map(([k, f]) => ({ label: f.name, value: k, disabled: k === 'honban' && (!all || !nset), note: k === 'honban' ? (!all ? '物語をクリアすると受けられます' : nset ? `第${nset}回` : `${new Set(this.questions.filter(q => q.pool === 'mock' && q.mock_set != null).map(q => q.mock_set)).size}回分を受け終えました`) : k === 'retry' ? '判定には数えません' : '' }));
    if (hist.length) items.push({ label: 'これまでの成績', value: 'hist' });
    const v = await choose('どれを受けますか？', items); if (!v) return;
    if (v === 'hist') { await showSheet([`【これまでの模試】新しい順・直近${Math.min(10, hist.length)}回`].concat(hist.slice(-10).reverse().map(h => `${h.day} ${h.form}${h.timeUp ? '（時間切れ）' : ''}　` + Object.entries(h.by).map(([sj, x]) => `${sj} ${x.ok}/${x.n}`).join('・') + (h.pass ? '　→ 合格' : '　→ 不合格')))); return this.examCenter(saved); }
    let form = v === 'honban' ? { ...FORMS.honban, set: nset } : FORMS[v];
    if (v === 'retry') { const ok = await choose('再挑戦模試は、模試専用問題のうち前回から30日以上たった問題を中心に35問を組みます。既出の問題を含むので、推奨条件の判定には数えません。始めますか？', [{ label: '始める', value: 1 }]); if (!ok) return; Learn.examMode = true; Learn.subject = '模試'; const r = await runExam(this.ui, buildRetry(this.questions), FORMS.retry); Learn.examMode = false; if (r.aborted) { await say('やめました。この回は記録していません。'); return; } await showResult(r, this.qById, kid => this.whereTaught(kid), kid => this.areaOf(kid)); return; }
    if (v === 'honban') { const ok = await choose(`本番模試 第${nset}回。模試専用の問題35問を2時間で解きます。途中でアプリを閉じても時間は進み、開き直すと続きから再開します。中断すると判定に数えません。2時間とれますか？`, [{ label: '始める', value: 1 }]); if (!ok) return;
      const qs = this.questions.filter(q => q.pool === 'mock' && q.mock_set === nset); Learn.examMode = true; Learn.subject = '模試';
      const r = await runExam(this.ui, qs, form); Learn.examMode = false; if (r.aborted) { await say('中断しました。この回は判定に数えません。'); return; } await showResult(r, this.qById, kid => this.whereTaught(kid), kid => this.areaOf(kid)); return; }
    const short = Object.entries(form.parts).filter(([sj, n]) => cnt(sj) < n);
    if (short.length === Object.keys(form.parts).length && short.every(([sj]) => cnt(sj) === 0)) { await say('まだ習った範囲がありません。冒険を進めてから来てください。'); return; }
    if (short.length) await say(`まだ習った問題が足りない科目があるので、${short.map(([sj, n]) => `${sj}は${cnt(sj)}問`).join('、')}で出題します。`);
    if (form.note) await say(form.note);
    if (form.weak && !Learn.d.answers.some(x => x.mode !== 'mock')) await say('まだ答えの記録がないので、ふつうの練習模試と同じように問題を選びます。');
    const qs = buildExam(pool, form), total = Object.values(form.parts).reduce((a, b) => a + b, 0);
    if (qs.length < total) { // 習った問題が足りないとき：実際の問題数と、それに合わせた時間を見せる
      const min = form.minutes ? Math.max(1, Math.round(form.minutes * qs.length / total)) : 0;
      form = { ...form, minutes: min, name: form.name.replace(/（[^）]*）/, `（${qs.length}問${min ? `・${min}分` : ''}）`) };
    }
    const ok = await choose(`${form.name}を始めます。今回は${qs.length}問です。${form.minutes ? `制限時間は${form.minutes}分です。` : ''}ヒントや正解の表示はありません。`, [{ label: '始める', value: 1 }]); if (!ok) return;
    Learn.examMode = true; Learn.subject = '模試';
    const r = await runExam(this.ui, qs, form);
    Learn.examMode = false;
    if (r.aborted) { await say('やめました。この回は記録していません。'); return; }
    await showResult(r, this.qById, kid => this.whereTaught(kid), kid => this.areaOf(kid));
  }
  areaOf(kid) { const it = (this._syl || []).find(x => (x.kid_prefixes || []).some(p => kid.startsWith(p))); return it ? `${it.area}` : 'その他'; }
  whereTaught(kid) { // その知識を教えている場所（町やダンジョンの名前と、ステージの名前）
    const q = this.questions.find(x => x.knowledge_id === kid && x.pool === 'practice' && x.stage > 0 && this.world.stages[`${x.town}-${x.stage}`]);
    if (!q) return null; const sid = `${q.town}-${q.stage}`, st = this.world.stages[sid];
    const map = Object.values(this.world.maps).find(m => (m.events || []).some(e => e.type === 'stage' && e.id === sid));
    return `${map ? map.name : ''}「${st.name}」`;
  }
  // クリアしたとき：成長指標のあとに、にがてのまとめを見せる
  async clearReport() { await this.recordScreen(); await this.weakReport(true); }
  itemOf(kid) {
    const it = (this._syl || []).find(x => (x.kid_prefixes || []).some(p => kid.startsWith(p)));
    if (it || !/^R\d/.test(kid)) return it || null;
    // 火の国（他類）は出題範囲一覧の外なので、知識（kid）ごとの項目を作る
    this._fireItems = this._fireItems || {};
    if (!this._fireItems[kid]) { const q = this.questions.find(x => x.knowledge_id === kid && x.topic !== 'identify'); const town = { R1: '第1類', R2: '第2類', R3: '第3類', R5: '第5類', R6: '第6類' }[kid.slice(0, 2)] || '火の国'; this._fireItems[kid] = { id: kid, item: `${town}：${q ? q.topic : kid}`, subject: '火の国（他類）', kid_prefixes: [kid] }; }
    return this._fireItems[kid];
  }
  // にがての判定：出題範囲の項目ごとに、最近10回の解答で「迷わず・ヒントなしで正解」の割合を出す（2回以上答えた項目）
  weakItems() {
    const by = {};
    for (const a of Learn.d.answers) {
      if (a.held || a.mode === 'furikaeri' || !a.kid) continue;
      const q = this.qById[a.qid]; if (!q || q.topic === 'identify' || q.call) continue;
      const it = this.itemOf(a.kid); if (!it) continue;
      (by[it.id] = by[it.id] || { it, as: [] }).as.push(a);
    }
    return Object.values(by).map(({ it, as }) => { const r = as.slice(-10), ok = r.filter(a => a.correct && !a.hint && !a.unsure).length, bad = r.filter(a => !a.correct || a.hint || a.unsure);
      return { it, n: r.length, rate: Math.round(ok / r.length * 100), kid: (bad.slice(-1)[0] || r[0]).kid }; })
      .filter(x => x.n >= 2 && x.rate < 70).sort((a, b) => a.rate - b.rate || b.n - a.n);
  }
  subjectRates() {
    const SJ = ['法令', '物理・化学', '性質・消火', '他類（性質・消火）'], by = {};
    for (const a of Learn.d.answers) { if (a.held || a.mode === 'furikaeri') continue; const q = this.qById[a.qid]; if (!q || q.topic === 'identify' || q.call || !SJ.includes(q.subject)) continue; const x = by[q.subject] = by[q.subject] || { ok: 0, n: 0 }; x.n++; if (a.correct && !a.hint) x.ok++; }
    return SJ.filter(sj => by[sj]).map(sj => `${sj === '他類（性質・消火）' ? '火の国（他類）' : sj} ${Math.round(by[sj].ok / by[sj].n * 100)}%（${by[sj].n}問）`);
  }
  async weakReport(afterClear = false) {
    const w = this.weakItems(), sr = this.subjectRates();
    const tr = this.trickRate();
    const head = '【にがてのまとめ】' + (sr.length ? '\n科目別の正答率：' + sr.join('・') : '') + (tr ? '\n' + tr : '');
    if (!Learn.d.answers.some(x => x.mode !== 'mock')) { await say([head, 'まだ問題を解いていないので、にがてはわからない。冒険を進めて問題に答えると、ここに苦手な所が出てくるぞ。']); return; }
    if (!w.length) { await say([head, 'いまのところ、にがての項目は見つかっていない。この調子じゃ！\n（出題範囲の項目ごとに、最近の解答で「迷わず・ヒントなしで正解」が7割に届かない項目を「にがて」として示します）']); return; }
    const top = w.slice(0, 5);
    await say([head, `まだ身についていない項目が ${w.length}こ あります。苦手な順に${top.length < w.length ? `上から${top.length}こ` : ''}示します。`,
      top.map((x, i) => { const where = this.whereTaught(x.kid); return `${i + 1}. ${x.it.item}\n　正答率${x.rate}%（${x.n}問）` + (where ? `\n　→ 復習：${where}` : ''); }).join('\n')]);
    const v = await choose(afterClear ? 'にがての項目を、いま練習しますか？' : 'どの項目を練習しますか？', top.map(x => ({ label: x.it.item, note: `${x.rate}%`, value: x.it.id })));
    if (!v) { if (afterClear) await say([['ショウボウ老師', 'メニューの「にがて」から、いつでもこのまとめを見て練習できるぞ。']]); return; }
    return this.weakPractice(top.find(x => x.it.id === v).it);
  }
  trickRate() { // 「誤っているもの」などを選ぶ問題（ひっかけ）の、最近の正答率
    const a = Learn.d.answers.filter(x => x.mode !== 'mock' && this.qById[x.qid] && this.isTrick(this.qById[x.qid])).slice(-20);
    if (a.length < 3) return '';
    const r = Math.round(a.filter(x => x.correct).length / a.length * 100);
    return `「誤っているもの」を選ぶ問題：正答率${r}%（${a.length}問）` + (r < 70 ? '\n　→ 選ぶ前に、問題文の最後をもう一度読もう' : '');
  }
  async weakPractice(it) {
    const qs = this.questions.filter(q => q.pool !== 'mock' && !q.call && q.topic !== 'identify' && (it.kid_prefixes || []).some(p => q.knowledge_id.startsWith(p)) && Learn.learned(q.knowledge_id));
    if (!qs.length) return say('練習できる問題がない。');
    const set = qs.sort(() => Math.random() - .5).slice(0, 5);
    await say([['ショウボウ老師', `「${it.item}」の練習じゃな。${set.length}問いくぞ。まちがえたら解説をよく読むのじゃ。`]]);
    let ok = 0;
    for (const q of set) { const r = await ask(q, { title: `にがての練習：${it.item}`, mode: 'battle' }); if (r.correct) ok++; }
    await say([['ショウボウ老師', `${set.length}問中${ok}問正解じゃ。` + (ok === set.length ? 'よく覚えておる！' : 'まちがえた問題は、また戦いや宿屋の手紙で出てくるぞ。')]]);
  }
  async recordScreen() {
    const st = Learn.stats(); const hero = this.state.members.hero;
    await say([
      `【3つの成長指標】`,
      `冒険者レベル：Lv${hero.lv}（ゲームの進み具合。勝敗や合格とは関係ない）`,
      `学習熟練度：学んだ知識${st.learned}こ／安定${st.stable}こ／習得${st.mastered}こ`,
      (() => { const h = (Learn.d.mocks || []).slice(-1)[0]; return h ? `試験戦闘力：最新の模試 ${h.day} ` + Object.entries(h.by).map(([sj, x]) => `${sj}${Math.round(x.ok / x.n * 100)}%`).join('・') + (h.pass ? '（合格ライン）' : '（あと一歩）') : '試験戦闘力：模試は未受験（タイトル画面の「試験センター」で受けられます）'; })(),
      `学習時間：今日 ${fmtMin(Learn.d.time.byDay[studyDay()] || 0)}／今週 ${fmtMin(Learn.weekSeconds())}／累計 ${fmtMin(Learn.d.time.total)}`,
      `判断・解答 ${st.answers}回（正しい ${st.correct}回・${st.rate}%）／迷った ${st.unsure}回／ヒント ${st.hint}回`,
      `今日の復習：${st.due}こ${st.held ? `／保留の記録 ${st.held}件` : ''}`,
      'ロードマップの進み具合（このアプリの学習計画の目安50時間。公的な数字ではありません）：\n' + this.roadmapLines().join('\n'),
    ]);
  }
  async settings() {
    const v = await choose('せってい', [{ label: '音の設定', value: 's', note: `音楽${Sound.prefs.bgm ? 'オン' : 'オフ'}・効果音${Sound.prefs.se ? 'オン' : 'オフ'}` }, { label: '画質', value: 'g', note: { auto: '自動（重い端末では軽くする）', high: 'きれい', low: '軽い' }[Gfx.mode] + (Gfx.mode === 'auto' && Gfx.low ? '：いまは軽い' : '') }, { label: 'バックアップ（書き出し・読み込み）', value: 'b' }, { label: '版の情報', value: 'v' }, { label: 'タイトルにもどる', value: 't' }]);
    if (v === 's') { await this.soundSettings(); return this.settings(); }
    if (v === 'g') { const m = await choose('画質（選ぶとすぐ変わります）', [{ label: '自動', value: 'auto', note: '重い端末では自動で軽くする' }, { label: 'きれい', value: 'high', note: '影・草・細かい地面' }, { label: '軽い', value: 'low', note: '古い機種や電池を長持ちさせたいとき' }]); if (m) { Gfx.mode = m; if (this.field && this.field.load) this.field.load(this.field.mapId, this.field.x, this.field.y); toast('画質を変えました'); } return this.settings(); }
    if (v === 'b') return this.backupMenu();
    if (v === 'v') await say([`アプリ ${APP_VERSION}`, `問題データ ${this.dataVersion}`, '非公式の学習アプリです。試験の実施団体とは関係がなく、合格を保証するものではありません。法令は改正されることがあるので、最新の情報は公的な情報で確かめてください。', '個人情報は集めません。記録は端末の中だけに保存し、広告・アクセス解析・通信はありません。', `表示：${isNative() ? 'アプリ版' : isStandalone() ? 'ホーム画面版' : 'ブラウザ版'}`, `最終バックアップ：${Learn.d.lastBackup ? new Date(Learn.d.lastBackup).toLocaleString('ja-JP') : 'まだ'}`]);
    if (v === 't') { const ok = await choose('届出していない進み具合は失われます（学習記録は残ります）。', [{ label: 'タイトルにもどる', value: 1 }]); if (ok) return 'title'; }
  }
  async soundSettings() { // 音楽と効果音を別々にオン・オフ（設定は端末に保存）
    while (true) {
      const v = await choose('音の設定（マナーモード・消音のときは鳴らないことがあります）', [{ label: `音楽：${Sound.prefs.bgm ? 'オン' : 'オフ'}`, value: 'b', note: 'たたくと切りかえ' }, { label: `効果音：${Sound.prefs.se ? 'オン' : 'オフ'}`, value: 's', note: 'たたくと切りかえ' }]);
      if (!v) return;
      if (v === 'b') Sound.setBgm(!Sound.prefs.bgm);
      if (v === 's') { Sound.setSe(!Sound.prefs.se); Sound.se('ok'); }
    }
  }
  async backupMenu() {
    const v = await choose('バックアップ', [
      { label: '書き出す：ファイルで保存', value: 'file' }, { label: '書き出す：テキストをコピー', value: 'copy' },
      { label: '読み込む：ファイルを選ぶ', value: 'load' }, { label: '読み込む：テキストを貼り付け', value: 'paste' }]);
    if (!v) return;
    const game = store.get('game'); // 書き出すのは最後の届出の内容（現在地は保存しない）
    const text = JSON.stringify(Learn.exportObj(game));
    if (v === 'file' && isNative()) { // アプリ版：ファイルを作って「共有」から保存先を選ぶ
      const ok = await shareBackupFile(`otsu4rpg-backup-${studyDay()}.json`, text);
      if (ok) { Learn.markBackup(); return say(['バックアップのファイルを作りました。共有の画面で「ファイルに保存」やメールなど、保存先を選んでください。']); }
      return say('ファイルを作れませんでした。「テキストをコピー」を使ってください。');
    }
    if (v === 'file') {
      const a = el('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' })); a.download = `otsu4rpg-backup-${studyDay()}.json`; document.body.appendChild(a); a.click(); a.remove();
      Learn.markBackup(); return say(['バックアップのファイルを書き出しました。「ファイル」アプリなどに保存してください。', '（保存の画面が出なかった場合は、「テキストをコピー」を使ってください。ブラウザによってはファイル保存が使えません）']);
    }
    if (v === 'copy') {
      try { await navigator.clipboard.writeText(text); Learn.markBackup(); return say('バックアップをコピーしました。メモアプリなどに貼り付けて保存してください。'); }
      catch (e) { await prompt('コピーできませんでした。下の文字をすべて選んでコピーしてください。', { value: text, multiline: true, ok: '閉じる' }); Learn.markBackup(); return; }
    }
    let raw = null;
    if (v === 'paste') raw = await prompt('バックアップの文字を貼り付けてください', { multiline: true });
    if (v === 'load') raw = await new Promise(res => { // ファイル選びをやめたときも、止まらずに戻る
      const f = el('input'); f.type = 'file'; f.accept = '.json,application/json,text/plain'; let done = false;
      const fin = x => { if (!done) { done = true; removeEventListener('focus', onFocus); res(x); } };
      f.onchange = () => { if (!f.files[0]) return fin(null); const r = new FileReader(); r.onload = () => fin(r.result); r.onerror = () => fin(null); r.readAsText(f.files[0]); };
      f.addEventListener('cancel', () => fin(null));
      const onFocus = () => setTimeout(() => { if (!f.files || !f.files.length) fin(null); }, 1500);
      addEventListener('focus', onFocus); f.click();
    });
    if (v === 'load' && !raw) return say('ファイルの読み込みをやめました。');
    if (!raw) return;
    const p = Learn.parseImport(raw);
    if (!p.error && p.ok.game != null && !this.validGame(p.ok.game)) p.error = '冒険の記録（届出）の中身が壊れています。読み込めません。（今のデータは変わっていません）';
    if (p.error) return say(p.error);
    const ok = await choose('この内容で上書きしますか？\n' + p.summary, [{ label: '先に今のデータを書き出してから上書き', value: 'bk' }, { label: '上書きする', value: 'ow' }]);
    if (!ok) return;
    if (ok === 'bk') { const fn = `otsu4rpg-before-import-${studyDay()}.json`; if (isNative()) await shareBackupFile(fn, text); else { const a = el('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' })); a.download = fn; document.body.appendChild(a); a.click(); a.remove(); } }
    const held = Learn.applyImport(p.ok);
    await say([`読み込みました。${held ? `問題データにない記録 ${held}件は「保留」にしました。` : ''}`, 'タイトルにもどります。']);
    return 'reset';
  }

  // ---------- 操作 ----------
  bindControls() {
    const f = this.field;
    // 移動スティック：倒した向きにそのまま進む（アナログ）。指を離すまで歩き続ける
    const stick = $('#stick'), knob = $('#knob'); let pid = null;
    const move = e => {
      const r = stick.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      let dx = e.clientX - cx, dy = e.clientY - cy; const dist = Math.hypot(dx, dy), max = r.width / 2 - 30;
      if (dist > max) { dx = dx / dist * max; dy = dy / dist * max; }
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
      // 倒した方向へそのまま、倒した強さの速さで進む（真ん中のあそびは小さめ）
      if (dist < 10) { f.setVec(0, 0, 0); return; }
      f.setVec(dx / dist, dy / dist, .35 + .65 * Math.min(1, (Math.min(dist, max) - 10) / (max * .7)));
    };
    stick.addEventListener('pointerdown', e => { e.preventDefault(); pid = e.pointerId; try { stick.setPointerCapture(pid); } catch (er) {} stick.classList.add('on'); move(e); });
    stick.addEventListener('pointermove', e => { if (e.pointerId === pid) move(e); });
    const up = e => { if (e.pointerId !== pid) return; pid = null; stick.classList.remove('on'); knob.style.transform = ''; f.held = null; f.setVec(0, 0, 0); };
    stick.addEventListener('pointerup', up); stick.addEventListener('pointercancel', up);
    $('#btnA').addEventListener('click', () => f.action(true));
    // ボタン以外の場所をたたいても、まわりに話す相手や調べる物があれば「しらべる・はなす」と同じにする
    $('#pad').addEventListener('click', e => { if (e.target.closest('button,#stick')) return; f.action(true); });
    $('#btnM').addEventListener('click', () => this.menu());
    addEventListener('keydown', e => {
      const k = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' }[e.key];
      if (k && !$('#field-wrap').classList.contains('hide') && !this.ui.querySelector('.win,.battle')) { e.preventDefault(); f.step(k); }
      if ((e.key === 'Enter' || e.key === ' ') && !this.ui.querySelector('.win,.battle')) f.action();
    });
    $('#trial-close').addEventListener('click', () => $('#trial').classList.toggle('mini'));
  }
}

// オフライン対応と更新のお知らせ（claude.ai上の試作品ではService Workerが使えないので何もしない）
function setupSW() {
  if (!('serviceWorker' in navigator) || isNative()) return; // アプリ版は中にファイルを持っているので不要
  navigator.serviceWorker.register('sw.js').then(reg => {
    const show = w => { const b = document.getElementById('update'); b.classList.remove('hide');
      b.onclick = () => { if (document.querySelector('.battle')) { b.textContent = '戦闘が終わってから更新してください'; return; } w.postMessage('skipWaiting'); }; };
    if (reg.waiting && navigator.serviceWorker.controller) show(reg.waiting);
    reg.addEventListener('updatefound', () => { const w = reg.installing; w && w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) show(w); }); });
    let reloaded = false; navigator.serviceWorker.addEventListener('controllerchange', () => { if (!reloaded) { reloaded = true; location.reload(); } });
  }).catch(() => {});
}
try { setupSW(); } catch (e) {}

window.addEventListener('error', e => { if (!e.filename || e.message === 'Script error.') { console.warn('外部の(中身の見えない)エラーを無視', e.message); return; } const d = document.getElementById('err'); if (d) { d.textContent = 'エラー：' + e.message; d.classList.remove('hide'); } });
new Game().start().catch(e => { const d = document.getElementById('err'); d.textContent = '読み込みに失敗しました：' + e.message; d.classList.remove('hide'); });
