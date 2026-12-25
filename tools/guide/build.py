# RPG 攻略サイト（guide/）を、ゲームのデータから作る（ゲームごとの設定は tools/guide/game.py）
# 使い方：python3 tools/guide/build.py   （絵は先に tools/guide/shots.py で作っておく）
# 仕様は docs/GUIDE_SPEC.md。手で guide/*.html を直さない（このスクリプトを直す）
import json, os, re, html, subprocess, collections, shutil

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
G = os.path.join(ROOT, 'guide')
W = json.load(open(os.path.join(ROOT, 'data', 'world.json')))
Q = json.load(open(os.path.join(ROOT, 'data', 'questions.json')))['questions']
CH = json.load(open(os.path.join(ROOT, 'data', 'characters.json')))
SYL = json.load(open(os.path.join(ROOT, 'data', 'syllabus.json')))
OB = json.loads(subprocess.run(['node', os.path.join(ROOT, 'tools', 'guide', 'dump_oboe.mjs')], capture_output=True, text=True, check=True).stdout)
TABLES = {t['id']: t for t in OB['tables']}
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from game import *
import hashlib
CSSV = ''
e = lambda s: html.escape(str(s), quote=True)

# ---------- 文の中の《》や「」を見やすく ----------
# 「覚えること」から、物語のせりふ（魔物・勝負・「……」の続きなど）を取りのぞき、勉強の文だけを残す
STORY = re.compile(r'魔物|おばけ|大王|ダイオウ|勝負|たおす|倒せ|追いはら|追い出|止めろ|止めま|止めるっす|止めてやろ|ぶつけ|たたきのめ|ふきと|吹き飛|見ぬきま|つかまえ|はがす魔|照らし出|起こしてやれ|しらふに|出番|あそこ|親父|^わし|わしが|わしは|わしの|わたし|おまえ|今日は|ここは|ここまで来|黒幕|\{n\}|でしたか？|正すのじゃ|退治|勇者|エンジョウ|最後の影|ここの影|黒い影|気をゆるめ|色と武器|ようこそ|指定数量だぞ|^あっ|あっ、|あっ。|おい、|大男|うずをまいて|ふくらんで|黒いきり|黒いけむり|ステッカー|押し返せ|まっさきに見られ|ぜんぶ見られ|次々に止められ|止められて調べられ|呼ばれていく|事故でした|門がひらい|知ろうともしな|1本ずつ確かめられ|1日ずつ計算され|ゴリオシだ')
def study_lines(lines):
    out = []
    for c in lines:
        c = c[1] if isinstance(c, list) else c
        c = re.sub(r'^（[^）]{1,6}）', '', c.replace('……', '。'))
        sents = [x for x in re.findall(r'[^。！？!?]+[。！？!?]?', c) if x.strip(' 　。')]
        keep = ''.join(x for x in sents if not STORY.search(x)).strip()
        keep = re.sub(r'。{2,}', '。', keep).lstrip('。 　')
        if len(re.sub(r'[《》、。・\s]', '', keep)) >= 8: out.append(keep)
    return out
FIGS = globals().get('FIGURES', {})
def figs(sid):
    return ''.join(f'<figure class="fig"><figcaption>{html.escape(t)}</figcaption>{svg}<p class="fig-note">{html.escape(n)}</p></figure>' for t, svg, n in FIGS.get(sid, []))
def stage_core(s):
    lines = study_lines(s.get('core') or ([] if s.get('boss') else (s.get('lesson') or [])))
    return [c for c in lines if re.search(r'《|\d', c)] if s.get('boss') else lines

def rich(s):
    s = e(s)
    s = re.sub(r'《(.+?)》', r'<b class="kw">\1</b>', s)
    return s

def say(lines):
    out = []
    for ln in lines:
        if isinstance(ln, list) and len(ln) == 2:
            out.append(f'<p class="say"><span class="who">{e(ln[0])}</span>{rich(ln[1])}</p>')
        elif isinstance(ln, str):
            out.append(f'<p class="say">{rich(ln)}</p>')
    return ''.join(out)

# ---------- 地域（このサイトの分け方。ゲームの進む順） ----------
MAP_REGION = {m: r for r in REGIONS for m in r[3]}
ORDER = [m for r in REGIONS for m in r[3]]
assert set(ORDER) == set(W['maps']), set(W['maps']) ^ set(ORDER)

STAGE_MAP = {}
for mid, m in W['maps'].items():
    for ev in m['events']:
        if ev['type'] == 'stage': STAGE_MAP[ev['id']] = mid
ENEMY_STAGES = collections.defaultdict(list)
for sid, s in W['stages'].items():
    if s.get('enemy'): ENEMY_STAGES[s['enemy']].append(sid)

def qs_for_stage(sid):
    town, n = sid.split('-')
    num = 0 if n == 'boss' else int(n) if n.isdigit() else None
    return [q for q in Q if q['town'] == town and q['stage'] == num and q['pool'] != 'mock']

# 分野（topic）ごとの「まちがえやすい」
def tip_for(topic):
    t = OB['tip'].get(topic)
    if t: return t
    if topic in OB['other']: return {'table': 'rui', 'text': '酸化性なのは1類（固体）と6類（液体）。液体だけの類は4類と6類。'}
    return None

# ---------- 共通の枠 ----------
NAV = [('index.html', '🏠 トップ'), ('chart.html', '🧭 攻略チャート'), ('world.html', '🗺 世界のマップ'), ('bosses.html', '👑 ボス攻略'),
       ('enemies.html', '👾 魔物図鑑'), ('skills.html', '✨ とくぎ'), ('items.html', '🧪 道具'), ('mysteries.html', '🔎 事件'), ('battle.html', '⚔ 戦いのしくみ'),
       ('study/index.html', '📚 勉強（表・要点・問題）')]

def stackify(body):
    # スマホでは表を1行ずつカードにする：見出しの名前を各セルに data-l でつける
    def one(m):
        t = m.group(0)
        hm = re.search(r'<thead><tr>(.*?)</tr></thead>', t)
        if not hm: return t
        heads = [re.sub(r'<[^>]+>', '', h) for h in re.findall(r'<th[^>]*>(.*?)</th>', hm.group(1))]
        def row(rm):
            cells = re.findall(r'(<t[hd][^>]*>.*?</t[hd]>)', rm.group(1)); out = []
            for i, c in enumerate(cells):
                if c.startswith('<td') and 'data-l=' not in c and i < len(heads): c = c.replace('<td', f'<td data-l="{e(heads[i])}"', 1)
                out.append(c)
            return '<tr' + rm.group(0)[3:rm.group(0).index('>') + 1][:-1] + '>' + ''.join(out) + '</tr>'
        t = re.sub(r'<tr[^>]*>(.*?)</tr>', lambda rm: row(rm) if '<td' in rm.group(1) else rm.group(0), t)
        return t.replace('<div class="tbl">', '<div class="tbl stack">', 1)
    return re.sub(r'<div class="tbl">.*?</table></div>', one, body, flags=re.S)

