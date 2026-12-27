# 言い切りの見回り（約束「資料より強く言わない」）。数えるだけで、失敗（rc=1）にはしない（サーバー不要）
# 問題の explanation・hint と、data/ の questions.json 以外の JSON の文字列から、「必ず・絶対・すべて・全部・決して・いつも・一番・最も・〜しかない・どんな場合も・いかなる」を含む文を集める
# ・「言い切りは誤りが多い」などのこつの文（言い切り・例外・選択肢という語がある文）、合言葉の word（わなの文）、絵の SVG は数えない
# ・数えない文は tools/strong_ok.txt に「先頭20文字 理由」（確かめて資料と同じ強さだったもの）
# -a：かわりに正しい選択肢と choice_explanations（選択肢ごとの説明）を見て、語に「だけ・のみ・限る」も足す。数えない文は tools/strong_ok_a.txt
# -q：かわりに○×の問題（選択肢が2つで答えが「適切・正しい・○」）の問題文を見る。語は -a と同じ。数えない文は tools/strong_ok_q.txt
# -j：かわりにミニゲームとまとめ表（js/minidata.js・fire.js・oboe.js）の日本語の文字列を見る。語は -a と同じ。数えない文は tools/strong_ok_j.txt
# -v で文ごとに出す
import json, re, pathlib, sys, unicodedata
ROOT = pathlib.Path(__file__).resolve().parent.parent
norm = lambda s: unicodedata.normalize('NFKC', s)
WORDS = re.compile(r'必ず|絶対(?!温度|値)|すべて|全て|全部|(?<!解)決して|いつも|一番|いちばん|最も|しかない|どんな場合も|いかなる')
TIP = re.compile(r'(いちばん|一番)(奥|外側|手前|上|下|左|右|前|後ろ)|必ず(自分で)?(確かめ|記録|読む)|言い切|例外|選択肢|「すべて」|「必ず」|最も近い|最も適切|最も不適切')
ALL = '-a' in sys.argv
QQ = '-q' in sys.argv
JJ = '-j' in sys.argv
if ALL or QQ or JJ: WORDS = re.compile(WORDS.pattern + r'|だけ|のみ|限る|限り|限られ')
OKF = ROOT / 'tools' / ('strong_ok_j.txt' if JJ else 'strong_ok_q.txt' if QQ else 'strong_ok_a.txt' if ALL else 'strong_ok.txt')
OK = [l for l in OKF.read_text(encoding='utf-8').splitlines() if l.strip() and not l.startswith('#')] if OKF.exists() else []
def strings(o, key=''):
    if isinstance(o, str): yield key, o
    elif isinstance(o, dict):
        for k, v in o.items(): yield from strings(v, k)
    elif isinstance(o, list):
        for v in o: yield from strings(v, key)
texts = []
d = json.loads((ROOT / 'data' / 'questions.json').read_text(encoding='utf-8')); Q = d if isinstance(d, list) else next(v for v in d.values() if isinstance(v, list))
JSRE = re.compile(r"'((?:[^'\\\n]|\\.)*)'|\"((?:[^\"\\\n]|\\.)*)\"|`([^`]*)`")
if JJ:
    for n in ('minidata.js', 'fire.js', 'oboe.js'):
        f = ROOT / 'js' / n
        if not f.exists(): continue
        for m in JSRE.finditer(f.read_text(encoding='utf-8')):
            t = next(g for g in m.groups() if g is not None)
            if re.search(r'[ぁ-んァ-ン一-龥]', t): texts.append((n, t))
for q in ([] if JJ else Q):
    if QQ:
        ch, a = q.get('choices') or [], q.get('answer')
        if len(ch) == 2 and isinstance(a, int) and str(ch[a]).strip() in ('適切', '正しい', '○', '〇', '正', 'はい'): texts.append((f"{q['id']}.question", str(q.get('question', ''))))
        continue
    if ALL:
        ch, a = q.get('choices') or [], q.get('answer')
        if isinstance(a, int) and 0 <= a < len(ch): texts.append((f"{q['id']}.answer", str(ch[a])))
        for i, c in enumerate(q.get('choice_explanations') or []): texts.append((f"{q['id']}.ce{i}", str(c)))
        continue
    for k in ('explanation', 'hint'):
        if q.get(k): texts.append((f"{q['id']}.{k}", q[k]))
for f in ([] if ALL or QQ or JJ else sorted((ROOT / 'data').rglob('*.json'))):
    if f.name == 'questions.json': continue
    try: o = json.loads(f.read_text(encoding='utf-8'))
    except Exception: continue
    for k, t in strings(o):
        if t.lstrip().startswith('<svg') or (f.name == 'aikotoba.json' and k == 'word'): continue
        texts.append((f.name, t))
hits, seen = [], set()
for where, t in texts:
    for s in re.split(r'(?<=[。！？])', norm(t)):
        s = s.strip()
        if not s or s in seen or not WORDS.search(s) or TIP.search(s): continue
        seen.add(s)
        if any(l.startswith(s[:20] + ' ') for l in OK): continue
        hits.append((where, s))
print('言い切りの語がある文（数えないものを除く）', len(hits))
if '-v' in sys.argv:
    for w, s in hits: print(f'    {s[:20]} ｜{w}｜ {s[:160]}')
