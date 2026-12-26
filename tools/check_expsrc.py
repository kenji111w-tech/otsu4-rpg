# 解説の中のかっこに書いた機関名と、出典欄（source_url のドメイン）が同じ機関かを見る（サーバー不要）。ちがう問題があれば rc=1
# 機関名とドメインの対応は、6本のデータで実際に組になっているものだけ。長い名前から順に当てる（「東京消防庁」を「消防庁」と取りちがえない）
import json, re, pathlib, sys, urllib.parse, collections
ROOT = pathlib.Path(__file__).resolve().parent.parent
d = json.loads((ROOT / 'data' / 'questions.json').read_text(encoding='utf-8')); Q = d if isinstance(d, list) else next(v for v in d.values() if isinstance(v, list))
ORG = [  # (名前, 出典欄のドメインの終わり)
 ('東京消防庁', ('tfd.metro.tokyo.lg.jp',)), ('京都市', ('city.kyoto.lg.jp',)), ('埼玉県', ('pref.saitama.lg.jp',)), ('神奈川県', ('pref.kanagawa.jp',)),
 ('大阪府', ('pref.osaka.lg.jp',)), ('北海道', ('pref.hokkaido.lg.jp',)), ('名古屋市', ('city.nagoya.jp',)), ('消防庁', ('fdma.go.jp',)), ('国土地理院', ('gsi.go.jp',)),
 ('国税庁', ('nta.go.jp',)), ('日本年金機構', ('nenkin.go.jp',)), ('金融庁', ('fsa.go.jp',)), ('日本損害保険協会', ('sonpo.or.jp',)),
 ('生命保険文化センター', ('jili.or.jp',)), ('協会けんぽ', ('kyoukaikenpo.or.jp',)), ('日本証券業協会', ('jsda.or.jp', 'j-flec.go.jp')),
 ('全国銀行協会', ('zenginkyo.or.jp',)), ('日本取引所', ('jpx.co.jp',)), ('日本銀行', ('boj.or.jp',)), ('内閣府', ('cao.go.jp', 'gov-online.go.jp')),
 ('総務省', ('soumu.go.jp', 'stat.go.jp')), ('厚生労働省', ('mhlw.go.jp',)), ('厚労省', ('mhlw.go.jp',)), ('国土交通省', ('mlit.go.jp',)), ('国交省', ('mlit.go.jp',)),
 ('学習指導要領', ('mext.go.jp',)), ('文部科学省', ('mext.go.jp',)), ('産総研', ('aist.go.jp',)), ('環境省', ('env.go.jp',)),
 ('応急措置基準', ('pref.hiroshima.lg.jp', 'pref.nara.jp')), ('モデルSDS', ('mhlw.go.jp',)), ('モデルラベル', ('mhlw.go.jp',)),
]
bad, seen = [], 0
for q in Q:
    tags = re.findall(r'（([^（）]{2,60})）', q.get('explanation', ''))
    if not tags: continue
    host = urllib.parse.urlparse(str(q.get('source_url', ''))).hostname or ''
    for tag in tags:
        names = []
        rest = tag
        for name, doms in ORG:   # かっこの中の機関名を全部拾う（長い名前から。拾った所は消して、短い名前で二度数えない）
            if name in rest: names.append((name, doms)); rest = rest.replace(name, '　')
        if not names: continue
        seen += 1
        if not any(host.endswith(doms) for _, doms in names): bad.append((q['id'], tag[:30], host))   # どれか1つの機関が出典欄と同じならよい
print('解説のかっこで機関名を書いた所', seen, '出典欄と別の機関', len(bad))
c = collections.Counter((b[1][:16], b[2]) for b in bad)
for (t, h), n in c.most_common(25): print(f'  {n:3} 解説「{t}」 出典欄 {h}')
if '-v' in sys.argv:
    for b in bad: print('   ', *b)
raise SystemExit(1 if bad else 0)