def page(path, title, body, crumbs=()):
    body = stackify(body)
    depth = path.count('/')
    up = '../' * depth
    nav = ''.join(f'<li><a href="{up}{h}">{e(t)}</a></li>' for h, t in NAV)
    ups = [h for h, t in crumbs if h]
    backh = (up + ups[-1]) if ups else (up + 'index.html' if path != 'index.html' else up + '../index.html')
    cr = ' › '.join([f'<a href="{up}index.html">トップ</a>'] + [f'<a href="{up}{h}">{e(t)}</a>' if h else e(t) for h, t in crumbs])
    doc = f'''<!doctype html><html lang="ja"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{e(title)}｜{GAME} 攻略</title>
<link rel="icon" href="{up}../icons/icon-192.png?v=2">
<link rel="stylesheet" href="{up}guide.css?v={CSSV}">
</head><body>
<header class="top"><a class="back" href="{backh}" data-back aria-label="もどる">‹ もどる</a><a class="logo" href="{up}index.html">📖 {GAME} 攻略</a>
<details class="menu"><summary aria-label="メニュー">≡ メニュー</summary><ul>{nav}<li><a href="{up}../index.html">▶ ゲームにもどる</a></li></ul></details></header>
<nav class="crumbs">{cr}</nav>
<main><h1>{e(title)}</h1>
{body}
</main>
<footer><p>この攻略サイトは、ゲームのデータから作っています。{GAME} は個人の学習用アプリで、試験を行う団体とは関係ありません。法令などは改正されることがあるので、受験の前に最新の公式資料で確かめてください。</p>
<p><a href="{up}index.html">トップへ</a>　<a href="{up}../index.html">ゲームにもどる</a></p></footer>
<script>
// メニューの外をタップしたら閉じる・リンクを選んだら閉じる・Escで閉じる
(function(){{var m=document.querySelector('details.menu');if(!m)return;
document.addEventListener('click',function(ev){{if(m.open&&!m.contains(ev.target))m.open=false;}});
m.addEventListener('click',function(ev){{if(ev.target.closest('a'))m.open=false;}});
document.addEventListener('keydown',function(ev){{if(ev.key==='Escape')m.open=false;}});
// もどる：この攻略サイトの中から来たときは1つ前へ。外から来たときはリンク先（1つ上の階層）へ
var bk=document.querySelector('[data-back]');if(bk)bk.addEventListener('click',function(ev){{try{{var r=document.referrer&&new URL(document.referrer);if(r&&r.origin===location.origin&&history.length>1){{ev.preventDefault();history.back();}}}}catch(e){{}}}});}})();
</script>
</body></html>'''
    full = os.path.join(G, path); os.makedirs(os.path.dirname(full), exist_ok=True)
    open(full, 'w').write(doc)

def box(kind, title, items, raw=False):
    if not items: return ''
    cls = {'memo': 'memo', 'miss': 'miss', 'hint': 'hint'}[kind]
    icon = {'memo': '✅', 'miss': '⚠️', 'hint': '💡'}[kind]
    lis = ''.join(f'<li>{x if raw else rich(x)}</li>' for x in items)
    return f'<section class="box {cls}"><h2>{icon} {e(title)}</h2><ul>{lis}</ul></section>'

def table_html(t, cap=True):
    head = ''.join(f'<th scope="col">{e(c)}</th>' for c in t['cols'])
    rows = ''.join('<tr>' + ''.join((f'<th scope="row">{rich(c)}</th>' if i == 0 else f'<td data-l="{e(t["cols"][i])}">{rich(c)}</td>') for i, c in enumerate(r)) + '</tr>' for r in t['rows'])
    notes = t.get('notes') or []
    memo = [n for n in notes if not n.startswith('まちがえやすい')]
    miss = [n.replace('まちがえやすい：', '') for n in notes if n.startswith('まちがえやすい')]
    return (f'<div class="tbl stack"><table>{"<caption>" + e(t["title"]) + "</caption>" if cap else ""}<thead><tr>{head}</tr></thead><tbody>{rows}</tbody></table></div>'
            + box('memo', 'ここを覚える', memo) + box('miss', '区別して覚える', miss))

def battle_img(eid, depth):
    # ボス戦の画面の写真（tools/guide/battle_shots.py で撮る）。なければ出さない
    if not os.path.exists(os.path.join(G, 'img', 'battle', eid + '.jpg')): return ''
    return f'<figure class="shot"><img src="{"../" * depth}img/battle/{eid}.jpg" alt="{e(W["enemies"][eid]["name"])}との戦いの画面" width="390" height="470" loading="lazy"><figcaption>戦いの画面</figcaption></figure>'

def enemy_img(eid, cls='en'):
    n = W['enemies'][eid]['name']
    return f'<img class="{cls}" src="IMGUP/img/enemy/{eid}.png" alt="{e(n)}の絵" width="96" height="96" loading="lazy">'

def fix_img(s, depth):
    return s.replace('IMGUP/', '../' * depth)

def stage_link(sid, depth):
    mid = STAGE_MAP.get(sid); s = W['stages'][sid]
    return f'<a href="{"../" * depth}map/{mid}.html#{sid}">{e(s["name"])}</a>' if mid else e(s['name'])

# ---------- 問題（タップで答え） ----------
def q_html(q, i):
    # ゲームと同じく、shuffle が 'all' の問題は選択肢を並べかえる（データでは答えが1番目に置いてあるため）。毎回同じ並びになるよう、問題IDで決める
    import random
    n = len(q['choices']); order = list(range(n))
    if q.get('shuffle', 'all') == 'all': random.Random(q['id']).shuffle(order)
    chs = [q['choices'][k] for k in order]; ce0 = q.get('choice_explanations') or []
    ces = [ce0[k] if k < len(ce0) else '' for k in order]; ans = order.index(q['answer'])
    ch = ''.join(f'<li>{rich(c)}</li>' for c in chs)
    tp = tip_for(q['topic'])
    tipline = (f'<p class="qtip">⚠️ 区別して覚える：{rich(tp["text"])}' + (f'（<a href="tables.html#{tp["table"]}">表を見る</a>）' if tp.get('table') in TABLES else '') + '</p>') if tp else ''
    why = ''.join(f'<li class="{"ok" if k == ans else "ng"}"><b>{"○" if k == ans else "×"}</b> {rich(chs[k])}<br><small>{rich(ces[k])}</small></li>' for k in range(n))
    src = ''
    if q.get('legal_reference') or q.get('source_title'):
        label = e(q.get('legal_reference') or q.get('source_title'))
        url = q.get('source_url') or ''
        src = f'<p class="qsrc">出典：' + (f'<a href="{e(url)}" rel="noopener" target="_blank">{label}</a>' if url.startswith('https://') else label) + '</p>'
    return f'''<article class="q" id="{e(q['id'])}"><p class="qn">問{i}</p><p class="qt">{rich(q['question'])}</p><ol class="ch">{ch}</ol>
<details><summary>答えと解説を見る</summary><p class="ans">答え：<b>{ans + 1}. {rich(chs[ans])}</b></p><p>{rich(q.get('explanation', ''))}</p><ul class="why">{why}</ul>{tipline}{src}</details></article>'''

# ---------- 地図 ----------
MARK = {'stage': ('現場', '#d93a2b'), 'exit': ('出口', '#1f5fbf'), 'chest': ('宝箱', '#b07800'), 'spring': ('回復の泉', '#0f8a7a'), 'building': ('建物', '#6a3fb5'), 'sign': ('看板', '#555')}
def map_figure(mid, depth):
    m = W['maps'][mid]; Wd = len(m['tiles'][0]); Hd = len(m['tiles'])
    marks = []; num = 0; rows = []
    seen_exit = set()
    for ev in m['events']:
        t = ev['type']
        if t not in MARK: continue
        if t == 'exit':
            if ev['to'] in seen_exit: continue
            seen_exit.add(ev['to'])
        num += 1
        lab, col = MARK[t]
        left = (ev['x'] + .5) / Wd * 100; top = (ev['y'] + .5) / Hd * 100
        href = f'#{ev["id"]}' if t == 'stage' else f'#ev{num}'
        boss = ' boss' if t == 'stage' and W['stages'][ev['id']].get('boss') else ''
        marks.append(f'<a class="pin k-{t}{boss}" style="left:{left:.2f}%;top:{top:.2f}%" href="{href}" aria-label="{num} {lab}">{num}</a>')
        rows.append((num, t, ev))
    img = f'<img src="{"../" * depth}img/map/{mid}.png" alt="{e(m["name"])}の地図" width="{Wd * 32}" height="{Hd * 32}">'
    have = {t for _, t, _ in rows}
    leg = ''.join(f'<span class="lg k-{k}"><i></i>{v[0]}</span>' for k, v in MARK.items() if k in have)
    note = '<small class="mapnote">屋内の地図は、見やすくした見取り図です（ゲームの画面は3Dです）。</small>' if m.get('indoor') else ''
    return f'<figure class="map"><div class="mapwrap">{img}{"".join(marks)}</div><figcaption>{leg}{note}</figcaption></figure>', rows

def ev_text(t, ev, depth):
    if t == 'stage':
        s = W['stages'][ev['id']]
        return f'<a href="#{ev["id"]}">{"👑 " if s.get("boss") else ""}{e(s["name"])}</a>'
    if t == 'exit':
        to = W['maps'][ev['to']]['name']
        need = f'<br><small>通れる条件：{stage_link(ev["need"], depth)} を解決したあと</small>' if ev.get('need') else ''
        return f'行き先：<a href="{ev["to"]}.html">{e(to)}</a>{need}'
    if t == 'chest':
        it = W['items'][ev['item']]['name']
        note = f'<br><small>{rich(ev["note"])}</small>' if ev.get('note') else ''
        return f'{e(it)} ×{ev.get("n", 1)}{note}'
    if t == 'spring': return 'HP・MPが回復する'
    if t == 'building':
        return e(ev.get('label', ''))
    if t == 'sign': return rich(ev.get('text') or ev.get('label', ''))
    return ''

