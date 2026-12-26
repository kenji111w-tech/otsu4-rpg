# 問題1つ1つの形（サーバー不要）。だめなら rc=1
# 選択肢の重なり・answer が範囲内か・正解や解説が空でないか・choice_explanations の数・同じ町で同じ文と同じ選択肢の重複・id の重複・出典（source_title/source_url）が空でないか
import json, pathlib, collections
ROOT = pathlib.Path(__file__).resolve().parent.parent
d = json.loads((ROOT / 'data' / 'questions.json').read_text(encoding='utf-8')); Q = d if isinstance(d, list) else next(v for v in d.values() if isinstance(v, list))
bad = []; norm = lambda s: ''.join(str(s).split())
for q in Q:
    i, C, a = q.get('id'), q.get('choices') or [], q.get('answer')
    if not isinstance(C, list) or len(C) < 2: bad.append(f'選択肢が2つ未満：{i}'); continue
    if len({norm(c) for c in C}) != len(C): bad.append(f'同じ選択肢が2つある：{i}')
    if any(not norm(c) for c in C): bad.append(f'空の選択肢：{i}')
    if not isinstance(a, int) or not 0 <= a < len(C): bad.append(f'answer が選択肢の範囲外：{i} {a}'); continue
    if not norm(q.get('question')): bad.append(f'問題文が空：{i}')
    if not norm(q.get('explanation')): bad.append(f'解説が空：{i}')
    ce = q.get('choice_explanations')
    if ce is not None and (not isinstance(ce, list) or len(ce) != len(C)): bad.append(f'choice_explanations の数が選択肢とちがう：{i}')
    if not norm(q.get('source_title')) or not str(q.get('source_url') or '').startswith('https://'): bad.append(f'出典が空（または https でない）：{i}')
ids = collections.Counter(q.get('id') for q in Q)
for k, n in ids.items():
    if n > 1: bad.append(f'id が重複：{k}（{n}個）')
same = collections.defaultdict(list)
for q in Q: same[(q.get('town'), q.get('pool'), q.get('mock_set'), norm(q.get('question')), tuple(sorted(norm(c) for c in q.get('choices') or [])))].append(q.get('id'))
for k, v in same.items():
    if len(v) > 1: bad.append(f'同じ町・同じ文・同じ選択肢の問題が重複：{",".join(map(str, v))}')
print('問題', len(Q), '問題点', len(bad))
for b in bad[:40]: print(' ', b)
raise SystemExit(1 if bad else 0)
