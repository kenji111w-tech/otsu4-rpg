# 正解の選択肢だけが長い「かたより」を測る
import json, sys
from collections import Counter
d = json.load(open(sys.argv[1] if len(sys.argv) > 1 else 'data/questions.json'))['questions']
def L(q):
    a = len(q['choices'][q['answer']]); o = max(len(c) for i, c in enumerate(q['choices']) if i != q['answer']); return a, o
def bad(q): a, o = L(q); return a >= o * 1.3 and a - o >= 5
for pool, kind in [('mock', 'mcq5'), ('practice', 'mcq5'), ('practice', 'situation')]:
    qs = [q for q in d if q['pool'] == pool and q['kind'] == kind]
    lo = sum(1 for q in qs if L(q)[0] > L(q)[1])
    print(f'{pool} {kind}: {len(qs)}問　正解が一番長い {lo}（{lo*100//len(qs)}%）　目立って長い {sum(map(bad, qs))}')
c = Counter(q['town'] for q in d if q['pool'] == 'practice' and bad(q))
print('目立って長い（練習）町別：', sorted(c.items()))

# 最長・最短の選択肢が1つに決まる問題のうち、それが正解である割合（選択肢の数ごと。偶然は 1/選択肢の数）。数を出すだけ
by = {}
for q in d:
    n = len(q['choices'])
    if n < 3: continue
    ls = [len(c) for c in q['choices']]; a = ls[q['answer']]; s = by.setdefault(n, [0, 0, 0, 0])
    if ls.count(max(ls)) == 1: s[1] += 1; s[0] += a == max(ls)
    if ls.count(min(ls)) == 1: s[3] += 1; s[2] += a == min(ls)
for n, (lc, ln, sc, sn) in sorted(by.items()):
    print(f'{n}択：最長が正解 {lc}/{ln}（{lc*100//max(ln,1)}%）　最短が正解 {sc}/{sn}（{sc*100//max(sn,1)}%）　偶然 {100//n}%')
