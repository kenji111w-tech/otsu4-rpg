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
    '危険物を「作る」ための工場です。',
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
    '建物の中の、タンク専用の部屋に置いたタンクです。',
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

out = pathlib.Path(__file__).resolve().parent.parent / 'data' / 'shisetsu.json'
out.write_text(json.dumps(FAC, ensure_ascii=False, indent=1) + '\n')
print('wrote', len(FAC), 'facilities ->', out)
