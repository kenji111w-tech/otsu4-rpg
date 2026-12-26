# 根拠の条（legal_reference）の法令と、出典欄（e-Gov の source_title）の法令が同じかを見る（サーバー不要）。ちがう問題があれば rc=1
# 略称の表は、このリポジトリの FACTS・データで使っている略称だけ。推測で足さない。出典欄が e-Gov でない問題は見ない
import json, re, pathlib, collections, sys
ROOT = pathlib.Path(__file__).resolve().parent.parent
d = json.loads((ROOT / 'data' / 'questions.json').read_text(encoding='utf-8')); Q = d if isinstance(d, list) else next(v for v in d.values() if isinstance(v, list))
ALIAS = {'安衛則': '労働安全衛生規則', '安衛則別表': '労働安全衛生規則', '安衛令': '労働安全衛生法施行令', '安衛令別表': '労働安全衛生法施行令', '安衛法': '労働安全衛生法',
 '労基法': '労働基準法', '労基則': '労働基準法施行規則', '女性則': '女性労働基準規則', '有機則': '有機溶剤中毒予防規則', '電離則': '電離放射線障害防止規則',
 '事務所則': '事務所衛生基準規則', '酸欠則': '酸素欠乏症等防止規則', '特化則': '特定化学物質障害予防規則', '石綿則': '石綿障害予防規則', '粉じん則': '粉じん障害防止規則',
 '鉛則': '鉛中毒予防規則', '輸送安全規則': '貨物自動車運送事業輸送安全規則', '宅建業法': '宅地建物取引業法', '宅建業法施行規則': '宅地建物取引業法施行規則',
 '宅建業法施行令': '宅地建物取引業法施行令', '区分所有法': '建物の区分所有等に関する法律', '住宅瑕疵担保履行法': '特定住宅瑕疵担保責任の履行の確保等に関する法律',
 '盛土規制法': '宅地造成及び特定盛土等規制法', '住宅金融支援機構法': '独立行政法人住宅金融支援機構法', '景品表示法': '不当景品類及び不当表示防止法',
 '表示規約': '不動産の表示に関する公正競争規約', '表示規約施行規則': '不動産の表示に関する公正競争規約'}
law = lambda s: ALIAS.get(s, s)
bad, seen = [], 0
for q in Q:
    if 'laws.e-gov.go.jp' not in str(q.get('source_url', '')): continue
    lr = str(q.get('legal_reference') or '').strip()
    if not lr: continue
    if re.search(r'告示|通達', lr): continue   # 告示・通達はその法令にもとづくもので、出典欄はもとの法令のままでよいとした（数だけ見ない）
    seen += 1
    names, prev = [], ''
    for m in re.findall(r'([^\s　第（(・、，,0-9０-９]+?)(?=第|別表|[\s　・、（(，,]|$)', lr):
        if not m or m.startswith(('条', '項', '号', 'ほか', 'など', 'の')): continue
        if m.startswith(('施行令', '施行規則')) and prev: m = prev + m   # 「都市計画法 第29条・施行令 第」の施行令＝前の法令の施行令
        n = law(m); names.append(n); prev = n if not n.endswith(('施行令', '施行規則')) else prev
    a = names[0] if names else lr
    title = re.split(r'（e-Gov', q.get('source_title', ''))[0]
    parts = [law(p.split(' ')[0].split('第')[0]) for p in re.split(r'[・]', title)]
    if any(n in parts for n in names): continue   # 根拠に出てくる法令のどれかが出典欄の法令と同じならよい
    if '各特別規則' in title and a.endswith('規則'): continue   # 「安衛則 第48条・各特別規則」のまとめた出典
    bad.append((q['id'], lr[:30], title[:30]))
c = collections.Counter((b[1][:16], b[2]) for b in bad)
print('e-Gov を出典にする問題', seen, '法令がちがう', len(bad))
for (a, t), n in c.most_common(30): print(f'  {n:3} 根拠「{a}」 出典「{t}」')
if '-v' in sys.argv:
    for b in bad: print('   ', *b)
raise SystemExit(1 if bad else 0)
