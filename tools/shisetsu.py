# 製造所等12種類の絵（自作の SVG）と、身近なもののたとえ → data/shisetsu.json
# たとえ・説明は公的資料で確かめたものだけ（docs/FACTS.md「製造所等の絵とたとえ」）
import json, pathlib

W, H = 240, 150
SKY, GROUND, LINE = '#e8f2fb', '#d9c9a3', '#3a3a48'
FIRE = '#e2401c'

def svg(body, alt):
    return (f'<svg viewBox="0 0 {W} {H}" class="shisetsu-svg" role="img" aria-label="{alt}">'
            f'<rect width="{W}" height="{H}" fill="{SKY}"/>' + body + '</svg>')

def ground(y=118):
    return f'<rect x="0" y="{y}" width="{W}" height="{H-y}" fill="{GROUND}"/><line x1="0" y1="{y}" x2="{W}" y2="{y}" stroke="#a89060" stroke-width="2"/>'

def label(x, y, t, size=11, col='#222', anchor='middle', bold=True):
    return f'<text x="{x}" y="{y}" font-size="{size}" fill="{col}" text-anchor="{anchor}" font-weight="{"bold" if bold else "normal"}" font-family="sans-serif">{t}</text>'

def drum(x, y, s=1.0, col='#4a7ab8'):
    w, h = 16 * s, 22 * s
    return (f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="2" fill="{col}" stroke="{LINE}" stroke-width="1.2"/>'
            f'<line x1="{x}" y1="{y+h*.33}" x2="{x+w}" y2="{y+h*.33}" stroke="{LINE}" stroke-width=".8"/>'
            f'<line x1="{x}" y1="{y+h*.66}" x2="{x+w}" y2="{y+h*.66}" stroke="{LINE}" stroke-width=".8"/>')

def can(x, y, col='#c8a040'):
    return f'<rect x="{x}" y="{y}" width="11" height="14" rx="1.5" fill="{col}" stroke="{LINE}" stroke-width="1"/><rect x="{x+3}" y="{y-3}" width="5" height="3" fill="{LINE}"/>'

def hlabel(x, y):  # 「危」の標識（黒地に黄色の文字の板を簡単にしたもの）
    return f'<rect x="{x}" y="{y}" width="16" height="16" fill="#222"/>' + label(x + 8, y + 12.5, '危', 11, '#f2d23a')

def flame(x, y, s=1):
    return f'<path d="M{x} {y} q{-6*s} {-8*s} 0 {-16*s} q{6*s} {8*s} 0 {16*s}z" fill="{FIRE}"/>'

FAC = []
def add(id, group, name, short, analogy, point, body, src):
    FAC.append(dict(id=id, group=group, name=name, short=short, analogy=analogy, point=point, svg=svg(body, name), src=src))

# 1 製造所：危険物を作る工場
add('seizo', '製造所', '製造所', '危険物を作る工場',
    'ジャムを作る工場のように、危険物そのものを「作る」ための工場です。',
    '「作る」なら製造所。作るのが目的でなければ、工場でも一般取扱所になることがあります。',
    ground() + '<rect x="30" y="58" width="120" height="60" fill="#c9cdd6" stroke="#3a3a48" stroke-width="1.5"/>'
    '<path d="M30 58 l20 -18 l0 18 l20 -18 l0 18 l20 -18 l0 18 l20 -18 l0 18 l20 -18 l0 18" fill="#b7bcc8" stroke="#3a3a48" stroke-width="1.5"/>'
    '<rect x="160" y="30" width="14" height="88" fill="#9aa0ad" stroke="#3a3a48" stroke-width="1.5"/>'
    '<circle cx="167" cy="22" r="7" fill="#ddd"/><circle cx="178" cy="14" r="5" fill="#e8e8e8"/>'
    '<rect x="44" y="80" width="18" height="38" fill="#7a5a3a"/><rect x="78" y="78" width="26" height="16" fill="#a9d0f0" stroke="#3a3a48"/>'
    + drum(186, 96) + drum(204, 96) + hlabel(116, 76) + label(120, 140, '危険物を「作る」', 12),
    '消防庁「消防庁の組織および所掌業務」（製造所＝危険物を製造する施設）、e-カレッジ「危険物施設の区分」')

# 2 屋内貯蔵所：容器のまま並べる倉庫
add('okunai', '貯蔵所', '屋内貯蔵所', '容器のまま置く倉庫',
    'ドラム缶などの容器に入れたまま、建物の中にしまっておく倉庫のイメージです。タンクは使いません。',
    '屋内＋タンクなし＝屋内貯蔵所。屋内＋タンク＝屋内タンク貯蔵所。',
    ground() + '<rect x="40" y="48" width="160" height="70" fill="#efe6d2" stroke="#3a3a48" stroke-width="1.5"/>'
    '<path d="M32 50 L120 22 L208 50z" fill="#b5544a" stroke="#3a3a48" stroke-width="1.5"/>'
    + ''.join(drum(54 + i * 22, 92) for i in range(6)) + ''.join(drum(65 + i * 22, 68, .9, '#5a8ac8') for i in range(4))
    + hlabel(178, 54) + label(120, 140, '屋内に、容器のまま（タンクなし）', 12),
    '消防庁「消防庁の組織および所掌業務」（屋内貯蔵所＝屋内に設置し、タンクを用いない）')

# 3 屋外タンク貯蔵所：屋外の大きなタンクと防油堤
add('okugai_tank', '貯蔵所', '屋外タンク貯蔵所', '外に置いた大きなタンク',
    '建物の外に置いた大きなタンクです。まわりを低い壁（防油堤）で囲み、漏れた油が広がらないようにします。',
    'タンクのまわりの低い壁＝防油堤。',
    ground() + '<rect x="18" y="104" width="204" height="14" fill="#b9b2a2" stroke="#3a3a48" stroke-width="1.2"/>'
    '<rect x="26" y="110" width="188" height="8" fill="' + GROUND + '"/>'
    '<rect x="50" y="44" width="80" height="66" fill="#e9edf2" stroke="#3a3a48" stroke-width="1.5"/><ellipse cx="90" cy="44" rx="40" ry="8" fill="#dfe4ea" stroke="#3a3a48" stroke-width="1.5"/>'
    '<rect x="146" y="70" width="52" height="40" fill="#e9edf2" stroke="#3a3a48" stroke-width="1.5"/><ellipse cx="172" cy="70" rx="26" ry="6" fill="#dfe4ea" stroke="#3a3a48" stroke-width="1.5"/>'
    + hlabel(82, 70) + label(236, 84, '防油堤↓', 10, '#5a3a1a', 'end') + label(120, 140, '屋外に、大きなタンク', 12),
    '消防庁 e-カレッジ「危険物施設の区分」（屋外にあるタンク）、危険物の規制に関する政令第11条（防油堤）')

# 4 屋内タンク貯蔵所：建物の中の部屋に置いたタンク
add('okunai_tank', '貯蔵所', '屋内タンク貯蔵所', '建物の中の部屋にあるタンク',
    '家の中に大きな水がめ専用の部屋をつくるように、建物の中の、タンク専用の部屋に置いたタンクです。',
    '平屋建の建物のタンク専用室に置く。容量は指定数量の40倍以下（第4石油類・動植物油類以外の第4類は20,000L以下）。',
    ground() + '<rect x="30" y="40" width="180" height="78" fill="#efe6d2" stroke="#3a3a48" stroke-width="1.5"/>'
    '<rect x="26" y="34" width="188" height="8" fill="#8a8a96" stroke="#3a3a48"/>'
    '<rect x="60" y="54" width="120" height="64" fill="#f7f3ea" stroke="#3a3a48" stroke-width="1.2" stroke-dasharray="4 2"/>'
    '<rect x="84" y="72" width="72" height="40" rx="10" fill="#e9edf2" stroke="#3a3a48" stroke-width="1.5"/>'
    + hlabel(112, 84) + label(120, 67, 'タンク専用室', 10, '#5a3a1a') + label(120, 140, '屋内に、タンク', 12),
    '消防庁 e-カレッジ「危険物施設の区分」（屋内にあるタンク）、危険物の規制に関する政令第12条')

