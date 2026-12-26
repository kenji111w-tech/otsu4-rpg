# 問題データとそれを使う所のつながり（サーバー不要）。だめなら rc=1
# ・ステージ（町-番号）ごとの練習問題が0問でないか（町-0 の町全体の問題があればよい） ・敵の area（町）に問題が有るか ・模試の回ごとの数（出すだけ）
# ・あそびば（js/minidata.js・js/fire.js）が「まちがい」で復習に回す kid が、問題の knowledge_id に有るか（無いと復習に回らない）
import json, re, pathlib, collections
ROOT = pathlib.Path(__file__).resolve().parent.parent
W = json.loads((ROOT / 'data' / 'world.json').read_text(encoding='utf-8'))
d = json.loads((ROOT / 'data' / 'questions.json').read_text(encoding='utf-8')); Q = d if isinstance(d, list) else next(v for v in d.values() if isinstance(v, list))
P = [q for q in Q if q.get('pool') == 'practice']; kids = {q.get('knowledge_id') for q in Q}; bad = []
per_stage = collections.Counter(f"{q.get('town')}-{q.get('stage')}" for q in P); per_town = collections.Counter(q.get('town') for q in P)
for s, S in W['stages'].items():
    if s.endswith('-boss'): continue
    if per_stage[s] == 0 and per_stage[s.split('-')[0] + '-0'] == 0: bad.append(f'練習問題が0問のステージ：{s}')   # 町-0 は町全体で使う問題（乙4の忘却の塔 F など）
areas = collections.Counter(E.get('area') for E in W['enemies'].values() if E.get('area'))
for a in areas:
    if a in ('tutorial',) or per_town[a] > 0: continue
    if any(q.get('town') == a for q in Q): continue
    bad.append(f'敵の area に問題が0問：{a}（敵 {areas[a]} 体）')
mock = collections.Counter(q.get('mock_set') for q in Q if q.get('pool') == 'mock')   # 回ごとの数は本ごとに形がちがう（FP3 は 80・60 など）ので、数を出すだけ
used = []
for f in ['js/minidata.js', 'js/fire.js']:
    p = ROOT / f
    if not p.exists(): continue
    s = re.sub(r'//[^\n]*', '', p.read_text(encoding='utf-8'))
    for k in re.findall(r"(?:kid|ngKid|okKid)\s*:\s*'([^']+)'", s): used.append((f, k))
    for k in re.findall(r"\[\s*'[^']*'\s*,\s*'[^']*'\s*,\s*'[^']*'\s*,\s*'([A-Z][A-Z0-9]*(?:-[A-Z0-9]+)+)'\s*\]", s): used.append((f, k))   # 神経衰弱の組 [左, 右, 解説, kid]
miss = sorted({(f, k) for f, k in used if k not in kids})
for f, k in miss: bad.append(f'{f} の kid が問題の knowledge_id に無い：{k}')
print('練習問題', len(P), 'ステージ', len(W['stages']), '敵の area', len(areas), '模試', dict(mock), 'あそびばの kid', len(set(k for _, k in used)), '問題', len(bad))
for b in bad[:30]: print(' ', b)
raise SystemExit(1 if bad else 0)