def stage_section(sid, depth):
    s = W['stages'][sid]; en = s.get('enemy'); E = W['enemies'].get(en) if en else None
    need = f'{stage_link(s["need"], depth)} を解決したあと' if s.get('need') else 'はじめから入れる'
    sk = W['skills'].get(s.get('skill')) if s.get('skill') else None
    qs = qs_for_stage(sid)
    topics = collections.Counter(q['topic'] for q in qs)
    tips = []
    for tp, _ in topics.most_common():
        t = tip_for(tp)
        if t and t['text'] not in tips: tips.append(t['text'])
    tabs = []
    for tp, _ in topics.most_common():
        t = tip_for(tp)
        if t and t.get('table') in TABLES and t['table'] not in tabs: tabs.append(t['table'])
    core = stage_core(s)
    out = [f'<section class="stage{" bossst" if s.get("boss") else ""}" id="{e(sid)}"><h3>{"👑 ボス：" if s.get("boss") else "現場："}{e(s["name"])}</h3>',
           '<div class="stinfo">']
    if E: out.append(enemy_img(en, 'en') + f'<dl><dt>魔物</dt><dd><a href="{"../" * depth}enemies.html#{en}">{e(E["name"])}</a></dd><dt>HP</dt><dd>{E["hp"]}</dd><dt>弱点の知識</dt><dd>{e(E.get("weak", ""))}</dd></dl>')
    out.append('</div><dl class="kv">')
    out.append(f'<dt>入れる条件</dt><dd>{need}</dd>')
    if sk: out.append(f'<dt>覚えるとくぎ</dt><dd><a href="{"../" * depth}skills.html#{s["skill"]}">{e(sk["name"])}</a>：{e(sk["desc"])}</dd>')
    if s.get('clue'): out.append(f'<dt>手がかり</dt><dd>{e(s["clue"]["name"])}</dd>')
    if qs: out.append(f'<dt>出る問題</dt><dd>{len(qs)}問（<a href="{"../" * depth}study/{s_topic_page(sid)}#{sid}">練習する</a>）</dd>')
    out.append('</dl>')
    if core: out.append(box('memo', 'この現場で覚えること', core))
    out.append(figs(sid))
    if s.get('boss'):
        town = sid.split('-')[0]; prev = [x for x in W['stages'] if x.split('-')[0] == town and x != sid]
        if prev: out.append(box('memo', 'このボスで出ること', ['この町の現場で習ったことから出ます：' + '、'.join(stage_link(x, depth) for x in prev)], raw=True))
    if tips: out.append(box('miss', '区別して覚える', tips))
    if tabs: out.append('<p class="rel">関係する表：' + '、'.join(f'<a href="{"../" * depth}study/tables.html#{t}">{e(TABLES[t]["title"])}</a>' for t in tabs) + '</p>')
    if s.get('lesson') and s.get('core'): out.append(f'<details class="lesson"><summary>授業をぜんぶ読む</summary>{say(s["lesson"])}</details>')
    if s.get('boss') and E: out.append(battle_img(en, depth) + f'<p class="rel">👑 <a href="{"../" * depth}bosses.html#{en}">このボスの倒し方</a></p>')
    out.append('</section>')
    return fix_img(''.join(out), depth)

def s_topic_page(sid):
    return f'q-{sid.split("-")[0]}.html'

