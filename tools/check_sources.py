# 出典の欄の点検（サーバー不要）。だめなら rc=1
# ・source_url のドメインが、公的（go.jp・lg.jp・gov・都道府県や市・公立の教育センター）か、下の「認めた所」の表に有るか
#   （受験対策の会社・出版社は使わない約束。表に無いドメインが出たら、まず誰のサイトか確かめてから表に足すか出典を直す）
# ・同じ source_title に別の URL が付いていないか
# ・URL がそのまま docs/FACTS.md に有るか（FACTS は法令名や条で書いている所が多いので、無くても誤りにはせず数だけ出す）
import json, re, pathlib, collections, urllib.parse
ROOT = pathlib.Path(__file__).resolve().parent.parent
d = json.loads((ROOT / 'data' / 'questions.json').read_text(encoding='utf-8')); Q = d if isinstance(d, list) else next(v for v in d.values() if isinstance(v, list))
OK = {  # 公的な法人・試験機関・業界団体・メーカー（SDS）など。足すときは何のサイトかを書く
 'www.shoubo-shiken.or.jp': '消防試験研究センター', 'www.exam.or.jp': '安全衛生技術試験協会', 'www.unkan.or.jp': '運行管理者試験センター',
 'www.retio.or.jp': '不動産適正取引推進機構（約束で可）', 'www.jafp.or.jp': '日本FP協会', 'www.kyoukaikenpo.or.jp': '全国健康保険協会',
 'www.zenginkyo.or.jp': '全国銀行協会', 'www.flat35.com': '住宅金融支援機構', 'www.jili.or.jp': '生命保険文化センター', 'www.sonpohogo.or.jp': '損害保険契約者保護機構',
 'soudanguide.sonpo.or.jp': '日本損害保険協会', 'www.sonpo.or.jp': '日本損害保険協会', 'www.boj.or.jp': '日本銀行', 'www.jsda.or.jp': '日本証券業協会',
 'www.jpx.co.jp': '日本取引所グループ', 'www.yamatoprotec.co.jp': 'メーカー（消火器）', 'www.taiyooil.net': 'メーカーSDS', 'www.kenei-pharm.com': 'メーカーSDS',
 'labchem-wako.fujifilm.com': 'メーカーSDS', 'direct.hpc-j.co.jp': 'メーカーSDS', 'www.airgas.com': 'メーカーSDS', 'www.niwell.or.jp': 'niwell（約束で可）', 'www1.iwate-ed.jp': '岩手県立総合教育センター（県の機関）',
}
PUB = re.compile(r'(\.go\.jp|\.lg\.jp|\.gov|\.metro\.tokyo\.jp|\.ed\.jp)$|^(www\.)?(city|pref)\.[a-z.]+\.jp$|^www\.(pref|city)\.[a-z]+\.jp$')
bad, host = [], collections.Counter()
for q in Q:
    h = urllib.parse.urlparse(str(q.get('source_url') or '')).hostname or ''
    host[h] += 1
for h, n in sorted(host.items()):
    if not (PUB.search(h) or h in OK): bad.append(f'公的でも表にも無いドメイン：{h}（{n}問）')
t = collections.defaultdict(set)
for q in Q: t[q.get('source_title')].add(q.get('source_url'))
for k, v in t.items():
    if len(v) > 1: bad.append(f'同じ出典名に別の URL：{k}（{len(v)}個）')
F = (ROOT / 'docs' / 'FACTS.md').read_text(encoding='utf-8') if (ROOT / 'docs' / 'FACTS.md').exists() else ''
urls = {q.get('source_url') for q in Q}; notin = sorted(u for u in urls if u not in F)
pub = sum(n for h, n in host.items() if PUB.search(h))
print('問題', len(Q), 'ドメイン', len(host), '公的', pub, '表', len(Q) - pub, 'URL', len(urls), 'FACTSにそのまま無いURL', len(notin), '問題点', len(bad))
for b in bad[:30]: print(' ', b)
raise SystemExit(1 if bad else 0)
