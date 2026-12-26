# ステージの順番のつながり（サーバー不要）。tools/check_data.py が見ている「need が有るステージを指すか」以外を見る：
# 輪になっていないか／どのステージも地図のどこかに置かれているか（地図の stage の出来事）／地図の stage の出来事が有るステージを指すか／
# あそびば（js/minidata.js）の unlock が有るステージか。どれかあれば rc=1
import json, re, pathlib
ROOT = pathlib.Path(__file__).resolve().parent.parent
W = json.loads((ROOT / 'data' / 'world.json').read_text(encoding='utf-8')); st = W['stages']; bad = []
for s in st:   # 輪
    seen = []; n = s
    while n and n in st and n not in seen: seen.append(n); n = st[n].get('need')
    if n in seen: bad.append('need が輪になっている：' + ' → '.join(seen + [n]))
placed = {}
for mid, M in W['maps'].items():
    for e in M.get('events', []):
        if e.get('type') == 'stage':
            if e.get('id') not in st: bad.append(f'地図 {mid} の stage の出来事が無いステージを指す：{e.get("id")}')
            placed.setdefault(e.get('id'), []).append(mid)
for s in st:
    if s not in placed: bad.append(f'ステージがどの地図にも置かれていない：{s}')
mini = ROOT / 'js' / 'minidata.js'
if mini.exists():
    for u in re.findall(r"unlock:\s*'([^']+)'", mini.read_text(encoding='utf-8')):
        if u not in st: bad.append(f'あそびばの unlock が無いステージ：{u}')
roots = [s for s in st if not st[s].get('need')]
print('ステージ', len(st), '地図に置かれた', len(placed), 'need の無い（最初の）ステージ', len(roots), '問題', len(bad))
for b in bad[:30]: print(' ', b)
raise SystemExit(1 if bad else 0)