# ---------- CSS ----------
CSS = r'''
:root{--bg:#f6f3ee;--card:#fff;--ink:#1f2328;--sub:#4a4f57;--line:#ddd6cb;--brand:#b3401f;--brand2:#7a2a12;--link:#1450a8;--memo:#e7f4ea;--memoL:#2c7a44;--miss:#fdecea;--missL:#b3261e;--hint:#fff6db;--hintL:#8a6400}
*{box-sizing:border-box}html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--bg);color:var(--ink);font:17px/1.8 system-ui,-apple-system,"Hiragino Sans","Noto Sans JP",sans-serif}
a{color:var(--link)}a:focus-visible{outline:3px solid #f0a020;outline-offset:2px}
.top{position:sticky;top:0;z-index:10;display:flex;align-items:center;justify-content:space-between;gap:8px;background:var(--brand2);color:#fff;padding:8px 12px}
.logo{color:#fff;font-weight:700;text-decoration:none;font-size:17px;flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.back{color:#fff;text-decoration:none;font-weight:700;border:1px solid rgba(255,255,255,.6);border-radius:8px;padding:6px 10px;min-height:44px;display:flex;align-items:center;flex:none}
.menu summary{list-style:none;cursor:pointer;color:#fff;border:1px solid rgba(255,255,255,.6);border-radius:8px;padding:6px 12px;min-height:44px;display:flex;align-items:center}
.menu summary::-webkit-details-marker{display:none}
.menu ul{position:absolute;right:8px;top:56px;margin:0;padding:6px;list-style:none;background:#fff;border:1px solid var(--line);border-radius:12px;box-shadow:0 8px 24px rgba(0,0,0,.18);width:min(320px,94vw)}
.menu li a{display:block;padding:10px 12px;color:var(--ink);text-decoration:none;border-radius:8px;min-height:44px}
.menu li a:hover{background:#f3ece4}
.crumbs{max-width:960px;margin:0 auto;padding:8px 14px;font-size:14px;color:var(--sub)}
main{max-width:960px;margin:0 auto;padding:0 14px 24px}
h1{font-size:26px;line-height:1.4;margin:8px 0 14px;border-left:8px solid var(--brand);padding-left:10px}
h2{font-size:21px;line-height:1.45;margin:26px 0 10px;padding:6px 10px;background:#efe6dc;border-radius:8px}
h3{font-size:19px;margin:18px 0 8px}
.lead{font-size:18px}
.box{border-radius:12px;padding:6px 14px;margin:14px 0;border:2px solid}
.box h2{background:none;margin:6px 0 2px;padding:0;font-size:18px}
.box ul{margin:4px 0 8px;padding-left:1.2em}.box li{margin:4px 0}
.memo{background:var(--memo);border-color:var(--memoL)}.memo h2{color:var(--memoL)}
.miss{background:var(--miss);border-color:var(--missL)}.miss h2{color:var(--missL)}
.hint{background:var(--hint);border-color:var(--hintL)}.hint h2{color:var(--hintL)}
.kw{color:var(--brand2);background:#fbe9d8;padding:0 3px;border-radius:4px}
.tbl{overflow-x:auto;margin:10px 0;border-radius:10px;border:1px solid var(--line);background:#fff}
table{border-collapse:collapse;width:100%;min-width:480px;font-size:16px}
caption{text-align:left;font-weight:700;padding:8px 10px;background:#f3ece4}
th,td{border-bottom:1px solid var(--line);padding:8px 10px;text-align:left;vertical-align:top}
thead th{background:var(--brand2);color:#fff;position:sticky;top:0}
tbody th{background:#faf6f1;white-space:nowrap}
tbody tr:nth-child(even) td{background:#fcfaf7}
.cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:12px;margin:12px 0}
.card{display:block;background:var(--card);border:1px solid var(--line);border-radius:14px;padding:12px 14px;color:var(--ink);text-decoration:none;min-height:44px}
.card b{display:block;font-size:18px;color:var(--brand2)}.card small{color:var(--sub);font-size:15px}
a.card:hover{border-color:var(--brand)}
.world{margin:10px auto;max-width:520px}.world svg{display:block}.world a:focus rect{stroke:#f0a020}
.shot{margin:8px 0;max-width:320px}.shot img{display:block;width:100%;height:auto;border-radius:12px;border:1px solid var(--line)}.shot figcaption{font-size:14px;color:var(--sub)}
.map{margin:10px 0}.mapwrap{position:relative;max-width:640px}
.mapwrap img{display:block;width:100%;height:auto;border-radius:10px;image-rendering:pixelated;border:1px solid var(--line)}
.pin{position:absolute;transform:translate(-50%,-50%);width:28px;height:28px;border-radius:50%;color:#fff;font-weight:700;font-size:14px;line-height:28px;text-align:center;text-decoration:none;border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.5)}
.pin.k-stage{background:#d93a2b}.pin.boss{background:#5a0f8a;width:32px;height:32px;line-height:32px}.pin.k-exit{background:#1f5fbf}.pin.k-chest{background:#8a5d00}.pin.k-spring{background:#0f7a6c}.pin.k-building{background:#6a3fb5}.pin.k-sign{background:#555}
figcaption .mapnote{flex-basis:100%;color:var(--sub)}
figcaption{display:flex;flex-wrap:wrap;gap:6px 14px;font-size:14px;margin-top:6px}
.lg i{display:inline-block;width:14px;height:14px;border-radius:50%;margin-right:4px;vertical-align:-2px}
.lg.k-stage i{background:#d93a2b}.lg.k-exit i{background:#1f5fbf}.lg.k-chest i{background:#8a5d00}.lg.k-spring i{background:#0f7a6c}.lg.k-building i{background:#6a3fb5}.lg.k-sign i{background:#555}
.evlist{list-style:none;padding:0;margin:8px 0}.evlist li{display:flex;gap:10px;padding:8px 4px;border-bottom:1px solid var(--line)}
.evlist .n{flex:none;width:28px;height:28px;border-radius:50%;color:#fff;text-align:center;line-height:28px;font-weight:700;font-size:14px}
.n.k-stage{background:#d93a2b}.n.k-exit{background:#1f5fbf}.n.k-chest{background:#8a5d00}.n.k-spring{background:#0f7a6c}.n.k-building{background:#6a3fb5}.n.k-sign{background:#555}
section{scroll-margin-top:70px}
.stage{background:#fff;border:1px solid var(--line);border-radius:14px;padding:4px 14px 10px;margin:14px 0;scroll-margin-top:70px}
.bossst{border:2px solid #5a0f8a}
.stinfo{display:flex;gap:12px;align-items:center}
.en{width:96px;height:96px;flex:none;background:radial-gradient(#fff,#efe6dc);border-radius:12px}
.stinfo dl,.kv{margin:6px 0;display:grid;grid-template-columns:auto 1fr;gap:2px 12px}
dt{font-weight:700;color:var(--sub)}dd{margin:0}
.rel{font-size:16px}
figure.fig{margin:12px 0;background:#fff;border:1px solid #d9d2c5;border-radius:12px;padding:10px 10px 6px}figure.fig figcaption{font-weight:bold;color:#5a3a1a;margin-bottom:2px}.fig-note{font-size:.9em;color:#444;margin:4px 0}
details.lesson{margin:8px 0;background:#faf7f2;border-radius:10px;padding:4px 12px}
details summary{cursor:pointer;font-weight:700;min-height:44px;display:flex;align-items:center;color:var(--link)}
.say{margin:6px 0}.who{display:inline-block;font-weight:700;color:var(--brand2);margin-right:8px}
.q{background:#fff;border:1px solid var(--line);border-radius:12px;padding:6px 14px;margin:12px 0;scroll-margin-top:70px}
.qn{margin:4px 0 0;font-weight:700;color:var(--brand)}.qt{margin:2px 0 6px;font-weight:600}
.ch{margin:0 0 6px;padding-left:1.6em}.ch li{margin:2px 0}
.ans{font-size:18px;margin:6px 0}
.why{list-style:none;padding:0}.why li{padding:6px 8px;border-radius:8px;margin:4px 0}
.why .ok{background:var(--memo)}.why .ng{background:#f7f3ee}
.qtip{background:var(--miss);border:1px solid var(--missL);border-radius:8px;padding:6px 10px;margin:8px 0}
.qsrc{font-size:14px;color:var(--sub);margin:6px 0}
.why small{color:var(--sub);font-size:15px}
.grid2{display:grid;grid-template-columns:1fr;gap:12px}@media(min-width:760px){.grid2{grid-template-columns:1fr 1fr}}
.encard{display:flex;gap:12px;background:#fff;border:1px solid var(--line);border-radius:14px;padding:10px;scroll-margin-top:70px}
.encard h3{margin:0 0 4px}
.stats{font-size:15px;color:var(--sub)}
.tag{display:inline-block;font-size:13px;padding:0 8px;border-radius:99px;background:#efe6dc;margin-right:4px}
.tag.boss{background:#5a0f8a;color:#fff}
.flow{counter-reset:f;list-style:none;padding:0}.flow>li{position:relative;background:#fff;border:1px solid var(--line);border-radius:12px;padding:8px 12px 8px 52px;margin:10px 0}
.flow>li::before{counter-increment:f;content:counter(f);position:absolute;left:10px;top:10px;width:30px;height:30px;border-radius:50%;background:var(--brand);color:#fff;text-align:center;line-height:30px;font-weight:700}
.sts{margin:4px 0 0;padding-left:1.4em}.sts li{margin:2px 0}
.spoiler summary{color:var(--missL)}
@media(max-width:640px){.stack{border:0;background:none;overflow:visible}.stack table{min-width:0}.stack thead{display:none}.stack tr{display:block;background:#fff;border:1px solid var(--line);border-radius:12px;margin:10px 0;overflow:hidden}.stack tbody th{display:block;white-space:normal;background:var(--brand2);color:#fff;font-size:18px}.stack tbody th a{color:#fff}.stack td{display:grid;grid-template-columns:6.5em 1fr;gap:8px;border-bottom:1px solid #eee}.stack td::before{content:attr(data-l);font-weight:700;color:var(--sub)}.stack tbody tr:nth-child(even) td{background:#fff}}
footer{max-width:960px;margin:0 auto;padding:16px 14px 40px;color:var(--sub);font-size:14px;border-top:1px solid var(--line)}
'''

def build():
    global CSSV
    CSSV = hashlib.md5(CSS.encode()).hexdigest()[:8]
    if os.path.isdir(G):
        for f in os.listdir(G):
            if f != 'img': shutil.rmtree(os.path.join(G, f)) if os.path.isdir(os.path.join(G, f)) else os.remove(os.path.join(G, f))
    os.makedirs(G, exist_ok=True)
    open(os.path.join(G, 'guide.css'), 'w').write(CSS)
    build_maps(); build_world(); build_chart(); build_enemies(); build_bosses(); build_skills(); build_items(); build_mysteries(); build_battle(); build_study(); build_index()

def build_maps():
    for mid in ORDER:
        m = W['maps'][mid]; r = MAP_REGION[mid]
        fig, rows = map_figure(mid, 1)
        i = ORDER.index(mid)
        prev = f'<a href="{ORDER[i - 1]}.html">← {e(W["maps"][ORDER[i - 1]]["name"])}</a>' if i else ''
        nxt = f'<a href="{ORDER[i + 1]}.html">{e(W["maps"][ORDER[i + 1]]["name"])} →</a>' if i + 1 < len(ORDER) else ''
        evs = ''.join(f'<li id="ev{n}"><span class="n k-{t}">{n}</span><div><b>{MARK[t][0]}</b>　{ev_text(t, ev, 1)}</div></li>' for n, t, ev in rows)
        stages = [ev['id'] for ev in m['events'] if ev['type'] == 'stage']
        cnt = collections.Counter(t for _, t, _ in rows)
        summary = '・'.join(f'{MARK[k][0]} {v}' for k, v in cnt.items())
        memo = []
        if m.get('encounter'): memo.append('歩いていると魔物が出る場所です。')
        if stages: memo.append(f'現場は{len(stages)}つ。番号の順に入ると、条件（先に解決する現場）でつまずきません。')
        if any(t == 'spring' for _, t, _ in rows): memo.append('回復の泉で、HPとMPが回復できます。ボスの前に寄りましょう。')
        body = (f'<p class="lead">{e(r[1])}のエリア。{summary}。</p>' + box('hint', 'このエリアのポイント', memo) + fig
                + f'<h2>地図の番号</h2><ul class="evlist">{evs}</ul>'
                + (f'<h2>現場の攻略</h2>' + ''.join(stage_section(s, 1) for s in stages) if stages else '')
                + f'<p class="pn">{prev}　{nxt}</p>')
        page(f'map/{mid}.html', m['name'], body, [('world.html', '世界のマップ'), ('', m['name'])])

