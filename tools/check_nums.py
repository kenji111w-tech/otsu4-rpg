# 正しい選択肢と解説に書いた「数字＋単位」（○%、○日、○m、○℃ など）が、docs/FACTS.md のどこかにあるかを見る（サーバー不要）
# 数えるだけで、失敗（rc=1）にはしない。FACTS に無い数字は、出典欄の資料で確かめたか、まだ確かめていないかのどちらか。-v で問題ごとに出す
# ・まちがいの選択肢の数字は、わざと変えた数字なので見ない ・条・項・号・類・種・級などの番号は見ない
# ・問題文に書いてある数字（計算問題の条件など）は見ない
# ・tools/nums_ok.txt に「ID 理由」と書いた問題は数えない
# -a：かわりに hint と choice_explanations（選択肢ごとの説明）の数字を数える。数えない問題は tools/nums_ok_a.txt
import json, re, pathlib, sys, collections, unicodedata
ROOT = pathlib.Path(__file__).resolve().parent.parent
d = json.loads((ROOT / 'data' / 'questions.json').read_text(encoding='utf-8')); Q = d if isinstance(d, list) else next(v for v in d.values() if isinstance(v, list))
norm = lambda s: unicodedata.normalize('NFKC', s).replace('°C', '℃').replace(',', '').replace('，', '')   # NFKC は ℃ を °C にするので戻す
FACTS = norm((ROOT / 'docs' / 'FACTS.md').read_text(encoding='utf-8'))
UNIT = r'(?:%|℃|度|倍|kg|g|mg|ml|mL|L|リットル|km|cm|mm|m2|m3|㎡|m|t|トン|万円|億円|円|年以内|年間|年|か月|カ月|ヶ月|箇月|月以内|日以内|日|時間|分(?![子野の])|秒|人|回|歳|才|ppm|kPa|MPa|Pa|V|kW|W|dB|lx|ルクス|件|点)'
NUM = re.compile(r'(?<![\d.])(\d+(?:\.\d+)?)\s*(' + UNIT + r')(?![A-Za-z])')   # 2mol の m は単位でない。1分子・5分野・8分の1 の「分」は UNIT の中で外す
ALL = '-a' in sys.argv
OKF = ROOT / 'tools' / ('nums_ok_a.txt' if ALL else 'nums_ok.txt')
SKIP = {l.split()[0] for l in OKF.read_text(encoding='utf-8').splitlines() if l.strip() and not l.startswith('#')} if OKF.exists() else set()
def nums(text):
    out = []
    for m in NUM.finditer(norm(text)):
        n, u = m.group(1), m.group(2)
        out.append((n, u))
    return out
def infacts(n, u):
    # 同じ数字のあとに単位が続くか（「40℃」「40 ℃」）。単位の書き方のゆれ（年以内→年、か月→ヶ月）は数字だけで見る
    if re.search(r'(?<![\d.])' + re.escape(n) + r'\s*' + re.escape(u), FACTS): return True
    base = re.sub(r'(以内|間)$', '', u)
    if u in ('か月', 'カ月', 'ヶ月', '箇月'): base = '(?:か月|カ月|ヶ月|箇月|月)'
    elif u in ('度', '℃'): base = '(?:度|℃)'
    elif u in ('リットル', 'L', 'ml', 'mL'): base = '(?:リットル|L|l)' if u in ('リットル', 'L') else '(?:ml|mL)'
    elif u in ('m2', '㎡'): base = '(?:m2|㎡|平方メートル)'
    elif u in ('m3',): base = '(?:m3|立方メートル)'
    elif u in ('kg', 't', 'トン'): base = re.escape(u) if u == 'kg' else '(?:t|トン)'
    elif u in ('歳', '才'): base = '(?:歳|才)'
    else: base = re.escape(base)
    return bool(re.search(r'(?<![\d.])' + re.escape(n) + r'\s*' + base, FACTS))
miss, total = [], 0
for q in Q:
    if q.get('id') in SKIP: continue
    ch = q.get('choices') or []
    a = q.get('answer')
    if ALL: texts = [q.get('hint') or ''] + [str(x) for x in (q.get('choice_explanations') or [])]
    else:
        texts = [q.get('explanation', '')]
        if isinstance(a, int) and 0 <= a < len(ch): texts.append(ch[a])
    given = {n for n, _ in nums(str(q.get('question', '')))}
    found = {x for t in texts for x in nums(str(t)) if x[0] not in given}
    total += len(found)
    lost = sorted(f'{n}{u}' for n, u in found if not infacts(n, u))
    if lost: miss.append((q['id'], lost))
print('ヒントと選択肢ごとの説明の数字' if ALL else '正しい選択肢と解説の数字', total, 'FACTS に無い数字がある問題', len(miss))
c = collections.Counter(x for _, l in miss for x in l)
sys.stdout.flush()
print('  多い数字:', ' '.join(f'{k}×{v}' for k, v in c.most_common(15)))
if '-v' in sys.argv:
    for i, l in miss: print('   ', i, ' '.join(l))