# 5 地下タンク貯蔵所：地面の下に埋めたタンク
add('chika', '貯蔵所', '地下タンク貯蔵所', '地面の下に埋めたタンク',
    '地面の下に埋めたタンクです。ガソリンスタンドの地下にも同じようなタンクがありますが、そちらはガソリンスタンド（給油取扱所）の一部として数えます。',
    '地下タンク「だけ」の施設が地下タンク貯蔵所。ガソリンスタンドの地下タンクは給油取扱所の一部。',
    '<rect x="0" y="0" width="240" height="56" fill="' + SKY + '"/><rect x="0" y="56" width="240" height="94" fill="#c9b78f"/>'
    '<line x1="0" y1="56" x2="240" y2="56" stroke="#7a6040" stroke-width="2"/>'
    '<rect x="50" y="72" width="140" height="56" fill="#b5ab98" stroke="#3a3a48" stroke-width="1.2"/>'
    '<rect x="62" y="82" width="116" height="38" rx="18" fill="#e9edf2" stroke="#3a3a48" stroke-width="1.5"/>'
    '<rect x="110" y="40" width="8" height="42" fill="#7a7a86"/><rect x="104" y="34" width="20" height="8" fill="#5a5a66"/>'
    + hlabel(112, 92) + label(194, 50, '地面', 10, '#5a3a1a') + label(120, 144, '地面の下に、タンク', 12),
    '消防庁 e-カレッジ「危険物施設の区分」（地盤面下に埋没されているタンク）、福岡市消防局「危険物施設の審査指針」（令第17条第1項第7号の専用タンクは給油取扱所の申請に含む）')

# 6 簡易タンク貯蔵所：小さなタンク
add('kani', '貯蔵所', '簡易タンク貯蔵所', '小さなタンク（600L以下）',
    '小さなタンク（簡易タンク）で危険物をためる所です。たとえば、たまにしか給油しない自家用の小さな給油設備がこれにあたることがあります。',
    '1基600L以下、1つの簡易タンク貯蔵所に3基まで。同じ品質のものは2基置けない。',
    ground() + ''.join(
        f'<rect x="{40+i*58}" y="70" width="42" height="48" rx="6" fill="#e9edf2" stroke="#3a3a48" stroke-width="1.5"/>'
        f'<rect x="{57+i*58}" y="62" width="8" height="8" fill="#7a7a86"/>' + label(61 + i * 58, 100, '600L', 10, '#1d3d6b')
        for i in range(3)) + label(120, 140, '小さなタンク　3基まで', 12),
    '消防庁 e-カレッジ「危険物施設の区分」（簡易タンク）、福山市消防局 審査基準（自家用の給油設備で給油の機会が少ないもの）、危険物の規制に関する政令第14条')

# 7 移動タンク貯蔵所：タンクローリー
add('ido', '貯蔵所', '移動タンク貯蔵所', 'タンクローリー',
    'タンクローリーです。車に固定したタンクで危険物を運びます。',
    'タンクは30,000L以下。中は4,000L以下ごとに仕切る。',
    ground(122) + '<rect x="30" y="58" width="132" height="44" rx="20" fill="#e9edf2" stroke="#3a3a48" stroke-width="1.5"/>'
    '<line x1="74" y1="60" x2="74" y2="100" stroke="#3a3a48"/><line x1="118" y1="60" x2="118" y2="100" stroke="#3a3a48"/>'
    '<rect x="166" y="62" width="44" height="42" rx="6" fill="#d8573a" stroke="#3a3a48" stroke-width="1.5"/><rect x="186" y="68" width="18" height="14" fill="#a9d0f0" stroke="#3a3a48"/>'
    '<rect x="26" y="100" width="188" height="8" fill="#5a5a66"/>'
    + ''.join(f'<circle cx="{x}" cy="114" r="9" fill="#2a2a32"/><circle cx="{x}" cy="114" r="3.5" fill="#999"/>' for x in (52, 82, 150, 196))
    + hlabel(88, 72) + label(120, 144, 'タンクローリー', 12),
    '消防庁「消防庁の組織および所掌業務」（移動タンク貯蔵所＝タンクローリー）、危険物の規制に関する政令第15条')

# 8 屋外貯蔵所：屋外の置き場
add('okugai', '貯蔵所', '屋外貯蔵所', '外の置き場（タンクなし）',
    '建物の外の囲いの中に、ドラム缶などの容器のまま置いておく場所です。タンクは使いません。',
    '置ける第4類は、引火点0℃以上の第1石油類・アルコール類・第2〜第4石油類・動植物油類。ガソリン（引火点が0℃より低い）は置けない。',
    ground() + '<rect x="24" y="78" width="192" height="40" fill="none" stroke="#7a6040" stroke-width="2" stroke-dasharray="6 3"/>'
    + ''.join(f'<line x1="{x}" y1="70" x2="{x}" y2="118" stroke="#7a6040" stroke-width="3"/>' for x in (24, 88, 152, 216))
    + ''.join(drum(40 + i * 24, 92) for i in range(7))
    + '<circle cx="200" cy="26" r="12" fill="#f7d34a"/>' + label(120, 140, '屋外に、容器のまま（タンクなし）', 12),
    '消防庁「消防庁の組織および所掌業務」（屋外貯蔵所＝屋外に設置し、タンクを用いない）、危険物の規制に関する政令第2条第7号')

# 9 給油取扱所：ガソリンスタンド
add('kyuyu', '取扱所', '給油取扱所', 'ガソリンスタンド',
    'ガソリンスタンドです。地下のタンクも含めて、全体が給油取扱所です。',
    '間口10m以上・奥行6m以上の給油空地をとる。地下の専用タンクも給油取扱所の一部。',
    '<rect x="0" y="0" width="240" height="96" fill="' + SKY + '"/><rect x="0" y="96" width="240" height="54" fill="#c9b78f"/>'
    '<rect x="0" y="88" width="240" height="10" fill="#9a9aa4"/>'
    '<rect x="20" y="30" width="200" height="12" fill="#d8573a" stroke="#3a3a48" stroke-width="1.2"/>'
    '<rect x="40" y="42" width="6" height="46" fill="#7a7a86"/><rect x="194" y="42" width="6" height="46" fill="#7a7a86"/>'
    '<rect x="96" y="56" width="22" height="32" rx="3" fill="#f2f2f2" stroke="#3a3a48" stroke-width="1.2"/><rect x="100" y="62" width="14" height="8" fill="#a9d0f0"/>'
    '<rect x="130" y="56" width="22" height="32" rx="3" fill="#f2f2f2" stroke="#3a3a48" stroke-width="1.2"/><rect x="134" y="62" width="14" height="8" fill="#a9d0f0"/>'
    '<rect x="70" y="108" width="100" height="26" rx="12" fill="#e9edf2" stroke="#3a3a48" stroke-width="1.5" stroke-dasharray="4 2"/>'
    + label(120, 126, '地下の専用タンク', 10, '#1d3d6b') + label(120, 24, 'ガソリンスタンド', 12),
    '消防庁「消防庁の組織および所掌業務」（給油取扱所＝ガソリンスタンド）、新潟市消防局 審査基準・福岡市消防局 審査指針（令第17条第1項第7号の専用タンク・廃油タンク等）')