def build_world():
    out = [f'<p class="lead">世界は{len(REGIONS)}つの地方に分かれています。上から下へ、ゲームの進む順に並んでいます。場所をタップすると、くわしいページへ。</p>', world_svg(),
           box('memo', 'ここを覚える', ['実線は、出口でつながっている道。点線は、別の行き方（ワープなど）でつながる所。', '👑 はボスがいる場所。ボスを倒すと、次の地方への道が開きます。'])]
    for rid, name, desc, mids in REGIONS:
        cards = ''.join(f'<a class="card" href="map/{m}.html"><img src="img/map/{m}.png" alt="" style="width:100%;height:auto;border-radius:8px;image-rendering:pixelated"><b>{e(W["maps"][m]["name"])}</b><small>{map_counts(m)}</small></a>' for m in mids)
        out.append(f'<h2 id="{rid}">{e(name)}</h2><p>{e(desc)}</p><div class="cards">{cards}</div>')
    if W.get('floors'):
        fl = ''.join(f'<tr><th scope="row">{e(f["label"])}</th><td><a href="map/{f["map"]}.html">{e(W["maps"][f["map"]]["name"])}</a></td><td>{stage_link(f["need"], 0) + " を解決したあと" if f.get("need") else "はじめから"}</td></tr>' for f in W['floors'])
        out.append('<h2>エレベーターで行ける階</h2>' + box('memo', 'ここを覚える', ['前の階のボスを倒すと、次の階に行けるようになります。']) + '<div class="tbl stack"><table><thead><tr><th>階</th><th>場所</th><th>行ける条件</th></tr></thead><tbody>' + fl.replace('<td><a', '<td data-l="場所"><a').replace('<td>', '<td data-l="行ける条件">') + '</tbody></table></div>')
    # つながり
    links = []
    for mid in ORDER:
        tos = []
        for ev in W['maps'][mid]['events']:
            if ev['type'] == 'exit' and ev['to'] not in tos: tos.append(ev['to'])
        links.append(f'<tr><th scope="row"><a href="map/{mid}.html">{e(W["maps"][mid]["name"])}</a></th><td>' + '、'.join(f'<a href="map/{t}.html">{e(W["maps"][t]["name"])}</a>' for t in tos) + '</td></tr>')
    out.append('<h2>どこからどこへ行けるか</h2><div class="tbl"><table><thead><tr><th>場所</th><th>出口の行き先</th></tr></thead><tbody>' + ''.join(links) + '</tbody></table></div>')
    page('world.html', '世界のマップ', ''.join(out), [('', '世界のマップ')])

def world_svg():
    # 1列ずつ、左右に交互に置いた場所を線でつなぐ（スマホで縦に読める）
    Wd = 360; rowh = 92; y = 10; nodes = {}; parts = []; heads = []
    for rid, name, desc, mids in REGIONS:
        heads.append((y, name)); y += 34
        for i, mid in enumerate(mids):
            x = 6 if i % 2 == 0 else 154
            nodes[mid] = (x, y); y += rowh
        y += 8
    H = y + 10
    conn = set()
    for mid in ORDER:
        for ev in W['maps'][mid]['events']:
            if ev['type'] == 'exit': conn.add(tuple(sorted((mid, ev['to']))))
    for i in range(len(ORDER) - 1):
        a, b = ORDER[i], ORDER[i + 1]
        (x1, y1), (x2, y2) = nodes[a], nodes[b]
        dash = '' if tuple(sorted((a, b))) in conn else ' stroke-dasharray="6 6"'
        parts.append(f'<path d="M{x1 + 98} {y1 + 40} C {x1 + 98} {y1 + 80}, {x2 + 98} {y2}, {x2 + 98} {y2 + 40}" fill="none" stroke="#b3401f" stroke-width="4"{dash}/>')
    for y0, name in heads:
        parts.append(f'<rect x="0" y="{y0}" width="{Wd}" height="28" rx="8" fill="#7a2a12"/><text x="12" y="{y0 + 20}" fill="#fff" font-size="16" font-weight="700">{e(name)}</text>')
    for mid, (x, y0) in nodes.items():
        m = W['maps'][mid]; boss = any(ev['type'] == 'stage' and W['stages'][ev['id']].get('boss') for ev in m['events'])
        nm = m['name'].split(' '); main = nm[-1]; sub = nm[0] if len(nm) > 1 else ''
        c = collections.Counter(ev['type'] for ev in m['events'])
        info = '・'.join(x for x in [f'現場{c["stage"]}' if c['stage'] else '', f'箱{c["chest"]}' if c['chest'] else '', f'泉{c["spring"]}' if c['spring'] else ''] if x) or '町・道'
        parts.append(f'<a href="map/{mid}.html"><rect x="{x}" y="{y0}" width="196" height="80" rx="10" fill="#fff" stroke="#ddd6cb" stroke-width="2"/>'
                     f'<image href="img/map/{mid}.png" x="{x + 6}" y="{y0 + 6}" width="84" height="68" preserveAspectRatio="xMidYMid slice"/>'
                     + (f'<text x="{x + 96}" y="{y0 + 20}" font-size="11" fill="#4a4f57">{e(sub)}</text>' if sub else '')
                     + f'<text x="{x + 96}" y="{y0 + 42}" font-size="{15 if len(main) <= 6 else 12 if len(main) <= 8 else 10.5}" font-weight="700" fill="#1f2328">{e(main)}</text>'
                     + f'<text x="{x + 96}" y="{y0 + 66}" font-size="11" fill="#4a4f57">{"👑" if boss else ""}{e(info)}</text></a>')
    return f'<figure class="world"><svg viewBox="0 0 {Wd} {H}" width="100%" role="img" aria-label="世界のつながり図">{"".join(parts)}</svg></figure>'

def map_counts(mid):
    c = collections.Counter(ev['type'] for ev in W['maps'][mid]['events'])
    parts = []
    if c['stage']: parts.append(f'現場 {c["stage"]}')
    if c['chest']: parts.append(f'宝箱 {c["chest"]}')
    if c['spring']: parts.append(f'泉 {c["spring"]}')
    return '・'.join(parts) or '町・道'

def build_chart():
    out = ['<p class="lead">ゲームを進める順番です。上から順に進めば、行けない場所でまようことはありません。</p>',
           box('memo', 'ここを覚える', ['現場には「入れる条件」があります。前の現場を解決すると、次に入れます。', EXIT_NOTE, ASK])]
    out.append('<ol class="flow">')
    for rid, name, desc, mids in REGIONS:
        for mid in mids:
            st = [ev['id'] for ev in W['maps'][mid]['events'] if ev['type'] == 'stage']
            if not st and mid not in CHART_SKIP: continue
            items = ''.join(f'<li><a href="map/{mid}.html#{s}">{"👑 " if W["stages"][s].get("boss") else ""}{e(W["stages"][s]["name"])}</a></li>' for s in st)
            out.append(f'<li><b><a href="map/{mid}.html">{e(W["maps"][mid]["name"])}</a></b>　<span class="tag">{e(name)}</span>' + (f'<ol class="sts">{items}</ol>' if items else f'<br>{e(desc)}') + '</li>')
    out.append('</ol>')
    page('chart.html', '攻略チャート（進む順番）', ''.join(out), [('', '攻略チャート')])

def enemy_card(eid, depth=0):
    E = W['enemies'][eid]
    where = '、'.join(stage_link(s, depth) for s in ENEMY_STAGES.get(eid, [])) or (WHERE_TUTORIAL if E.get('area') == 'tutorial' else '戦いで出る')
    tags = ('<span class="tag boss">ボス</span>' if E.get('boss') else '') + (f'<span class="tag">再生 {E["regen"]}</span>' if E.get('regen') else '')
    return fix_img(f'''<div class="encard" id="{eid}">{enemy_img(eid)}<div><h3>{e(E["name"])} {tags}</h3>
<p class="stats">HP {E["hp"]}・攻撃 {E["atk"]}・守り {E["def"]}・経験値 {E["exp"]}・お金 {E["gold"]}</p>
<p><b>弱点の知識：</b>{e(E.get("weak", ""))}</p><p class="stats">出る所：{where}</p></div></div>''', depth)

