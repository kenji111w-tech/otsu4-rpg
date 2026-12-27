# 期限つきの事実の見回り。今日より前に期限が切れた書き方（「〜年〜月まで」「〜年〜月〜日まで」「〜までに」）を集める（数えるだけ、失敗にはしない。サーバー不要）
# 対象：問題の question・choices・explanation・hint・choice_explanations と、data/ の questions.json 以外の JSON の文字列（絵の SVG は除く）
# 和暦（令和・平成）は西暦に直す。「〜年度」は年度末（翌年3月31日）で比べる。「〜から」は数えない（始まりの日なので）
# -s：始まりの日（「〜から」「施行」）を見る。今日より後に始まるもの、または始まったのに「予定・これから・始まる」と書いたものを出す（数えない文は tools/dates_ok_s.txt）
# 数えない文は tools/dates_ok.txt に「先頭20文字 理由」。-v で文ごとに出す。--today=YYYY-MM-DD で今日を変えられる
import json, re, pathlib, sys, unicodedata, datetime
ROOT = pathlib.Path(__file__).resolve().parent.parent
norm = lambda s: unicodedata.normalize('NFKC', s)
today = datetime.date.today()
for a in sys.argv:
    if a.startswith('--today='): today = datetime.date.fromisoformat(a.split('=', 1)[1])
ERA = {'令和': 2018, '平成': 1988}
DATE = re.compile(r'(?:(令和|平成)(\d+|元)|(\d{4}))年(?:度)?(?:(\d+)月(?:(\d+)日)?)?(?:の?(末日|末))?(まで|までに|以前|限り)')
SS = '-s' in sys.argv
START = re.compile(r'(?:(令和|平成)(\d+|元)|(\d{4}))年(?:度)?(?:(\d+)月(?:(\d+)日)?)?(?:の?(末日|末))?(から|以降|以後|施行|に施行|より)')
FUT = re.compile(r'予定|これから|始まる|始まります|になります|変わります|される見込み')
OKF = ROOT / 'tools' / ('dates_ok_s.txt' if SS else 'dates_ok.txt')
OK = [l for l in OKF.read_text(encoding='utf-8').splitlines() if l.strip() and not l.startswith('#')] if OKF.exists() else []
def end_of(m):
    era, en, y4, mo, d, _, _ = m.groups()
    y = int(y4) if y4 else ERA[era] + (1 if en == '元' else int(en))
    fiscal = '年度' in m.group(0)
    if mo:
        mo = int(mo)
        if d: return datetime.date(y, mo, int(d))
        nx = datetime.date(y + (mo == 12), mo % 12 + 1, 1)
        return nx - datetime.timedelta(days=1)
    return datetime.date(y + 1, 3, 31) if fiscal else datetime.date(y, 12, 31)
def strings(o):
    if isinstance(o, str): yield o
    elif isinstance(o, dict):
        for v in o.values(): yield from strings(v)
    elif isinstance(o, list):
        for v in o: yield from strings(v)
texts = []
d = json.loads((ROOT / 'data' / 'questions.json').read_text(encoding='utf-8')); Q = d if isinstance(d, list) else next(v for v in d.values() if isinstance(v, list))
for q in Q:
    for k in ('question', 'explanation', 'hint'):
        if q.get(k): texts.append((f"{q['id']}.{k}", str(q[k])))
    for i, c in enumerate(q.get('choices') or []): texts.append((f"{q['id']}.c{i}", str(c)))
    for i, c in enumerate(q.get('choice_explanations') or []): texts.append((f"{q['id']}.ce{i}", str(c)))
for f in sorted((ROOT / 'data').rglob('*.json')):
    if f.name == 'questions.json': continue
    try: o = json.loads(f.read_text(encoding='utf-8'))
    except Exception: continue
    for t in strings(o):
        if not t.lstrip().startswith('<svg'): texts.append((f.name, t))
hits, seen = [], set()
for where, t in texts:
    for s in re.split(r'(?<=[。！？])', norm(t)):
        s = s.strip()
        if not s or s in seen: continue
        for m in (START if SS else DATE).finditer(s):
            try: e = end_of(m)
            except Exception: continue
            if SS:   # 始まりの日は、月だけなら月の1日、年だけなら1月1日（年度なら4月1日）で比べる
                era, en, y4, mo, dd = m.groups()[:5]
                y = int(y4) if y4 else ERA[era] + (1 if en == '元' else int(en))
                st = datetime.date(y, int(mo) if mo else (4 if '年度' in m.group(0) else 1), int(dd) if dd else 1)
                bad = st > today or bool(FUT.search(s))
            else: bad = e < today
            if bad:
                seen.add(s)
                key = re.sub(r'\s+', ' ', s[:20])   # 改行は空白にして比べる
                if not any(l.startswith(key + ' ') for l in OK): hits.append((where, s, m.group(0)))
                break
print('今日', today, ('より後に始まる、または始まったのに予定と書いた文' if SS else 'より前に切れた期限の書き方がある文'), len(hits))
if '-v' in sys.argv:
    for w, s, g in hits: print(f'    {re.sub(r"\s+", " ", s[:20])} ｜{w}｜{g}｜ {s[:170]}')
