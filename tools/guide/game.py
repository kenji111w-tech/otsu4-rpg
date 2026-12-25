# 攻略サイトの、このゲームだけの設定（tools/guide/build.py が読む）
GAME = '乙4RPG'
GOAL = 'ゲームの目的：町の事件を解決しながら、危険物取扱者（乙種第4類）の知識を学ぶ。'
FLOW = '進め方：町の現場に入る → 授業を聞く → 魔物と戦う（問題に答える）→ 手がかりを集める → ボスを倒す。'
IDENTIFY = '物質識別'   # 正体を見抜くとくぎ
GUARD = '危険察知'      # 予告中に身構えるとくぎ
TUTORIAL = 'はじまり（チュートリアル）'
WHERE_TUTORIAL = 'チュートリアル・草原など'
ASK = 'こまったら、町の消防署・案内役に話しかけると、次に行く所を教えてくれます。'
EXIT_NOTE = '町の出口の中には、ボスを倒すまで通れないものがあります。'
CHART_SKIP = ('village', 'field')   # 現場がなくてもチャートにのせる場所
REGIONS = [
    ('start', 'はじまりの村', '旅のはじまり。戦い方を覚える。', ['village', 'field']),
    ('law', '法令の国', '危険物の法令。指定数量・許可・保安・位置構造設備・貯蔵運搬。', ['town1', 'field2', 'town2', 'field3', 'town3', 'dungeon1', 'pass2', 'castle3']),
    ('phys', '燃焼と化学の地方', '物理・化学。燃えるしくみ・消火・熱・化学。', ['town4', 'town5', 'dungeon4', 'tower5']),
    ('d4', '危険物の国（第4類）', '第4類の品名ごとの性質と消火。', ['town6', 'town7', 'town8', 'town9', 'town10', 'town11', 'town12', 'field4']),
    ('last', '試練の塔', '最後の塔。全分野からの総まとめ。', ['tower6']),
    ('other', 'ほかの類の地方', '第1・2・3・5・6類の性質と消火（乙4では他の類の概要が出る）。', ['fire1', 'fire2', 'fire3', 'fire5', 'fire6']),
]