def build_enemies():
    groups = collections.OrderedDict()
    for eid, E in W['enemies'].items():
        groups.setdefault(E.get('area', 'その他'), []).append(eid)
    out = ['<p class="lead">ゲームに出る魔物 ' + str(len(W['enemies'])) + ' 体。魔物ごとに「弱点の知識」と、それに関わる問題を載せています。</p>',
           box('memo', 'ここを覚える', ['魔物のこうげきのときに出る問題に正しく答えると、ダメージが4分の1になります（くわしくは「戦いのしくみ」）。', f'「再生」のある魔物は、正体を見抜く（とくぎ「{IDENTIFY}」など）と再生しなくなり、とどめをさせるようになります。'])]
    for area, ids in groups.items():
        out.append(f'<h2>{e(area_name(area))}</h2><div class="grid2">' + ''.join(enemy_card(i) for i in ids) + '</div>')
    page('enemies.html', '魔物図鑑', ''.join(out), [('', '魔物図鑑')])

def area_name(a):
    for sid, mid in STAGE_MAP.items():
        if sid.split('-')[0] == a: return W['maps'][mid]['name']
    return {'tutorial': TUTORIAL}.get(a, a)

def build_bosses():
    out = ['<p class="lead">ボスの倒し方です。ボスは強い大技を使ってきます。予告を見たら、あわてずに「たいさく」を選びましょう。</p>',
           box('memo', 'ボス戦の基本', ['ボスは「くずれた」ときしか、とどめをさせない。くずすには、予告の問題（たいさく）に正しく答える。', '再生するボスは、まず正体を見抜く（再生が止まり、ダメージ1.5倍）。くずれたときはダメージ2倍。', f'ボス戦はにげられない。{INN}・{SHOP}で、HP・MP・やくそうをととのえてから入る。'])]
    for sid, s in W['stages'].items():
        if not s.get('boss'): continue
        en = s['enemy']; E = W['enemies'][en]
        qs = qs_for_stage(sid)
        tps = []
        for q in qs:
            t = tip_for(q['topic'])
            if t and t['text'] not in tps: tps.append(t['text'])
        calls = '、'.join(e(W['enemies'][c.split('-', 1)[1]]['name']) for c in E.get('calls', []) if c.split('-', 1)[-1] in W['enemies'])
        out.append(fix_img(f'''<section class="stage bossst" id="{en}"><h3>👑 {e(E["name"])}</h3><div class="stinfo">{enemy_img(en)}<dl>
<dt>場所</dt><dd>{stage_link(sid, 0)}（{e(W["maps"][STAGE_MAP[sid]]["name"])}）</dd><dt>HP</dt><dd>{E["hp"]}（再生 {E.get("regen", 0)}）</dd><dt>攻撃・守り</dt><dd>{E["atk"]}・{E["def"]}</dd></dl></div>
{battle_img(en, 0)}<dl class="kv"><dt>入れる条件</dt><dd>{stage_link(s["need"], 0) + " を解決したあと" if s.get("need") else "はじめから"}</dd><dt>弱点の知識</dt><dd>{e(E.get("weak", ""))}</dd>{"<dt>呼ぶ仲間</dt><dd>" + calls + "</dd>" if calls else ""}</dl>
<ol class="flow"><li>戦う前に「<a href="study/{s_topic_page(sid)}#{sid}">このボスの問題</a>」と、下の「区別して覚える」を読む。</li>{'<li>はじめに正体を見抜いて、再生を止める（再生 ' + str(E.get('regen', 0)) + '／ターン）。</li>' if E.get('regen') else 'f'}<li>予告が出たら、{GUARD}があれば使い、次のターンのたいさくに正しく答えて、ボスをくずす。</li><li>くずれたら、すぐに攻撃（ダメージ2倍。とどめはこの時だけ）。</li>{'<li>4ターン目と7ターン目に仲間を呼ぶ予告がある。</li>' if E.get('calls') else ''}<li>HPが減ったら、やくそうで回復。</li></ol>
{box("miss", "区別して覚える", tps)}</section>''', 0))
    page('bosses.html', 'ボス攻略', ''.join(out), [('', 'ボス攻略')])

def build_skills():
    learn = {}
    for sid, s in W['stages'].items():
        if s.get('skill'): learn.setdefault(s['skill'], sid)
    rows = ''.join(f'<tr id="{k}"><th scope="row">{e(v["name"])}</th><td>{e(W["memberNames"].get(v.get("user"), v.get("user", "")))}</td><td>{v.get("mp", "")}</td><td>{e(v.get("desc", ""))}</td><td>{stage_link(learn[k], 0) if k in learn else ""}</td></tr>' for k, v in W['skills'].items())
    out = [box('memo', 'ここを覚える', [f'とくぎはMPを使います。MPは{INN}・まほうのみずなどで回復。', f'見抜いた敵には「{IDENTIFY}」は使えません（「もう見抜いた」と出ます）。']),
           f'<div class="tbl"><table><thead><tr><th>とくぎ</th><th>使う人</th><th>MP</th><th>効果</th><th>覚える現場</th></tr></thead><tbody>{rows}</tbody></table></div>']
    page('skills.html', 'とくぎ一覧', ''.join(out), [('', 'とくぎ')])

def build_items():
    rows = ''.join(f'<tr><th scope="row">{e(v["name"])}</th><td>{v["price"] or "売っていない"}</td><td>{e(v["desc"])}</td></tr>' for v in W['items'].values())
    rec = ''.join(f'<tr><th scope="row">{e(W["items"][k]["name"])}</th><td>' + '＋'.join(f'{e(W["items"][i]["name"])}×{n}' for i, n in r['need']) + '</td></tr>' for k, r in W['recipes'].items())
    chests = ''.join(f'<tr><th scope="row"><a href="map/{mid}.html">{e(W["maps"][mid]["name"])}</a></th><td>{e(W["items"][ev["item"]]["name"])} ×{ev.get("n", 1)}</td></tr>' for mid in ORDER for ev in W['maps'][mid]['events'] if ev['type'] == 'chest')
    out = [box('memo', 'ここを覚える', [f'やくそうは{SHOP}で買える。上やくそう・けしけし草は「知恵の釜」で作る。', 'けしけし草を使うと、まちがいの選択肢が消える（ヒントを使ったあつかい）。']),
           '<h2>道具</h2><div class="tbl"><table><thead><tr><th>道具</th><th>値段</th><th>効果</th></tr></thead><tbody>' + rows + '</tbody></table></div>',
           '<h2>知恵の釜で作る</h2><div class="tbl"><table><thead><tr><th>できる物</th><th>材料</th></tr></thead><tbody>' + rec + '</tbody></table></div>',
           '<h2>宝箱の中身</h2><div class="tbl"><table><thead><tr><th>場所</th><th>中身</th></tr></thead><tbody>' + chests + '</tbody></table></div>']
    page('items.html', '道具と宝箱', ''.join(out), [('', '道具')])

def build_mysteries():
    out = ['<p class="lead">町ごとの事件です。現場を1つ解決するたびに手がかりが1つ集まり、そろうと犯人がわかります。</p>']
    for town, my in W['mysteries'].items():
        sts = [sid for sid in W['stages'] if sid.split('-')[0] == town and W['stages'][sid].get('clue')]
        cl = ''.join(f'<li>{stage_link(s, 0)}：<b>{e(W["stages"][s]["clue"]["name"])}</b><br><small>{e(W["stages"][s]["clue"]["text"])}</small></li>' for s in sts)
        out.append(f'<section class="stage"><h3>🔎 {e(my["title"])}</h3><p class="stats">{e(area_name(town))}</p><ul>{cl}</ul>'
                   f'<details class="spoiler"><summary>⚠ ネタバレ：犯人を見る</summary>{say(my.get("reveal", []))}</details></section>')
    page('mysteries.html', '事件と手がかり', ''.join(out), [('', '事件')])

