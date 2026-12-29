// フィールド・町を3Dで表示する（three.js）。2D版 Field と同じ使い方
import * as THREE from '../vendor/three.module.min.js';
import { drawCharacter, Assets, STYLE, characterDot, characterSoft } from './art.js';

const BLOCK = new Set(['T', '~', '#', 'R', 'W', 'X', 'P']);
// 作り込んだ見た目で描く地図（まずは始まりの村だけ。よければ広げる）
const HD_MAPS = { has: () => true }; // すべての地図を作り込んだ見た目で描く
// 決まった並びの乱数（地図ごとに毎回同じ模様になるように）
const rnd = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
function rrp(x, a, b, w, h, r) { x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); }
// 画質：'auto'（自動）・'high'（きれい）・'low'（軽い）。自動で重いと判断したら gfxAutoLow を覚えておく
const ls = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } };
export const Gfx = { get mode() { return ls('gfx') || 'auto'; }, set mode(v) { ls('gfx', v); if (v !== 'auto') ls('gfxAutoLow', '0'); }, get low() { const m = this.mode; return m === 'low' || (m === 'auto' && ls('gfxAutoLow') === '1'); } };
const canvasTex = (w, h, draw, rep) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; } return t; };
const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0], ul: [-1, -1], ur: [1, -1], dl: [-1, 1], dr: [1, 1] };
export function dir8(dx, dy) { const a = Math.atan2(dy, dx), k = ((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8; return ['right', 'dr', 'down', 'dl', 'left', 'ul', 'up', 'ur'][k]; }
const FACE = { ul: 'left', dl: 'left', ur: 'right', dr: 'right' };
const STEP_MS = 160; // 1マス歩く時間（12-30：200→160 で少し速く）

function charTexture(look, dir, fr = 0) {
  let c;
  if (STYLE.dot) c = characterDot(look, dir, 40, 60, fr);
  else if (STYLE.soft) c = characterSoft(look, dir, fr);
  else { c = document.createElement('canvas'); c.width = 256; c.height = 384; drawCharacter(c.getContext('2d'), 256, 384, look, dir, true, fr); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  if (STYLE.dot) { t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; } else t.anisotropy = 4;
  return t;
}
// 建物の名札：ぱっと見でわかるよう、短いキーワードだけを大きな文字で
function shortLabel(t) {
  { const f = String(t || '').replace(/[（(].*$/, ''); if (f && f.length <= 6) return f; }  // 6文字までは、そのまま全部（文字を小さくして収める）
  const M = [[/エレベーター/, 'EV'], [/医務室/, '医務室'], [/総務部工場窓口/, '総務'], [/総務/, '総務'], [/休憩|仮眠/, '休憩'], [/食堂/, '食堂'], [/売店/, '売店'], [/予防課|消防署/, '消防署'], [/宿屋|宿/, '宿屋'], [/道具/, '道具屋'], [/講習/, '講習所'], [/敷地/, '出口'], [/役場|役所/, '役場']];
  for (const [r, k] of M) if (r.test(t)) return k;
  return String(t || '').replace(/[（(].*$/, '').slice(0, 4);
}
function labelTexture(text, mode = '') { // mode：'next' 次の行き先（緑のわく・▶）／'lock' まだ行けない（灰色）
  text = (mode === 'next' ? '▶' : '') + shortLabel(text);
  const c = document.createElement('canvas'); c.width = 256; c.height = 96; const x = c.getContext('2d');
  const fl = /消防署/.test(text); x.fillStyle = fl ? 'rgba(170,20,20,.95)' : mode === 'lock' ? 'rgba(60,60,66,.8)' : mode === 'next' ? 'rgba(10,50,30,.92)' : 'rgba(10,10,30,.85)'; x.beginPath(); x.roundRect(4, 4, 248, 88, 18); x.fill(); x.strokeStyle = fl ? '#ffffff' : mode === 'lock' ? '#9a9aa2' : mode === 'next' ? '#6aff9a' : '#ffd76a'; x.lineWidth = 5; x.stroke();
  let fs = 64; x.font = `900 ${fs}px sans-serif`; while (x.measureText(text).width > 228 && fs > 30) { fs -= 4; x.font = `900 ${fs}px sans-serif`; }
  x.fillStyle = mode === 'lock' ? '#c4c4cc' : '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 128, 50);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export class Field3D {
  constructor(canvas, world, hooks) {
    this.cv = canvas; this.world = world; this.hooks = hooks;
    this.busy = false; this.dir = 'down'; this.held = null; this.anim = null; this.party = ['hero'];
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.lowPower = Gfx.low; this.renderer.setPixelRatio(this.lowPower ? 1 : Math.min(devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = !this.lowPower; this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace; this.renderer.toneMapping = THREE.ACESFilmicToneMapping; this.renderer.toneMappingExposure = 1.05;
    this.camera = new THREE.PerspectiveCamera(38, 1, .1, 200);
    this.texCache = {};
    this.resize(); addEventListener('resize', () => this.resize());
    const loop = () => { this.frame(); requestAnimationFrame(loop); }; requestAnimationFrame(loop);
    this.cam = null; this.lastT = performance.now(); this.slow = 0; this.frames = 0; this.perfChecked = false;
    this.bindSwipe();
  }
  resize() {
    const w = Math.min(this.cv.parentElement.clientWidth || 390, 480), h = Math.max(w, Math.min(Math.round(w * 1.35), (innerHeight || 844) - 250)); // 縦長のスマホでは地図を縦に広く（下の操作の場所を少しつめる）
    this.renderer.setSize(w, h); this.camera.aspect = w / h;
    if (!this.fov0) this.fov0 = this.camera.fov; this.camera.fov = 2 * Math.atan(Math.tan(this.fov0 * Math.PI / 360) * h / w) * 180 / Math.PI; // 縦に広げても、横に見える広さは変えない
    this.camera.updateProjectionMatrix();
  }
  tex(look, dir, fr = 0) { const k = look + ':' + dir + ':' + fr; return this.texCache[k] || (this.texCache[k] = charTexture(look, dir, fr)); }
  tile(x, y) { const r = this.map.tiles[y]; return r ? (r[x] || '#') : '#'; }
  npcAt(x, y) { return (this.map.npcs || []).find(n => n.x === x && n.y === y); }
  eventAt(x, y) { return (this.map.events || []).find(e => e.x === x && e.y === y); }
  canWalk(x, y) { return !BLOCK.has(this.tile(x, y)) && !this.npcAt(x, y); }

  // ---------- 地図を3Dで組み立てる ----------
  // 前の場面の形・絵を片づける（場所を移るたびにメモリが増えないように）。人物の絵（texCache）は使い回すので残す
  disposeScene() {
    const sc = this.scene; if (!sc) return; const keep = new Set(Object.values(this.texCache || {}));
    sc.traverse(o => { if (o.geometry) o.geometry.dispose(); const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : []; ms.forEach(m => { ['map', 'alphaMap'].forEach(k => { if (m[k] && !keep.has(m[k])) m[k].dispose(); }); m.dispose(); }); if (o.isInstancedMesh && o.dispose) o.dispose(); });
    this._stoneTex = null; this.waterTex = null; this.renderer.renderLists.dispose();
  }
  load(mapId, x, y) {
    this.disposeScene();
    this.mapId = mapId; this.map = this.world.maps[mapId]; this.x = x; this.y = y; this.prev = { x, y: y + 1 }; this.anim = null;
    const scene = this.scene = new THREE.Scene();
    const town = mapId !== 'field' && !this.map.encounter && mapId !== 'village' ? true : false;
    this.hd = HD_MAPS.has(mapId); this.isTown = town;
    this.lowPower = Gfx.low || (Gfx.mode === 'auto' && this.autoSlow); this.renderer.setPixelRatio(this.lowPower ? 1 : Math.min(devicePixelRatio || 1, 2)); this.renderer.shadowMap.enabled = !this.lowPower; // 作り込んだ見た目（地面の絵・丸い木・切妻屋根）で描く地図
    scene.background = new THREE.Color(0x9ccfff); scene.fog = new THREE.Fog(0x9ccfff, 24, 56);
    this.hemi = new THREE.HemisphereLight(0xdfefff, 0x5a7a3a, 1.1); scene.add(this.hemi);
    const sun = this.sun = new THREE.DirectionalLight(0xfff2d8, 2.2); sun.position.set(-6, 12, 6); sun.castShadow = !this.lowPower;
    sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, near: 1, far: 60 }); sun.shadow.bias = -0.0008;
    scene.add(sun); scene.add(sun.target);
    const H = this.map.tiles.length, W = this.map.tiles[0].length, M = 6; // 周りに余白（森・壁）
    const geoTile = new THREE.BoxGeometry(1, .2, 1);
    const mats = {
      grass: new THREE.MeshLambertMaterial({ color: 0xffffff }), road: new THREE.MeshLambertMaterial({ color: 0xd9c08a }), stone: new THREE.MeshLambertMaterial({ color: 0xb8b0a0 }),
      water: new THREE.MeshPhongMaterial({ color: 0x3a86d8, shininess: 90, transparent: true, opacity: .9 }), dark: new THREE.MeshLambertMaterial({ color: 0x3a3530 }),
    };
    const lists = { grass: [], road: [], stone: [], water: [], dark: [], floor: [] }, trees = [], walls = [], flowers = [], bridges = [];
    for (let j = -M; j < H + M; j++) for (let i = -M; i < W + M; i++) {
      const inside = i >= 0 && j >= 0 && i < W && j < H; let c = inside ? this.map.tiles[j][i] : (this.map.dungeon ? '#' : this.map.encounter || mapId === 'village' ? 'T' : '#');
      if (c === ',') lists.floor.push([i, j]); else if (c === '.' || c === 'F' || c === 'T') lists.grass.push([i, j]); else if (c === '=' || c === 'S' || c === 'D') lists[town || this.map.dungeon ? 'stone' : 'road'].push([i, j]);
      else if (c === '~') lists.water.push([i, j]); else if (c === 'B') { lists.water.push([i, j]); bridges.push([i, j]); } else if (c === 'X') lists.dark.push([i, j]); else lists[town ? 'stone' : 'grass'].push([i, j]);
      if (c === 'T') trees.push([i, j]); if (c === '#') walls.push([i, j]); if (c === 'F') flowers.push([i, j]);
    }
    const inst = (geo, mat, arr, f) => { const m = new THREE.InstancedMesh(geo, mat, arr.length); const d = new THREE.Object3D(); arr.forEach((p, k) => { f(d, p, k, m); d.updateMatrix(); m.setMatrixAt(k, d.matrix); }); m.receiveShadow = true; scene.add(m); return m; };
    const col = new THREE.Color();
    if (this.hd) { this.buildGround(W, H, M); this.water = null; this.buildWaterHD(lists.water); this.buildGrassTufts(lists.grass, trees, flowers); } else {
    inst(geoTile, mats.grass, lists.grass, (d, [i, j], k, m) => { d.position.set(i, -.1, j); col.setHSL(.29 + ((i * 7 + j * 13) % 5) * .006, .5, .38 + ((i * 3 + j * 5) % 4) * .02); m.setColorAt(k, col); });
    inst(geoTile, mats.road, lists.road, (d, [i, j]) => d.position.set(i, -.08, j));
    inst(geoTile, mats.stone, lists.stone, (d, [i, j], k, m) => { d.position.set(i, -.08, j); col.setHSL(.09, .12, .62 + ((i + j) % 2) * .05); m.setColorAt(k, col); });
    inst(geoTile, mats.stone, lists.floor, (d, [i, j], k, m) => { d.position.set(i, -.08, j); if (this.map.theme === 'castle') col.setHSL(.98, .45, .34 + ((i * 3 + j * 7) % 3) * .02); else if (this.map.theme === 'cave') col.setHSL(.04, .3, .3 + ((i * 3 + j * 7) % 3) * .03); else if (this.map.theme === 'lab') col.setHSL(.5, .12, .42 + ((i * 3 + j * 7) % 3) * .03); else col.setHSL(.09, this.map.theme === 'pass' ? .35 : .1, (this.map.theme === 'pass' ? .55 : .42) + ((i * 3 + j * 7) % 3) * .03); m.setColorAt(k, col); });
    this.water = inst(new THREE.BoxGeometry(1, .1, 1), mats.water, lists.water, (d, [i, j]) => d.position.set(i, -.25, j));
    inst(geoTile, mats.dark, lists.dark, (d, [i, j]) => d.position.set(i, -.06, j));
    }
    // 木
    if (this.hd) this.buildTreesHD(trees); else {
    const trunk = inst(new THREE.CylinderGeometry(.08, .12, .6, 8), new THREE.MeshLambertMaterial({ color: 0x6a4428 }), trees, (d, [i, j]) => d.position.set(i, .3, j)); trunk.castShadow = true;
    const leaf = inst(new THREE.IcosahedronGeometry(.48, 1), new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true }), trees, (d, [i, j], k, m) => { const s = .85 + ((i * 31 + j * 17) % 7) * .05; d.position.set(i + ((i * 13) % 3 - 1) * .06, .85 * s, j); d.scale.set(s, s * 1.1, s); col.setHSL(.3 + ((i + j) % 3) * .01, .55, .28 + ((i * 7 + j) % 4) * .03); m.setColorAt(k, col); }); leaf.castShadow = true;
    }
    // 石の壁
    const wh = this.map.dungeon ? 1.0 : .9; const wm = inst(new THREE.BoxGeometry(1, wh, 1), new THREE.MeshLambertMaterial({ color: this.map.dungeon ? 0xffffff : 0x9a96a0, map: this.hd ? this.stoneTex() : null }), walls, (d, [i, j], k, m) => { d.position.set(i, wh / 2, j); if (this.map.dungeon) { if (this.map.theme === 'pass') col.setHSL(.07, .28, .38 + ((i * 5 + j * 3) % 4) * .04); else if (this.map.theme === 'cave') col.setHSL(.02, .38, .3 + ((i * 5 + j * 3) % 4) * .04); else if (this.map.theme === 'lab') col.setHSL(.55, .18, .5 + ((i * 5 + j * 3) % 4) * .04); else col.setHSL(.07, .12, .52 + ((i * 5 + j * 3) % 4) * .04); m.setColorAt(k, col); } }); wm.castShadow = true;
    // 花
    inst(new THREE.SphereGeometry(.06, 6, 6), new THREE.MeshLambertMaterial({ color: 0xffffff }), flowers.flatMap(p => [0, 1, 2, 3].map(k => [p, k])), (d, [[i, j], k], n, m) => { d.position.set(i - .3 + k * .2, .06, j + ((k % 2) - .5) * .4); m.setColorAt(n, col.set([0xff7ab0, 0xffe066, 0xff6a5a, 0xffffff][k])); });
    // 橋
    bridges.forEach(([i, j]) => { const b = new THREE.Mesh(new THREE.BoxGeometry(1.02, .12, .9), new THREE.MeshLambertMaterial({ color: 0x9a6a3a })); b.position.set(i, -.02, j); b.receiveShadow = b.castShadow = true; scene.add(b); });
    // 建物（R=家の屋根、W=倉庫）をかたまりごとに作る
    this.buildBlocks('R', H, W); this.buildBlocks('W', H, W); this.buildProps(H, W);
    // 焼け跡
    lists.dark.forEach(([i, j], k) => { const p = new THREE.Mesh(new THREE.BoxGeometry(.5, .25 + (k % 3) * .1, .15), new THREE.MeshLambertMaterial({ color: 0x1e1a16 })); p.position.set(i + (k % 2 - .5) * .3, .15, j); p.rotation.y = k; p.castShadow = true; scene.add(p); });
    // 出口の状態：まだ行けない（need の場面を解決していない）／次の行き先（行ける出口のうち、いちばん新しく開いたもの）
    const cleared = id => !!(this.hooks.stageCleared && this.hooks.stageCleared(id)), order = Object.keys(this.world.stages || {});
    const exitMode = new Map(); { let best = null, bi = -1;
      (this.map.events || []).forEach(e => { if (e.type !== 'exit' || !e.need) return; if (!cleared(e.need)) { exitMode.set(e, 'lock'); return; } const i = order.indexOf(e.need); if (i > bi) { bi = i; best = e; } });
      if (best && !cleared(String(best.to).replace(/^t/, '') + '-boss')) exitMode.set(best, 'next'); }
    // 看板（施設名）
    (this.map.events || []).filter(e => e.type === 'building' || (e.type === 'exit' && e.label)).forEach(e => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: labelTexture(e.short || e.label, exitMode.get(e) || ''), depthTest: false })); s.scale.set(1.8, .68, 1); s.position.set(e.x, 2.3, e.y - .7); s.renderOrder = 10; scene.add(s); });
    // 宝箱・回復の泉・たいまつ
    this.chests = [];
    (this.map.events || []).forEach(e => {
      if (e.type === 'chest') { const g = new THREE.Group(); const box = new THREE.Mesh(new THREE.BoxGeometry(.6, .4, .42), new THREE.MeshLambertMaterial({ color: 0x9a5a2a })); box.position.y = .2; g.add(box);
        const lid = new THREE.Mesh(new THREE.BoxGeometry(.62, .14, .44), new THREE.MeshLambertMaterial({ color: 0xc8902a })); lid.position.y = .47; g.add(lid); box.castShadow = lid.castShadow = true;
        g.position.set(e.x, 0, e.y); scene.add(g); this.chests.push({ e, g, lid }); }
      if (e.type === 'spring') { const w = new THREE.Mesh(new THREE.CylinderGeometry(.42, .46, .12, 20), new THREE.MeshPhongMaterial({ color: 0x5ac8ff, emissive: 0x1a5a90, shininess: 90, transparent: true, opacity: .85 })); w.position.set(e.x, .03, e.y); scene.add(w);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(.46, .07, 6, 20), new THREE.MeshLambertMaterial({ color: 0x8a8490 })); ring.rotation.x = Math.PI / 2; ring.position.set(e.x, .06, e.y); scene.add(ring); }
    });
    // 出口の目印（光る輪と矢印）と、看板
    this.exitMarks = [];
    (this.map.events || []).forEach(e => {
      if (e.type === 'exit') {
        const g = new THREE.Group(); const md = exitMode.get(e) || '', col = md === 'lock' ? 0x8a8a92 : md === 'next' ? 0x5aff8a : 0xffe04a;
        const ring = new THREE.Mesh(new THREE.RingGeometry(.28, .42, 24), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .8, side: THREE.DoubleSide })); ring.rotation.x = -Math.PI / 2; ring.position.y = .03; g.add(ring);
        const ar = new THREE.Mesh(new THREE.ConeGeometry(.16, .34, 4), new THREE.MeshBasicMaterial({ color: md === 'lock' ? 0x8a8a92 : md === 'next' ? 0x3aef7a : 0xffd02a })); ar.visible = md !== 'lock'; ar.position.y = .9; ar.rotation.x = Math.PI; g.add(ar);
        g.position.set(e.x, 0, e.y); scene.add(g); this.exitMarks.push({ ring, ar });
      }
      if (e.type === 'sign') {
        const g = new THREE.Group(); const wood = new THREE.MeshLambertMaterial({ color: 0x8a5a2a });
        const post = new THREE.Mesh(new THREE.BoxGeometry(.12, 1.2, .12), wood); post.position.y = .6; g.add(post);
        const cv = document.createElement('canvas'); cv.width = 256; cv.height = 128; const c = cv.getContext('2d');
        c.fillStyle = '#e8c890'; c.fillRect(0, 0, 256, 128); c.strokeStyle = '#6a4020'; c.lineWidth = 10; c.strokeRect(5, 5, 246, 118);
        { const t = String(e.label || '看板').replace(/[（(].*$/, '').slice(0, 6); let fs = 70; c.font = `900 ${fs}px sans-serif`; while (c.measureText(t).width > 230 && fs > 34) { fs -= 4; c.font = `900 ${fs}px sans-serif`; } c.fillStyle = '#3a2410'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t, 128, 68); }
        const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
        const board = new THREE.Mesh(new THREE.BoxGeometry(1.6, .8, .08), [wood, wood, wood, wood, new THREE.MeshLambertMaterial({ map: tex }), wood]); board.position.y = 1.3; board.rotation.x = -.35; g.add(board);
        g.position.set(e.x, 0, e.y + .3); scene.add(g);
      }
    });
    if (this.map.dungeon && this.map.theme !== 'pass') (this.map.torches || []).forEach(([i, j]) => { const fl = new THREE.Mesh(new THREE.SphereGeometry(.09, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffb040 })); fl.position.set(i, 1.25, j + .5); scene.add(fl); const pl = new THREE.PointLight(0xff9a40, 1.6, 5, 1.5); pl.position.set(i, 1.3, j + .7); scene.add(pl); });
    this.openChests();
    // 事件の現場の目印
    this.marks = [];
    (this.map.events || []).filter(e => e.type === 'stage').forEach(e => {
      const g = new THREE.Group(); const gem = new THREE.Mesh(new THREE.OctahedronGeometry(.22), new THREE.MeshPhongMaterial({ color: 0xff3a2a, emissive: 0x801010, shininess: 80 }));
      gem.position.y = 1.1; g.add(gem); const ring = new THREE.Mesh(new THREE.RingGeometry(.3, .42, 24), new THREE.MeshBasicMaterial({ color: 0xff5a3a, transparent: true, opacity: .6, side: THREE.DoubleSide })); ring.rotation.x = -Math.PI / 2; ring.position.y = .02; g.add(ring);
      g.position.set(e.x, 0, e.y); scene.add(g); this.marks.push({ e, g, gem, ring });
    });
    // 人物（板に描いた絵を常にカメラへ向ける）
    const mkChar = look => this.mkChar(look);
    this.npcs = (this.map.npcs || []).map(n => { const g = mkChar(n.look); g.position.set(n.x, 0, n.y); return g; });
    this.heroObj = mkChar('hero'); this.mateObj = this.party[1] ? mkChar(this.party[1]) : null;
    const nm = document.getElementById('mapname'); if (nm) nm.textContent = this.map.name;
    this.placeParty(this.x, this.y, this.x, this.y + 1);
    this.px = x; this.py = y; this.vec = null; this.trail = [{ x, y: y + 1 }, { x, y }];
    // 💬：まだ話していない人・話が変わった人・用事のある建物の上に出す
    this.bubbles = [];
    (this.map.npcs || []).forEach((n, i) => { const b = this.mkBubble(); b.material.depthTest = true; this.npcs[i].add(b); b.position.set(0, 2.2, 0); this.bubbles.push({ b, kind: 'npc', d: n }); });
    (this.map.events || []).filter(e => e.type === 'building').forEach(e => { const b = this.mkBubble(); b.position.set(e.x + 1.25, 2.85, e.y - .7); scene.add(b); this.bubbles.push({ b, kind: 'building', d: e }); });
    this.bubbleT = 0;
    this.applyNight();
  }
  mkBubble() {
    if (!this._bubTex) { // 吹き出し（白い角丸に「…」）。絵文字の字形にたよらず自分で描く
      const c = document.createElement('canvas'); c.width = 128; c.height = 112; const x = c.getContext('2d');
      x.fillStyle = '#fff'; x.strokeStyle = '#2a2a40'; x.lineWidth = 6; x.beginPath(); x.roundRect(8, 8, 112, 72, 26); x.fill(); x.stroke();
      x.beginPath(); x.moveTo(40, 76); x.lineTo(30, 104); x.lineTo(62, 78); x.closePath(); x.fill(); x.stroke(); x.fillStyle = '#fff'; x.fillRect(36, 70, 30, 9);
      x.fillStyle = '#2a2a40'; [40, 64, 88].forEach(cx => { x.beginPath(); x.arc(cx, 44, 8, 0, 7); x.fill(); });
      this._bubTex = new THREE.CanvasTexture(c); this._bubTex.colorSpace = THREE.SRGBColorSpace;
    }
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: this._bubTex, depthTest: false, transparent: true })); sp.scale.set(.9, .79, 1); sp.renderOrder = 10; sp.visible = false; return sp;
  }
  updateBubbles(now) {
    if (now - (this.bubbleT || 0) < 300 || !this.bubbles) return; this.bubbleT = now;
    this.bubbles.forEach(o => { o.b.visible = !!(this.hooks.news && this.hooks.news(o.kind, o.d, this.mapId)); });
  }

  // ---------- アナログ移動：スティックを倒した方向へ、倒した強さの速さで進む ----------
  setVec(vx, vy, m) { if (!m || m <= 0) { this.vec = null; return; } this.vec = { x: vx, y: vy, m: Math.min(1, m) }; }
  solid(tx, ty) { return !this.canWalk(tx, ty); }
  hit(cx, cy, R = .3) { // 円（主人公）が通れないマスに重なるか。マスは整数座標を中心とした1×1
    for (let ty = Math.round(cy - R); ty <= Math.round(cy + R); ty++) for (let tx = Math.round(cx - R); tx <= Math.round(cx + R); tx++) {
      if (tx === this.x && ty === this.y) continue; // いま立っているマスは通れる（人と重なって立っているときなど）
      if (!this.solid(tx, ty)) continue;
      const nx = Math.max(tx - .5, Math.min(cx, tx + .5)), ny = Math.max(ty - .5, Math.min(cy, ty + .5));
      if ((cx - nx) ** 2 + (cy - ny) ** 2 < R * R - 1e-6) return true;
    }
    return false;
  }
  moveAnalog(dt) {
    const v = this.vec, sp = 5.8 * v.m * dt; let dx = v.x * sp, dy = v.y * sp;
    // 絵の向き：縦に近いときは上下の絵（横向きの絵になる角度をせまく）
    const face = Math.abs(v.y) >= Math.abs(v.x) * .7 ? (v.y < 0 ? 'up' : 'down') : (v.x < 0 ? 'left' : 'right'); if (face !== this.dir) { this.dir = face; this.setDirTex(); }
    // 万一、壁に重なってしまったときは、ぶつかり判定なしで抜け出させる
    if (this.hit(this.px, this.py)) { this.px += dx; this.py += dy; const tx = Math.round(this.px), ty = Math.round(this.py); if (tx !== this.x || ty !== this.y) { this.prev = { x: this.x, y: this.y }; this.x = tx; this.y = ty; } return true; }
    const ox = this.px, oy = this.py;
    // 通り道に合わせる補正：ほぼ縦（横）に進むときは、横（縦）のずれをマスの真ん中へ少しずつ寄せる
    const lane = 1.6 * dt;
    if (Math.abs(v.y) > .96) { const o = Math.round(this.px) - this.px; dx += Math.sign(o) * Math.min(Math.abs(o), lane * v.m); }
    if (Math.abs(v.x) > .96) { const o = Math.round(this.py) - this.py; dy += Math.sign(o) * Math.min(Math.abs(o), lane * v.m); }
    let moved = false;
    // 横方向
    if (dx) {
      if (!this.hit(this.px + dx, this.py)) { this.px += dx; moved = true; }
      else { // 角すべり：少し縦にずらせば通れるなら、縦にずらす（扉や細い道に吸い寄せる）
        const c = Math.round(this.py), o = c - this.py; if (Math.abs(o) > .02 && Math.abs(o) < .62 && !this.solid(Math.round(this.px + Math.sign(dx) * .8), c)) { const m = Math.sign(o) * Math.min(Math.abs(o), Math.abs(dx)); if (!this.hit(this.px, this.py + m)) { this.py += m; moved = true; } }
      }
    }
    if (dy) {
      if (!this.hit(this.px, this.py + dy)) { this.py += dy; moved = true; }
      else {
        const c = Math.round(this.px), o = c - this.px; if (Math.abs(o) > .02 && Math.abs(o) < .62 && !this.solid(c, Math.round(this.py + Math.sign(dy) * .8))) { const m = Math.sign(o) * Math.min(Math.abs(o), Math.abs(dy)); if (!this.hit(this.px + m, this.py)) { this.px += m; moved = true; } }
        else { // 扉の吸い寄せ：建物の前で縦に押したとき、となりのマスが扉なら、そちらへ寄せる
          const door = [-1, 1].map(k => this.eventAt(this.x + k, this.y)).find(e => e && e.type === 'building' && Math.abs(e.x - this.px) < 1.1);
          if (door) { const m = Math.sign(door.x - this.px) * Math.min(Math.abs(door.x - this.px), Math.abs(dy) * 1.2); if (!this.hit(this.px + m, this.py)) { this.px += m; moved = true; } }
        }
      }
    }
    this.encDist = (this.encDist || 0) + Math.hypot(this.px - ox, this.py - oy);
    const tx = Math.round(this.px), ty = Math.round(this.py);
    // 魔物の判定は、マスを移ったときで、前の判定から1マス近く歩いたときだけ（斜めで2回判定しないように）
    if (tx !== this.x || ty !== this.y) { this.prev = { x: this.x, y: this.y }; this.x = tx; this.y = ty; const enc = this.encDist >= .85; if (enc) this.encDist = 0; this.arrive(!enc); }
    return moved;
  }
  mkChar(look) {
    const g = new THREE.Group(); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.tex(look, 'down'), transparent: true, alphaTest: .1 })); const real = !STYLE.dot && !STYLE.soft && !!Assets.chars[look]; s.scale.set(real ? 1.15 : 1.0, real ? 1.75 : 1.5, 1); s.position.y = real ? .85 : .72; g.add(s); g.userData.y0 = s.position.y;
    const sh = new THREE.Mesh(new THREE.CircleGeometry(.28, 16), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: .28 })); sh.rotation.x = -Math.PI / 2; sh.position.y = .01; g.add(sh);
    g.userData = Object.assign(g.userData, { s, look }); this.scene.add(g); return g;
  }
  setParty(list) { this.party = list.slice(0, 2); if (this.scene && this.party[1] && !this.mateObj) { this.mateObj = this.mkChar(this.party[1]); this.placeParty(this.x, this.y, this.prev.x, this.prev.y); } }
  // ---------- 作り込んだ見た目（HD） ----------
  kindAt(i, j) { // 地面の種類：g=草 r=道 w=水 f=床
    const W = this.map.tiles[0].length, H = this.map.tiles.length;
    const c = i >= 0 && j >= 0 && i < W && j < H ? this.map.tiles[j][i] : 'T';
    if (c === '=' || c === 'S' || c === 'D') return 'r'; if (c === '~' || c === 'B') return 'w'; if (c === ',') return 'f'; if (c === 'X') return 'x'; return 'g';
  }
  buildGround(W, H, M) {
    const S = this.lowPower ? 22 : 40, cw = (W + 2 * M) * S, ch = (H + 2 * M) * S, R = rnd(W * 131 + H * 7);
    const tx = canvasTex(cw, ch, (x) => {
      const px = i => (i + M) * S + S / 2, py = j => (j + M) * S + S / 2;
      // 草：色むら → 細かい草の線
      const gp = { fire2: [58, 30, 34, '#8a8a4a'], fire3: [80, 30, 24, '#4a6a3a'], field4: [70, 32, 32, '#7a8a48'] }[this.mapId] || [92, 42, 30, '#5f9b3e'];
      x.fillStyle = gp[3]; x.fillRect(0, 0, cw, ch);
      for (let n = 0; n < (W + 2 * M) * (H + 2 * M) * 3; n++) { const r = 10 + R() * 30; x.fillStyle = `hsla(${gp[0] + R() * 22},${gp[1] + R() * 18}%,${gp[2] + R() * 16}%,.22)`; x.beginPath(); x.arc(R() * cw, R() * ch, r, 0, 7); x.fill(); }
      for (let n = 0; n < (W + 2 * M) * (H + 2 * M) * 26; n++) { const a = R() * cw, b = R() * ch; x.strokeStyle = `hsla(${gp[0] - 4 + R() * 30},${gp[1] + 3 + R() * 20}%,${R() < .5 ? gp[2] - 6 + R() * 10 : gp[2] + 16 + R() * 14}%,.55)`; x.lineWidth = 1 + R(); x.beginPath(); x.moveTo(a, b); x.lineTo(a + (R() - .5) * 3, b - 3 - R() * 5); x.stroke(); }
      // 木の下は少し暗く
      for (let j = -M; j < H + M; j++) for (let i = -M; i < W + M; i++) { const c = i >= 0 && j >= 0 && i < W && j < H ? this.map.tiles[j][i] : 'T'; if (c === 'T') { const g = x.createRadialGradient(px(i), py(j), 2, px(i), py(j), S * .75); g.addColorStop(0, 'rgba(20,50,10,.45)'); g.addColorStop(1, 'rgba(20,50,10,0)'); x.fillStyle = g; x.fillRect(px(i) - S, py(j) - S, S * 2, S * 2); } }
      // 道・水：やわらかいふちで、となり同士をつなぐ
      const blob = (kind, rad, color) => { x.fillStyle = color; x.strokeStyle = color; for (let j = -1; j <= H; j++) for (let i = -1; i <= W; i++) { if (this.kindAt(i, j) !== kind) continue; x.beginPath(); x.arc(px(i), py(j), S * rad, 0, 7); x.fill(); x.lineWidth = S * rad * 2; x.lineCap = 'round';
        [[1, 0], [0, 1], [1, 1], [1, -1]].forEach(([dx, dy]) => { if (this.kindAt(i + dx, j + dy) === kind && (!(dx && dy) || (this.kindAt(i + dx, j) === kind && this.kindAt(i, j + dy) === kind))) { x.beginPath(); x.moveTo(px(i), py(j)); x.lineTo(px(i + dx), py(j + dy)); x.stroke(); } }); } };
      const dun = this.map.dungeon && this.map.theme !== 'pass';
      if (this.isTown && !this.map.dungeon) { // 町：石畳
        blob('r', .62, 'rgba(80,70,60,.35)'); blob('r', .56, '#b9b0a0');
        for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (this.kindAt(i, j) === 'r') for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) { const l = 62 + R() * 16; x.fillStyle = `hsl(${30 + R() * 20},${8 + R() * 8}%,${l}%)`; x.strokeStyle = 'rgba(70,60,50,.55)'; x.lineWidth = 1.5; x.beginPath(); x.ellipse(px(i) - S / 3 + a * S / 3 + (R() - .5) * 2, py(j) - S / 3 + b * S / 3 + (R() - .5) * 2, S / 7.5, S / 8, R(), 0, 7); x.fill(); x.stroke(); }
      } else if (!dun) { blob('r', .62, 'rgba(120,92,50,.35)'); blob('r', .56, '#c9a467'); blob('r', .5, '#d3b177'); }
      if (this.map.dungeon) { // 床：テーマごとの石だたみ（峠は土の道）
        const fc = { castle: [2, 40, 30], cave: [25, 22, 30], lab: [190, 12, 46], pass: [36, 38, 58] }[this.map.theme] || [35, 8, 42];
        for (let j = -1; j <= H; j++) for (let i = -1; i <= W; i++) { const k = this.kindAt(i, j); if (k !== 'f' && k !== 'r') continue; const x0 = px(i) - S / 2, y0 = py(j) - S / 2;
          if (this.map.theme === 'pass') { x.fillStyle = `hsl(${fc[0]},${fc[1]}%,${fc[2] + (k === 'r' ? 6 : 0)}%)`; x.fillRect(x0, y0, S, S); for (let n = 0; n < 10; n++) { x.fillStyle = R() < .5 ? 'rgba(120,90,50,.45)' : 'rgba(240,220,180,.5)'; x.beginPath(); x.arc(x0 + R() * S, y0 + R() * S, 1.5 + R() * 3, 0, 7); x.fill(); } continue; }
          x.fillStyle = `hsl(${fc[0]},${fc[1]}%,${fc[2] - 12}%)`; x.fillRect(x0, y0, S, S);
          if (this.map.theme === 'castle' && k === 'r') { x.fillStyle = '#a02a2a'; x.fillRect(x0, y0, S, S); x.fillStyle = '#d8b040'; x.fillRect(x0 + 3, y0, 3, S); x.fillRect(x0 + S - 6, y0, 3, S); continue; }
          for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) { x.fillStyle = `hsl(${fc[0] + (R() - .5) * 8},${fc[1]}%,${fc[2] + (R() - .5) * 8 + (k === 'r' ? 6 : 0)}%)`; rrp(x, x0 + a * S / 2 + 1.5, y0 + b * S / 2 + 1.5, S / 2 - 3, S / 2 - 3, 3); x.fill(); x.fillStyle = 'rgba(255,255,255,.08)'; x.fillRect(x0 + a * S / 2 + 3, y0 + b * S / 2 + 3, S / 2 - 8, 3); }
          if (this.map.theme === 'cave' && R() < .3) { x.strokeStyle = 'rgba(20,10,5,.5)'; x.lineWidth = 1.2; x.beginPath(); x.moveTo(x0 + R() * S, y0 + R() * S); x.lineTo(x0 + R() * S, y0 + R() * S); x.stroke(); }
        }
      }
      if (!dun) for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (!this.isTown && this.kindAt(i, j) === 'r') for (let n = 0; n < 14; n++) { x.fillStyle = R() < .5 ? 'rgba(150,115,70,.55)' : 'rgba(235,215,170,.6)'; x.beginPath(); x.ellipse(px(i) + (R() - .5) * S, py(j) + (R() - .5) * S, 1.5 + R() * 3, 1 + R() * 2, R() * 3, 0, 7); x.fill(); }
      blob('x', .62, 'rgba(40,30,20,.5)'); blob('x', .52, '#3a2f26'); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (this.kindAt(i, j) === 'x') for (let n = 0; n < 10; n++) { x.fillStyle = R() < .5 ? 'rgba(20,15,10,.7)' : 'rgba(90,70,50,.5)'; x.beginPath(); x.arc(px(i) + (R() - .5) * S, py(j) + (R() - .5) * S, 2 + R() * 4, 0, 7); x.fill(); }
      blob('w', .66, '#d9c58c'); blob('w', .56, '#3f7f8c'); blob('w', .45, '#2e6676');
    });
    tx.generateMipmaps = true; tx.minFilter = THREE.LinearMipmapLinearFilter;
    const g = new THREE.Mesh(new THREE.PlaneGeometry(W + 2 * M, H + 2 * M), new THREE.MeshLambertMaterial({ map: tx }));
    g.rotation.x = -Math.PI / 2; g.position.set((W - 1) / 2, 0, (H - 1) / 2); g.receiveShadow = true; this.scene.add(g);
  }
  buildWaterHD(list) {
    if (!list.length) return;
    this.waterTex = canvasTex(128, 128, (x, w, h) => { x.fillStyle = '#ffffff'; x.fillRect(0, 0, w, h); x.strokeStyle = 'rgba(120,170,220,.55)'; x.lineWidth = 3; for (let k = 0; k < 6; k++) { x.beginPath(); for (let a = 0; a <= w; a += 8) x.lineTo(a, k * 22 + 8 + Math.sin(a / 14 + k) * 4); x.stroke(); } }, true);
    const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.04, 1.04), new THREE.MeshPhongMaterial({ color: 0x5aaee8, map: this.waterTex, shininess: 120, specular: 0xffffff, transparent: true, opacity: .72 }), list.length);
    const d = new THREE.Object3D(); list.forEach(([i, j], k) => { d.position.set(i, .03, j); d.rotation.x = -Math.PI / 2; d.updateMatrix(); m.setMatrixAt(k, d.matrix); }); m.receiveShadow = true; this.scene.add(m);
  }
  buildGrassTufts(grass, trees, flowers) {
    if (this.lowPower) return; // 軽い画質では草の房を省く
    const R = rnd(77), W = this.map.tiles[0].length, H = this.map.tiles.length, pts = [];
    grass.forEach(([i, j]) => { if (i < -1 || j < -1 || i > W || j > H) return; const c = this.tile(i, j); if (c !== '.' && c !== 'F') return; const n = 2 + Math.floor(R() * 3); for (let k = 0; k < n; k++) pts.push([i + (R() - .5) * .9, j + (R() - .5) * .9, R()]); });
    if (!pts.length) return;
    const geo = new THREE.ConeGeometry(.05, .26, 4); geo.translate(0, .13, 0);
    const m = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ color: 0xffffff }), pts.length * 3), d = new THREE.Object3D(), col = new THREE.Color(); let k = 0;
    pts.forEach(([x, z, r]) => { for (let b = 0; b < 3; b++) { d.position.set(x + (b - 1) * .05, 0, z + (b % 2) * .04); d.rotation.set((b - 1) * .35, r * 6, (b - 1) * .3); const s = .7 + r * .6; d.scale.set(s, s, s); d.updateMatrix(); m.setMatrixAt(k, d.matrix); col.setHSL(.24 + r * .07, .5, .32 + b * .05); m.setColorAt(k++, col); } });
    this.scene.add(m);
  }
  buildTreesHD(trees) {
    const R = rnd(5), trunkG = new THREE.CylinderGeometry(.07, .13, .7, 8); trunkG.translate(0, .35, 0);
    const trunk = new THREE.InstancedMesh(trunkG, new THREE.MeshLambertMaterial({ color: 0x6b4426 }), trees.length);
    const ball = new THREE.IcosahedronGeometry(.36, 2), leaf = new THREE.InstancedMesh(ball, new THREE.MeshLambertMaterial({ color: 0xffffff }), trees.length * 4);
    const d = new THREE.Object3D(), col = new THREE.Color(); let k = 0;
    trees.forEach(([i, j], t) => {
      const ox = (R() - .5) * .2, oz = (R() - .5) * .2, sc = .85 + R() * .35;
      d.position.set(i + ox, 0, j + oz); d.rotation.set(0, R() * 6, 0); d.scale.set(1, sc, 1); d.updateMatrix(); trunk.setMatrixAt(t, d.matrix);
      [[0, .95, 0, 1.15], [-.2, .78, .1, .9], [.2, .8, -.08, .9], [0, 1.22, .02, .75]].forEach(([a, y, b, s]) => {
        d.position.set(i + ox + a * sc, y * sc, j + oz + b * sc); d.rotation.set(R(), R(), R()); const q = s * sc * (.9 + R() * .2); d.scale.set(q, q * .92, q); d.updateMatrix(); leaf.setMatrixAt(k, d.matrix);
        col.setHSL(.27 + R() * .06, .48 + R() * .12, .26 + y * .1 + R() * .05); leaf.setColorAt(k++, col);
      });
    });
    trunk.castShadow = leaf.castShadow = true; leaf.receiveShadow = true; this.scene.add(trunk); this.scene.add(leaf);
  }
  stoneTex() { // 石の壁：白っぽい石積み（色は壁ごとの色をかける）
    if (this._stoneTex) return this._stoneTex;
    return this._stoneTex = canvasTex(128, 128, (x, w, h) => { const R = rnd(21); x.fillStyle = '#5a5650'; x.fillRect(0, 0, w, h);
      for (let r = 0; r < 4; r++) for (let c = -1; c < 3; c++) { const bx = c * 48 + (r % 2) * 24 + 2, by = r * 32 + 2; const l = 78 + R() * 18; x.fillStyle = `hsl(${30 + R() * 20},${6 + R() * 6}%,${l}%)`; rrp(x, bx, by, 44, 28, 5); x.fill(); x.fillStyle = 'rgba(255,255,255,.25)'; x.fillRect(bx + 4, by + 3, 30, 3); x.fillStyle = 'rgba(0,0,0,.12)'; x.fillRect(bx + 3, by + 22, 38, 4); } }, true);
  }
  wallTex(fire) {
    return canvasTex(256, 256, (x, w, h) => {
      const R = rnd(fire ? 9 : 3);
      x.fillStyle = fire ? '#c33a2c' : '#efe2c4'; x.fillRect(0, 0, w, h);
      for (let n = 0; n < 900; n++) { x.fillStyle = `rgba(${fire ? '90,20,10' : '120,100,70'},${R() * .08})`; x.fillRect(R() * w, R() * h, 2 + R() * 6, 2 + R() * 6); }
      if (fire) { x.strokeStyle = 'rgba(80,15,10,.35)'; x.lineWidth = 2; for (let y = 0; y < h; y += 16) { x.beginPath(); x.moveTo(0, y); x.lineTo(w, y); x.stroke(); for (let a = (y / 16 % 2) * 16; a < w; a += 32) { x.beginPath(); x.moveTo(a, y); x.lineTo(a, y + 16); x.stroke(); } } }
      else { x.fillStyle = '#7a5434'; x.fillRect(0, 0, w, 14); x.fillRect(0, 0, 12, h); x.fillRect(w - 12, 0, 12, h); }
      x.fillStyle = fire ? '#8a8a8a' : '#9a9488'; x.fillRect(0, h - 34, w, 34); x.strokeStyle = 'rgba(60,55,50,.5)'; x.lineWidth = 2; for (let a = 0; a < w; a += 22) { x.beginPath(); x.moveTo(a, h - 34); x.lineTo(a, h); x.stroke(); }
    }, true);
  }
  roofTex(color) {
    return canvasTex(256, 256, (x, w, h) => {
      x.fillStyle = color; x.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 26) { const g = x.createLinearGradient(0, y, 0, y + 26); g.addColorStop(0, 'rgba(255,255,255,.12)'); g.addColorStop(1, 'rgba(0,0,0,.28)'); x.fillStyle = g; x.fillRect(0, y, w, 26);
        x.strokeStyle = 'rgba(0,0,0,.3)'; x.lineWidth = 2; for (let a = (y / 26 % 2) * 16; a < w; a += 32) { x.beginPath(); x.moveTo(a, y); x.lineTo(a, y + 26); x.stroke(); } }
    }, true);
  }
  buildHouseHD(i, j, w, h, cx, cz, bev, fire) {
    const sc = this.scene, wallH = 1.25, top = wallH;
    const wt = this.wallTex(fire); wt.repeat.set(Math.max(1, w / 1.6), 1);
    const wt2 = this.wallTex(fire); wt2.repeat.set(Math.max(1, h / 1.6), 1);
    const plain = new THREE.MeshLambertMaterial({ color: fire ? 0xc33a2c : 0xefe2c4 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(w - .1, wallH, h - .1), [new THREE.MeshLambertMaterial({ map: wt2 }), new THREE.MeshLambertMaterial({ map: wt2 }), plain, plain, new THREE.MeshLambertMaterial({ map: wt }), new THREE.MeshLambertMaterial({ map: wt })]);
    body.position.set(cx, wallH / 2, cz); body.castShadow = body.receiveShadow = true; sc.add(body);
    // 切妻屋根：家の幅に合わせ、軒を少しだけ出す
    const color = fire ? '#5b6068' : bev && bev.id === 'inn' ? '#3d6fa8' : bev && bev.id === 'shop' ? '#3f8a4c' : '#b4472f';
    const hd = (h - .1) / 2 + .2, peak = .55 + h * .2, L = Math.hypot(hd, peak), ww = w + .2;
    const rt = this.roofTex(color); rt.repeat.set(ww / 1.2, L / 1.2);
    const rm = new THREE.MeshLambertMaterial({ map: rt, side: THREE.DoubleSide });
    [1, -1].forEach(sg => { const p = new THREE.Mesh(new THREE.PlaneGeometry(ww, L), rm); p.rotation.x = -sg * Math.atan2(hd, peak); p.position.set(cx, top + peak / 2, cz + sg * hd / 2); p.castShadow = true; p.receiveShadow = true; sc.add(p);
      const eave = new THREE.Mesh(new THREE.BoxGeometry(ww, .06, .08), new THREE.MeshLambertMaterial({ color: 0x4a3020 })); eave.position.set(cx, top + .01, cz + sg * hd); sc.add(eave); });
    const gable = new THREE.Shape([new THREE.Vector2(-(h - .1) / 2, 0), new THREE.Vector2((h - .1) / 2, 0), new THREE.Vector2(0, peak * (h - .1) / 2 / hd)]);
    [1, -1].forEach(sg => { const gm = new THREE.Mesh(new THREE.ShapeGeometry(gable), plain); gm.rotation.y = sg * Math.PI / 2; gm.position.set(cx + sg * (w - .1) / 2, top, cz); gm.castShadow = true; sc.add(gm); });
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(ww + .04, .08, .1), new THREE.MeshLambertMaterial({ color: 0x3a3030 })); ridge.position.set(cx, top + peak + .02, cz); sc.add(ridge);
    if (!fire && w >= 2) { const ch = new THREE.Mesh(new THREE.BoxGeometry(.2, .5, .2), new THREE.MeshLambertMaterial({ color: 0x8a6a5a })); ch.position.set(i + w - .7, top + peak * .7, cz - hd * .35); ch.castShadow = true; sc.add(ch); }
    // 窓（枠と十字の桟）
    if (!this._winTex) this._winTex = canvasTex(64, 64, (x) => { x.fillStyle = '#f4efe4'; x.fillRect(0, 0, 64, 64); x.fillStyle = '#5c8fb8'; x.fillRect(7, 7, 50, 50); x.fillStyle = 'rgba(255,255,255,.35)'; x.fillRect(9, 9, 18, 12); x.fillStyle = '#f4efe4'; x.fillRect(30, 7, 4, 50); x.fillRect(7, 30, 50, 4); });
    for (let a = 0; a < w; a++) { if (this.tile(i + a, j + h) === 'D') continue; const win = new THREE.Mesh(new THREE.PlaneGeometry(.36, .36), new THREE.MeshLambertMaterial({ map: this._winTex, emissive: 0x000000 })); win.position.set(i + a, .78, cz + (h - .1) / 2 + .006); sc.add(win); (this.windows = this.windows || []).push(win);
      const box = new THREE.Mesh(new THREE.BoxGeometry(.42, .06, .1), new THREE.MeshLambertMaterial({ color: 0x6a4428 })); box.position.set(i + a, .57, cz + (h - .1) / 2 + .05); sc.add(box); }
    // 扉（枠つき）と、石の段
    for (let a = 0; a < w; a++) if (this.tile(i + a, j + h) === 'D') {
      const fz = cz + (h - .1) / 2;
      const frame = new THREE.Mesh(new THREE.BoxGeometry(fire ? .74 : .56, fire ? .9 : .86, .05), new THREE.MeshLambertMaterial({ color: fire ? 0xdddddd : 0x4a3020 })); frame.position.set(i + a, fire ? .45 : .43, fz + .02); sc.add(frame);
      const door = new THREE.Mesh(new THREE.BoxGeometry(fire ? .64 : .44, fire ? .82 : .76, .06), new THREE.MeshLambertMaterial({ color: fire ? 0xf4f4f4 : 0x7a4a26 })); door.position.set(i + a, fire ? .41 : .38, fz + .04); sc.add(door);
      const step = new THREE.Mesh(new THREE.BoxGeometry(.7, .08, .3), new THREE.MeshLambertMaterial({ color: 0xa8a29a })); step.position.set(i + a, .04, fz + .18); step.receiveShadow = true; sc.add(step);
    }
    if (fire) {
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(.14, 14, 10), new THREE.MeshBasicMaterial({ color: 0xff2a20 })); lamp.position.set(cx, top + peak + .18, cz); sc.add(lamp);
      const tower = new THREE.Mesh(new THREE.BoxGeometry(.3, 1.3, .3), new THREE.MeshLambertMaterial({ color: 0xdedede })); tower.position.set(i + w - .45, top + .45, cz - (h - .1) / 2 + .2); tower.castShadow = true; sc.add(tower);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(.28, .3, 4), new THREE.MeshLambertMaterial({ color: 0x5b6068 })); cap.position.set(i + w - .45, top + 1.25, cz - (h - .1) / 2 + .2); cap.rotation.y = Math.PI / 4; sc.add(cap);
    }
  }
  buildBlocks(ch, H, W) {
    const seen = new Set();
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      if (this.map.tiles[j][i] !== ch || seen.has(i + ',' + j)) continue;
      let w = 0; while (this.map.tiles[j][i + w] === ch) w++; let h = 0; while (this.map.tiles[j + h] && this.map.tiles[j + h][i] === ch) h++;
      for (let b = 0; b < h; b++) for (let a = 0; a < w; a++) seen.add((i + a) + ',' + (j + b));
      const cx = i + (w - 1) / 2, cz = j + (h - 1) / 2 + .1, house = ch === 'R';
      // 建物の種類（扉の前のイベント）で見た目を変える：消防署は赤い壁・灰色の屋根・赤色灯・白い車庫の扉
      const bev = house ? (this.map.events || []).find(e => e.type === 'building' && e.y === j + h && e.x >= i && e.x < i + w) : null;
      const fire = bev && (bev.id === 'office' || bev.id === 'firehouse');
      if (house && this.hd) { this.buildHouseHD(i, j, w, h, cx, cz, bev, fire); continue; }
      const body = new THREE.Mesh(new THREE.BoxGeometry(w - .1, house ? 1.3 : 1.1, h - .1), new THREE.MeshLambertMaterial({ color: fire ? 0xc8322a : house ? 0xf0e2c4 : 0x9a7048 }));
      body.position.set(cx, house ? .65 : .55, cz); body.castShadow = body.receiveShadow = true; this.scene.add(body);
      if (house) {
        const roofG = new THREE.CylinderGeometry(.01, (h + .3) * .62, w + .3, 4, 1); roofG.rotateZ(Math.PI / 2); roofG.rotateX(Math.PI / 4);
        const roof = new THREE.Mesh(roofG, new THREE.MeshLambertMaterial({ color: fire ? 0x55585e : 0xb8432c, flatShading: true })); roof.scale.set(1, .75, 1); roof.position.set(cx, 1.62, cz); roof.castShadow = true; this.scene.add(roof);
        if (fire) {
          const band = new THREE.Mesh(new THREE.BoxGeometry(w - .06, .14, h - .06), new THREE.MeshLambertMaterial({ color: 0xffffff })); band.position.set(cx, 1.12, cz); this.scene.add(band);
          const lamp = new THREE.Mesh(new THREE.SphereGeometry(.16, 12, 8), new THREE.MeshBasicMaterial({ color: 0xff2020 })); lamp.position.set(cx, 2.12, cz); this.scene.add(lamp);
          const tower = new THREE.Mesh(new THREE.BoxGeometry(.34, 1.1, .34), new THREE.MeshLambertMaterial({ color: 0xd8d8d8 })); tower.position.set(i + w - .5, 1.9, cz - (h - .1) / 2 + .2); tower.castShadow = true; this.scene.add(tower);
        }
        for (let a = 0; a < w; a++) { const win = new THREE.Mesh(new THREE.PlaneGeometry(.32, .28), new THREE.MeshLambertMaterial({ color: 0x6aa0d0, emissive: 0x000000 })); win.position.set(i + a, .85, cz + (h - .1) / 2 + .005); this.scene.add(win); (this.windows = this.windows || []).push(win); }
        // 扉（建物のすぐ下のD）
        for (let a = 0; a < w; a++) if (this.tile(i + a, j + h) === 'D') { const door = new THREE.Mesh(new THREE.BoxGeometry(fire ? .62 : .42, fire ? .8 : .7, .06), new THREE.MeshLambertMaterial({ color: fire ? 0xf2f2f2 : 0x5a3418 })); door.position.set(i + a, .35, cz + (h - .1) / 2 + .03); this.scene.add(door); }
      } else {
        if (this.hd) { // 屋台：しま模様の日よけ
          const hue = ((i * 7 + j * 3) % 3), cols = [['#d86a5a', '#f6efe0'], ['#5a8ac0', '#f6efe0'], ['#6aa86a', '#f6efe0']][hue];
          const at = canvasTex(128, 64, (x, W2, H2) => { for (let k = 0; k < 8; k++) { x.fillStyle = cols[k % 2]; x.fillRect(k * 16, 0, 16, H2); } x.fillStyle = 'rgba(0,0,0,.15)'; x.fillRect(0, H2 - 8, W2, 8); }, true); at.repeat.set(Math.max(1, w), 1);
          const aw = new THREE.Mesh(new THREE.BoxGeometry(w + .2, .04, h * .55 + .2), new THREE.MeshLambertMaterial({ map: at }));
          aw.position.set(cx, 1.1, cz + h * .3); aw.rotation.x = .35; aw.castShadow = true; this.scene.add(aw);
          [-1, 1].forEach(sg => [-1, 1].forEach(sz => { const post = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, 1.1, 6), new THREE.MeshLambertMaterial({ color: 0x5a3a22 })); post.position.set(cx + sg * (w / 2 + .02), .55, cz + sz * (h / 2 - .05)); this.scene.add(post); }));
          body.scale.y = .75; body.position.y = .41; body.material.color.set(0xa8774a);
        } else {
        const top = new THREE.Mesh(new THREE.BoxGeometry(w + .1, .12, h + .1), new THREE.MeshLambertMaterial({ color: 0x6a4a2e })); top.position.set(cx, 1.15, cz); top.castShadow = true; this.scene.add(top);
        }
        for (let a = 0; a < w; a++) { const bar = new THREE.Mesh(new THREE.CylinderGeometry(.18, .18, .45, 12), new THREE.MeshLambertMaterial({ color: 0x8a5a2a })); bar.position.set(i + a, .22, cz + h / 2 + .15); bar.castShadow = true; this.scene.add(bar); }
      }
    }
  }
  // 町の飾り（P）：町の名前にちなんだ小物。map.deco の "x,y": "種類:色"
  buildProps(H, W) {
    const D = this.map.deco || {}, sc = this.scene, L = c => new THREE.MeshLambertMaterial({ color: c }), E = c => new THREE.MeshBasicMaterial({ color: c });
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      if (this.map.tiles[j][i] !== 'P') continue;
      const grp = new THREE.Group(); grp.position.set(i, 0, j); grp.scale.setScalar(1.25); sc.add(grp);
      const add = (g, m, x, y, z, f) => { const o = new THREE.Mesh(g, m); o.position.set(x - i, y, z - j); o.castShadow = true; o.receiveShadow = true; if (f) f(o); grp.add(o); return o; };
      const [k, c0] = (D[i + ',' + j] || 'crate').split(':'), c = c0 || '#8a5a2a', r = ((i * 7 + j * 13) % 10) / 10;
      if (k === 'drum') { [[-.18, -.12], [.2, .05], [-.02, .22]].forEach(([a, b], n) => { add(new THREE.CylinderGeometry(.2, .2, .55, 14), L(n === 2 ? '#7a7a80' : c), i + a, .28, j + b); add(new THREE.TorusGeometry(.2, .02, 6, 16), L('#3a3a3a'), i + a, .4, j + b, o => o.rotation.x = Math.PI / 2); }); }
      else if (k === 'barrel') { [[-.15, 0], [.18, .1]].forEach(([a, b]) => { add(new THREE.CylinderGeometry(.24, .24, .6, 14), L('#a8743a'), i + a, .3, j + b); [.12, .48].forEach(y => add(new THREE.TorusGeometry(.245, .025, 6, 16), L('#4a3a2a'), i + a, y, j + b, o => o.rotation.x = Math.PI / 2)); }); add(new THREE.CylinderGeometry(.2, .2, .02, 14), L('#f0e8d0'), i - .15, .61, j); }
      else if (k === 'lamp') { add(new THREE.CylinderGeometry(.04, .05, 1.3, 8), L('#5a5a66'), i, .65, j); add(new THREE.SphereGeometry(.2, 14, 10), E(c), i, 1.4, j); add(new THREE.CylinderGeometry(.06, .1, .06, 8), L('#6a6a72'), i, 1.62, j); }
      else if (k === 'banner') { add(new THREE.CylinderGeometry(.035, .035, 1.6, 8), L('#6a4a2a'), i - .2, .8, j); add(new THREE.BoxGeometry(.5, .7, .03), L(c), i + .06, 1.18, j, o => o.rotation.y = .3); }
      else if (k === 'hydrant') { add(new THREE.CylinderGeometry(.13, .16, .5, 12), L('#d8302a'), i, .25, j); add(new THREE.SphereGeometry(.14, 12, 8), L('#d8302a'), i, .52, j); [-1, 1].forEach(sg => add(new THREE.CylinderGeometry(.05, .05, .14, 8), L('#e8e8e8'), i + sg * .15, .34, j, o => o.rotation.z = Math.PI / 2)); }
      else if (k === 'ext') { add(new THREE.BoxGeometry(.5, .7, .25), L('#c8302a'), i, .35, j - .1); [-.1, .1].forEach(a => add(new THREE.CylinderGeometry(.08, .08, .38, 12), L('#e84a3a'), i + a, .3, j + .1)); }
      else if (k === 'brazier') { add(new THREE.CylinderGeometry(.08, .12, .5, 8), L('#4a4a50'), i, .25, j); add(new THREE.CylinderGeometry(.28, .16, .2, 12), L('#5a5a60'), i, .58, j); add(new THREE.ConeGeometry(.2, .45, 8), E('#ffa030'), i, .88, j); add(new THREE.ConeGeometry(.11, .3, 8), E('#fff0a0'), i, .85, j); }
      else if (k === 'tank') { add(new THREE.CylinderGeometry(.36, .36, .8, 16), L(c), i, .4, j); add(new THREE.SphereGeometry(.36, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), L(c), i, .8, j); add(new THREE.TorusGeometry(.365, .02, 6, 20), L('#8a929a'), i, .45, j, o => o.rotation.x = Math.PI / 2); }
      else if (k === 'pump') { add(new THREE.BoxGeometry(.4, .9, .3), L('#f0f0f4'), i, .45, j); add(new THREE.BoxGeometry(.42, .2, .32), L('#d8433a'), i, .85, j); add(new THREE.BoxGeometry(.26, .16, .02), E('#2a3a4a'), i, .62, j + .16); add(new THREE.CylinderGeometry(.03, .03, .5, 6), L('#2a2a2a'), i + .26, .45, j + .05); }
      else if (k === 'board') { [-1, 1].forEach(sg => add(new THREE.CylinderGeometry(.04, .04, 1.1, 6), L('#6a4a2a'), i + sg * .32, .55, j)); add(new THREE.BoxGeometry(.8, .55, .05), L('#8a6a3a'), i, .78, j); [[-.18, .82], [.15, .72]].forEach(([a, y]) => add(new THREE.BoxGeometry(.26, .2, .01), L('#f6f0e0'), i + a, y, j + .03)); }
      else if (k === 'stamp') { add(new THREE.CylinderGeometry(.3, .3, .18, 16), L('#d8433a'), i, .09, j); add(new THREE.CylinderGeometry(.12, .16, .45, 12), L('#a8743a'), i, .4, j); add(new THREE.SphereGeometry(.17, 12, 10), L('#a8743a'), i, .7, j); }
      else if (k === 'gear') { add(new THREE.CylinderGeometry(.38, .38, .14, 12), L('#8a929a'), i, .45, j, o => o.rotation.x = Math.PI / 2); for (let n = 0; n < 8; n++) { const a = n / 8 * Math.PI * 2; add(new THREE.BoxGeometry(.12, .12, .14), L('#8a929a'), i + Math.cos(a) * .42, .45 + Math.sin(a) * .42, j); } add(new THREE.CylinderGeometry(.1, .1, .16, 10), L('#4a4a50'), i, .45, j, o => o.rotation.x = Math.PI / 2); add(new THREE.BoxGeometry(.2, .1, .2), L('#4a4a50'), i, .05, j); }
      else if (k === 'plant') { add(new THREE.BoxGeometry(.6, .25, .4), L('#8a5a2a'), i, .12, j); [-.18, 0, .18].forEach((a, n) => { add(new THREE.CylinderGeometry(.02, .02, .6, 5), L('#3a7a2a'), i + a, .5, j); add(new THREE.SphereGeometry(.1, 10, 8), L(['#f2c830', '#f08a3a', '#f2c830'][n]), i + a, .82, j); }); }
      else if (k === 'rock') { add(new THREE.DodecahedronGeometry(.38, 0), L('#c8b040'), i - .05, .26, j, o => o.rotation.set(r, r * 3, 0)); add(new THREE.DodecahedronGeometry(.22, 0), L('#a89040'), i + .28, .15, j + .2); }
      else if (k === 'cart') { add(new THREE.BoxGeometry(.7, .32, .45), L('#6a5a4a'), i, .4, j); add(new THREE.BoxGeometry(.6, .1, .36), L('#e8d040'), i, .6, j); [-1, 1].forEach(a => [-1, 1].forEach(b => add(new THREE.CylinderGeometry(.11, .11, .05, 12), L('#2a2a2a'), i + a * .24, .14, j + b * .24, o => o.rotation.x = Math.PI / 2))); }
      else if (k === 'reed') { for (let n = 0; n < 7; n++) { const a = (n * .37) % 1 - .5, b = (n * .61) % 1 - .5; add(new THREE.CylinderGeometry(.02, .03, .8 + (n % 3) * .15, 5), L('#5a8a3a'), i + a * .7, .45, j + b * .7, o => o.rotation.z = a * .3); add(new THREE.CylinderGeometry(.04, .04, .16, 6), L('#7a4a2a'), i + a * .7, .9 + (n % 3) * .07, j + b * .7); } add(new THREE.CircleGeometry(.4, 16), L('#3a6a6a'), i, .02, j, o => o.rotation.x = -Math.PI / 2); }
      else { [[0, .2, 0, .5], [.12, .55, .05, .35]].forEach(([a, y, b, z]) => { add(new THREE.BoxGeometry(z, z, z), L('#b08850'), i + a, y, j + b); add(new THREE.BoxGeometry(z + .01, .04, z + .01), L('#6a4a2a'), i + a, y, j + b); }); }
    }
  }
  openChests() { (this.chests || []).forEach(c => { const o = this.hooks.chestOpen && this.hooks.chestOpen(c.e.id); c.lid.rotation.x = o ? -1.1 : 0; c.lid.position.z = o ? -.2 : 0; c.lid.position.y = o ? .6 : .47; }); }
  applyNight() {
    const night = this.hooks.isNight && this.hooks.isNight(); this.night = night;
    if (this.map.dungeon && this.map.theme !== 'pass') { this.hemi.intensity = .8; this.sun.intensity = 1.3; this.sun.color.set(0xd8d0ff); this.scene.background.set(0x14121a); this.scene.fog.color.set(0x14121a); this.scene.fog.near = 20; this.scene.fog.far = 38; return; }
    this.hemi.intensity = night ? .7 : 1.1; this.sun.intensity = night ? .6 : 2.2; // 夜も地図が見えるくらいの明るさに（12-30） this.sun.color.set(night ? 0x8aa0ff : 0xfff2d8);
    this.scene.background.set(night ? 0x0c1430 : 0x9ccfff); this.scene.fog.color.set(night ? 0x0c1430 : 0x9ccfff);
    if (this.hd && !night) { // 昼：少し暖かい光と、遠くがかすむ空気
      this.hemi.color.set(0xd8ecff); this.hemi.groundColor.set(0x6a7a48); this.hemi.intensity = 1.0; this.sun.intensity = 2.5; this.sun.color.set(0xffe6c2);
      this.scene.background.set(0xb4dcff); this.scene.fog.color.set(0xc6e2f6); this.scene.fog.near = 16; this.scene.fog.far = 44;
    }
    (this.windows || []).forEach(w => w.material.emissive.set(night ? 0xffb04a : 0x000000));
  }
  placeParty(hx, hy, mx, my) { this.heroObj.position.set(hx, 0, hy); if (this.mateObj) this.mateObj.position.set(mx, 0, my); }

  // ---------- 移動 ----------
  step(d) {
    if (this.busy || this.anim || !this.map) return;
    this.dir = FACE[d] || d; const [dx, dy] = DIRS[d]; const nx = this.x + dx, ny = this.y + dy;
    this.setDirTex();
    if (!this.canWalk(nx, ny)) { // 斜めで進めないときは、進める方の縦横に歩く
      if (dx && dy) { if (this.canWalk(this.x + dx, this.y)) return this.step(dx < 0 ? 'left' : 'right'); if (this.canWalk(this.x, this.y + dy)) return this.step(dy < 0 ? 'up' : 'down'); }
      return;
    }
    if (dx && dy && (!this.canWalk(this.x + dx, this.y) || !this.canWalk(this.x, this.y + dy))) { // 角はすり抜けない。通れる方の縦横に歩く
      if (this.canWalk(this.x + dx, this.y)) return this.step(dx < 0 ? 'left' : 'right'); if (this.canWalk(this.x, this.y + dy)) return this.step(dy < 0 ? 'up' : 'down'); return;
    }
    this.anim = { fx: this.x, fy: this.y, px: this.prev.x, py: this.prev.y, t0: performance.now() };
    this.prev = { x: this.x, y: this.y }; this.x = nx; this.y = ny;
  }
  setDirTex() { this.setWalkFrame(this.walkFrame || 0, true); }
  setWalkFrame(fr, force) {
    if (!force && fr === this.walkFrame && this.lastDir === this.dir) return; this.walkFrame = fr; this.lastDir = this.dir;
    const d = this.dir;
    const set = (obj, look, f) => { if (!obj) return; const m = obj.userData.s.material; const tx = this.tex(look, d, f); if (m.map !== tx) { m.map = tx; m.needsUpdate = true; } };
    set(this.heroObj, 'hero', fr); set(this.mateObj, this.party[1], fr ? 3 - fr : 0);
  }
  // 重い端末では影と画質を自動で下げる（最初の2秒ほどの速さで判断）
  perf(dt) {
    if (this.perfChecked) return; this.frames++; if (this.frames > 30 && dt > .028) this.slow++; // 読み込み直後の30コマは数えない
    if (this.frames >= 120) { this.perfChecked = true; if (this.slow > 35) { if (Gfx.mode !== 'auto') return; ls('gfxAutoLow', '1'); this.autoSlow = true; this.renderer.setPixelRatio(1); this.renderer.shadowMap.enabled = false; if (this.sun) this.sun.castShadow = false; this.lowPower = true; } }
  }
  async arrive(noEnc = false) {
    const ev = this.eventAt(this.x, this.y);
    if (ev && (ev.type !== 'stage' || this.hooks.stageVisible(ev.id))) { this.held = null; this.vec = null; this.busy = true; await this.hooks.onEvent(ev); this.busy = false; return; }
    if (this.map.encounter && !noEnc) {
      const c = this.tile(this.x, this.y); let rate = c === '.' ? 1 / 20 : c === ',' ? 1 / 16 : c === '=' ? 1 / 60 : 0; if (this.encGrace > 0) { this.encGrace--; rate = 0; } // 戦いのあと6歩は出ない（テストプレイの指摘：野良が多い）
      if (Math.random() < rate) { this.held = null; this.vec = null; this.busy = true; await this.hooks.onEncounter(); this.encGrace = 6; this.busy = false; return; }
    }
    if (this.held && !this.busy) this.step(this.held); // 押している間は止まらずに歩き続ける
  }
  // 画面を指でなぞった方向に歩く（なぞらずに軽くたたくと「しらべる」）
  bindSwipe() {
    const cv = this.cv; let sx = 0, sy = 0, moved = false, id = null;
    cv.style.touchAction = 'none';
    cv.addEventListener('pointerdown', e => { id = e.pointerId; sx = e.clientX; sy = e.clientY; moved = false; try { cv.setPointerCapture(id); } catch (er) {} });
    cv.addEventListener('pointermove', e => {
      if (e.pointerId !== id) return; const dx = e.clientX - sx, dy = e.clientY - sy; if (Math.hypot(dx, dy) < 18) return;
      moved = true; const L = Math.hypot(dx, dy); this.setVec(dx / L, dy / L, Math.min(1, (L - 10) / 50));
    });
    const end = e => { if (e.pointerId !== id) return; id = null; this.held = null; this.vec = null; if (!moved) this.action(true); };
    cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
  }
  // 目の前の相手や建物を調べる。nearby のときは、まわり8マスにいる相手にも向きを変えて話しかける
  target(dx, dy) { const n = this.npcAt(this.x + dx, this.y + dy); if (n) return { n }; const ev = this.eventAt(this.x + dx, this.y + dy); return ev && ev.type === 'building' ? { ev } : null; }
  focusKind() { // 「しらべる／はなす」ボタンで今できること（action と同じ探し方）：'talk' 人と話せる・'look' 建物などを調べられる・'' 何もない
    if (this.busy || this.anim) return this._focus || '';
    let t = this.target(...DIRS[this.dir]);
    if (!t) for (const d of ['up', 'down', 'left', 'right', 'ul', 'ur', 'dl', 'dr']) { t = this.target(...DIRS[d]); if (t) break; }
    return !t ? '' : t.n ? 'talk' : 'look';
  }
  async action(nearby = false) {
    if (this.busy || this.anim) return false;
    let [dx, dy] = DIRS[this.dir], t = this.target(dx, dy);
    if (!t && nearby) for (const d of ['up', 'down', 'left', 'right', 'ul', 'ur', 'dl', 'dr']) { const [ax, ay] = DIRS[d]; t = this.target(ax, ay); if (t) { this.dir = FACE[d] || d; if (this.setDirTex) this.setDirTex(); break; } }
    if (!t) return false;
    this.busy = true; this.held = null; this.vec = null;
    if (t.n) await this.hooks.onTalk(t.n); else await this.hooks.onEvent(t.ev);
    this.busy = false; return true;
  }


  // ---------- 描画 ----------
  frame() {
    if (!this.scene) return;
    const now = performance.now(), t = now / 1000, dt = Math.min(.05, (now - this.lastT) / 1000); this.lastT = now;
    this.perf(dt);
    if (this.anim && now - this.anim.t0 >= STEP_MS) { this.anim = null; this.arrive(); }
    if (!this._focusT || now - this._focusT > 150) { this._focusT = now; const k = this.focusKind(); if (k !== this._focus) { this._focus = k; this.hooks.onFocus && this.hooks.onFocus(k); } }
    (this.exitMarks || []).forEach(m => { const k = Math.sin(now / 300); m.ar.position.y = .9 + k * .12; m.ring.material.opacity = .55 + k * .25; });
    let hx = this.x, hy = this.y, walking = 0;
    if (this.anim) { const k = Math.min(1, (now - this.anim.t0) / STEP_MS); hx = this.anim.fx + (this.x - this.anim.fx) * k; hy = this.anim.fy + (this.y - this.anim.fy) * k; walking = 1; this.px = this.x; this.py = this.y; }
    else {
      // ほかの処理（地図の切りかえ・押し戻し）でマスが変わったときは、その場所に合わせる
      if (this.px == null || Math.round(this.px) !== this.x || Math.round(this.py) !== this.y) { this.px = this.x; this.py = this.y; }
      if (this.vec && !this.busy && this.moveAnalog(dt)) walking = 1;
      hx = this.px; hy = this.py;
    }
    // 仲間は主人公の通った道をなぞって後ろを歩く
    const tr = this.trail || (this.trail = [{ x: hx, y: hy + 1 }]); const last = tr[tr.length - 1];
    if (!last || Math.hypot(hx - last.x, hy - last.y) > .04) { tr.push({ x: hx, y: hy }); if (tr.length > 80) tr.shift(); }
    let mx = hx, my = hy + 1, need = .95, px0 = hx, py0 = hy;
    for (let i = tr.length - 1; i >= 0; i--) { const p = tr[i], seg = Math.hypot(px0 - p.x, py0 - p.y); if (seg >= need) { const k = need / seg; mx = px0 + (p.x - px0) * k; my = py0 + (p.y - py0) * k; need = 0; break; } need -= seg; px0 = p.x; py0 = p.y; mx = p.x; my = p.y; }
    this.placeParty(hx, hy, mx, my);
    this.updateBubbles(now); if (this.bubbles) { const k = Math.sin(now / 260) * .05; this.bubbles.forEach(o => { if (o.b.visible) o.b.position.y = (o.kind === 'npc' ? 2.2 : 2.85) + k; }); }
    const walkingNow = walking || (this.held && !this.busy && this.anim); const fr = walkingNow ? (Math.floor(now / 140) % 2) + 1 : 0;
    this.setWalkFrame(fr);
    const bob = walkingNow ? Math.abs(Math.sin(t * 14)) * .04 : Math.sin(t * 2) * .01;
    this.heroObj.userData.s.position.y = this.heroObj.userData.y0 + bob; if (this.mateObj) this.mateObj.userData.s.position.y = this.mateObj.userData.y0 + (walking ? Math.abs(Math.cos(t * 18)) * .06 : 0);
    this.npcs.forEach((g, i) => g.userData.s.position.y = g.userData.y0 + Math.abs(Math.sin(t * 1.5 + i)) * .03);
    this.marks.forEach(m => { const vis = this.hooks.stageVisible(m.e.id), done = this.hooks.stageCleared(m.e.id); m.g.visible = vis; m.gem.rotation.y = t * 2; m.gem.position.y = 1.1 + Math.sin(t * 3) * .08; m.gem.material.color.set(done ? 0x9a9a9a : 0xff3a2a); m.gem.material.emissive.set(done ? 0x202020 : 0x801010); m.ring.material.color.set(done ? 0x888888 : 0xff5a3a); });
    if (this.water) this.water.position.y = Math.sin(t * 1.5) * .015;
    if (this.waterTex && this.hd) { this.waterTex.offset.x = (t * .05) % 1; this.waterTex.offset.y = (t * .02) % 1; }
    if (this.night !== (this.hooks.isNight && this.hooks.isNight())) this.applyNight();
    // カメラ：斜め上から主人公を追う
    if (!this.cam || this.cam.map !== this.mapId) this.cam = { x: hx, z: hy, map: this.mapId };
    const a = 1 - Math.exp(-dt * 9); this.cam.x += (hx - this.cam.x) * a; this.cam.z += (hy - this.cam.z) * a;
    const cx = this.cam.x, cz = this.cam.z; this.camera.position.set(cx, 19, cz + 10); this.camera.lookAt(cx, .2, cz - 1);
    this.sun.position.set(cx - 6, 12, cz + 6); this.sun.target.position.set(cx, 0, cz);
    this.renderer.render(this.scene, this.camera);
  }
}