STUDY_GROUPS = [('法令', ['L1', 'L2', 'L3', 'Q1', 'Q2', 'D1', 'D2', 'D3']), ('物理・化学', ['P1', 'P2', 'P3', 'P4']),
                ('性質・消火（第4類）', ['H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'H7', 'H8']), ('他の類', ['R1', 'R2', 'R3', 'R5', 'R6']), ('総まとめ', ['F'])]
INN = '宿屋'
SHOP = '道具屋'
SPELL = '5択'   # じゅもんの問題の形

# 攻略サイトの図（ステージIDごと）。数字は docs/FACTS.md の出典で確かめたもの
def _flash_fig():
    x0, w, lo, hi = 96, 236, -40, 260
    X = lambda t: x0 + (t - lo) * w / (hi - lo)
    rows = [('特殊引火物', lo, -20, '#f6c7c0', '引火点−20℃以下で沸点40℃以下｜または、発火点100℃以下'),
            ('第1石油類', lo, 21, '#f9d9b5', '21℃未満'), ('第2石油類', 21, 70, '#fbe9a8', '21℃以上70℃未満'),
            ('第3石油類', 70, 200, '#d8ecb8', '70℃以上200℃未満'), ('第4石油類', 200, 250, '#bfe3e8', '200℃以上250℃未満'),
            ('動植物油類', lo, 250, '#e3dcf2', '250℃未満（動植物から取った油）')]
    ys, yy = [], 34
    for r in rows: ys.append(yy); yy += 44 + (14 if '｜' in r[4] else 0)
    H = yy + 30
    o = [f'<svg viewBox="0 0 340 {H}" role="img" aria-label="第4類の品名と引火点の範囲" style="width:100%;max-width:520px;display:block;margin:8px auto">',
         '<style>.t{font:12px sans-serif;fill:#222}.s{font:11px sans-serif;fill:#333}.b{font:bold 12px sans-serif;fill:#222}</style>']
    for t in (-20, 21, 70, 200, 250):
        o.append(f'<line x1="{X(t):.1f}" y1="26" x2="{X(t):.1f}" y2="{H-26}" stroke="#999" stroke-dasharray="3 3"/>')
        o.append(f'<text class="s" x="{X(t):.1f}" y="{H-10}" text-anchor="middle">{t}</text>')
    o.append(f'<text class="s" x="{x0}" y="16">引火点（℃）→ 液温がこれ以上で引火のおそれ</text>')
    for i, (name, a, b, col, note) in enumerate(rows):
        y = ys[i]
        o.append(f'<text class="b" x="4" y="{y+15}">{name}</text>')
        o.append(f'<rect x="{X(a):.1f}" y="{y+2}" width="{X(b)-X(a):.1f}" height="18" rx="4" fill="{col}" stroke="#666"/>')
        for j, part in enumerate(note.split('｜')): o.append(f'<text class="s" x="{x0 - 60 if '｜' in note else x0}" y="{y+36+j*14}">{part}</text>')
    o.append('</svg>')
    return ''.join(o)

def _qty_fig():
    import math
    rows = [('特殊引火物', 50, None), ('第1石油類', 200, 400), ('アルコール類', 400, None), ('第2石油類', 1000, 2000),
            ('第3石油類', 2000, 4000), ('第4石油類', 6000, None), ('動植物油類', 10000, None)]
    x0, w = 92, 150
    L = lambda v: w * (math.log10(v) - 1) / 3   # 10L〜10,000L を対数で
    H = 30 + len(rows) * 34 + 8
    o = [f'<svg viewBox="0 0 340 {H}" role="img" aria-label="第4類の指定数量" style="width:100%;max-width:520px;display:block;margin:8px auto">',
         '<style>.s{font:11px sans-serif;fill:#333}.b{font:bold 12px sans-serif;fill:#222}.n{font:bold 12px sans-serif;fill:#1d3d6b}</style>',
         f'<text class="s" x="{x0}" y="14">単位L　青＝水に溶けない　点線＝水に溶ける</text>']
    for i, (name, v, v2) in enumerate(rows):
        y = 26 + i * 34
        o.append(f'<text class="b" x="4" y="{y+14}">{name}</text>')
        if v2: o.append(f'<rect x="{x0}" y="{y+2}" width="{L(v2):.1f}" height="16" rx="3" fill="#fff" stroke="#3b6aa8" stroke-dasharray="4 2"/>')
        o.append(f'<rect x="{x0}" y="{y+2}" width="{L(v):.1f}" height="16" rx="3" fill="#a9c4e8" stroke="#3b6aa8"/>')
        lab = f'{v:,}' + (f' / {v2:,}' if v2 else '')
        o.append(f'<text class="n" x="{x0 + w + 6}" y="{y+15}">{lab}</text>')
    o.append('</svg>')
    return ''.join(o)

# 施設の絵と要点（data/shisetsu.json。ゲームの「絵で見る」と同じ絵）
import json as _json, pathlib as _pl
_SH = {f['id']: f for f in _json.loads((_pl.Path(__file__).resolve().parents[2] / 'data' / 'shisetsu.json').read_text())}
_W = _json.loads((_pl.Path(__file__).resolve().parents[2] / 'data' / 'world.json').read_text())
def _pic(k):
    f = _SH[k]; return (f"絵：{f['name']}（{f['short']}）", f['svg'], f"ひとことで：{f['analogy']}　覚えるポイント：{f['point']}")
FIGURES = {
    'L1-2': [('図：第4類は引火点で分ける', _flash_fig(), 'アルコール類は引火点ではなく「炭素の数が1〜3個」で決まります。')],
    'L1-3': [('図：第4類の指定数量', _qty_fig(), '棒の長さは目安です（10倍ごとに同じ長さ）。水に溶けるものは、第1〜第3石油類だけ2倍になります。')],
}
for _sid, _st in _W['stages'].items():
    if _st.get('pics'): FIGURES.setdefault(_sid, []).extend(_pic(k) for k in _st['pics'])

# 分野（topic）が oboe.js の __OTHER にあるときに出す予備のこつ（build.py の tip_for が使う）
OTHER_TIP = {'table': 'rui', 'text': '酸化性なのは1類（固体）と6類（液体）。液体だけの類は4類と6類。'}