def build_battle():
    cmd = {'cols': ['コマンド', 'すること', '問題'], 'rows': [
        ['たたかう', '問題に答えて攻撃。まちがえると、はずれ', globals().get('ATTACK', '3択')], ['じゅもん', 'MPを2使って攻撃', SPELL], ['とくぎ', '覚えたとくぎ（「とくぎ一覧」）', 'とくぎによる'],
        ['ぼうぎょ', '味方全員が身を守る。次の受け流しで正解すると、かならずミスにできる', 'なし'], ['どうぐ', 'やくそうなどを使う', 'なし'], ['にげる', 'ふつうの戦いでは、だいたい逃げられる。ボス戦では逃げられない', 'なし']]}
    mul = {'cols': ['状態', '味方の攻撃のダメージ'], 'rows': [['すばやい正解（会心の一撃）', '1.6倍'], ['連続正解', '2回目から1回ごとに＋15％（最大＋45％）'], ['見抜いた（正体がわかった）', '1.5倍'], ['くずれた', '2倍']]}
    def t(x):
        head = ''.join(f'<th scope="col">{e(c)}</th>' for c in x['cols'])
        rows = ''.join('<tr>' + ''.join((f'<th scope="row">{e(c)}</th>' if i == 0 else f'<td data-l="{e(x["cols"][i])}">{e(c)}</td>') for i, c in enumerate(r)) + '</tr>' for r in x['rows'])
        return f'<div class="tbl stack"><table><thead><tr>{head}</tr></thead><tbody>{rows}</tbody></table></div>'
    # ゲーム画面の見方（ボス戦の写真に番号）
    first = next((W['stages'][x]['enemy'] for mid in ORDER for ev in W['maps'][mid]['events'] if ev['type'] == 'stage' for x in [ev['id']] if W['stages'][x].get('boss')), None)
    view = ''
    if first and os.path.exists(os.path.join(G, 'img', 'battle', first + '.jpg')):
        pins = [(1, 94, 6, '敵の名前と、いまの状態'), (2, 86, 12, '敵のHP（赤いバー）'), (3, 80, 30, '敵の絵。札の言葉や数字は、覚える手がかり'), (4, 47, 74, '味方のHPとMP'), (5, 92, 89, 'メッセージ（タップで次へ）')]
        marks = ''.join(f'<span class="pin k-stage" style="left:{x}%;top:{y}%">{n}</span>' for n, x, y, _ in pins)
        rows = ''.join(f'<li><span class="n k-stage">{n}</span><div>{e(t)}</div></li>' for n, _, _, t in pins)
        state = {'cols': ['名前のあとの印', '意味'], 'rows': [['（再生中）', '毎ターンHPが回復する。正体を見抜くまで、とどめをさせない'], ['（見抜いた）', '正体がわかった。再生が止まり、ダメージ1.5倍'], ['（予告中！）', '大技の前ぶれ。次のターンの問題に正しく答えると不発'], ['（仲間呼び！）', '仲間を呼ぶ前ぶれ。正しく答えると仲間は帰る'], ['（くずれた）', 'こうげきのダメージ2倍。ボスは、このときだけとどめをさせる']]}
        hd = ''.join(f'<th scope="col">{e(c)}</th>' for c in state['cols'])
        rw = ''.join(f'<tr><th scope="row">{e(r[0])}</th><td>{e(r[1])}</td></tr>' for r in state['rows'])
        view = (f'<h2 id="view">ゲーム画面の見方</h2><figure class="map"><div class="mapwrap" style="max-width:390px"><img src="img/battle/{first}.jpg" alt="戦いの画面の例" width="390" height="470">{marks}</div></figure>'
                f'<ul class="evlist">{rows}</ul><div class="tbl"><table><thead><tr>{hd}</tr></thead><tbody>{rw}</tbody></table></div>')
    body = (box('memo', 'ここだけは覚える', ['魔物のこうげきのとき、問題が出ます。正解するとダメージが4分の1。すばやく正解すると、かわしてミスにできます。',
                                          '「すばやく」＝ヒントや「迷ったけど決定」を使わず、8秒以内（長い問題は12秒以内）に正解すること。',
                                          '「再生」する魔物は、正体を見抜かないと、とどめをさせません。',
                                          'ボスは、「くずれた」ときしか、とどめをさせません。',
                                          '大技の予告が出たら、次のターンの問題（たいさく）に正しく答えると、大技は不発になり、敵がくずれます。'])
            + view + '<h2>コマンド</h2>' + t(cmd)
            + '<h2>ダメージが大きくなる状態</h2>' + t(mul)
            + '<h2>敵の行動</h2><ul class="flow">'
            + '<li><b>こうげき</b>：問題が出る。正解でダメージ4分の1、早く正解すればミス。「ぼうぎょ」中は、正解すればかならずミス。</li>'
            + '<li><b>再生</b>：見抜いていない敵は、毎ターンHPが回復する。</li>'
            + f'<li><b>予告 → 大技</b>：予告の問題に、次のターンで正しく答えれば不発（敵はくずれる）。まちがえると、味方全員に大ダメージ。予告中に「{GUARD}」を使っておくと、大技のダメージが半分。</li>'
            + '<li><b>仲間を呼ぶ</b>：呼ぶ魔物がいる敵は、4ターン目（ボスは7ターン目にも）に仲間呼びの予告をする。</li></ul>'
            + box('miss', '区別して覚える', ['ボスは「にげる」ができない。準備してから入る。', f'「{GUARD}」は、予告が出ていないときに使っても効果がない（MPは使わない）。', f'見抜いた敵に「{IDENTIFY}」は使えない（「もう見抜いた」と出る）。'])
            + box('hint', 'ゲームの中でも教えてくれます', ['はじめての戦い・はじめてのボス・はじめての予告・はじめての仲間呼び・再生する魔物と会ったときに、案内役がしくみを説明します。', 'はじめて勝ったときには、記録（セーブ）のつけ方も教えてくれます。'])
            + box('hint', '負けてしまったら', [f'最後に休んだ{INN}にもどります。失うものはありません。', '前の現場で経験値をためてレベルを上げる。', 'その現場の「覚えること」「区別して覚える」を読んでから、もう一度。']))
    page('battle.html', '戦いのしくみ', body, [('', '戦いのしくみ')])