# 10 販売取扱所：容器のまま売るお店
add('hanbai', '取扱所', '販売取扱所', '容器のまま売るお店',
    '危険物を、缶などの容器に入れたまま売るお店です。',
    '指定数量の倍数が15以下は第1種、15を超え40以下は第2種。',
    ground() + '<rect x="40" y="46" width="160" height="72" fill="#f4ead8" stroke="#3a3a48" stroke-width="1.5"/>'
    + ''.join(f'<path d="M{40+i*20} 46 l20 0 l0 12 q-10 8 -20 0z" fill="{"#d8573a" if i%2==0 else "#fff"}" stroke="#3a3a48" stroke-width="1"/>' for i in range(8))
    + '<rect x="56" y="70" width="128" height="6" fill="#8a6a4a"/><rect x="56" y="96" width="128" height="6" fill="#8a6a4a"/>'
    + ''.join(can(62 + i * 20, 56) for i in range(6)) + ''.join(can(62 + i * 20, 82, '#5a8ac8') for i in range(6))
    + label(120, 140, '缶のまま売る', 12),
    '消防庁「消防庁の組織および所掌業務」（店舗において容器入りのままで販売）、蒲郡市 危険物規制の概要（第1種＝倍数15以下、第2種＝15を超え40以下）')

# 11 移送取扱所：パイプライン
add('isou', '取扱所', '移送取扱所', 'パイプライン',
    '配管とポンプで危険物を送る施設、つまりパイプラインです。',
    '配管とポンプで「送る」＝移送取扱所。',
    ground() + '<rect x="14" y="54" width="40" height="64" fill="#e9edf2" stroke="#3a3a48" stroke-width="1.5"/><ellipse cx="34" cy="54" rx="20" ry="5" fill="#dfe4ea" stroke="#3a3a48"/>'
    '<rect x="186" y="54" width="40" height="64" fill="#e9edf2" stroke="#3a3a48" stroke-width="1.5"/><ellipse cx="206" cy="54" rx="20" ry="5" fill="#dfe4ea" stroke="#3a3a48"/>'
    '<rect x="54" y="92" width="132" height="9" fill="#8a8a96" stroke="#3a3a48"/>'
    '<circle cx="96" cy="96" r="11" fill="#5a8ac8" stroke="#3a3a48" stroke-width="1.5"/>' + label(96, 100, 'P', 10, '#fff')
    + '<path d="M120 84 l14 0 l-4 -4 M134 84 l-4 4" stroke="' + FIRE + '" stroke-width="2" fill="none"/>'
    + label(120, 140, '配管とポンプで送る', 12),
    '消防庁「消防庁の組織および所掌業務」（移送取扱所＝危険物を送るパイプライン）、蒲郡市 危険物規制の概要（配管及びポンプ）')

# 12 一般取扱所：上のどれでもない取扱所
add('ippan', '取扱所', '一般取扱所', 'それ以外の取扱所',
    '給油・販売・移送のどれでもない取扱所です。たとえば、印刷工場で使った溶剤を回収する装置は、危険物を作るのが目的ではないので、製造所ではなく一般取扱所になります。',
    '「ほかのどれでもない」取扱所＝一般取扱所。',
    ground() + '<rect x="36" y="54" width="120" height="64" fill="#dfe4ea" stroke="#3a3a48" stroke-width="1.5"/>'
    '<rect x="50" y="70" width="40" height="30" fill="#9aa0ad" stroke="#3a3a48"/><circle cx="60" cy="85" r="6" fill="#5a5a66"/><circle cx="80" cy="85" r="6" fill="#5a5a66"/>'
    '<rect x="104" y="66" width="38" height="42" rx="6" fill="#e9edf2" stroke="#3a3a48" stroke-width="1.2"/>' + label(123, 92, '回収', 10, '#1d3d6b')
    + '<path d="M90 80 l14 0" stroke="#3a3a48" stroke-width="2"/>' + drum(172, 96) + drum(192, 96)
    + label(120, 140, 'ほかのどれでもない取扱所', 12),
    '消防庁「消防庁の組織および所掌業務」（一般取扱所＝上記以外の施設）、福山市消防局 審査基準（印刷工場の溶剤回収装置は製造所ではなく一般取扱所）')

# ---- 施設のまわりのきまり（group='きまり'） ----
def house(x, y):
    return f'<path d="M{x} {y+7} l7 -7 l7 7 v8 h-14z" fill="#f4e3c3" stroke="{LINE}" stroke-width="1"/>'
def gas(x, y):
    return f'<rect x="{x+3}" y="{y}" width="8" height="15" rx="4" fill="#9fc3e0" stroke="{LINE}" stroke-width="1"/>'
def school(x, y):
    return f'<rect x="{x}" y="{y+4}" width="16" height="11" fill="#f0f0f0" stroke="{LINE}" stroke-width="1"/><line x1="{x+8}" y1="{y+4}" x2="{x+8}" y2="{y-3}" stroke="{LINE}"/><rect x="{x+8}" y="{y-3}" width="5" height="3" fill="{FIRE}"/>'
def temple(x, y):
    return f'<path d="M{x-2} {y+6} l9 -6 l9 6z" fill="#7a5a3a" stroke="{LINE}" stroke-width="1"/><rect x="{x+1}" y="{y+6}" width="12" height="9" fill="#c86a4a" stroke="{LINE}" stroke-width="1"/>'
def arrow(x1, x2, y):
    return f'<line x1="{x1}" y1="{y}" x2="{x2}" y2="{y}" stroke="#1d3d6b" stroke-width="1.6"/><path d="M{x2} {y} l-5 -3 v6z M{x1} {y} l5 -3 v6z" fill="#1d3d6b"/>'

K = 3.3  # 1m を 3.3 にちぢめて描く（長さの比べ方は本物どおり）
rows = [(10, '住居 10m', house), (20, '高圧ガス 20m', gas), (30, '学校・病院など 30m', school), (50, '重要文化財 50m', temple)]
body = '<rect x="4" y="8" width="36" height="134" fill="#d7dbe2" stroke="#3a3a48" stroke-width="1.2"/>' + hlabel(14, 14) + label(22, 80, '製', 12) + label(22, 96, '造', 12) + label(22, 112, '所', 12)
for i, (m, t, ic) in enumerate(rows):
    y = 30 + i * 31; x2 = 40 + m * K
    tx, ty = (x2 + 22, y + 4) if x2 + 22 + len(t) * 9 < W else (44, y - 5)  # 矢印が短いときは、絵の右に書く
    body += arrow(40, x2, y) + label(tx, ty, t, 10, '#1d3d6b', 'start') + ic(min(x2 + 2, W - 18), y - 8)
add('hoan', 'きまり', '保安距離', '外の大事な建物との距離',
    '花火をするときに家から離れるように、危ない施設を、まわりの家や学校から「はなして」建てるきまりです。人が多い所・大事な建物ほど、遠くはなします。',
    '住居10m・高圧ガス20m・学校や病院など30m・重要文化財50m（以上）。',
    body, '消防庁 検討会資料「保安距離の基準について」（危険物の規制に関する政令第9条第1項第1号）、さいたま市 審査基準 別記第3（高圧ガス施設 20m）')

body = ('<rect x="40" y="18" width="160" height="104" fill="#d8ecd0" stroke="#4a8a3a" stroke-width="1.5" stroke-dasharray="5 3"/>'
        '<rect x="88" y="48" width="64" height="44" fill="#d7dbe2" stroke="#3a3a48" stroke-width="1.2"/>' + hlabel(112, 54) + label(120, 86, '製造所', 10)
        + '<line x1="152" y1="70" x2="200" y2="70" stroke="#1d3d6b" stroke-width="1.6"/><path d="M200 70 l-5 -3 v6z M152 70 l5 -3 v6z" fill="#1d3d6b"/>'
        + label(176, 64, '3m か 5m', 9, '#1d3d6b') + label(120, 34, '何も置かない空き地', 11, '#2f5a22')
        + label(120, 112, '（上から見た図）', 9, '#2f5a22', 'middle', False)
        + '<rect x="4" y="40" width="26" height="22" fill="#e9dcc0" stroke="#3a3a48"/><rect x="210" y="86" width="26" height="22" fill="#e9dcc0" stroke="#3a3a48"/>'
        + label(120, 140, 'まわりに、空き地をとる', 12))