def build_study():
    # 表
    body = ['<p class="lead">ゲームの「まとめ表」をすべてのせています。表は横にスクロールできます。</p>']
    body.append('<ul>' + ''.join(f'<li><a href="#{t["id"]}">{e(t["title"])}</a></li>' for t in OB['tables']) + '</ul>')
    for t in OB['tables']:
        body.append(f'<section id="{t["id"]}"><h2>{e(t["title"])}</h2>{table_html(t, cap=False)}</section>')
    page('study/tables.html', 'まとめ表', ''.join(body), [('study/index.html', '勉強'), ('', 'まとめ表')])
    # 絵で覚える（ゲームのメニュー「絵で覚える」と同じ絵：data/shisetsu.json）
    P = json.load(open(os.path.join(ROOT, 'data', 'shisetsu.json'), encoding='utf-8'))
    GN = lambda f: '製造所等（12種類）' if f['group'] in ('製造所', '貯蔵所', '取扱所') else f['group']
    order = ['製造所等（12種類）', 'きほん', 'きまり', '運ぶきまり', '燃焼と消火']
    groups = sorted(dict.fromkeys(GN(f) for f in P), key=lambda g: order.index(g) if g in order else 99)
    out = ['<p class="lead">ゲームの「絵で見る」「絵で覚える」と同じ絵です。絵と要点で確かめてから、覚えるポイントを読みましょう。</p>',
           '<ul>' + ''.join(f'<li><a href="#g{i}">{e(g)}</a>（{sum(1 for f in P if GN(f) == g)}枚）</li>' for i, g in enumerate(groups)) + '</ul>']
    for i, g in enumerate(groups):
        out.append(f'<h2 id="g{i}">{e(g)}</h2>')
        for f in P:
            if GN(f) != g: continue
            out.append(f'<figure class="fig" id="pic-{e(f["id"])}"><figcaption>{e(f["name"])}（{e(f["short"])}）</figcaption>{f["svg"]}'
                       f'<p class="fig-note"><b>ひとことで：</b>{e(f["analogy"])}</p><p class="fig-note"><b>覚えるポイント：</b>{rich(f["point"])}</p></figure>')
    page('study/pics.html', '絵で覚える', ''.join(out), [('study/index.html', '勉強'), ('', '絵で覚える')])
    # まちがえやすい（分野ごと）
    rows = ''.join(f'<tr><th scope="row">{e(k)}</th><td>{rich(v["text"])}</td></tr>' for k, v in OB['tip'].items())
    page('study/miss.html', '区別して覚えるところ一覧', box('hint', '使い方', ['左の分野で問題が出たら、右の1行を思い出す。', 'くわしくは、まとめ表で確かめる。']) + f'<div class="tbl"><table><thead><tr><th>分野</th><th>区別して覚えるところ</th></tr></thead><tbody>{rows}</tbody></table></div>', [('study/index.html', '勉強'), ('', '区別して覚える')])
    # 要点・問題（町ごと）
    for gname, towns in STUDY_GROUPS:
        for town in towns:
            sids = [s for s in W['stages'] if s.split('-')[0] == town]
            mid = STAGE_MAP.get(sids[0]) if sids else None
            out = []
            for sid in sids:
                s = W['stages'][sid]; qs = qs_for_stage(sid)
                core = stage_core(s)
                out.append(f'<section id="{sid}"><h2>{"👑 " if s.get("boss") else ""}{e(s["name"])}（{len(qs)}問）</h2>' + box('memo', '覚えること', core) + figs(sid)
                           + ''.join(q_html(q, i + 1) for i, q in enumerate(qs)) + '</section>')
            title = f'{area_name(town)}の要点と問題'
            page(f'study/q-{town}.html', title, ('<p class="lead">答えは「答えと解説を見る」をタップすると出ます。先に自分で考えてから開きましょう。</p>' + ''.join(out)), [('study/index.html', '勉強'), ('', title)])
    # 要点まとめ（分野ごとに要点だけ）と、試験直前まとめ
    last = []
    for gi, (gname, towns) in enumerate(STUDY_GROUPS):
        out = [box('hint', '読み方', ['現場の順に「覚えること」だけを並べています。くわしくは各見出しの「問題へ」から。'])]
        for town in towns:
            out.append(f'<h2>{e(area_name(town))}</h2>')
            for sid in [x for x in W['stages'] if x.split('-')[0] == town]:
                st = W['stages'][sid]; core = stage_core(st)
                if not core: continue
                out.append(f'<section class="stage" id="{sid}"><h3>{"👑 " if st.get("boss") else ""}{e(st["name"])} <a class="tag" href="q-{town}.html#{sid}">問題へ</a></h3><ul>' + ''.join(f'<li>{rich(c)}</li>' for c in core) + '</ul>' + figs(sid) + '</section>')
        page(f'study/points-{gi}.html', f'要点：{gname}', ''.join(out), [('study/index.html', '勉強'), ('', f'要点：{gname}')])
        tps = collections.Counter(q['topic'] for q in Q if q['town'] in towns and q['pool'] != 'mock')
        miss, tabs = [], []
        for tp, _ in tps.most_common():
            t = tip_for(tp)
            if not t: continue
            if t['text'] not in miss: miss.append(t['text'])
            if t.get('table') in TABLES and t['table'] not in tabs: tabs.append(t['table'])
        memo = [n for t in tabs for n in (TABLES[t].get('notes') or []) if not n.startswith('まちがえやすい')]
        miss += [n.replace('まちがえやすい：', '') for t in tabs for n in (TABLES[t].get('notes') or []) if n.startswith('まちがえやすい')]
        if memo or miss:
            last.append(f'<h2>{e(gname)}</h2>' + box('memo', 'ここだけは覚える', list(dict.fromkeys(memo))) + box('miss', '区別して覚える', list(dict.fromkeys(miss)))
                        + '<p class="rel">表：' + '、'.join(f'<a href="tables.html#{t}">{e(TABLES[t]["title"])}</a>' for t in tabs) + '</p>')
    page('study/last.html', '試験直前：ここだけは覚える', '<p class="lead">試験の前に、ここだけ読み返しましょう。分野ごとに「覚えること」と「区別して覚えるところ」を短くまとめました。</p>' + ''.join(last), [('study/index.html', '勉強'), ('', '試験直前')])
    # 出題範囲
    kid_stage = collections.defaultdict(set)
    for q in Q:
        if q['pool'] == 'mock': continue
        for sid in W['stages']:
            pass
    rows = []
    for it in SYL['items']:
        towns = sorted({q['town'] for q in Q if q['pool'] != 'mock' and any(q['knowledge_id'].startswith(p) for p in it['kid_prefixes'])})
        links = '、'.join(f'<a href="q-{t}.html">{e(area_name(t))}</a>' for t in towns if t in {x for _, ts in STUDY_GROUPS for x in ts})
        rows.append(f'<tr><th scope="row">{e(it["item"])}</th><td>{e(it["subject"])}</td><td>{e(it["area"])}</td><td>{links}</td></tr>')
    page('study/range.html', '出題範囲のチェックリスト', '<p class="lead">試験に出る項目と、どこで勉強できるかの一覧です（このゲーム独自の分け方。公式の項目表ではありません）。</p><div class="tbl"><table><thead><tr><th>項目</th><th>科目</th><th>分野</th><th>勉強できる所</th></tr></thead><tbody>' + ''.join(rows) + '</tbody></table></div>', [('study/index.html', '勉強'), ('', '出題範囲')])
    # 勉強トップ
    gl = ''
    for gname, towns in STUDY_GROUPS:
        cards = ''.join(f'<a class="card" href="q-{t}.html"><b>{e(area_name(t))}</b><small>{sum(len(qs_for_stage(s)) for s in W["stages"] if s.split("-")[0] == t)}問・要点</small></a>' for t in towns)
        gl += f'<h2>{e(gname)}</h2><div class="cards">{cards}</div>'
    members = ''.join(f'<li><b>{e(v["name"])}</b>' + (f'（{e(v["subject"])}）' if v.get('subject') else '') + '<ul>' + ''.join(f'<li>{rich(x)}</li>' for x in v.get('tips', [])) + '</ul></li>' for v in CH['members'].values())
    body = ('<p class="lead">ゲームをしなくても、ここだけで勉強できます。表 → 要点 → 問題 の順がおすすめです。</p>'
            + '<div class="cards"><a class="card" href="last.html" style="border:2px solid var(--brand)"><b>⏰ 試験直前：ここだけは覚える</b><small>分野ごとの「覚える」と「区別して覚える」</small></a>'
            + ''.join(f'<a class="card" href="points-{gi}.html"><b>📝 要点：{e(g)}</b><small>現場の「覚えること」を続けて読む</small></a>' for gi, (g, _) in enumerate(STUDY_GROUPS))
            + '<a class="card" href="pics.html"><b>🖼 絵で覚える</b><small>施設・きまり・燃焼と消火を、絵と要点で</small></a>'
            + '<a class="card" href="tables.html"><b>📊 まとめ表</b><small>6つの類・第4類の品名・保安距離・消火設備など ' + str(len(OB['tables'])) + ' 枚</small></a>'
            + '<a class="card" href="miss.html"><b>⚠️ 区別して覚える一覧</b><small>分野ごとの大事な1行</small></a>'
            + '<a class="card" href="range.html"><b>✅ 出題範囲</b><small>項目と、勉強できる所</small></a></div>'
            + box('memo', '案内役のアドバイス', [] ) .replace('<ul></ul>', '') + (f'<section class="box memo"><h2>✅ 案内役のアドバイス</h2><ul>{members}</ul></section>')
            + gl)
    page('study/index.html', '勉強（表・要点・問題）', body, [('', '勉強')])

def build_index():
    n_q = sum(1 for q in Q if q['pool'] != 'mock')
    cards = ''.join(f'<a class="card" href="{h}"><b>{e(t)}</b></a>' for h, t in NAV[1:])
    cards += '<a class="card" href="study/pics.html"><b>🖼 絵で覚える</b><small>製造所等12種類・保安距離・消火など、絵と要点で覚える</small></a>'
    cards += '<a class="card" href="battle.html#view"><b>🎮 ゲーム画面の見方</b><small>戦いの画面の印の意味（再生中・予告中・くずれた など）</small></a>'
    body = (f'<p class="lead">{GAME}を、迷わずに最後まで進めるための攻略サイトです。地図・ボスの倒し方に加えて、表・要点・問題（{n_q}問）で、ここだけでも勉強できます。</p>'
            + box('memo', 'はじめての人へ', [GOAL, FLOW, '迷ったら「攻略チャート」の順に進む。'])
            + f'<div class="cards">{cards}</div>'
            + '<h2>地方から探す</h2><div class="cards">' + ''.join(f'<a class="card" href="world.html#{r[0]}"><b>{e(r[1])}</b><small>{e(r[2])}</small></a>' for r in REGIONS) + '</div>')
    page('index.html', f'{GAME} 攻略トップ', body)

if __name__ == '__main__':
    build()
    n = sum(len(fs) for _, _, fs in os.walk(G))
    print('ok files', n)