add('hoyu', 'きまり', '保有空地', '施設のまわりの空き地',
    'たき火のまわりに燃える物を置かないように、施設のまわりにぐるりととる「何も置かない空き地」です。火事のとき火が燃え移らないようにし、消防が活動できる場所になります。',
    '製造所は、指定数量の倍数が10以下なら3m以上、10をこえると5m以上。空地には物を置かない。',
    body, '堺市消防局 審査基準（政令第9条第1項第2号：倍数10以下 3m以上・10をこえる 5m以上。保有空地は延焼防止と消防活動のための空地）、消防庁 検討会資料「保有空地の基準について」、さいたま市 審査基準 別記第4')

# ---- 指定数量・倍数・6つの類（group='きほん'） ----
import math
rows = [('特殊引火物', '', 50), ('第1石油類', 'ガソリン', 200), ('アルコール類', '', 400), ('第2石油類', '灯油・軽油', 1000),
        ('第3石油類', '重油', 2000), ('第4石油類', '', 6000), ('動植物油類', '', 10000)]
body = label(234, 12, '単位L（水に溶けない物）', 8, '#555', 'end', False)
for i, (n, ex, v) in enumerate(rows):
    y = 18 + i * 16; w = 92 * (math.log10(v) - 1) / 3 + 6
    body += label(4, y + 10, n, 9, '#222', 'start') + (label(62, y + 10, ex, 8, '#8a3a1a', 'start', False) if ex else '')
    body += f'<rect x="108" y="{y+2}" width="{w:.1f}" height="10" rx="2" fill="#a9c4e8" stroke="#3b6aa8"/>' + label(112 + w, y + 10, f'{v:,}', 9, '#1d3d6b', 'start')
body += label(120, 142, '危ない物ほど、少ない量で「指定数量」', 11)
add('shitei', 'きほん', '第4類の指定数量', '規制が厳しくなる量',
    '「これ以上ためたら、きびしいきまりの対象」という量です。燃えやすく危ない物ほど、少ない量で対象になります。ガソリンは200L、灯油・軽油は1,000L、重油は2,000L。',
    '特殊引火物50・第1石油類200・アルコール類400・第2石油類1,000・第3石油類2,000・第4石油類6,000・動植物油類10,000（L）。水に溶ける第1〜第3石油類は2倍。',
    body, '危険物の規制に関する政令 別表第三（仙台市の掲載）、消防法 別表第一 備考（ガソリン＝第1石油類、灯油・軽油＝第2石油類、重油＝第3石油類）')

body = (drum(30, 40, 1.6, '#d26a4a') + label(43, 32, 'ガソリン', 10) + label(43, 92, '400L', 11, '#1d3d6b')
        + drum(98, 40, 1.6, '#4a7ab8') + label(111, 32, '灯油', 10) + label(111, 92, '1,000L', 11, '#1d3d6b')
        + label(40, 110, '400÷200＝2', 9, '#8a3a1a') + label(115, 110, '1,000÷1,000＝1', 9, '#8a3a1a')
        + label(77, 62, '＋', 16) + label(150, 62, '→', 16)
        + '<rect x="166" y="40" width="68" height="44" rx="8" fill="#fff4d6" stroke="#c89a20" stroke-width="1.5"/>' + label(200, 58, '合計', 10) + label(200, 77, '3倍', 16, '#b0301a')
        + label(120, 140, '量÷指定数量 を足す。1以上なら規制', 11))
add('baisu', 'きほん', '指定数量の倍数', '量÷指定数量の合計',
    '「指定数量の何倍あるか」です。テストの点を合計するように、ちがう危険物を同じ場所に置くときは、それぞれの「量÷指定数量」を足します。合計が1以上なら、指定数量以上と同じあつかいです。',
    '例：ガソリン400L（400÷200＝2）と灯油1,000L（1,000÷1,000＝1）で、合計3倍。',
    body, '消防法 第10条第2項（e-Gov）：品名又は指定数量を異にする2以上の危険物は、それぞれの数量を指定数量で除した商の和が1以上なら指定数量以上とみなす。指定数量は政令別表第三')

cards = [('1', '酸化性固体', '固', 'ほかの物を燃やす'), ('2', '可燃性固体', '固', '燃えやすい固体'), ('3', '自然発火性・禁水性', '固液', '空気や水で危ない'),
         ('4', '引火性液体', '液', '燃えやすい液体'), ('5', '自己反応性', '固液', '自分だけで燃える'), ('6', '酸化性液体', '液', 'ほかの物を燃やす')]
body = ''
for i, (n, nm, st, hint) in enumerate(cards):
    x = 4 + (i % 3) * 78; y = 4 + (i // 3) * 60
    col = '#fde2d8' if n in '2345' else '#dbe8f6'
    body += f'<rect x="{x}" y="{y}" width="74" height="56" rx="6" fill="{col}" stroke="#3a3a48" stroke-width="1"/>'
    body += label(x + 37, y + 15, f'第{n}類', 11, '#b0301a') + label(x + 37, y + 30, nm, 7.6 if len(nm) > 8 else 10)
    body += label(x + 37, y + 43, hint, 8, '#333', 'middle', False) + label(x + 37, y + 53, {'固': '固体', '液': '液体', '固液': '固体か液体'}[st], 7.5, '#1d3d6b', 'middle', False)
body += label(120, 142, '固体：1・2類　液体：4・6類　両方：3・5類', 10.5)
add('rui', 'きほん', '危険物の6つの類', '性質で6つに分ける',
    '危険物は性質で6つの「類」に分かれます。第1類と第6類は自分は燃えず、ほかの物を燃やす（青い札）。第2・3・4・5類は、それ自体が燃えたり発火したりします（赤い札）。',
    '固体は第1・2類、液体は第4・6類、固体と液体の両方があるのは第3・5類。',
    body, '消防法 別表第一（総務省消防庁の掲載ページ・e-Gov）：第1類 酸化性固体、第2類 可燃性固体、第3類 自然発火性物質及び禁水性物質（固体又は液体）、第4類 引火性液体、第5類 自己反応性物質（固体又は液体）、第6類 酸化性液体')

# ---- 燃焼・消火・第4類の蒸気（group='燃焼と消火'） ----
def node(x, y, t1, t2, col):
    return f'<circle cx="{x}" cy="{y}" r="25" fill="{col}" stroke="{LINE}" stroke-width="1.2"/>' + label(x, y - 2, t1, 9 if len(t1) > 3 else 10) + label(x, y + 11, t2, 8, '#333', 'middle', False)
body = ('<path d="M120 30 L56 100 L184 100 Z" fill="none" stroke="#c8a040" stroke-width="3"/>' + flame(120, 84, 1.6)
        + node(120, 30, '可燃物', '燃える物', '#f6e2c4') + node(56, 100, '酸素供給源', '空気など', '#dbe8f6') + node(184, 100, '点火源', '火・火花', '#fde2d8')
        + label(120, 142, '3つそろうと燃える。1つ欠ければ燃えない', 10.5))
add('nensho', '燃焼と消火', '燃焼の三要素', '燃えるのに必要な3つ',
    'たき火を思いうかべてください。まき（燃える物）、まわりの空気（酸素）、マッチの火（点火源）の3つがそろって、はじめて燃えます。',
    '可燃物・酸素供給源・点火源。1つでも欠ければ燃えない。燃え続けるには、高い温度が保たれることも必要（四要素とよぶ）。',
    body, '消防庁 検討会資料（燃焼＝熱と光を出す酸化反応、三要素＝可燃物・火源・空気（酸素）、燃焼の継続には高温の維持も必要）')

def panel(x, y, title, sub, art):
    return (f'<rect x="{x}" y="{y}" width="115" height="62" rx="6" fill="#fff" stroke="{LINE}" stroke-width="1"/>' + art
            + label(x + 76, y + 26, title, 11, '#b0301a') + label(x + 76, y + 44, sub, 8.5, '#333', 'middle', False))
cool = lambda x, y: flame(x + 18, y + 46) + '<path d="M%d %d q4 -10 8 0 q-4 6 -8 0z" fill="#4a90d9"/>' % (x + 22, y + 22) + '<path d="M%d %d q4 -10 8 0 q-4 6 -8 0z" fill="#4a90d9"/>' % (x + 10, y + 16)
smother = lambda x, y: flame(x + 18, y + 48) + f'<path d="M{x+6} {y+32} q12 -16 24 0z" fill="#8a8a96" stroke="{LINE}"/>'
remove = lambda x, y: flame(x + 12, y + 48) + f'<rect x="{x+26}" y="{y+34}" width="10" height="14" fill="#b07a40" stroke="{LINE}"/><path d="M{x+24} {y+28} l8 -6" stroke="#1d3d6b" stroke-width="2"/>'
inhibit = lambda x, y: flame(x + 18, y + 48, 0.8) + f'<circle cx="{x+18}" cy="{y+38}" r="13" fill="none" stroke="#1d3d6b" stroke-width="2"/><line x1="{x+9}" y1="{y+29}" x2="{x+27}" y2="{y+47}" stroke="#1d3d6b" stroke-width="2"/>'
body = (panel(4, 4, '冷却消火', '水で熱をうばう', cool(4, 4)) + panel(121, 4, '窒息消火', '覆って酸素を断つ', smother(121, 4))
        + panel(4, 70, '除去消火', '燃える物をどける', remove(4, 70)) + panel(121, 70, '抑制消火', '反応をおさえる', inhibit(121, 70))
        + label(120, 144, '三要素のどれかを断てば、火は消える', 10.5))
add('shoka', '燃焼と消火', '消火のしかた', '三要素のどれかを断つ',
    '燃えるのに必要な3つ（燃える物・酸素・熱）の、どれか1つをなくせば火は消えます。水をかける（熱をうばう）、ふたをする（酸素を断つ）、燃える物をどける、などです。',
    '冷却＝熱をうばう、窒息＝酸素を断つ、除去＝燃える物をどける、抑制（負触媒）＝燃える反応をおさえる。二酸化炭素などで濃さを下げるのは希釈消火。',
    body, '京都市消防局「初期消火」資料（冷却・窒息・除去・希釈・負触媒消火）、消防庁 検討会資料（燃焼の三要素）')

body = (ground(112) + drum(14, 70, 1.6, '#d26a4a') + label(6, 64, 'ガソリンなど', 9, '#222', 'start')
        + '<path d="M40 104 C70 100 90 110 120 106 S170 110 196 104" fill="none" stroke="#8a4ab8" stroke-width="7" stroke-linecap="round" opacity=".45"/>'
        + label(110, 96, '蒸気が床をはう →', 10, '#6a2a98') + '<rect x="196" y="84" width="34" height="28" fill="#d7dbe2" stroke="#3a3a48"/>' + flame(213, 102, 1.1)
        + label(213, 80, '遠くの火', 9) + label(120, 30, '蒸気は空気より重い', 13, '#6a2a98')
        + label(120, 140, '低い所にたまり、遠くの火でも引火する', 10.5))
add('joki', '燃焼と消火', '第4類の蒸気', '空気より重く、低い所にたまる',
    'ドライアイスの白いけむりが床をはうように、第4類（ガソリンなど）から出る蒸気は、空気より重いので、床やくぼみなど低い所にたまり、はうように広がります。はなれた所の火でも、そこまで届いて火がつくことがあります。',
    '蒸気は空気より重い→低い所にたまり、床をはって遠くの火でも引火する。',
    body, '東京消防庁 資料（可燃性蒸気は空気より重く低所に滞留）、埼玉県 資料（第4類の蒸気は空気より重い）')

# ---- 標識・掲示板・静電気（group='きまり' / '燃焼と消火'） ----
def board(x, y, w, h, bg, fg, t, size=12, stroke='#3a3a48'):
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="2" fill="{bg}" stroke="{stroke}" stroke-width="1.2"/>' + label(x + w / 2, y + h / 2 + size * 0.38, t, size, fg)
body = (board(6, 22, 108, 54, '#ffffff', '#111', '危険物給油取扱所', 10.5)
        + label(60, 14, '標識（施設の名前）', 10, '#1d3d6b') + label(60, 90, '白地に黒文字', 9, '#333', 'middle', False)
        + board(130, 10, 100, 30, '#d22b2b', '#fff', '火気厳禁', 13) + board(130, 46, 100, 30, '#d22b2b', '#fff', '火気注意', 13)
        + board(130, 82, 100, 30, '#2b5fb8', '#fff', '禁水', 13)
        + label(180, 124, '掲示板（注意）', 10, '#1d3d6b') 
        + label(60, 106, 'どれも 0.3m以上×0.6m以上', 8.5, '#555', 'middle', False)
        + label(120, 144, '火気厳禁・火気注意＝赤、禁水＝青（文字は白）', 10))
add('hyoshiki', 'きまり', '標識と掲示板', '施設の名前と、注意の看板',
    '標識は施設の「表札」、掲示板は「注意の看板」です。表札は白地に黒い文字。注意の看板は、火に気をつける物は赤、水に気をつける物は青です。',
    '大きさは幅0.3m以上・長さ0.6m以上。第4類は「火気厳禁」（赤地に白文字）。禁水は青地に白文字。',
    body, '危険物の規制に関する規則 第17条第1項・第18条第1項（e-Gov）、さいたま市 審査基準 別記第5、宜野湾市 別記4（類ごとの注意事項と色）')

earth = lambda x, y: f'<line x1="{x}" y1="{y}" x2="{x}" y2="{y+8}" stroke="#2a7a2a" stroke-width="2"/>' + ''.join(f'<line x1="{x-9+i*3}" y1="{y+8+i*3}" x2="{x+9-i*3}" y2="{y+8+i*3}" stroke="#2a7a2a" stroke-width="2"/>' for i in range(3))
body = (ground(104) + drum(14, 54, 2.0, '#d26a4a') + f'<path d="M46 66 C80 60 96 62 112 78" fill="none" stroke="{LINE}" stroke-width="4"/>'
        + label(82, 54, 'ゆっくり流す', 10, '#b0301a') + can(112, 84) + can(126, 84)
        + f'<path d="M140 92 h22 v12" fill="none" stroke="#2a7a2a" stroke-width="2"/>' + earth(162, 104) + label(198, 86, 'アース（接地）', 10, '#2a7a2a')
        + label(120, 20, '静電気をためない・にがす', 12, '#1d3d6b')
        + label(120, 128, '湿度を高く　帯電防止の服・くつ', 10, '#333') + label(120, 144, '給油の前は、静電気除去シートにさわる', 10, '#333'))
add('seiden', '燃焼と消火', '静電気の対策', 'ためない・にがす',
    '冬にドアノブで「パチッ」とくる、あの静電気です。ガソリンなどが管の中を流れるときにも起き、その火花で蒸気に火がつくことがあります。',
    'アース（接地）で地面ににがす、流す速さを遅くする、湿度を高くする、帯電防止の服やくつ、給油前に除去シートにさわる。',
    body, '埼玉県 危険物事故防止資料（アース・流速を遅く・湿度を高く・帯電防止の着衣・静電気除去パネル）、中学校学習指導要領解説 理科編（こすり合わせると静電気）')

# ---- 運搬と移送、混載（group='運ぶきまり'） ----
def truck(x, y, col='#7a8aa8'):
    return (f'<rect x="{x}" y="{y}" width="70" height="26" fill="#e9edf2" stroke="{LINE}" stroke-width="1.2"/>'
            f'<rect x="{x+70}" y="{y+6}" width="22" height="20" rx="3" fill="{col}" stroke="{LINE}" stroke-width="1.2"/>'
            f'<circle cx="{x+14}" cy="{y+30}" r="6" fill="#333"/><circle cx="{x+80}" cy="{y+30}" r="6" fill="#333"/>')
body = (ground(112) + truck(6, 74) + can(12, 82) + can(26, 82) + can(40, 82) + can(54, 82)
        + label(52, 30, '運搬', 14, '#b0301a') + label(52, 48, '容器に入れて運ぶ', 9.5) + label(52, 62, '（トラックなど）', 8.5, '#333', 'middle', False)
        + '<line x1="120" y1="20" x2="120" y2="110" stroke="#999" stroke-dasharray="4 3"/>'
        + f'<rect x="130" y="76" width="70" height="24" rx="12" fill="#c9d2de" stroke="{LINE}" stroke-width="1.2"/>' + hlabel(157, 80)
        + f'<rect x="200" y="80" width="22" height="20" rx="3" fill="#7a8aa8" stroke="{LINE}" stroke-width="1.2"/><circle cx="144" cy="104" r="6" fill="#333"/><circle cx="210" cy="104" r="6" fill="#333"/>'
        + label(180, 30, '移送', 14, '#b0301a') + label(180, 48, 'タンクローリーで運ぶ', 9.5) + label(180, 62, '（移動タンク貯蔵所）', 8.5, '#333', 'middle', False)
        + label(120, 132, '運搬のきまりは、指定数量未満でも守る', 10.5) + label(120, 146, '移送は、危険物取扱者が乗る', 10.5))
add('unpan', '運ぶきまり', '運搬と移送', '容器で運ぶか、タンクで運ぶか',
    '引っこしで荷物を「箱に入れてトラックで運ぶ」のが運搬、「タンクローリーで運ぶ」のが移送です。',
    '運搬＝容器に入れて運ぶ（指定数量未満でもきまりがある）。移送＝移動タンク貯蔵所で運ぶ（その危険物を扱える取扱者が、免状を持って乗る）。',
    body, '船橋市消防局 運搬及び移送の資料（運搬は指定数量未満の危険物にも規定の適用がある。移動タンク貯蔵所による輸送は運搬に当たらず移送）、宇都宮市消防局 審査基準 第4章（運搬＝危険物を容器に収納して移動すること、移送＝移動タンク貯蔵所により危険物を運ぶ行為）、移送の基準（移送する危険物を取り扱える危険物取扱者が免状を携帯して乗車：消防法第16条の2）')

ok = {(1, 6), (2, 4), (2, 5), (3, 4), (4, 5)}
c, x0, y0 = 15, 22, 16
body = label(x0 + 3 * c, 11, '数字は類（○＝積める）', 9, '#1d3d6b')
for i in range(1, 7):
    body += label(x0 + (i - 0.5) * c, y0 + 11, str(i), 9, '#b0301a') + label(x0 - 8, y0 + i * c + 11, str(i), 9, '#b0301a')
    for j in range(1, 7):
        xx, yy = x0 + (j - 1) * c, y0 + i * c
        if i == j: mark, col, bg = '', '#000', '#cfcfcf'
        elif (min(i, j), max(i, j)) in ok: mark, col, bg = '○', '#1a7a2a', '#e3f4dc'
        else: mark, col, bg = '×', '#b0301a', '#fff'
        body += f'<rect x="{xx}" y="{yy}" width="{c}" height="{c}" fill="{bg}" stroke="#888" stroke-width=".6"/>' + (label(xx + c / 2, yy + 11.5, mark, 10, col) if mark else '')
body += (label(178, 40, '覚え方', 11, '#1d3d6b') + label(178, 64, '1 と 6', 14, '#1a7a2a') + label(178, 88, '2・4・5', 14, '#1a7a2a') + label(178, 112, '3 と 4', 14, '#1a7a2a')
         + label(120, 145, '指定数量の1/10以下なら、混載の禁止はなし', 10))
add('konsai', '運ぶきまり', '混載できる類', '組み合わせの表',
    '洗剤の「まぜるな危険」のように、まざると危ない組み合わせがあるので、危険物を車に積むとき、ちがう類どうしは原則いっしょに積めません。積めるのは決まった組み合わせだけです。第4類（ガソリンなど）は、第2・3・5類となら積めます。',
    '○は「1と6」「2・4・5（どの2つでも）」「3と4」。指定数量の10分の1以下なら、この禁止は当てはまらない。',
    body, '宇都宮市消防局 審査基準 第4章（混載の表：第1類と第6類、第2類と第4類・第5類、第3類と第4類、第4類と第5類が○。指定数量の1/10以下には適用しない）、危険物の規制に関する規則 別表第4')

# ---- 収納率・防油堤の容量 ----
def vessel(x, y, w, h, pct, col, lab):
    fy = y + h * (1 - pct / 100)
    return (f'<rect x="{x}" y="{fy:.1f}" width="{w}" height="{y+h-fy:.1f}" fill="{col}"/>'
            f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="4" fill="none" stroke="{LINE}" stroke-width="1.6"/>'
            f'<line x1="{x-6}" y1="{fy:.1f}" x2="{x+w+6}" y2="{fy:.1f}" stroke="#b0301a" stroke-width="1.4" stroke-dasharray="3 2"/>'
            + label(x + w / 2, y + h / 2 + 10, lab, 15, '#fff'))
body = (vessel(34, 28, 56, 84, 98, '#4a90d9', '98%') + label(62, 22, '液体', 12) + label(62, 128, 'すきまを残す', 9.5, '#b0301a')
        + vessel(150, 28, 56, 84, 95, '#c8a040', '95%') + label(178, 22, '固体', 12) + label(178, 128, '内容積の95%以下', 9.5, '#b0301a')
        + label(120, 146, '液体は55℃でも漏れない空間をとる', 10.5))
add('shuno', '運ぶきまり', '運搬容器の収納率', 'いっぱいまで入れない',
    '容器の口までぎりぎり入れず、上にすきまを残します。液体は温度が上がるとふくらむので、55℃になっても漏れないだけの空間をとります。',
    '液体＝内容積の98%以下で、55℃で漏れない空間を残す。固体＝内容積の95%以下。',
    body, '船橋市消防局 運搬及び移送の資料（固体は内容積の95%以下、液体は98%以下かつ55℃において漏れない空間容積）')

body = ('<rect x="6" y="58" width="228" height="56" fill="#efe6d0" stroke="#5a3a1a" stroke-width="1.5"/>'
        + '<rect x="6" y="88" width="228" height="26" fill="#9fc3e0" opacity=".5"/>'
        + f'<rect x="30" y="24" width="80" height="74" fill="#e9edf2" stroke="{LINE}" stroke-width="1.4"/>' + label(70, 56, '大タンク', 11) + label(70, 72, '1,000kL', 11, '#1d3d6b')
        + f'<rect x="140" y="46" width="60" height="52" fill="#e9edf2" stroke="{LINE}" stroke-width="1.4"/>' + label(170, 68, '小タンク', 10) + label(170, 84, '500kL', 10, '#1d3d6b')
        + label(120, 108, '防油堤の容量：1,000×110%＝1,100kL以上', 9.5, '#5a3a1a')
        + label(120, 130, '合計ではなく「いちばん大きいタンク」の110%', 10.5, '#b0301a')
        + label(120, 146, '（引火性のない液体なら100%）', 9, '#333', 'middle', False))
add('boyutei', 'きまり', '防油堤の容量', 'いちばん大きいタンクの110%',
    '防油堤は、タンクから油が漏れたときに受け止める「おふろの浴槽のふち」のようなものです。いちばん大きいタンクが全部漏れても、あふれない大きさにします。',
    '容量は、中でいちばん大きいタンクの110%以上（タンクの合計ではない）。引火性のない液体のタンクなら100%以上。',
    body, '徳島市 屋外タンク貯蔵所の技術上の基準に関する運用指針（防油堤の容量は容量が最大であるタンクの110%以上、非引火性危険物は100%）、仙台市 審査基準 別記17、危険物の規制に関する政令第11条')

# ---- 燃焼範囲・引火点と発火点 ----
x0, w = 16, 208
X = lambda v: x0 + w * v / 10
body = (label(120, 20, 'ガソリンの蒸気の濃さ（vol%）', 11, '#1d3d6b')
        + f'<rect x="{x0}" y="44" width="{w}" height="26" fill="#e6e6ea" stroke="{LINE}"/>'
        + f'<rect x="{X(1.3):.1f}" y="44" width="{X(6.0)-X(1.3):.1f}" height="26" fill="#f2a33a" stroke="#b0601a"/>' + label((X(1.3)+X(6.0))/2, 62, '燃える', 12, '#7a2a00')
        + ''.join(label(X(v), 84, str(v), 9, '#333', 'middle', False) + f'<line x1="{X(v)}" y1="70" x2="{X(v)}" y2="74" stroke="{LINE}"/>' for v in (0, 2, 4, 6, 8, 10))
        + f'<path d="M{X(1.3):.1f} 40 v-8" stroke="#b0301a" stroke-width="1.5"/>' + label(X(1.3), 30, '下限 約1.3', 9, '#b0301a')
        + f'<path d="M{X(6.0):.1f} 40 v-8" stroke="#b0301a" stroke-width="1.5"/>' + label(X(6.0), 30, '上限 約6.0', 9, '#b0301a')
        + label(X(0.6), 104, 'うすすぎ', 10, '#555') + label(X(0.6), 117, '燃えない', 9, '#555', 'middle', False)
        + label(X(8.2), 104, '濃すぎ', 10, '#555') + label(X(8.2), 117, '燃えない', 9, '#555', 'middle', False)
        + label(120, 142, '空気とまざった蒸気が、この範囲のときだけ燃える', 10))
add('hani', '燃焼と消火', '燃焼範囲', '燃える濃さの範囲',
    '料理の味つけのように「ちょうどよい濃さ」のときだけ燃えます。蒸気がうすすぎても、濃すぎても燃えません。',
    '空気中の蒸気の濃さ（vol%）が下限と上限のあいだのときだけ火がつく。下限より低い濃さでは引火しない。ガソリンはおよそ1.3〜6.0vol%（資料によって少しちがう）。',
    body, '消防庁 検討会資料（爆発下限界＝着火源があれば引火・爆発する空気中の可燃性蒸気の最低濃度、これを下回ると引火しない）、労働安全衛生総合研究所 研究報告（爆発下限界・上限界）、厚生労働省 職場のあんぜんサイト ガソリンのSDS（燃焼範囲1.3〜6.0vol%。消防庁の資料では爆発範囲1.1〜7.6%）')

def thermo(x, top, lvl, col):
    return (f'<rect x="{x-5}" y="{top}" width="10" height="{112-top}" rx="5" fill="#fff" stroke="{LINE}"/>'
            f'<rect x="{x-3}" y="{lvl}" width="6" height="{112-lvl}" fill="{col}"/><circle cx="{x}" cy="116" r="8" fill="{col}" stroke="{LINE}"/>')
body = ('<line x1="120" y1="14" x2="120" y2="126" stroke="#999" stroke-dasharray="4 3"/>'
        + label(60, 18, '引火点', 14, '#b0301a') + label(60, 34, '火を近づけると燃える', 9.5) + label(60, 46, 'いちばん低い液温', 9.5)
        + f'<rect x="20" y="84" width="40" height="28" fill="#cfe3f6" stroke="{LINE}"/>' + flame(40, 76, .9) + f'<line x1="62" y1="62" x2="48" y2="74" stroke="#8a5a2a" stroke-width="3"/>'
        + thermo(96, 56, 100, '#4a90d9') + label(60, 138, 'ガソリン：−40℃以下', 10, '#1d3d6b')
        + label(180, 18, '発火点', 14, '#b0301a') + label(180, 34, '火がなくても燃え出す', 9.5) + label(180, 46, 'いちばん低い温度', 9.5)
        + f'<rect x="138" y="96" width="44" height="10" fill="#d22b2b" stroke="{LINE}"/>' + label(160, 120, '熱い板', 9, '#b0301a') + flame(160, 92, .9)
        + thermo(212, 56, 64, '#d22b2b') + label(180, 138, 'ガソリン：約300℃', 10, '#1d3d6b'))
add('inka', '燃焼と消火', '引火点と発火点', '火を近づけるか、火なしか',
    '引火点は「マッチを近づけたら火がつく」温度、発火点は「マッチなしでも、熱いだけで燃え出す」温度です。ガソリンでは、発火点のほうがずっと高い温度です。',
    '引火点＝火を近づけて燃え出す最低の液温。発火点＝火がなくても燃え出す最低の温度。ガソリンは引火点−40℃以下、発火点約300℃。',
    body, '東京消防庁 資料（引火点＝可燃性蒸気を発生させ空気中で点火した場合に引火する最低温度）、労働安全衛生総合研究所 技術資料（最低発火温度：加熱した容器に試料を入れて火源なしで発火するかを調べる）、消防庁 検討会資料（ガソリン：引火点−40℃以下・発火点約300℃）')

# ---- 水に浮く・沈む、水に溶ける・溶けない ----
def beaker(x, y, layers):  # layers: [(高さ, 色, 文字)] 下から
    o, yy = '', y + 90
    for h, col, t in layers:
        yy -= h; o += f'<rect x="{x+2}" y="{yy}" width="66" height="{h}" fill="{col}"/>' + (label(x + 35, yy + h / 2 + 4, t, 10, '#222') if t else '')
    return o + f'<path d="M{x} {y} v90 h70 v-90" fill="none" stroke="{LINE}" stroke-width="2"/>'
body = (beaker(20, 26, [(40, '#9fc3e0', '水'), (24, '#f2c46a', 'ガソリン')]) + label(55, 18, 'ガソリン', 12, '#b0301a') + label(55, 132, '比重 0.72〜0.76', 9.5, '#1d3d6b') + label(55, 145, '→ 水に浮く', 10, '#b0301a')
        + beaker(150, 26, [(18, '#e7d7f2', '二硫化炭素'), (46, '#9fc3e0', '水')]) + label(185, 18, '二硫化炭素', 12, '#b0301a') + label(185, 132, '比重 1.26', 9.5, '#1d3d6b') + label(185, 145, '→ 水に沈む', 10, '#b0301a'))
add('uku', '燃焼と消火', '水に浮く・沈む', '1より小さいと浮く',
    '比重は「同じかさの水とくらべた重さ」です。1より小さいと水に浮き、1より大きいと沈みます。油が水に浮くのと同じです。',
    '第4類の多くは水より軽く（比重1未満）水に浮く。ガソリンは0.72〜0.76で浮く。二硫化炭素は1.26で沈み、水に溶けにくい。だから二硫化炭素の屋外タンクは、水槽に入れて水没させる。',
    body, '埼玉県 資料（第4類の多くは水より軽く水に溶けにくい）、厚生労働省 職場のあんぜんサイト モデルSDS（ガソリン比重0.72〜0.76、二硫化炭素比重1.26）、広島県 毒物劇物の資料（二硫化炭素 比重1.26・水に溶けにくい）、危険物の規制に関する政令 第11条第1項第17号（e-Gov：二硫化炭素の屋外貯蔵タンクは鉄筋コンクリートの水槽に入れて水没したものであること）')

body = (beaker(20, 26, [(40, '#9fc3e0', '水'), (24, '#f2c46a', 'ガソリン')]) + label(55, 18, '溶けない', 12, '#1d3d6b') + label(55, 132, '2つの層に分かれる', 9.5, '#333', 'middle', False)
        + beaker(150, 26, [(64, '#b8d8c8', '')]) + label(185, 76, '水と', 10) + label(185, 90, 'アルコール', 10) + label(185, 18, '溶ける', 12, '#1a7a2a') + label(185, 132, 'まざって1つになる', 9.5, '#333', 'middle', False)
        + label(120, 146, '溶ける液体の火事は「耐アルコール泡」', 10.5, '#b0301a'))
add('tokeru', '燃焼と消火', '水に溶ける・溶けない', '溶ける液体は泡をこわす',
    'ガソリンと水は、ドレッシングの油と酢のように2つに分かれます。アルコールは水とまざって1つになります。水に溶ける液体は、ふつうの泡を消してしまうので、消火には「耐アルコール泡（水溶性液体用の泡）」を使います。',
    '水に溶ける液体（アルコール・アセトンなど）は、ふつうの泡を消してしまう→耐アルコール泡（水溶性液体用泡）を使う。',
    body, '東京消防庁 消防科学研究所報38号（アルコール・エーテルなど第4類のうち水溶性液体は強い消泡作用があり通常の泡では消火困難、耐アルコール泡の使用が推奨される）、宜野湾市 審査運用指針（アセトン＝第1石油類 水溶性、アルコール類）、埼玉県 資料（第4類の多くは水に溶けにくい）')

# ---- 第3類の保存（ナトリウムと黄りん） ----
def jar(x, y, liq, col, lump):
    return (f'<rect x="{x}" y="{y+30}" width="70" height="56" fill="{col}" opacity=".7"/>' + label(x + 35, y + 80, liq, 10, '#222')
            + f'<rect x="{x+22}" y="{y+52}" width="26" height="16" rx="5" fill="{lump}" stroke="{LINE}"/>'
            + f'<path d="M{x} {y+10} v76 h70 v-76" fill="none" stroke="{LINE}" stroke-width="2"/><rect x="{x-3}" y="{y+4}" width="76" height="8" rx="2" fill="#8a8a96"/>')
body = (jar(20, 22, '灯油など', '#f6dfa0', '#d8dce2') + label(55, 18, 'ナトリウム', 12, '#b0301a') + label(55, 128, '水と反応して燃える', 9.5) + label(55, 142, '→ 灯油などの中', 10, '#1d3d6b')
        + jar(150, 22, '水', '#9fc3e0', '#f2eac0') + label(185, 18, '黄りん', 12, '#b0301a') + label(185, 128, '空気で燃え出す', 9.5) + label(185, 142, '→ 水の中', 10, '#1d3d6b'))
add('hozon3', '燃焼と消火', '第3類の保存', 'ナトリウムは灯油、黄りんは水',
    '「苦手なものから遠ざけて守る」と覚えます。水が苦手なナトリウムは灯油などの中に、空気が苦手な黄りんは水の中に入れておきます。',
    'ナトリウム＝水と激しく反応して水素が出て燃える→灯油などの中。黄りん＝空気で自然に燃え出す→容器に水を満たして貯蔵。',
    body, '広島県 毒物劇物の応急措置基準（ナトリウム：水と激しく反応し水素が発火、流動パラフィン浸漬品、露出したものは灯油又は流動パラフィンの容器に回収／黄りん：空気で発火、容器に水を満たして貯蔵）')


# ---- 保安講習の周期 ----
body = (label(120, 14, '保安講習を受ける時期（例）', 10.5, '#1d3d6b')
        + '<line x1="12" y1="56" x2="228" y2="56" stroke="#3a3a48" stroke-width="2"/>'
        + ''.join(f'<line x1="{x}" y1="50" x2="{x}" y2="62" stroke="#3a3a48"/>' + label(x, 76, t, 8.5, '#333', 'middle', False) for x, t in ((30, '受講'), (70, '次の4月1日'), (210, '3年')))
        + label(30, 44, '★', 12, '#b0301a') + '<path d="M70 40 h140" stroke="#1d3d6b" stroke-width="2"/><path d="M210 40 l-6 -4 v8z" fill="#1d3d6b"/>' + label(140, 34, 'ここから3年以内に次を受ける', 9, '#1d3d6b')
        + '<line x1="12" y1="112" x2="228" y2="112" stroke="#3a3a48" stroke-width="2"/>'
        + ''.join(f'<line x1="{x}" y1="106" x2="{x}" y2="118" stroke="#3a3a48"/>' + label(x, 130, t, 8.5, '#333', 'middle', False) for x, t in ((30, '新しく従事'), (110, '1年')))
        + '<path d="M30 98 h80" stroke="#b0301a" stroke-width="2"/><path d="M110 98 l-6 -4 v8z" fill="#b0301a"/>' + label(70, 92, '1年以内に受ける', 9, '#b0301a')
        + label(120, 146, '従事前2年以内に免状交付・講習あり → 上と同じ数え方', 8.5, '#555', 'middle', False))
add('koshu', 'きまり', '保安講習の周期', '4月1日から3年',
    '車の免許の更新のように、決まった周期で受け直す講習です。数え始めは、受講した日のあとの最初の4月1日です。',
    '製造所等で危険物を扱う危険物取扱者が受ける。続けて従事＝受講日以後の最初の4月1日から3年以内。新しく従事＝従事した日から1年以内（従事前2年以内に免状交付か講習があれば、その日以後の最初の4月1日から3年以内）。',
    body, '埼玉県 危険物事故防止資料「危険物取扱者保安講習」、東京消防庁 危険物取扱者保安講習のページ、神奈川県 危険物取扱者保安講習のページ（消防法第13条の23）')


# ---- 定期点検が必要な施設 ----
def chip(x, y, w, t, col, fs=8.5):
    return f'<rect x="{x}" y="{y}" width="{w}" height="16" rx="4" fill="{col}" stroke="#3a3a48" stroke-width=".8"/>' + label(x + w / 2, y + 12, t, fs, '#222')
body = (label(120, 13, '定期点検が必要な施設', 10.5, '#1d3d6b')
        + label(6, 30, 'いつも', 9.5, '#b0301a', 'start') + chip(48, 19, 70, '地下タンク貯蔵所', '#fde2d8', 8) + chip(121, 19, 70, '移動タンク貯蔵所', '#fde2d8', 8) + chip(194, 19, 44, '移送取扱所', '#fde2d8', 8)
        + label(6, 54, '地下タンク', 9.5, '#b0301a', 'start') + label(6, 66, 'があれば', 9.5, '#b0301a', 'start') + chip(62, 46, 50, '製造所', '#fff6d0') + chip(116, 46, 58, '給油取扱所', '#fff6d0') + chip(178, 46, 58, '一般取扱所', '#fff6d0')
        + label(6, 90, '倍数で', 9.5, '#b0301a', 'start')
        + chip(50, 78, 92, '製造所・一般 10以上', '#dbe8f6') + chip(146, 78, 90, '屋外貯蔵所 100以上', '#dbe8f6')
        + chip(50, 98, 92, '屋内貯蔵所 150以上', '#dbe8f6') + chip(146, 98, 90, '屋外タンク 200以上', '#dbe8f6')
        + label(120, 132, '1年に1回以上・記録は3年保存', 11.5, '#1d3d6b') + label(120, 146, '（倍数＝指定数量の倍数）', 8.5, '#555', 'middle', False))
add('teiten', 'きまり', '定期点検', '年1回・記録3年',
    '健康診断のように、年に1回以上、施設が基準に合っているかを調べて記録に残します。地下や移動するタンクは、規模に関係なく必ず点検します。',
    '原則1年に1回以上、記録は3年保存。地下タンク貯蔵所・移動タンク貯蔵所・移送取扱所はすべて。地下タンクがある製造所・給油取扱所・一般取扱所。倍数：製造所・一般取扱所10以上、屋外貯蔵所100以上、屋内貯蔵所150以上、屋外タンク貯蔵所200以上。',
    body, '川崎市消防局 定期点検の資料（危規則第62条の4：原則1年に1回以上、対象施設の表）、熊本市「定期点検が必要な施設」、秋田市（点検記録の保存期間3年）')

out = pathlib.Path(__file__).resolve().parent.parent / 'data' / 'shisetsu.json'
out.write_text(json.dumps(FAC, ensure_ascii=False, indent=1) + '\n')
print('wrote', len(FAC), 'facilities ->', out)
